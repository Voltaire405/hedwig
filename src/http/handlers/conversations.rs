use laravel::db;
use laravel::inertia::{self, Page};
use laravel::prelude::*;
use serde::Serialize;
use serde_json::json;

use crate::models::{Conversation, ConversationPolicy, User};

#[laravel::query]
pub struct UserSearch {
    #[default]
    q: String,
}

#[laravel::input]
#[validate(anyone)]
pub struct StoreConversation {
    #[validate(required, exists(User::id).message("Ese Usuario no existe."))]
    user_id: i64,
}

#[derive(Serialize)]
struct Participant {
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

pub async fn create(_user: Authenticated<User>, Query(search): Query<UserSearch>) -> laravel::Result<Page> {
    let term = search.q.trim();
    let users: Vec<Participant> = if term.is_empty() {
        Vec::new()
    } else {
        User::query()
            .filter(db::any([User::name.contains(term), User::email.contains(term)]))
            .order_by(User::name)
            .limit(20)
            .get()
            .await?
            .into_iter()
            .map(Participant::from)
            .collect()
    };

    Ok(inertia::render(
        "Conversations/Create",
        json!({ "query": term, "users": users }),
    ))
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
