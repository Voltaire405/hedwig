use laravel::model::{BelongsTo, model};
use laravel::str::Uuid;
use laravel::time::Timestamp;

use crate::models::{Conversation, User};

#[model]
pub struct Message {
    pub id: i64,
    pub conversation_id: i64,
    pub user_id: i64,
    pub parent_id: Option<i64>,
    pub body: String,
    pub client_id: Option<Uuid>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub user: BelongsTo<User>,
}

impl Message {
    // Only a Mensaje of the Conversación itself starts a Hilo: never a Respuesta, because Hilos
    // don't nest.
    pub fn starts_thread_in(&self, conversation: &Conversation) -> bool {
        self.conversation_id == conversation.id && self.parent_id.is_none()
    }
}
