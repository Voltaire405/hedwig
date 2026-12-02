use laravel::inertia::{self, Page};
use laravel::prelude::*;
use serde::Serialize;
use serde_json::json;

use crate::models::{Conversation, ConversationPolicy, User};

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

impl From<User> for Participant {
    fn from(user: User) -> Self {
        Self {
            id: user.id,
            name: user.name,
            email: user.email,
        }
    }
}

pub async fn store(user: Authenticated<User>, Valid(input): Valid<StoreConversation>) -> laravel::Result<Redirect> {
    let other = User::find_or_fail(input.user_id).await?;
    let conversation = Conversation::between(&user, &other).await?;

    Ok(redirect!(show, &conversation))
}

pub async fn show(user: Authenticated<User>, conversation: Conversation) -> laravel::Result<Page> {
    user.authorize(ConversationPolicy::view, &conversation).await?;
    let participant = User::find_or_fail(conversation.other_participant_id(&user)).await?;

    Ok(inertia::render(
        "Conversations/Show",
        json!({ "conversation": { "id": conversation.id }, "participant": Participant::from(participant) }),
    ))
}
