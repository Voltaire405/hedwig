use laravel::db::{self, col};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::storage;
use laravel::str::Uuid;
use laravel::task;
use laravel::time::Timestamp;
use laravel::validation::invalid;
use serde::Serialize;
use std::convert::Infallible;

use crate::events::MessageSent;
use crate::http::handlers::conversations::{self, Participant};
use crate::models::{Attachment, Conversation, ConversationPolicy, Kind, Message, User};

#[laravel::input]
#[validate(authorize(ConversationPolicy::view, route("conversation")))]
pub struct StoreMessage {
    #[validate(
        required_without(attachment_ids).message("Escribe un Mensaje o adjunta un Archivo."),
        max_length(4000).message("El Mensaje no puede superar los 4000 caracteres."),
        label = "mensaje",
    )]
    body: Option<String>,
    #[serde(default)]
    #[validate(max_items(10).message("Un Mensaje lleva como máximo 10 Archivos."))]
    attachment_ids: Vec<i64>,
    #[validate(required.message("Falta el identificador del Mensaje."))]
    client_id: Uuid,
}

const MESSAGES_PER_BATCH: u64 = 50;

// As many as a Mensaje carries, so all its Archivos go to the bucket at once.
const MAX_ATTACHMENTS: usize = 10;

#[laravel::query]
pub struct HistoryCursor {
    before: Option<i64>,
}

#[derive(Serialize)]
pub struct MessageView {
    id: i64,
    body: Option<String>,
    sender: Participant,
    sent_at: Timestamp,
    attachments: Vec<AttachmentView>,
    thread: Option<ThreadSummary>,
}

impl MessageView {
    fn new(message: Message, thread: Option<ThreadSummary>) -> Self {
        Self {
            id: message.id,
            sent_at: message.created_at,
            sender: Participant::from(&*message.user),
            attachments: message.attachments.iter().map(AttachmentView::from).collect(),
            body: message.body,
            thread,
        }
    }
}

