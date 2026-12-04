use laravel::db;
use laravel::model::{create, update};
use laravel::storage;
use laravel::str::Uuid;
use laravel::task;
use laravel::validation::{InvalidInput, invalid};
use std::convert::Infallible;

use crate::events::MessageSent;
use crate::models::{Attachment, AttachmentKind, Conversation, Message, ThreadActivity, User};

// The bucket copies server-side, so a Mensaje's Archivos can all go at once.
const PARALLEL_TRANSFERS: usize = 10;

pub struct Outgoing {
    pub body: Option<String>,
    pub attachment_ids: Vec<i64>,
    pub client_id: Uuid,
}

struct Delivered {
    message_id: i64,
    attachments: Vec<Attachment>,
}

enum Stored {
    Sent(Delivered),
    // A simultaneous retry stored the Mensaje first.
    AlreadyDelivered(Delivered),
}

// The Archivos are copied before the transaction, so it never holds a connection while the bucket
// copies up to 10 GB, and a rollback never leaves an object at a key no row records.
pub async fn deliver(
    sender: &User,
    conversation: &Conversation,
    parent: Option<&Message>,
    outgoing: Outgoing,
) -> laravel::Result<()> {
    if let Some(delivered) = find_delivered(sender, outgoing.client_id).await? {
        return announce(sender, conversation, parent, outgoing.body.as_deref(), &delivered).await;
    }
    let pending = match sendable_pending(sender, conversation, &outgoing).await {
        Ok(pending) => pending,
        Err(error) => return announce_if_delivered(sender, conversation, parent, &outgoing, error).await,
    };

    // Its own task, so a request dropped by its timeout or by a closed tab still stores the Mensaje
    // or deletes its copies: a copy dropped halfway would stay at a key no row records.
    let (sender, conversation, parent) = (sender.clone(), conversation.clone(), parent.cloned());
    task::spawn(async move { send(&sender, &conversation, parent.as_ref(), &outgoing, pending).await }).await?
}

// The pending Archivos, in the order the sender listed them.
async fn sendable_pending(
    sender: &User,
    conversation: &Conversation,
    outgoing: &Outgoing,
) -> laravel::Result<Vec<Attachment>> {
    let found = Attachment::query()
        .filter(Attachment::id.is_in(&outgoing.attachment_ids))
        .get()
        .await?;
    let pending = uploaded_and_sendable(found, &outgoing.attachment_ids, sender, conversation).await?;
    check_voice_note_goes_alone(&pending, outgoing.body.as_deref())?;
    Ok(pending)
}

async fn send(
    sender: &User,
    conversation: &Conversation,
    parent: Option<&Message>,
    outgoing: &Outgoing,
    pending: Vec<Attachment>,
) -> laravel::Result<()> {
    let body = outgoing.body.as_deref();
    let final_paths = match copy_to_final_keys(&pending).await {
        Ok(final_paths) => final_paths,
        Err(error) => return announce_if_delivered(sender, conversation, parent, outgoing, error).await,
    };

    match store(sender, conversation, parent, outgoing, &final_paths).await {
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

// A simultaneous retry may have stored the Mensaje and deleted the pending objects meanwhile.
async fn announce_if_delivered(
    sender: &User,
    conversation: &Conversation,
    parent: Option<&Message>,
    outgoing: &Outgoing,
    error: laravel::Error,
) -> laravel::Result<()> {
    match find_delivered(sender, outgoing.client_id).await? {
        Some(delivered) => announce(sender, conversation, parent, outgoing.body.as_deref(), &delivered).await,
        None => Err(error),
    }
}

// A retry of a Mensaje already stored broadcasts again, because the first broadcast may be what
// failed. The participants' reload shows it once, but one out of view can get its notice twice.
async fn announce(
    sender: &User,
    conversation: &Conversation,
    parent: Option<&Message>,
    body: Option<&str>,
    delivered: &Delivered,
) -> laravel::Result<()> {
    let thread = match parent {
        Some(parent) => ThreadActivity::of(parent).await?,
        None => None,
    };
    let Delivered {
        message_id,
        attachments,
    } = delivered;
    MessageSent::new(conversation, *message_id, sender, body, attachments, thread)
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
        if let Some(delivered) = find_delivered(sender, outgoing.client_id).await? {
            return Ok(Stored::AlreadyDelivered(delivered));
        }
        let (listed, refusals) = sendable(locked, &outgoing.attachment_ids, sender, conversation);
        refuse_any(refusals)?;
        let mut attachments: Vec<Attachment> = listed.into_iter().map(|(_, attachment)| attachment).collect();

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
                let delivered = find_delivered(sender, outgoing.client_id).await?;
                return delivered.map(Stored::AlreadyDelivered).ok_or(error);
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
        Ok(Stored::Sent(Delivered {
            message_id: message.id,
            attachments,
        }))
    })
    .await
}

