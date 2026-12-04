use laravel::db;
use laravel::model::{create, update};
use laravel::storage;
use laravel::str::Uuid;
use laravel::task;
use laravel::validation::{InvalidInput, invalid};
use std::convert::Infallible;

use crate::events::MessageSent;
use crate::models::{Attachment, Conversation, Kind, Message, ThreadActivity, User};

// As many as a Mensaje carries, so all its Archivos go to the bucket at once.
const MAX_ATTACHMENTS: usize = 10;

pub struct Outgoing {
    pub body: Option<String>,
    pub attachment_ids: Vec<i64>,
    pub client_id: Uuid,
}

enum Stored {
    Sent(Vec<Attachment>),
    // A simultaneous retry stored the Mensaje first.
    AlreadyDelivered(Vec<Attachment>),
}

// The Archivos are copied before the transaction, so it never holds a connection while the bucket
// copies up to 10 GB, and a rollback never leaves an object at a key no row records.
pub async fn deliver(
    sender: &User,
    conversation: &Conversation,
    parent: Option<&Message>,
    outgoing: Outgoing,
) -> laravel::Result<()> {
    let body = outgoing.body.as_deref();
    if let Some(delivered) = delivered_attachments(sender, outgoing.client_id).await? {
        return announce(sender, conversation, parent, body, &delivered).await;
    }
    let found = Attachment::query()
        .filter(Attachment::id.is_in(&outgoing.attachment_ids))
        .get()
        .await?;
    let pending = sendable(found, &outgoing.attachment_ids, sender, conversation)?;
    check_voice_note_goes_alone(&pending, body)?;
    let final_paths = copy_to_final_keys(&pending).await?;

    match store(sender, conversation, parent, &outgoing, &final_paths).await {
        Ok(Stored::Sent(sent)) => {
            let announced = announce(sender, conversation, parent, body, &sent).await;
            let pending_paths: Vec<String> = pending.into_iter().map(|attachment| attachment.path).collect();
            discard(&pending_paths).await;
            announced
        }
        Ok(Stored::AlreadyDelivered(delivered)) => {
            discard(&final_paths).await;
            announce(sender, conversation, parent, body, &delivered).await
        }
        Err(error) => {
            discard(&final_paths).await;
            Err(error)
        }
    }
}

// A retry of a Mensaje already stored broadcasts again, because the first broadcast may be what
// failed. The participants' reload shows it once, but one out of view can get its notice twice.
async fn announce(
    sender: &User,
    conversation: &Conversation,
    parent: Option<&Message>,
    body: Option<&str>,
    attachments: &[Attachment],
) -> laravel::Result<()> {
    let thread = match parent {
        Some(parent) => ThreadActivity::of(parent).await?,
        None => None,
    };
    MessageSent::new(conversation, sender, body, attachments, thread)
        .dispatch()
        .await
}

// `final_paths` must name each Archivo's copy at the index the sender listed it. Locking the
// Archivos makes a simultaneous retry wait here and then find the Mensaje already stored.
async fn store(
    sender: &User,
    conversation: &Conversation,
    parent: Option<&Message>,
    outgoing: &Outgoing,
    final_paths: &[String],
) -> laravel::Result<Stored> {
    db::transaction(async |_| {
        let locked = Attachment::query()
            .filter(Attachment::id.is_in(&outgoing.attachment_ids))
            .lock_for_update()
            .get()
            .await?;
        if let Some(delivered) = delivered_attachments(sender, outgoing.client_id).await? {
            return Ok(Stored::AlreadyDelivered(delivered));
        }
        let mut attachments = sendable(locked, &outgoing.attachment_ids, sender, conversation)?;

        // A savepoint, so a retry that loses the race to the unique index leaves the transaction usable.
        let created = db::transaction(async |_| {
            create!(Message {
                conversation_id: conversation.id,
                user_id: sender.id,
                parent_id: parent.map(|parent| parent.id),
                body: outgoing.body.clone(),
                client_id: Some(outgoing.client_id),
            })
            .await
        })
        .await;
        let message = match created {
            Ok(message) => message,
            Err(error) if db::is_unique_violation(&error) => {
                let delivered = delivered_attachments(sender, outgoing.client_id).await?;
                return Ok(Stored::AlreadyDelivered(delivered.unwrap_or_default()));
            }
            Err(error) => return Err(error),
        };
        for (position, (attachment, final_path)) in attachments.iter_mut().zip(final_paths).enumerate() {
            update!(attachment {
                message_id: Some(message.id),
                position: Some(position as i32),
                path: final_path.clone(),
            })
            .await?;
        }
        Ok(Stored::Sent(attachments))
    })
    .await
}

