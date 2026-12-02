use laravel::auth::{Access, policy};
use laravel::db;
use laravel::model::{create, model};
use laravel::time::Timestamp;

use crate::models::User;

#[model]
pub struct Conversation {
    pub id: i64,
    pub first_user_id: i64,
    pub second_user_id: i64,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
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
