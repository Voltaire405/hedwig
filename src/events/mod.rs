use laravel::broadcast::{Broadcast, Channel};
use laravel::event::Event;

use crate::models::{Conversation, User};

#[derive(Event)]
pub struct ExampleEvent {
    pub id: u64,
}

// Each participant listens on their own channel, so the list of Conversaciones can refresh on any
// page, not only while the Conversación is open.
#[derive(Event)]
#[event(broadcast)]
pub struct MessageSent {
    pub conversation_id: i64,
    #[event(skip)]
    pub participant_ids: Vec<i64>,
}

impl MessageSent {
    pub fn new(conversation: &Conversation) -> Self {
        Self {
            conversation_id: conversation.id,
            participant_ids: vec![conversation.first_user_id, conversation.second_user_id],
        }
    }
}

impl Broadcast for MessageSent {
    fn broadcast_on(&self) -> laravel::Result<Vec<Channel>> {
        let mut ids = self.participant_ids.clone();
        ids.sort_unstable();
        ids.dedup();
        ids.into_iter()
            .map(|id| Channel::private(User::channel_name(id)))
            .collect()
    }

    fn broadcast_with(&self) -> laravel::Result<serde_json::Value> {
        Ok(serde_json::json!({ "conversation_id": self.conversation_id }))
    }
}
