use laravel::db;
use laravel::prelude::*;
use laravel::storage;

use crate::models::Attachment;

// Outlasts the retry of a Mensaje that failed to send (HU-02 (6)).
const RETRY_WINDOW_HOURS: i64 = 24;

pub async fn purge_stale_attachments() -> laravel::Result<()> {
    let cutoff = laravel::now().minus(RETRY_WINDOW_HOURS.hours()).timestamp();
    let stale = Attachment::query()
        .filter(Attachment::message_id.is_null() & Attachment::created_at.lt(cutoff))
        .get()
        .await?;

    for attachment in stale {
        purge(attachment.id).await?;
    }

    Ok(())
}

// The lock makes a send that claims the Archivo right now win: the row is then no longer pending
// and is skipped. Otherwise the copy a cut off send may have left goes too, and once the row is gone
// no send can store the Archivo. The row stays if the bucket fails, so the next run retries it.
async fn purge(id: i64) -> laravel::Result<()> {
    db::transaction(async |_| {
        let pending = Attachment::query()
            .filter(Attachment::id.eq(id) & Attachment::message_id.is_null())
            .lock_for_update()
            .first()
            .await?;
        if let Some(attachment) = pending {
            storage::delete(&attachment.path).await?;
            storage::delete(&attachment.final_path()).await?;
            attachment.delete().await?;
        }

        Ok(())
    })
    .await
}