// A retry names its Archivos again, but only those the stored Mensaje carries are safe to show.
async fn find_delivered(sender: &User, client_id: Uuid) -> laravel::Result<Option<Delivered>> {
    let delivered = Message::query()
        .filter(Message::user_id.eq(sender.id) & Message::client_id.eq(client_id))
        .first()
        .await?;
    match delivered {
        Some(message) => Ok(Some(Delivered {
            message_id: message.id,
            attachments: Message::in_listed_order(message.attachments()).get().await?,
        })),
        None => Ok(None),
    }
}

// Checks every Archivo before refusing any, so the sender's retry uploads again all those refused
// and only them.
async fn uploaded_and_sendable(
    found: Vec<Attachment>,
    requested: &[i64],
    sender: &User,
    conversation: &Conversation,
) -> laravel::Result<Vec<Attachment>> {
    let (listed, mut refusals) = sendable(found, requested, sender, conversation);
    let Ok(uploads) = task::map(&listed, PARALLEL_TRANSFERS, async |(_, attachment)| {
        Ok::<_, Infallible>(has_its_size(&attachment.path, attachment).await)
    })
    .await;
    for ((index, attachment), uploaded) in listed.iter().zip(uploads) {
        if !uploaded? {
            refuse_unfinished(&mut refusals, *index, attachment);
        }
    }
    refuse_any(refusals)?;
    Ok(listed.into_iter().map(|(_, attachment)| attachment).collect())
}

// The Archivos the sender may send, in the order listed and each with its index there, along with
// an error for each one refused.
fn sendable(
    mut found: Vec<Attachment>,
    requested: &[i64],
    sender: &User,
    conversation: &Conversation,
) -> (Vec<(usize, Attachment)>, InvalidInput) {
    let mut refusals = InvalidInput::new();
    let mut listed = Vec::with_capacity(requested.len());
    for (index, id) in requested.iter().enumerate() {
        let position = found.iter().position(|attachment| attachment.id == *id);
        match position.map(|position| found.swap_remove(position)) {
            Some(attachment)
                if attachment.user_id == sender.id
                    && attachment.conversation_id == conversation.id
                    && attachment.message_id.is_none() =>
            {
                listed.push((index, attachment));
            }
            _ => {
                refusals.add(
                    format!("attachment_ids.{index}"),
                    "Uno de los Archivos no se puede enviar.",
                );
            }
        }
    }
    (listed, refusals)
}

fn refuse_unfinished(refusals: &mut InvalidInput, index: usize, attachment: &Attachment) {
    refusals.add(
        format!("attachment_ids.{index}"),
        format!("«{}» no terminó de subirse. Vuelve a intentarlo.", attachment.name),
    );
}

fn refuse_any(refusals: InvalidInput) -> laravel::Result<()> {
    if refusals.is_empty() {
        Ok(())
    } else {
        Err(refusals.into())
    }
}

fn check_voice_note_goes_alone(attachments: &[Attachment], body: Option<&str>) -> laravel::Result<()> {
    let carries_voice_note = attachments
        .iter()
        .any(|attachment| attachment.kind == AttachmentKind::VoiceNote);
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
        PARALLEL_TRANSFERS,
        async |(attachment, path)| Ok::<_, Infallible>(arrived_whole(attachment, path).await),
    )
    .await;

    let mut refusals = InvalidInput::new();
    let mut failure = None;
    for (index, (attachment, copy)) in attachments.iter().zip(copies).enumerate() {
        match copy {
            Ok(true) => {}
            Ok(false) => refuse_unfinished(&mut refusals, index, attachment),
            Err(error) => failure = failure.or(Some(error)),
        }
    }
    let copied = match failure {
        Some(error) => Err(error),
        None => refuse_any(refusals),
    };
    if copied.is_err() {
        discard(&final_paths).await;
    }
    copied.map(|()| final_paths)
}

async fn arrived_whole(attachment: &Attachment, final_path: &str) -> laravel::Result<bool> {
    match storage::copy(&attachment.path, final_path).await {
        Ok(()) => has_its_size(final_path, attachment).await,
        Err(error) if error.is::<storage::NotFound>() => Ok(false),
        Err(error) => Err(error),
    }
}

async fn has_its_size(path: &str, attachment: &Attachment) -> laravel::Result<bool> {
    match storage::metadata(path).await {
        Ok(metadata) => Ok(i64::try_from(metadata.size).is_ok_and(|size| size == attachment.size)),
        Err(error) if error.is::<storage::NotFound>() => Ok(false),
        Err(error) => Err(error),
    }
}

// Leftovers are only storage waste, never a reason to fail a send or to leave the Mensaje unannounced.
async fn discard(paths: &[String]) {
    let Ok(_) = task::map(paths, PARALLEL_TRANSFERS, async |path| {
        if let Err(error) = storage::delete(path).await {
            tracing::warn!(%path, %error, "couldn't delete a leftover object");
        }
        Ok::<_, Infallible>(())
    })
    .await;
}
