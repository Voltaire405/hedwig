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

#[derive(Serialize, db::FromRow)]
pub struct ThreadSummary {
    parent_id: i64,
    replies: i64,
    last_reply_at: Timestamp,
}

impl ThreadSummary {
    async fn for_messages(messages: &[Message]) -> laravel::Result<Vec<Self>> {
        let ids: Vec<i64> = messages.iter().map(|message| message.id).collect();

        db::table("messages")
            .select((
                col("parent_id"),
                col("*").count().alias("replies"),
                col("created_at").max().alias("last_reply_at"),
            ))
            .filter(col("parent_id").is_in(&ids))
            .group_by(["parent_id"])
            .get()
            .await
    }
}

#[derive(Serialize)]
pub struct Thread {
    parent: MessageView,
    replies: Vec<MessageView>,
}

impl Thread {
    pub async fn of(parent: &Message) -> laravel::Result<Self> {
        let mut messages = Message::query()
            .filter(Message::id.eq(parent.id) | Message::parent_id.eq(parent.id))
            .with(Message::user)
            .order_by(col("id"))
            .get()
            .await?
            .into_iter()
            .map(|message| MessageView::new(message, None));
        let parent = messages.next().ok_or_else(|| laravel::abort(404))?;

        Ok(Self {
            parent,
            replies: messages.collect(),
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
    pub async fn ending_before(conversation: &Conversation, before: Option<i64>) -> laravel::Result<Self> {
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
        let mut threads = ThreadSummary::for_messages(&messages).await?;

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

    Ok(Json(History::ending_before(&conversation, cursor.before).await?))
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
        body: input.body,
        client_id: Some(input.client_id),
    })
    .await;
    // A retry of a Mensaje already stored notifies again: the first notice may be what failed, and
    // a notice only makes the participants reload, so it can never show the Mensaje twice.
    match created {
        Ok(_) => {}
        Err(error) if db::is_unique_violation(&error) => {}
        Err(error) => return Err(error),
    }
    let thread = match parent {
        Some(parent) => ThreadSummary::for_messages(std::slice::from_ref(parent)).await?.pop(),
        None => None,
    };
    MessageSent::new(conversation, thread).dispatch().await
}
