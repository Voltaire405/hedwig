use laravel::db::{self, col};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::storage;
use laravel::str::Uuid;
use laravel::time::Timestamp;
use laravel::validation::invalid;
use serde::Serialize;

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
            .with((
                Message::user,
                Message::attachments.query(|attachments| attachments.order_by(Attachment::position)),
            ))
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
            .with((
                Message::user,
                Message::attachments.query(|attachments| attachments.order_by(Attachment::position)),
            ))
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
    let (attachments, copies) = db::transaction(async |_| {
        // Locking first makes a simultaneous retry wait here and then find the Mensaje already stored.
        let mut attachments = Attachment::query()
            .filter(Attachment::id.is_in(&input.attachment_ids))
            .lock_for_update()
            .get()
            .await?;
        if let Some(delivered) = find_delivered(user, input.client_id).await? {
            return Ok((attachments_of(&delivered).await?, Vec::new()));
        }
        attachments.sort_by_key(|attachment| input.attachment_ids.iter().position(|id| *id == attachment.id));
        check_sendable(&attachments, &input.attachment_ids, user, conversation)?;
        check_voice_note_goes_alone(&attachments, input.body.as_deref())?;

        // Boxed because inlined, these futures grow the request's stack past the 2 MB of a test thread.
        let copies = Box::pin(copy_to_final_keys(&attachments)).await?;
        let stored = Box::pin(store_message(
            user,
            conversation,
            parent,
            &input,
            &mut attachments,
            &copies,
        ))
        .await;
        if !matches!(stored, Ok(true)) {
            discard(copies.iter().map(|copy| &copy.final_path)).await;
        }
        if stored? {
            return Ok((attachments, copies));
        }
        match find_delivered(user, input.client_id).await? {
            Some(delivered) => Ok((attachments_of(&delivered).await?, Vec::new())),
            None => Ok((Vec::new(), Vec::new())),
        }
    })
    .await?;

    discard(copies.iter().map(|copy| &copy.pending_path)).await;

    // A retry of a Mensaje already stored broadcasts again, because the first broadcast may be what
    // failed. The participants' reload shows it once, but one out of view can get its notice twice.
    let thread = match parent {
        Some(parent) => ThreadActivity::of(parent).await?,
        None => None,
    };
    MessageSent::new(conversation, user, input.body.as_deref(), &attachments, thread)
        .dispatch()
        .await
}

// False when a retry that lost the race to the unique index found the Mensaje already stored.
// `attachments` must come ordered as the sender listed them, each with its copy at the same index.
async fn store_message(
    user: &User,
    conversation: &Conversation,
    parent: Option<&Message>,
    input: &StoreMessage,
    attachments: &mut [Attachment],
    copies: &[Copy],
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
    for (position, (attachment, copy)) in attachments.iter_mut().zip(copies).enumerate() {
        update!(attachment {
            message_id: Some(message.id),
            position: Some(position as i32),
            path: copy.final_path.clone(),
        })
        .await?;
    }
    Ok(true)
}

async fn find_delivered(user: &User, client_id: Uuid) -> laravel::Result<Option<Message>> {
    Message::query()
        .filter(Message::user_id.eq(user.id) & Message::client_id.eq(client_id))
        .first()
        .await
}

// A retry names its Archivos again, but only those the stored Mensaje carries are safe to show.
async fn attachments_of(message: &Message) -> laravel::Result<Vec<Attachment>> {
    Attachment::query()
        .filter(Attachment::message_id.eq(message.id))
        .order_by(Attachment::position)
        .get()
        .await
}

// Only the sender's own pending Archivos of this Conversación can go out.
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

struct Copy {
    pending_path: String,
    final_path: String,
}

// Only copies, and the pending object stays until the Mensaje is stored: a failure anywhere
// before that leaves every Archivo pending and intact, so the sender's retry finds them as they
// were. A move here would leave the object at a key no row records once the transaction rolls back.
// The copy must also arrive whole, so the other participant never receives a Mensaje with a missing Archivo.
async fn copy_to_final_keys(attachments: &[Attachment]) -> laravel::Result<Vec<Copy>> {
    let mut copies: Vec<Copy> = Vec::with_capacity(attachments.len());
    for attachment in attachments {
        copies.push(Copy {
            pending_path: attachment.path.clone(),
            final_path: attachment.new_final_path(),
        });
        let copy = copies.last().expect("the copy just pushed");
        if let Err(error) = copy_whole(attachment, copy).await {
            discard(copies.iter().map(|copy| &copy.final_path)).await;
            return Err(error);
        }
    }
    Ok(copies)
}

async fn copy_whole(attachment: &Attachment, copy: &Copy) -> laravel::Result<()> {
    let arrived = match storage::copy(&copy.pending_path, &copy.final_path).await {
        Ok(()) => {
            let metadata = storage::metadata(&copy.final_path).await?;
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
async fn discard(paths: impl Iterator<Item = &String>) {
    for path in paths {
        if let Err(error) = storage::delete(path).await {
            tracing::warn!(%path, %error, "couldn't delete a leftover object");
        }
    }
}