#[derive(Serialize)]
pub struct AttachmentView {
    id: i64,
    kind: Kind,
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

// What every participant sees of a Hilo alike, so a single notice can carry it to both.
#[derive(Serialize, db::FromRow)]
pub struct ThreadActivity {
    parent_id: i64,
    replies: i64,
    last_reply_at: Timestamp,
}

impl ThreadActivity {
    async fn of(parent: &Message) -> laravel::Result<Option<Self>> {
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

#[derive(Serialize, db::FromRow)]
pub struct ThreadSummary {
    parent_id: i64,
    replies: i64,
    last_reply_at: Timestamp,
    unread: bool,
}

impl ThreadSummary {
    async fn for_messages(messages: &[Message], viewer: &User) -> laravel::Result<Vec<Self>> {
        if messages.is_empty() {
            return Ok(Vec::new());
        }
        let ids: Vec<i64> = messages.iter().map(|message| message.id).collect();
        let me = viewer.id;

        db::query!(
            "SELECT reply.parent_id,
                    COUNT(*) AS replies,
                    MAX(reply.created_at) AS last_reply_at,
                    BOOL_OR(reply.user_id <> {me} AND reply.id > COALESCE(seen.last_read_reply_id, 0)) AS unread
               FROM messages reply
               LEFT JOIN thread_reads seen ON seen.message_id = reply.parent_id AND seen.user_id = {me}
              WHERE reply.parent_id IN ({...ids})
              GROUP BY reply.parent_id"
        )
        .select_as::<Self>()
        .await
    }
}

#[derive(Serialize)]
pub struct Thread {
    parent: MessageView,
    replies: Vec<MessageView>,
    first_unread_reply_id: Option<i64>,
}

impl Thread {
    // Reads the Hilo as the viewer left it, so call it before marking the Hilo read.
    pub async fn of(parent: &Message, viewer: &User) -> laravel::Result<Self> {
        let last_read = parent.last_reply_read_by(viewer).await?;
        let mut messages = Message::query()
            .filter(Message::id.eq(parent.id) | Message::parent_id.eq(parent.id))
            .with(Message::shown_with())
            .order_by(col("id"))
            .get()
            .await?
            .into_iter();
        let parent = messages.next().ok_or_else(|| laravel::abort(404))?;
        let replies: Vec<Message> = messages.collect();
        let first_unread_reply_id = replies
            .iter()
            .find(|reply| reply.user_id != viewer.id && reply.id > last_read)
            .map(|reply| reply.id);

        Ok(Self {
            parent: MessageView::new(parent, None),
            replies: replies.into_iter().map(|reply| MessageView::new(reply, None)).collect(),
            first_unread_reply_id,
        })
    }
}

#[derive(Serialize)]
pub struct History {
    pub messages: Vec<MessageView>,
    pub has_older: bool,
}

impl History {
    // Paging by id rather than offset keeps batches from shifting while new Mensajes arrive.
    pub async fn ending_before(
        conversation: &Conversation,
        viewer: &User,
        before: Option<i64>,
    ) -> laravel::Result<Self> {
        let mut query =
            Message::query().filter(Message::conversation_id.eq(conversation.id) & Message::parent_id.is_null());
        if let Some(before) = before {
            query = query.filter(Message::id.lt(before));
        }
        let mut messages = query
            .with(Message::shown_with())
            .order_by(col("id").desc())
            .limit(MESSAGES_PER_BATCH + 1)
            .get()
            .await?;
        let has_older = messages.len() as u64 > MESSAGES_PER_BATCH;
        messages.truncate(MESSAGES_PER_BATCH as usize);
        messages.reverse();
        let mut threads = ThreadSummary::for_messages(&messages, viewer).await?;

        Ok(Self {
            has_older,
            messages: messages
                .into_iter()
                .map(|message| {
                    let thread = threads
                        .iter()
                        .position(|thread| thread.parent_id == message.id)
                        .map(|index| threads.swap_remove(index));
                    MessageView::new(message, thread)
                })
                .collect(),
        })
    }
}

pub async fn index(
    user: Authenticated<User>,
    conversation: Conversation,
    Query(cursor): Query<HistoryCursor>,
) -> laravel::Result<Json<History>> {
    user.authorize(ConversationPolicy::view, &conversation).await?;

    Ok(Json(History::ending_before(&conversation, &user, cursor.before).await?))
}

pub async fn store(
    user: Authenticated<User>,
    conversation: Conversation,
    Valid(input): Valid<StoreMessage>,
) -> laravel::Result<Redirect> {
    deliver(&user, &conversation, None, input).await?;

    Ok(redirect!(conversations::show, &conversation))
}

pub async fn deliver(
    user: &User,
    conversation: &Conversation,
    parent: Option<&Message>,
    input: StoreMessage,
) -> laravel::Result<()> {
    let (attachments, pending_paths) = db::transaction(async |_| {
        // Locking first makes a simultaneous retry wait here and then find the Mensaje already stored.
        let mut attachments = Attachment::query()
            .filter(Attachment::id.is_in(&input.attachment_ids))
            .lock_for_update()
            .get()
            .await?;
        if let Some(delivered) = delivered_attachments(user, input.client_id).await? {
            return Ok((delivered, Vec::new()));
        }
        attachments.sort_by_key(|attachment| input.attachment_ids.iter().position(|id| *id == attachment.id));
        check_sendable(&attachments, &input.attachment_ids, user, conversation)?;
        check_voice_note_goes_alone(&attachments, input.body.as_deref())?;

        let pending_paths: Vec<String> = attachments.iter().map(|attachment| attachment.path.clone()).collect();
        // Boxed because inlined, these futures grow the request's stack past the 2 MB of a test thread.
        let final_paths = Box::pin(copy_to_final_keys(&attachments)).await?;
        match Box::pin(store_message(
            user,
            conversation,
            parent,
            &input,
            &mut attachments,
            &final_paths,
        ))
        .await
        {
            Ok(true) => Ok((attachments, pending_paths)),
            Ok(false) => {
                discard(&final_paths).await;
                Ok((
                    delivered_attachments(user, input.client_id).await?.unwrap_or_default(),
                    Vec::new(),
                ))
            }
            Err(error) => {
                discard(&final_paths).await;
                Err(error)
            }
        }
    })
    .await?;

    let announced = announce(user, conversation, parent, input.body.as_deref(), &attachments).await;
    discard(&pending_paths).await;
    announced
}

// A retry of a Mensaje already stored broadcasts again, because the first broadcast may be what
// failed. The participants' reload shows it once, but one out of view can get its notice twice.
async fn announce(
    user: &User,
    conversation: &Conversation,
    parent: Option<&Message>,
    body: Option<&str>,
    attachments: &[Attachment],
) -> laravel::Result<()> {
    let thread = match parent {
        Some(parent) => ThreadActivity::of(parent).await?,
        None => None,
    };
    MessageSent::new(conversation, user, body, attachments, thread)
        .dispatch()
        .await
}

// False when a retry that lost the race to the unique index found the Mensaje already stored.
// `attachments` must come ordered as the sender listed them, each with its final path at the same index.
async fn store_message(
    user: &User,
    conversation: &Conversation,
    parent: Option<&Message>,
    input: &StoreMessage,
    attachments: &mut [Attachment],
    final_paths: &[String],
) -> laravel::Result<bool> {
    // A savepoint, so a retry that loses the race to the unique index leaves the transaction usable.
    let created = db::transaction(async |_| {
        create!(Message {
            conversation_id: conversation.id,
            user_id: user.id,
            parent_id: parent.map(|parent| parent.id),
            body: input.body.clone(),
            client_id: Some(input.client_id),
        })
        .await
    })
    .await;
    let message = match created {
        Ok(message) => message,
        Err(error) if db::is_unique_violation(&error) => return Ok(false),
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
    Ok(true)
}

// A retry names its Archivos again, but only those the stored Mensaje carries are safe to show.
async fn delivered_attachments(user: &User, client_id: Uuid) -> laravel::Result<Option<Vec<Attachment>>> {
    let delivered = Message::query()
        .filter(Message::user_id.eq(user.id) & Message::client_id.eq(client_id))
        .first()
        .await?;
    match delivered {
        Some(message) => Ok(Some(Message::in_listed_order(message.attachments()).get().await?)),
        None => Ok(None),
    }
}

fn check_sendable(
    attachments: &[Attachment],
    requested: &[i64],
    user: &User,
    conversation: &Conversation,
) -> laravel::Result<()> {
    let all_found = attachments.len() == requested.len();
    let all_pending_here = attachments.iter().all(|attachment| {
        attachment.user_id == user.id
            && attachment.conversation_id == conversation.id
            && attachment.message_id.is_none()
    });
    if !all_found || !all_pending_here {
        invalid!(attachment_ids => "Uno de los Archivos no se puede enviar.");
    }
    Ok(())
}

fn check_voice_note_goes_alone(attachments: &[Attachment], body: Option<&str>) -> laravel::Result<()> {
    let carries_voice_note = attachments.iter().any(|attachment| attachment.kind == Kind::VoiceNote);
    let has_text = body.is_some_and(|text| !text.trim().is_empty());
    if carries_voice_note && (has_text || attachments.len() > 1) {
        invalid!(attachment_ids => "Una Nota de audio se envía sola, sin texto ni Archivos.");
    }
    Ok(())
}

// Only copies, and the pending object stays until the Mensaje is stored: a failure anywhere
// before that leaves every Archivo pending and intact, so the sender's retry finds them as they
// were. A move here would leave the object at a key no row records once the transaction rolls back.
// The copy must also arrive whole, so the other participant never receives a Mensaje with a missing Archivo.
async fn copy_to_final_keys(attachments: &[Attachment]) -> laravel::Result<Vec<String>> {
    let final_paths: Vec<String> = attachments.iter().map(Attachment::new_final_path).collect();
    // Every copy runs to its end, so none lands after the discard below; the first error, in the
    // sender's order, names the Archivo that failed.
    let Ok(copies) = task::map(
        attachments.iter().zip(&final_paths),
        MAX_ATTACHMENTS,
        async |(attachment, path)| Ok::<_, Infallible>(copy_whole(attachment, path).await),
    )
    .await;
    if let Some(error) = copies.into_iter().find_map(Result::err) {
        discard(&final_paths).await;
        return Err(error);
    }
    Ok(final_paths)
}

async fn copy_whole(attachment: &Attachment, final_path: &str) -> laravel::Result<()> {
    let arrived = match storage::copy(&attachment.path, final_path).await {
        Ok(()) => {
            let metadata = storage::metadata(final_path).await?;
            i64::try_from(metadata.size).is_ok_and(|size| size == attachment.size)
        }
        Err(error) if error.is::<storage::NotFound>() => false,
        Err(error) => return Err(error),
    };
    if !arrived {
        invalid!(attachment_ids => format!("«{}» no terminó de subirse. Vuelve a intentarlo.", attachment.name));
    }
    Ok(())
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
