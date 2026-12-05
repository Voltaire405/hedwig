use laravel::broadcast::Channel;
use laravel::inertia::{self, LiveListener, Page, Prop, props};
use laravel::prelude::*;
use serde::Serialize;
use serde_json::json;
use std::collections::HashMap;

use crate::events::MessageSent;
use crate::http::handlers::messages;
use crate::models::{Attachment, Conversation, ConversationPolicy, ConversationSummary, Message, User};

// Sent only by a page that shows what it names, with the id of the last Mensaje or Respuesta shown.
const CONVERSATION_READ: &str = "x-conversation-read-up-to";
const THREAD_READ: &str = "x-thread-read-up-to";

#[laravel::input]
#[validate(anyone)]
pub struct StoreConversation {
    #[validate(required, exists(User::id).message("Ese Usuario no existe."))]
    user_id: i64,
}

#[laravel::query]
pub struct OpenThread {
    thread: Option<i64>,
}

#[derive(Serialize)]
pub struct Participant {
    id: i64,
    name: String,
    email: String,
}

impl From<&User> for Participant {
    fn from(user: &User) -> Self {
        Self {
            id: user.id,
            name: user.name.clone(),
            email: user.email.clone(),
        }
    }
}

async fn conversation_list(user: &User) -> laravel::Result<serde_json::Value> {
    let summaries = ConversationSummary::for_user(user).await?;
    let last_ids: Vec<i64> = summaries.iter().map(|summary| summary.last_message_id).collect();
    let mut attachments_by_message: HashMap<i64, Vec<Attachment>> = HashMap::new();
    for attachment in Message::in_listed_order(Attachment::query().filter(Attachment::message_id.is_in(&last_ids)))
        .get()
        .await?
    {
        if let Some(message_id) = attachment.message_id {
            attachments_by_message.entry(message_id).or_default().push(attachment);
        }
    }

    Ok(summaries
        .into_iter()
        .map(|summary| {
            let attachments = attachments_by_message
                .remove(&summary.last_message_id)
                .unwrap_or_default();
            json!({
                "id": summary.id,
                "participant": {
                    "id": summary.participant_id,
                    "name": summary.participant_name,
                    "myself": summary.participant_id == user.id,
                },
                "last_message": {
                    "body": Message::excerpt(summary.last_body.as_deref(), &attachments),
                    "mine": summary.last_user_id == user.id,
                    "sent_at": summary.last_sent_at,
                },
                "unread": summary.unread,
            })
        })
        .collect())
}

pub fn new_message_listeners(user: &User) -> laravel::Result<Vec<LiveListener>> {
    Ok(inertia::on_channel::<MessageSent>(Channel::private(
        User::channel_name(user.id),
    )?))
}

pub async fn has_unread(user: &User) -> laravel::Result<bool> {
    let summaries = ConversationSummary::for_user(user).await?;

    Ok(summaries.iter().any(|summary| summary.unread > 0))
}

pub async fn live_list(user: &User) -> laravel::Result<Prop> {
    Ok(inertia::live(
        conversation_list(user).await?,
        new_message_listeners(user)?,
    ))
}

pub async fn index(user: Authenticated<User>) -> laravel::Result<Page> {
    Ok(inertia::render(
        "Conversations/Index",
        props! {
            conversations => live_list(&user).await?,
        },
    ))
}

pub async fn store(user: Authenticated<User>, Valid(input): Valid<StoreConversation>) -> laravel::Result<Redirect> {
    let other = User::find_or_fail(input.user_id).await?;
    let conversation = Conversation::between(&user, &other).await?;

    Ok(redirect!(show, &conversation))
}

fn read_up_to(request: &Request, header: &str) -> Option<i64> {
    request.header(header)?.parse().ok()
}

// Tells the page whether to confirm what it shows. Lazy so it is counted after marking, and always
// sent so that a live reload, which names only the live props, brings it too.
fn left_unread(user: User, conversation_id: i64, thread: Option<Message>) -> Prop {
    inertia::always(inertia::lazy(async move || {
        let conversation = Conversation::find_or_fail(conversation_id).await?;
        let replies = match &thread {
            Some(parent) => parent.has_unread_replies_for(&user).await?,
            None => false,
        };

        laravel::Result::<serde_json::Value>::Ok(json!({
            "messages": conversation.first_unread_message_id_for(&user).await?.is_some(),
            "replies": replies,
        }))
    }))
}

pub async fn show(
    user: Authenticated<User>,
    conversation: Conversation,
    Query(open): Query<OpenThread>,
    request: Request,
) -> laravel::Result<Response> {
    user.authorize(ConversationPolicy::view, &conversation).await?;
    let mut open_thread = None;
    let thread = match open.thread {
        Some(id) => {
            let parent = Message::find_or_fail(id).await?;
            if !parent.starts_thread_in(&conversation) {
                return Err(laravel::abort(404));
            }
            let thread = messages::Thread::of(&parent, &user).await?;
            if let Some(up_to) = read_up_to(&request, THREAD_READ) {
                parent.mark_thread_read_by(&user, up_to).await?;
            }
            open_thread = Some(parent);
            Some(thread)
        }
        None => None,
    };
    let first_unread_message_id = conversation.first_unread_message_id_for(&user).await?;
    if let Some(up_to) = read_up_to(&request, CONVERSATION_READ) {
        conversation.mark_read_by(&user, up_to).await?;
    }
    let participant = User::find_or_fail(conversation.other_participant_id(&user)).await?;
    let history = messages::History::ending_before(&conversation, &user, None).await?;

    let left_unread = left_unread((*user).clone(), conversation.id, open_thread);

    let page = inertia::render(
        "Conversations/Show",
        props! {
            conversation => json!({ "id": conversation.id, "viewer_id": user.id }),
            participant => Participant::from(&participant),
            messages => inertia::live(history.messages, new_message_listeners(&user)?),
            has_older => history.has_older,
            first_unread_message_id => first_unread_message_id,
            thread => inertia::live(thread, new_message_listeners(&user)?),
            conversations => live_list(&user).await?,
            left_unread => left_unread,
        },
    );

    // Going back loads the document from the browser's HTTP cache without asking, which would show
    // the Conversación as it was and mark nothing read.
    Ok(page.with_header("cache-control", "no-store").into_response())
}
