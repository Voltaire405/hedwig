use laravel::db::{self, Builder, col};
use laravel::model::{BelongsTo, HasMany, IntoEager, Relation, model};
use laravel::str::Uuid;
use laravel::time::Timestamp;
use serde::Serialize;

use crate::models::{Attachment, Conversation, User};

const EXCERPT_LENGTH: usize = 100;

#[model]
pub struct Message {
    pub id: i64,
    pub conversation_id: i64,
    pub user_id: i64,
    pub parent_id: Option<i64>,
    pub body: Option<String>,
    pub client_id: Option<Uuid>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub user: BelongsTo<User>,
    #[has_many]
    pub attachments: HasMany<Attachment>,
}

impl Message {
    pub fn in_listed_order(attachments: Builder<Attachment>) -> Builder<Attachment> {
        attachments.order_by(Attachment::position)
    }

    pub fn sender_and_attachments() -> impl IntoEager<Self> {
        (Self::user, Self::attachments.query(Self::in_listed_order))
    }

    // `attachments` must come ordered by position, and be empty when the Mensaje has none.
    pub fn excerpt(body: Option<&str>, attachments: &[Attachment]) -> String {
        match body.filter(|text| !text.is_empty()) {
            Some(text) => text.chars().take(EXCERPT_LENGTH).collect(),
            None => Attachment::excerpt_of(attachments),
        }
    }

    // Only a Mensaje of the Conversación itself starts a Hilo: never a Respuesta, because Hilos
    // don't nest.
    pub fn starts_thread_in(&self, conversation: &Conversation) -> bool {
        self.conversation_id == conversation.id && self.parent_id.is_none()
    }

    pub async fn last_reply_read_by(&self, user: &User) -> laravel::Result<i64> {
        let (me, parent) = (user.id, self.id);

        Ok(
            db::query!("SELECT last_read_reply_id FROM thread_reads WHERE user_id = {me} AND message_id = {parent}")
                .scalar::<i64>()
                .await?
                .unwrap_or(0),
        )
    }

    pub async fn has_unread_replies_for(&self, user: &User) -> laravel::Result<bool> {
        let last_read = self.last_reply_read_by(user).await?;
        let first_unread: Option<i64> = Self::query()
            .filter(Self::parent_id.eq(self.id) & Self::user_id.ne(user.id) & Self::id.gt(last_read))
            .min(Self::id)
            .await?;

        Ok(first_unread.is_some())
    }

    pub async fn mark_thread_read_by(&self, user: &User, up_to: i64) -> laravel::Result<()> {
        let (me, parent) = (user.id, self.id);
        // GREATEST keeps a slower request that showed fewer Respuestas from moving the mark back.
        db::query!(
            "INSERT INTO thread_reads (user_id, message_id, last_read_reply_id, created_at, updated_at)
             SELECT {me}, {parent}, COALESCE(MAX(id), 0), NOW(), NOW() FROM messages
             WHERE parent_id = {parent} AND id <= {up_to}
             ON CONFLICT (user_id, message_id) DO UPDATE
                SET last_read_reply_id = GREATEST(thread_reads.last_read_reply_id, EXCLUDED.last_read_reply_id),
                    updated_at = NOW()"
        )
        .statement()
        .await?;
        Ok(())
    }
}

// What every participant sees of a Hilo alike, so a single notice can carry it to both.
#[derive(Serialize, db::FromRow)]
pub struct ThreadActivity {
    parent_id: i64,
    replies: i64,
    last_reply_at: Timestamp,
}

impl ThreadActivity {
    pub async fn of(parent: &Message) -> laravel::Result<Option<Self>> {
        db::table("messages")
            .select((
                col("parent_id"),
                col("*").count().alias("replies"),
                col("created_at").max().alias("last_reply_at"),
            ))
            .filter(col("parent_id").eq(parent.id))
            .group_by(["parent_id"])
            .first()
            .await
    }
}
