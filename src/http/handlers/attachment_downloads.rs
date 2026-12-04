use laravel::prelude::*;

use crate::models::{Attachment, AttachmentPolicy, User};
use crate::support::bucket::Disposition;

#[laravel::query]
pub struct DownloadZone {
    tz: Option<String>,
}

pub async fn show(
    user: Authenticated<User>,
    mut attachment: Attachment,
    Query(zone): Query<DownloadZone>,
) -> laravel::Result<Redirect> {
    attachment.load(Attachment::conversation).await?;
    user.authorize(AttachmentPolicy::view, &attachment).await?;
    attachment.load(Attachment::message).await?;

    let name = attachment.download_name(zone.tz.as_deref());
    let url = attachment
        .temporary_url(Disposition::Attachment { name: &name })
        .await?;
    Ok(Redirect::to(url))
}
