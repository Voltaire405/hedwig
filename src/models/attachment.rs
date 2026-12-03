use laravel::auth::{Access, policy};
use laravel::model::{BelongsTo, Faker, IntoCreate, create, factory, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};
use std::time::Duration;

use crate::models::{Conversation, Message, User};
use crate::support::bucket::{self, Disposition};

// Long enough to play a long video or a 15-minute Nota de audio to the end (HU-12 (8)).
const DIRECT_ADDRESS_LIFETIME: Duration = Duration::from_secs(60 * 60);

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum Kind {
    File,
    VoiceNote,
}

// Pending while `message_id` is null: its upload was signed but no Mensaje carries it yet.
#[model]
pub struct Attachment {
    pub id: i64,
    pub conversation_id: i64,
    pub user_id: i64,
    pub message_id: Option<i64>,
    pub kind: Kind,
    pub path: String,
    pub name: String,
    pub content_type: String,
    pub size: i64,
    pub position: Option<i32>,
    pub duration_ms: Option<i32>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub conversation: BelongsTo<Conversation>,
    #[belongs_to]
    pub message: BelongsTo<Option<Message>>,
    #[belongs_to]
    pub user: BelongsTo<User>,
}

impl Attachment {
    // The key never uses the Usuario's file name, so no upload can overwrite another object. It is
    // the only one the browser gets a `PUT` address for.
    pub fn new_pending_path(conversation: &Conversation) -> String {
        format!("uploads/{}/{}", conversation.id, laravel::str::uuid())
    }

    // A key the browser never receives, so the upload address, valid for 30 minutes, can't replace a sent Archivo.
    pub fn new_final_path(&self) -> String {
        format!("attachments/{}/{}", self.conversation_id, laravel::str::uuid())
    }

    pub async fn temporary_url(&self, disposition: Disposition<'_>) -> laravel::Result<String> {
        bucket::temporary_url(&self.path, DIRECT_ADDRESS_LIFETIME, &self.content_type, disposition).await
    }
}

pub struct AttachmentPolicy;

// Needs `Attachment::conversation` loaded. A pending Archivo belongs to no Mensaje yet, so only
// whoever uploaded it may see it.
#[policy]
impl AttachmentPolicy {
    pub fn view(user: &User, attachment: &Attachment) -> Access {
        let visible = match attachment.message_id {
            Some(_) => attachment.conversation.has_participant(user),
            None => attachment.user_id == user.id,
        };
        if visible {
            Access::allow()
        } else {
            Access::deny_as_not_found()
        }
    }
}

#[factory(Attachment)]
pub struct AttachmentFactory;

impl AttachmentFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Attachment> {
        create!(Attachment {
            conversation: Conversation::factory(),
            user: User::factory(),
            kind: Kind::File,
            path: format!("attachments/factory/{}", laravel::str::uuid()),
            name: format!("{}.pdf", fake.word()),
            content_type: "application/pdf",
            size: 2048,
        })
    }
}
