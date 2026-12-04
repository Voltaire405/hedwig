use laravel::broadcast::{Broadcast, Channel};
use laravel::event::Event;

use crate::models::{Attachment, Conversation, Message, ThreadActivity, User};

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
    pub message_id: i64,
    pub sender_id: i64,
    pub sender_name: String,
    pub excerpt: String,
    #[event(skip)]
    pub participant_ids: Vec<i64>,
    // Carries the summary itself because Mensajes loaded by scrolling up are outside every reload.
    #[event(skip)]
    pub thread: Option<ThreadActivity>,
}

impl MessageSent {
    pub fn new(
        conversation: &Conversation,
        message_id: i64,
        sender: &User,
        body: Option<&str>,
        attachments: &[Attachment],
        thread: Option<ThreadActivity>,
    ) -> Self {
        Self {
            conversation_id: conversation.id,
            message_id,
            sender_id: sender.id,
            sender_name: sender.name.clone(),
            excerpt: Message::excerpt(body, attachments),
            participant_ids: vec![conversation.first_user_id, conversation.second_user_id],
            thread,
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
        let mut payload = serde_json::json!({
            "conversation_id": self.conversation_id,
            "message_id": self.message_id,
            "sender_id": self.sender_id,
            "sender_name": self.sender_name,
            "excerpt": self.excerpt,
        });
        if let Some(thread) = &self.thread {
            payload["thread"] = serde_json::to_value(thread)?;
        }
        Ok(payload)
    }
}
