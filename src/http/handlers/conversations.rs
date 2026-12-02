use laravel::db::col;
use laravel::inertia::{self, Page};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::Serialize;
use serde_json::json;

use crate::models::{Conversation, ConversationPolicy, ConversationSummary, Message, User};

const RECENT_MESSAGES: u64 = 50;
const EXCERPT_LENGTH: usize = 100;

#[laravel::input]
#[validate(anyone)]
pub struct StoreConversation {
    #[validate(required, exists(User::id).message("Ese Usuario no existe."))]
    user_id: i64,
}

#[derive(Serialize)]
pub struct Participant {
    id: i64,
    name: String,
    email: String,
}

#[derive(Serialize)]
struct MessageView {
    id: i64,
    body: String,
    sender: Participant,
    sent_at: Timestamp,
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

    Ok(summaries
        .into_iter()
        .map(|summary| {
            json!({
                "id": summary.id,
                "participant": {
                    "id": summary.participant_id,
                    "name": summary.participant_name,
                    "myself": summary.participant_id == user.id,
                },
                "last_message": {
                    "body": summary.last_body.chars().take(EXCERPT_LENGTH).collect::<String>(),
                    "mine": summary.last_user_id == user.id,
                    "sent_at": summary.last_sent_at,
                },
                "unread": summary.unread,
            })
        })
        .collect())
}

pub async fn index(user: Authenticated<User>) -> laravel::Result<Page> {
    Ok(inertia::render(
        "Conversations/Index",
        json!({ "conversations": conversation_list(&user).await? }),
    ))
}

pub async fn store(user: Authenticated<User>, Valid(input): Valid<StoreConversation>) -> laravel::Result<Redirect> {
    let other = User::find_or_fail(input.user_id).await?;
    let conversation = Conversation::between(&user, &other).await?;

    Ok(redirect!(show, &conversation))
}

pub async fn show(user: Authenticated<User>, mut conversation: Conversation) -> laravel::Result<Page> {
    user.authorize(ConversationPolicy::view, &conversation).await?;
    conversation.mark_read_by(&user).await?;
    let participant = User::find_or_fail(conversation.other_participant_id(&user)).await?;
    let mut messages = Message::query()
        .filter(Message::conversation_id.eq(conversation.id))
        .with(Message::user)
        .order_by(col("id").desc())
        .limit(RECENT_MESSAGES)
        .get()
        .await?;
    messages.reverse();
    let messages: Vec<MessageView> = messages
        .into_iter()
        .map(|message| MessageView {
            id: message.id,
            sent_at: message.created_at,
            sender: Participant::from(&*message.user),
            body: message.body,
        })
        .collect();

    Ok(inertia::render(
        "Conversations/Show",
        json!({
            "conversation": { "id": conversation.id },
            "participant": Participant::from(&participant),
            "messages": messages,
            "conversations": conversation_list(&user).await?,
        }),
    ))
}
