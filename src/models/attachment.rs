use laravel::auth::{Access, policy};
use laravel::model::{BelongsTo, Faker, IntoCreate, create, factory, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use laravel::time::tz::TimeZone;
use serde::{Deserialize, Serialize};
use std::time::Duration;

use crate::models::{Conversation, Message, User};
use crate::support::bucket::{self, Disposition};

// Long enough to play a long video or a 15-minute Nota de audio to the end (HU-12 (8)).
const DIRECT_ADDRESS_LIFETIME: Duration = Duration::from_secs(60 * 60);

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum AttachmentKind {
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
    pub kind: AttachmentKind,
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

    // Outside `uploads/`, so the upload address, valid for 30 minutes, can't replace a sent Archivo.
    // Derived from the pending key, so every attempt to send it copies to the same key: a send cut
    // off after copying leaves a copy that the retry overwrites, or that the purge of the pending
    // Archivo deletes.
    pub fn final_path(&self) -> String {
        let pending_name = self.path.rsplit('/').next().unwrap_or(&self.path);
        format!("attachments/{}/{pending_name}", self.conversation_id)
    }

    // A Nota de audio has no name of its own, so it takes the moment it was sent, in the IANA time
    // zone of whoever downloads it, or in UTC when that zone is missing or unknown.
    pub async fn download_name(&mut self, time_zone: Option<&str>) -> laravel::Result<String> {
        if self.kind != AttachmentKind::VoiceNote {
            return Ok(self.name.clone());
        }
        self.load(Attachment::message).await?;
        Ok(match self.message.as_ref() {
            Some(message) => format!(
                "Nota de audio {}{}",
                local_minute(message.created_at, time_zone),
                audio_extension(&self.content_type)
            ),
            None => self.name.clone(),
        })
    }

    pub fn excerpt_of(attachments: &[Self]) -> String {
        match attachments {
            [] => String::new(),
            [note] if note.kind == AttachmentKind::VoiceNote => {
                format!("Nota de audio ({})", minutes_and_seconds(note.duration_ms.unwrap_or(0)))
            }
            [only] => only.name.clone(),
            [first, rest @ ..] if rest.len() == 1 => format!("{} y 1 archivo más", first.name),
            [first, rest @ ..] => format!("{} y {} archivos más", first.name, rest.len()),
        }
    }

    pub async fn temporary_url(&self, disposition: Disposition<'_>) -> laravel::Result<String> {
        bucket::temporary_url(&self.path, DIRECT_ADDRESS_LIFETIME, &self.content_type, disposition).await
    }
}

// m:ss, with the seconds cut rather than rounded, as a media player counts them.
fn minutes_and_seconds(duration_ms: i32) -> String {
    let seconds = duration_ms / 1000;
    format!("{}:{:02}", seconds / 60, seconds % 60)
}

fn local_minute(moment: Timestamp, time_zone: Option<&str>) -> String {
    let local = time_zone
        .and_then(|name| moment.in_tz(name).ok())
        .unwrap_or_else(|| moment.to_zoned_datetime(TimeZone::UTC));
    local.format("%Y-%m-%d %H.%M")
}

// The browser records a Nota de audio as WebM with Opus or as MP4 with AAC, and labels it with codecs.
fn audio_extension(content_type: &str) -> &'static str {
    let essence = content_type.split(';').next().unwrap_or_default().trim();
    match essence {
        "audio/webm" => ".webm",
        "audio/ogg" => ".ogg",
        "audio/mp4" | "audio/x-m4a" => ".m4a",
        "audio/aac" => ".aac",
        "audio/mpeg" => ".mp3",
        "audio/wav" | "audio/x-wav" | "audio/wave" => ".wav",
        _ => "",
    }
}

#[derive(Serialize)]
pub struct AttachmentView {
    id: i64,
    kind: AttachmentKind,
    name: String,
    content_type: String,
    size: i64,
    duration_ms: Option<i32>,
    url: String,
    download_url: String,
}

// Relative, so the links keep the session of whichever origin the page was opened on.
impl From<&Attachment> for AttachmentView {
    fn from(attachment: &Attachment) -> Self {
        Self {
            id: attachment.id,
            kind: attachment.kind,
            name: attachment.name.clone(),
            content_type: attachment.content_type.clone(),
            size: attachment.size,
            duration_ms: attachment.duration_ms,
            url: format!("/attachments/{}", attachment.id),
            download_url: format!("/attachments/{}/download", attachment.id),
        }
    }
}

pub struct AttachmentPolicy;

// A pending Archivo belongs to no Mensaje yet, so only whoever uploaded it may see it.
#[policy]
impl AttachmentPolicy {
    pub async fn view(user: &User, attachment: &Attachment) -> laravel::Result<Access> {
        let visible = match attachment.message_id {
            Some(_) => Conversation::find_or_fail(attachment.conversation_id)
                .await?
                .has_participant(user),
            None => attachment.user_id == user.id,
        };
        Ok(if visible {
            Access::allow()
        } else {
            Access::deny_as_not_found()
        })
    }
}

#[factory(Attachment)]
pub struct AttachmentFactory;

impl AttachmentFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Attachment> {
        create!(Attachment {
            conversation: Conversation::factory(),
            user: User::factory(),
            kind: AttachmentKind::File,
            path: format!("attachments/factory/{}", laravel::str::uuid()),
            name: format!("{}.pdf", fake.word()),
            content_type: "application/pdf",
            size: 2048,
        })
    }
}
