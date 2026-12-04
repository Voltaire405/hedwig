use laravel::db::{self, Builder, col};
use laravel::model::{BelongsTo, HasMany, IntoEager, Relation, model};
use laravel::str::Uuid;
use laravel::time::Timestamp;
use serde::Serialize;

use crate::models::{Attachment, Conversation, Kind, User};

const EXCERPT_LENGTH: usize = 100;

#[model]
pub struct Message {
    pub id: i64,
    pub conversation_id: i64,
    pub user_id: i64,
    pub parent_id: Option<i64>,
    pub body: Option<String>,
    pub client_id: Option<Uuid>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub user: BelongsTo<User>,
    #[has_many]
    pub attachments: HasMany<Attachment>,
}

impl Message {
    // A Mensaje's Archivos go in the order its sender listed them.
    pub fn in_listed_order(attachments: Builder<Attachment>) -> Builder<Attachment> {
        attachments.order_by(Attachment::position)
    }

    // What showing a Mensaje needs: who sent it and its Archivos.
    pub fn shown_with() -> impl IntoEager<Self> {
        (Self::user, Self::attachments.query(Self::in_listed_order))
    }

    // What the list of Conversaciones and the browser notice show of a Mensaje. `attachments` must
    // come ordered by position, and be empty when the Mensaje has none.
    pub fn excerpt(body: Option<&str>, attachments: &[Attachment]) -> String {
        match body.filter(|text| !text.is_empty()) {
            Some(text) => text.chars().take(EXCERPT_LENGTH).collect(),
            None => attachments_excerpt(attachments),
        }
    }

    // Only a Mensaje of the Conversación itself starts a Hilo: never a Respuesta, because Hilos
    // don't nest.
    pub fn starts_thread_in(&self, conversation: &Conversation) -> bool {
        self.conversation_id == conversation.id && self.parent_id.is_none()
    }

    pub async fn last_reply_read_by(&self, user: &User) -> laravel::Result<i64> {
        let (me, parent) = (user.id, self.id);

        Ok(
            db::query!("SELECT last_read_reply_id FROM thread_reads WHERE user_id = {me} AND message_id = {parent}")
                .scalar::<i64>()
                .await?
                .unwrap_or(0),
        )
    }

    pub async fn mark_thread_read_by(&self, user: &User) -> laravel::Result<()> {
        let (me, parent) = (user.id, self.id);
        // GREATEST keeps a slower request that saw fewer Respuestas from moving the mark back.
        db::query!(
            "INSERT INTO thread_reads (user_id, message_id, last_read_reply_id, created_at, updated_at)
             SELECT {me}, {parent}, COALESCE(MAX(id), 0), NOW(), NOW() FROM messages WHERE parent_id = {parent}
             ON CONFLICT (user_id, message_id) DO UPDATE
                SET last_read_reply_id = GREATEST(thread_reads.last_read_reply_id, EXCLUDED.last_read_reply_id),
                    updated_at = NOW()"
        )
        .statement()
        .await?;
        Ok(())
    }
}

// What every participant sees of a Hilo alike, so a single notice can carry it to both.
#[derive(Serialize, db::FromRow)]
pub struct ThreadActivity {
    parent_id: i64,
    replies: i64,
    last_reply_at: Timestamp,
}

impl ThreadActivity {
    pub async fn of(parent: &Message) -> laravel::Result<Option<Self>> {
        db::table("messages")
            .select((
                col("parent_id"),
                col("*").count().alias("replies"),
                col("created_at").max().alias("last_reply_at"),
            ))
            .filter(col("parent_id").eq(parent.id))
            .group_by(["parent_id"])
            .first()
            .await
    }
}

// m:ss, with the seconds cut rather than rounded, as a media player counts them.
fn minutes_and_seconds(duration_ms: i32) -> String {
    let seconds = duration_ms / 1000;
    format!("{}:{:02}", seconds / 60, seconds % 60)
}

fn attachments_excerpt(attachments: &[Attachment]) -> String {
    match attachments {
        [] => String::new(),
        [note] if note.kind == Kind::VoiceNote => {
            format!("Nota de audio ({})", minutes_and_seconds(note.duration_ms.unwrap_or(0)))
        }
        [only] => only.name.clone(),
        [first, rest @ ..] if rest.len() == 1 => format!("{} y 1 archivo más", first.name),
        [first, rest @ ..] => format!("{} y {} archivos más", first.name, rest.len()),
    }
}