// A retry names its Archivos again, but only those the stored Mensaje carries are safe to show.
async fn delivered_attachments(sender: &User, client_id: Uuid) -> laravel::Result<Option<Vec<Attachment>>> {
    let delivered = Message::query()
        .filter(Message::user_id.eq(sender.id) & Message::client_id.eq(client_id))
        .first()
        .await?;
    match delivered {
        Some(message) => Ok(Some(Message::in_listed_order(message.attachments()).get().await?)),
        None => Ok(None),
    }
}

// Returns the Archivos in the order the sender listed them. Each one refused gets its own error at
// its index, so the sender's retry uploads only those again.
fn sendable(
    mut found: Vec<Attachment>,
    requested: &[i64],
    sender: &User,
    conversation: &Conversation,
) -> laravel::Result<Vec<Attachment>> {
    let mut errors = InvalidInput::new();
    let mut attachments = Vec::with_capacity(requested.len());
    for id in requested {
        let position = found.iter().position(|attachment| attachment.id == *id);
        match position.map(|position| found.swap_remove(position)) {
            Some(attachment)
                if attachment.user_id == sender.id
                    && attachment.conversation_id == conversation.id
                    && attachment.message_id.is_none() =>
            {
                attachments.push(attachment);
            }
            _ => {
                errors.add("attachment_ids", "Uno de los Archivos no se puede enviar.");
            }
        }
    }
    if !errors.is_empty() {
        return Err(errors.into());
    }
    Ok(attachments)
}

fn check_voice_note_goes_alone(attachments: &[Attachment], body: Option<&str>) -> laravel::Result<()> {
    let carries_voice_note = attachments.iter().any(|attachment| attachment.kind == Kind::VoiceNote);
    let has_text = body.is_some_and(|text| !text.trim().is_empty());
    if carries_voice_note && (has_text || attachments.len() > 1) {
        invalid!(attachment_ids => "Una Nota de audio se envía sola, sin texto ni Archivos.");
    }
    Ok(())
}

// Only copies, and the pending object stays until the Mensaje is stored: a failure anywhere before
// that leaves every Archivo pending and intact, so the sender's retry finds them as they were. The
// copy must also arrive whole, so the other participant never receives a Mensaje with a missing Archivo.
async fn copy_to_final_keys(attachments: &[Attachment]) -> laravel::Result<Vec<String>> {
    let final_paths: Vec<String> = attachments.iter().map(Attachment::new_final_path).collect();
    // Every copy runs to its end, so none lands after the discard below.
    let Ok(copies) = task::map(
        attachments.iter().zip(&final_paths),
        MAX_ATTACHMENTS,
        async |(attachment, path)| Ok::<_, Infallible>(arrived_whole(attachment, path).await),
    )
    .await;

    let mut errors = InvalidInput::new();
    let mut failure = None;
    for (attachment, copy) in attachments.iter().zip(copies) {
        match copy {
            Ok(true) => {}
            Ok(false) => {
                errors.add(
                    "attachment_ids",
                    format!("«{}» no terminó de subirse. Vuelve a intentarlo.", attachment.name),
                );
            }
            Err(error) => failure = failure.or(Some(error)),
        }
    }
    if failure.is_some() || !errors.is_empty() {
        discard(&final_paths).await;
        return Err(failure.unwrap_or_else(|| errors.into()));
    }
    Ok(final_paths)
}

async fn arrived_whole(attachment: &Attachment, final_path: &str) -> laravel::Result<bool> {
    match storage::copy(&attachment.path, final_path).await {
        Ok(()) => {
            let metadata = storage::metadata(final_path).await?;
            Ok(i64::try_from(metadata.size).is_ok_and(|size| size == attachment.size))
        }
        Err(error) if error.is::<storage::NotFound>() => Ok(false),
        Err(error) => Err(error),
    }
}

// Leftovers are only storage waste, never a reason to fail a send or to leave the Mensaje unannounced.
async fn discard(paths: &[String]) {
    let Ok(_) = task::map(paths, MAX_ATTACHMENTS, async |path| {
        if let Err(error) = storage::delete(path).await {
            tracing::warn!(%path, %error, "couldn't delete a leftover object");
        }
        Ok::<_, Infallible>(())
    })
    .await;
}
