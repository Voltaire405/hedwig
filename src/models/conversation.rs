use laravel::auth::{Access, policy};
use laravel::db;
use laravel::model::{BelongsTo, Faker, IntoCreate, create, factory, model};
use laravel::time::Timestamp;

use crate::models::{Message, User};

#[model]
pub struct Conversation {
    pub id: i64,
    pub first_user_id: i64,
    pub second_user_id: i64,
    pub first_user_last_read_message_id: Option<i64>,
    pub second_user_last_read_message_id: Option<i64>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub first_user: BelongsTo<User>,
    #[belongs_to]
    pub second_user: BelongsTo<User>,
}

impl Conversation {
    pub async fn between(user: &User, other: &User) -> laravel::Result<Self> {
        // Storing the lower id first makes (A, B) and (B, A) the same row for the unique index.
        let (first, second) = (user.id.min(other.id), user.id.max(other.id));
        let pair = Self::first_user_id.eq(first) & Self::second_user_id.eq(second);

        match Self::first_or_create(pair.clone(), create!(Conversation { .. })).await {
            Ok(conversation) => Ok(conversation),
            // Two simultaneous requests can both miss the lookup; the index keeps only one row.
            Err(error) if db::is_unique_violation(&error) => Self::query().filter(pair).first_or_fail().await,
            Err(error) => Err(error),
        }
    }

    // Reads the Conversación as the viewer left it, so call it before marking it read.
    pub async fn first_unread_message_id_for(&self, user: &User) -> laravel::Result<Option<i64>> {
        let me = user.id;
        let last_read = if me == self.first_user_id {
            self.first_user_last_read_message_id
        } else {
            self.second_user_last_read_message_id
        }
        .unwrap_or(0);

        Message::query()
            .filter(
                Message::conversation_id.eq(self.id)
                    & Message::parent_id.is_null()
                    & Message::user_id.ne(me)
                    & Message::id.gt(last_read),
            )
            .min(Message::id)
            .await
    }

    pub async fn mark_read_by(&self, user: &User, up_to: i64) -> laravel::Result<()> {
        let (id, me) = (self.id, user.id);
        // GREATEST keeps a slower request that showed fewer Mensajes from moving the mark back. Both
        // columns name the same User in a Conversation with oneself.
        db::query!(
            "UPDATE conversations SET
                first_user_last_read_message_id = CASE WHEN first_user_id = {me}
                    THEN GREATEST(first_user_last_read_message_id, shown.last)
                    ELSE first_user_last_read_message_id END,
                second_user_last_read_message_id = CASE WHEN second_user_id = {me}
                    THEN GREATEST(second_user_last_read_message_id, shown.last)
                    ELSE second_user_last_read_message_id END,
                updated_at = NOW()
             FROM (SELECT MAX(id) AS last FROM messages
                   WHERE conversation_id = {id} AND parent_id IS NULL AND id <= {up_to}) AS shown
             WHERE conversations.id = {id}"
        )
        .statement()
        .await?;
        Ok(())
    }

    pub fn has_participant(&self, user: &User) -> bool {
        user.id == self.first_user_id || user.id == self.second_user_id
    }

    pub fn other_participant_id(&self, user: &User) -> i64 {
        if user.id == self.first_user_id {
            self.second_user_id
        } else {
            self.first_user_id
        }
    }
}

#[derive(Debug, db::FromRow)]
pub struct ConversationSummary {
    pub id: i64,
    pub participant_id: i64,
    pub participant_name: String,
    pub last_message_id: i64,
    pub last_body: Option<String>,
    pub last_user_id: i64,
    pub last_sent_at: Timestamp,
    pub unread: i64,
}

impl ConversationSummary {
    pub async fn for_user(user: &User) -> laravel::Result<Vec<Self>> {
        let me = user.id;
        // The lateral join keeps one row per Conversation with its latest Mensaje, and drops the
        // Conversations that have none.
        db::query!(
            "SELECT c.id,
                    other.id AS participant_id,
                    other.name AS participant_name,
                    last.id AS last_message_id,
                    last.body AS last_body,
                    last.user_id AS last_user_id,
                    last.created_at AS last_sent_at,
                    (SELECT COUNT(*) FROM messages unread
                      WHERE unread.conversation_id = c.id
                        AND unread.parent_id IS NULL
                        AND unread.user_id <> {me}
                        AND unread.id > COALESCE(CASE WHEN c.first_user_id = {me}
                                                      THEN c.first_user_last_read_message_id
                                                      ELSE c.second_user_last_read_message_id END, 0)
                    ) + (SELECT COUNT(*) FROM messages reply
                           LEFT JOIN thread_reads seen
                             ON seen.message_id = reply.parent_id AND seen.user_id = {me}
                          WHERE reply.conversation_id = c.id
                            AND reply.parent_id IS NOT NULL
                            AND reply.user_id <> {me}
                            AND reply.id > COALESCE(seen.last_read_reply_id, 0)
                    ) AS unread
               FROM conversations c
               JOIN LATERAL (SELECT id, body, user_id, created_at FROM messages
                              WHERE messages.conversation_id = c.id
                              ORDER BY id DESC LIMIT 1) last ON true
               JOIN users other
                 ON other.id = CASE WHEN c.first_user_id = {me} THEN c.second_user_id ELSE c.first_user_id END
              WHERE c.first_user_id = {me} OR c.second_user_id = {me}
              ORDER BY last.id DESC"
        )
        .select_as::<Self>()
        .await
    }
}

pub struct ConversationPolicy;

#[policy]
impl ConversationPolicy {
    pub fn view(user: &User, conversation: &Conversation) -> Access {
        if conversation.has_participant(user) {
            Access::allow()
        } else {
            Access::deny_as_not_found()
        }
    }
}

// Prefer `Conversation::between` with real Usuarios: it keeps the pair's order that the unique index
// relies on, which this factory doesn't.
#[factory(Conversation)]
pub struct ConversationFactory;

impl ConversationFactory {
    fn definition(_: &mut Faker) -> impl IntoCreate<Conversation> {
        create!(Conversation {
            first_user: User::factory(),
            second_user: User::factory(),
        })
    }
}
