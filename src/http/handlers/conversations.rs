use laravel::broadcast::Channel;
use laravel::inertia::{self, LiveListener, Page, Prop, props};
use laravel::prelude::*;
use serde::Serialize;
use serde_json::json;
use std::collections::HashMap;

use crate::events::MessageSent;
use crate::http::handlers::messages;
use crate::models::{Attachment, Conversation, ConversationPolicy, ConversationSummary, Message, User};

const CONVERSATION_VISIBLE: &str = "x-conversation-visible";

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

pub async fn show(
    user: Authenticated<User>,
    mut conversation: Conversation,
    Query(open): Query<OpenThread>,
    request: Request,
) -> laravel::Result<Response> {
    user.authorize(ConversationPolicy::view, &conversation).await?;
    let thread = match open.thread {
        Some(id) => {
            let parent = Message::find_or_fail(id).await?;
            if !parent.starts_thread_in(&conversation) {
                return Err(laravel::abort(404));
            }
            let thread = messages::Thread::of(&parent, &user).await?;
            parent.mark_thread_read_by(&user).await?;
            Some(thread)
        }
        None => None,
    };
    let first_unread_message_id = conversation.first_unread_message_id_for(&user).await?;
    // On a narrow screen the Hilo covers the Conversación, and only the browser knows the screen;
    // a page load without the header, such as a refresh, has not shown the Conversación yet.
    if thread.is_none() || request.header(CONVERSATION_VISIBLE).is_some() {
        conversation.mark_read_by(&user).await?;
    }
    let participant = User::find_or_fail(conversation.other_participant_id(&user)).await?;
    let history = messages::History::ending_before(&conversation, &user, None).await?;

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
        },
    );

    // Going back loads the document from the browser's HTTP cache without asking, which would show
    // the Conversación as it was and mark nothing read.
    Ok(page.with_header("cache-control", "no-store").into_response())
}
