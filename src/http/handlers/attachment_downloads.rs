use laravel::prelude::*;

use crate::models::{Attachment, AttachmentPolicy, User};
use crate::support::bucket::Disposition;

pub async fn show(user: Authenticated<User>, mut attachment: Attachment) -> laravel::Result<Redirect> {
    attachment.load(Attachment::conversation).await?;
    user.authorize(AttachmentPolicy::view, &attachment).await?;

    let url = attachment
        .temporary_url(Disposition::Attachment { name: &attachment.name })
        .await?;
    Ok(Redirect::to(url))
}
