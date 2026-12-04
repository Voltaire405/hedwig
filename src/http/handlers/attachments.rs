use laravel::http::Created;
use laravel::model::create;
use laravel::prelude::*;
use laravel::storage;
use serde::Serialize;

use crate::models::{Attachment, AttachmentPolicy, Conversation, ConversationPolicy, Kind, User};
use crate::support::bucket::Disposition;

const UPLOAD_WINDOW_MINUTES: i64 = 30;

#[laravel::input]
#[validate(authorize(ConversationPolicy::view, route("conversation")))]
pub struct StoreAttachment {
    #[validate(required, label = "clase")]
    kind: Kind,
    #[validate(required, max_length(255), label = "nombre")]
    name: String,
    #[validate(required, max_length(255), label = "tipo")]
    content_type: String,
    #[validate(
        required,
        min_value(1).message("El Archivo está vacío."),
        max_value(1_073_741_824).message("Un Archivo pesa como máximo 1 GB."),
        label = "tamaño",
    )]
    size: i64,
    #[validate(
        required_if(kind, "voice_note").message("Falta la duración de la Nota de audio."),
        prohibited_unless(kind, "voice_note"),
        min_value(1).message("La Nota de audio está vacía."),
        max_value(900_000).message("Una Nota de audio dura como máximo 15 minutos."),
        label = "duración",
    )]
    duration_ms: Option<i32>,
}

#[derive(Serialize)]
pub struct SignedUpload {
    id: i64,
    url: String,
    method: String,
    headers: serde_json::Map<String, serde_json::Value>,
}

pub async fn store(
    user: Authenticated<User>,
    conversation: Conversation,
    Valid(input): Valid<StoreAttachment>,
) -> laravel::Result<Created<SignedUpload>> {
    let attachment = create!(Attachment {
        conversation_id: conversation.id,
        user_id: user.id,
        kind: input.kind,
        path: Attachment::new_pending_path(&conversation),
        name: input.name,
        content_type: input.content_type,
        size: input.size,
        duration_ms: input.duration_ms,
    })
    .await?;
    // The URL only has to be valid when the PUT starts, which leaves time to queue a 1 GB upload.
    let upload = storage::temporary_upload_url(&attachment.path, UPLOAD_WINDOW_MINUTES.minutes()).await?;

    Ok(Created(SignedUpload {
        id: attachment.id,
        url: upload.url,
        method: upload.method.to_string(),
        headers: upload
            .headers
            .iter()
            .filter_map(|(name, value)| Some((name.to_string(), value.to_str().ok()?.into())))
            .collect(),
    }))
}

pub async fn show(user: Authenticated<User>, mut attachment: Attachment) -> laravel::Result<Redirect> {
    attachment.load(Attachment::conversation).await?;
    user.authorize(AttachmentPolicy::view, &attachment).await?;

    Ok(Redirect::to(attachment.temporary_url(Disposition::Inline).await?))
}
