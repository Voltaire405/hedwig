use app::console::purge_stale_attachments;
use app::models::{Attachment, Message};
use laravel::model::create;
use laravel::storage;
use laravel::stream::TryStreamExt;
use laravel::testing::prelude::*;

mod support;

use support::pair;

async fn attachment(hours_old: i64, path: &str, message: Option<&Message>) -> laravel::Result<Attachment> {
    let created_at = laravel::now().minus(hours_old.hours()).timestamp();

    create!(Attachment::factory() {
        path: path,
        message_id: message.map(|message| message.id),
        created_at: created_at,
    })
    .await
}

#[laravel::test]
async fn it_deletes_old_pending_files_with_their_rows_and_objects(_app: Application) -> laravel::Result<()> {
    let disk = storage::fake("s3")?;
    let abandoned = attachment(25, "uploads/1/abandoned", None).await?;
    storage::put(&abandoned.path, "bytes").await?;

    purge_stale_attachments().await?;

    disk.assert_missing(&abandoned.path).await;
    assert!(Attachment::find(abandoned.id).await?.is_none());

    Ok(())
}

#[laravel::test]
async fn it_deletes_the_copy_a_send_cut_off_after_copying_left(_app: Application) -> laravel::Result<()> {
    storage::fake("s3")?;
    let abandoned = attachment(25, "uploads/1/abandoned", None).await?;
    storage::put(&abandoned.path, "bytes").await?;
    storage::copy(&abandoned.path, &abandoned.final_path()).await?;

    purge_stale_attachments().await?;

    let copies: Vec<String> = storage::all_files("attachments")?.try_collect().await?;
    assert!(copies.is_empty());

    Ok(())
}

#[laravel::test]
async fn it_keeps_recent_pending_files(_app: Application) -> laravel::Result<()> {
    let disk = storage::fake("s3")?;
    let recent = attachment(23, "uploads/1/recent", None).await?;
    storage::put(&recent.path, "bytes").await?;

    purge_stale_attachments().await?;

    disk.assert_exists(&recent.path).await;
    assert!(Attachment::find(recent.id).await?.is_some());

    Ok(())
}

#[laravel::test]
async fn it_keeps_files_that_belong_to_a_message(_app: Application) -> laravel::Result<()> {
    let disk = storage::fake("s3")?;
    let (ana, _, conversation) = pair().await?;
    let message = create!(Message {
        conversation_id: conversation.id,
        user_id: ana.id,
        body: "Hola"
    })
    .await?;
    let sent = attachment(48, "attachments/1/sent", Some(&message)).await?;
    storage::put(&sent.path, "bytes").await?;

    purge_stale_attachments().await?;

    disk.assert_exists(&sent.path).await;
    assert!(Attachment::find(sent.id).await?.is_some());

    Ok(())
}

#[laravel::test]
async fn it_deletes_the_row_even_when_the_object_is_already_gone(_app: Application) -> laravel::Result<()> {
    storage::fake("s3")?;
    let orphan = attachment(30, "uploads/1/never-uploaded", None).await?;

    purge_stale_attachments().await?;

    assert!(Attachment::find(orphan.id).await?.is_none());

    Ok(())
}
