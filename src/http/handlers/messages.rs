use laravel::db::{self, col};
use laravel::model::create;
use laravel::prelude::*;
use laravel::str::Uuid;
use laravel::time::Timestamp;
use serde::Serialize;

use crate::events::MessageSent;
use crate::http::handlers::conversations::{self, Participant};
use crate::models::{Conversation, ConversationPolicy, Message, User};

#[laravel::input]
#[validate(authorize(ConversationPolicy::view, route("conversation")))]
pub struct StoreMessage {
    #[validate(
        required.message("Escribe un Mensaje."),
        max_length(4000).message("El Mensaje no puede superar los 4000 caracteres."),
        label = "mensaje",
    )]
    body: String,
    #[validate(required.message("Falta el identificador del Mensaje."))]
    client_id: Uuid,
}

const MESSAGES_PER_BATCH: u64 = 50;

#[laravel::query]
pub struct HistoryCursor {
    before: Option<i64>,
}

#[derive(Serialize)]
pub struct MessageView {
    id: i64,
    body: String,
    sender: Participant,
    sent_at: Timestamp,
    thread: Option<ThreadSummary>,
}

impl MessageView {
    fn new(message: Message, thread: Option<ThreadSummary>) -> Self {
        Self {
            id: message.id,
            sent_at: message.created_at,
            sender: Participant::from(&*message.user),
            body: message.body,
            thread,
        }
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
    async fn of(parent: &Message) -> laravel::Result<Option<Self>> {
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

#[derive(Serialize, db::FromRow)]
pub struct ThreadSummary {
    parent_id: i64,
    replies: i64,
    last_reply_at: Timestamp,
    unread: bool,
}

impl ThreadSummary {
    async fn for_messages(messages: &[Message], viewer: &User) -> laravel::Result<Vec<Self>> {
        if messages.is_empty() {
            return Ok(Vec::new());
        }
        let ids: Vec<i64> = messages.iter().map(|message| message.id).collect();
        let me = viewer.id;

        db::query!(
            "SELECT reply.parent_id,
                    COUNT(*) AS replies,
                    MAX(reply.created_at) AS last_reply_at,
                    BOOL_OR(reply.user_id <> {me} AND reply.id > COALESCE(seen.last_read_reply_id, 0)) AS unread
               FROM messages reply
               LEFT JOIN thread_reads seen ON seen.message_id = reply.parent_id AND seen.user_id = {me}
              WHERE reply.parent_id IN ({...ids})
              GROUP BY reply.parent_id"
        )
        .select_as::<Self>()
        .await
    }
}

#[derive(Serialize)]
pub struct Thread {
    parent: MessageView,
    replies: Vec<MessageView>,
    first_unread_reply_id: Option<i64>,
}

impl Thread {
    // Reads the Hilo as the viewer left it, so call it before marking the Hilo read.
    pub async fn of(parent: &Message, viewer: &User) -> laravel::Result<Self> {
        let last_read = parent.last_reply_read_by(viewer).await?;
        let mut messages = Message::query()
            .filter(Message::id.eq(parent.id) | Message::parent_id.eq(parent.id))
            .with(Message::user)
            .order_by(col("id"))
            .get()
            .await?
            .into_iter();
        let parent = messages.next().ok_or_else(|| laravel::abort(404))?;
        let replies: Vec<Message> = messages.collect();
        let first_unread_reply_id = replies
            .iter()
            .find(|reply| reply.user_id != viewer.id && reply.id > last_read)
            .map(|reply| reply.id);

        Ok(Self {
            parent: MessageView::new(parent, None),
            replies: replies.into_iter().map(|reply| MessageView::new(reply, None)).collect(),
            first_unread_reply_id,
        })
    }
}

#[derive(Serialize)]
pub struct History {
    pub messages: Vec<MessageView>,
    pub has_older: bool,
}

impl History {
    // Paging by id rather than offset keeps batches from shifting while new Mensajes arrive.
    pub async fn ending_before(
        conversation: &Conversation,
        viewer: &User,
        before: Option<i64>,
    ) -> laravel::Result<Self> {
        let mut query =
            Message::query().filter(Message::conversation_id.eq(conversation.id) & Message::parent_id.is_null());
        if let Some(before) = before {
            query = query.filter(Message::id.lt(before));
        }
        let mut messages = query
            .with(Message::user)
            .order_by(col("id").desc())
            .limit(MESSAGES_PER_BATCH + 1)
            .get()
            .await?;
        let has_older = messages.len() as u64 > MESSAGES_PER_BATCH;
        messages.truncate(MESSAGES_PER_BATCH as usize);
        messages.reverse();
        let mut threads = ThreadSummary::for_messages(&messages, viewer).await?;

        Ok(Self {
            has_older,
            messages: messages
                .into_iter()
                .map(|message| {
                    let thread = threads
                        .iter()
                        .position(|thread| thread.parent_id == message.id)
                        .map(|index| threads.swap_remove(index));
                    MessageView::new(message, thread)
                })
                .collect(),
        })
    }
}

pub async fn index(
    user: Authenticated<User>,
    conversation: Conversation,
    Query(cursor): Query<HistoryCursor>,
) -> laravel::Result<Json<History>> {
    user.authorize(ConversationPolicy::view, &conversation).await?;

    Ok(Json(History::ending_before(&conversation, &user, cursor.before).await?))
}

pub async fn store(
    user: Authenticated<User>,
    conversation: Conversation,
    Valid(input): Valid<StoreMessage>,
) -> laravel::Result<Redirect> {
    deliver(&user, &conversation, None, input).await?;

    Ok(redirect!(conversations::show, &conversation))
}

pub async fn deliver(
    user: &User,
    conversation: &Conversation,
    parent: Option<&Message>,
    input: StoreMessage,
) -> laravel::Result<()> {
    let created = create!(Message {
        conversation_id: conversation.id,
        user_id: user.id,
        parent_id: parent.map(|parent| parent.id),
        body: &input.body,
        client_id: Some(input.client_id),
    })
    .await;
    // A retry of a Mensaje already stored broadcasts again, because the first broadcast may be what
    // failed. The participants' reload shows it once, but one out of view can get its notice twice.
    match created {
        Ok(_) => {}
        Err(error) if db::is_unique_violation(&error) => {}
        Err(error) => return Err(error),
    }
    let thread = match parent {
        Some(parent) => ThreadActivity::of(parent).await?,
        None => None,
    };
    MessageSent::new(conversation, user, &input.body, thread)
        .dispatch()
        .await
}
