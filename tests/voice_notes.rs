use app::events::MessageSent;
use app::models::{Attachment, Conversation, Kind, User};
use laravel::broadcast;
use laravel::model::create;
use laravel::storage;
use laravel::testing::prelude::*;
use serde_json::json;

mod support;

const FIFTEEN_MINUTES_MS: i64 = 15 * 60 * 1000;

async fn pair() -> laravel::Result<(User, User, Conversation)> {
    let ana = create!(User::factory() { name: "Ana Pérez", email: "ana@hedwig.test" }).await?;
    let luis = create!(User::factory() { name: "Luis Gómez", email: "luis@hedwig.test" }).await?;
    let conversation = Conversation::between(&ana, &luis).await?;

    Ok((ana, luis, conversation))
}

fn attachments_url(conversation: &Conversation) -> String {
    format!("/conversations/{}/attachments", conversation.id)
}

fn voice_note(duration_ms: serde_json::Value) -> serde_json::Value {
    json!({
        "kind": "voice_note",
        "name": "Nota de audio",
        "content_type": "audio/webm;codecs=opus",
        "size": 4,
        "duration_ms": duration_ms,
    })
}

#[laravel::test]
async fn hu_11_4_a_voice_note_of_up_to_15_minutes_gets_an_upload_url(app: Application) -> laravel::Result<()> {
    storage::fake("s3")?;
    let (ana, _, conversation) = pair().await?;

    let response = app
        .post(attachments_url(&conversation))
        .acting_as(&ana)
        .json(voice_note(json!(FIFTEEN_MINUTES_MS)))
        .await;

    response.assert_created();
    let id = response.json()["id"].as_i64().expect("the signed Nota de audio's id");
    let signed = Attachment::find_or_fail(id).await?;
    assert_eq!(signed.kind, Kind::VoiceNote);
    assert_eq!(signed.duration_ms, Some(FIFTEEN_MINUTES_MS as i32));
    assert_eq!(signed.content_type, "audio/webm;codecs=opus");
    Ok(())
}

#[laravel::test]
async fn hu_11_4_a_voice_note_longer_than_15_minutes_is_rejected(app: Application) -> laravel::Result<()> {
    storage::fake("s3")?;
    let (ana, _, conversation) = pair().await?;

    app.post(attachments_url(&conversation))
        .acting_as(&ana)
        .json(voice_note(json!(FIFTEEN_MINUTES_MS + 1)))
        .await
        .assert_invalid(&["duration_ms"]);

    assert_eq!(Attachment::query().count().await?, 0);
    Ok(())
}

#[laravel::test]
async fn hu_11_4_a_voice_note_needs_its_duration(app: Application) -> laravel::Result<()> {
    storage::fake("s3")?;
    let (ana, _, conversation) = pair().await?;

    for duration in [json!(null), json!(0)] {
        app.post(attachments_url(&conversation))
            .acting_as(&ana)
            .json(voice_note(duration))
            .await
            .assert_invalid(&["duration_ms"]);
    }

    assert_eq!(Attachment::query().count().await?, 0);
    Ok(())
}

fn messages_url(conversation: &Conversation) -> String {
    format!("/conversations/{}/messages", conversation.id)
}

// The browser PUTs the recording straight to the bucket; here it goes to the fake disk at the signed key.
async fn recorded(app: &Application, user: &User, conversation: &Conversation, duration_ms: i64) -> i64 {
    let response = app
        .post(attachments_url(conversation))
        .acting_as(user)
        .json(voice_note(json!(duration_ms)))
        .await;
    response.assert_created();
    let attachment = Attachment::find_or_fail(response.json()["id"].as_i64().expect("the id"))
        .await
        .expect("the pending Nota de audio");
    storage::put(&attachment.path, "OggS").await.expect("the upload");

    attachment.id
}

async fn uploaded_file(app: &Application, user: &User, conversation: &Conversation) -> i64 {
    let response = app
        .post(attachments_url(conversation))
        .acting_as(user)
        .json(json!({ "kind": "file", "name": "informe.pdf", "content_type": "application/pdf", "size": 8 }))
        .await;
    response.assert_created();
    let attachment = Attachment::find_or_fail(response.json()["id"].as_i64().expect("the id"))
        .await
        .expect("the pending Archivo");
    storage::put(&attachment.path, "%PDF-1.7").await.expect("the upload");

    attachment.id
}

fn message(body: &str, ids: &[i64]) -> serde_json::Value {
    json!({ "body": body, "attachment_ids": ids, "client_id": laravel::str::uuid().to_string() })
}

#[laravel::test]
async fn hu_11_6_a_sent_voice_note_appears_in_the_conversation_with_its_duration(
    app: Application,
) -> laravel::Result<()> {
    storage::fake("s3")?;
    let (ana, luis, conversation) = pair().await?;
    let note = recorded(&app, &ana, &conversation, 42_000).await;

    app.post(messages_url(&conversation))
        .acting_as(&ana)
        .json(message("", &[note]))
        .await
        .assert_redirect_to(format!("/conversations/{}", conversation.id));

    app.get(format!("/conversations/{}", conversation.id))
        .acting_as(&luis)
        .await
        .assert_inertia()
        .has_count("messages", 1)
        .first("messages", |message| {
            message
                .equals("body", serde_json::Value::Null)
                .has_count("attachments", 1)
                .equals("attachments.0.kind", "voice_note")
                .equals("attachments.0.duration_ms", 42_000)
                .equals("attachments.0.content_type", "audio/webm;codecs=opus")
                .equals("attachments.0.url", format!("/attachments/{note}"))
                .etc()
        });
    Ok(())
}

#[laravel::test]
async fn hu_11_5_a_voice_note_with_text_is_rejected(app: Application) -> laravel::Result<()> {
    storage::fake("s3")?;
    let (ana, _, conversation) = pair().await?;
    let note = recorded(&app, &ana, &conversation, 42_000).await;

    app.post(messages_url(&conversation))
        .acting_as(&ana)
        .json(message("Escúchala", &[note]))
        .await
        .assert_invalid(&["attachment_ids"]);

    assert_eq!(app::models::Message::query().count().await?, 0);
    assert_eq!(Attachment::find_or_fail(note).await?.message_id, None);
    Ok(())
}

#[laravel::test]
async fn hu_11_5_a_voice_note_with_files_is_rejected(app: Application) -> laravel::Result<()> {
    storage::fake("s3")?;
    let (ana, _, conversation) = pair().await?;
    let note = recorded(&app, &ana, &conversation, 42_000).await;
    let informe = uploaded_file(&app, &ana, &conversation).await;
    let another_note = recorded(&app, &ana, &conversation, 3_000).await;

    for ids in [[informe, note], [note, another_note]] {
        app.post(messages_url(&conversation))
            .acting_as(&ana)
            .json(message("", &ids))
            .await
            .assert_invalid(&["attachment_ids"]);
    }

    assert_eq!(app::models::Message::query().count().await?, 0);
    Ok(())
}

#[laravel::test]
async fn hu_11_6_a_voice_note_can_be_a_reply(app: Application) -> laravel::Result<()> {
    storage::fake("s3")?;
    let (ana, luis, conversation) = pair().await?;
    let topic = create!(app::models::Message {
        conversation_id: conversation.id,
        user_id: luis.id,
        body: "¿Me lo explicas?",
    })
    .await?;
    let note = recorded(&app, &ana, &conversation, 42_000).await;

    app.post(format!(
        "/conversations/{}/messages/{}/replies",
        conversation.id, topic.id
    ))
    .acting_as(&ana)
    .json(message("", &[note]))
    .await
    .assert_redirect();

    let sent = Attachment::find_or_fail(note).await?;
    let reply = app::models::Message::find_or_fail(sent.message_id.expect("sent")).await?;
    assert_eq!(reply.parent_id, Some(topic.id));
    Ok(())
}

async fn send_voice_note(app: &Application, sender: &User, conversation: &Conversation, duration_ms: i64) {
    let note = recorded(app, sender, conversation, duration_ms).await;
    app.post(messages_url(conversation))
        .acting_as(sender)
        .json(message("", &[note]))
        .await
        .assert_redirect();
}

#[laravel::test]
async fn hu_05_15_a_last_voice_note_shows_its_duration_in_the_list(app: Application) -> laravel::Result<()> {
    storage::fake("s3")?;
    let (ana, luis, conversation) = pair().await?;
    send_voice_note(&app, &luis, &conversation, 42_000).await;

    app.get("/conversations")
        .acting_as(&ana)
        .await
        .assert_inertia()
        .equals("conversations.0.last_message.body", "Nota de audio (0:42)");
    Ok(())
}

#[laravel::test]
async fn hu_05_15_the_duration_is_written_in_minutes_and_seconds(app: Application) -> laravel::Result<()> {
    storage::fake("s3")?;
    let (ana, luis, conversation) = pair().await?;
    send_voice_note(&app, &luis, &conversation, FIFTEEN_MINUTES_MS).await;

    app.get("/conversations")
        .acting_as(&ana)
        .await
        .assert_inertia()
        .equals("conversations.0.last_message.body", "Nota de audio (15:00)");
    Ok(())
}

#[laravel::test]
async fn hu_09_9_a_voice_note_notice_shows_the_list_excerpt(app: Application) -> laravel::Result<()> {
    storage::fake("s3")?;
    let broadcasts = broadcast::fake();
    let (_, luis, conversation) = pair().await?;

    send_voice_note(&app, &luis, &conversation, 65_400).await;

    broadcasts.assert_broadcasted_where::<MessageSent>(|event| event.payload["excerpt"] == "Nota de audio (1:05)");
    Ok(())
}

// Sent on 2026-12-03 at 09:08 UTC.
async fn download_address_of_a_voice_note(app: &Application, query: &str) -> laravel::Result<String> {
    storage::fake("s3")?;
    let (ana, luis, conversation) = pair().await?;
    app.travel_to("2026-12-03T09:05:00Z".parse::<laravel::time::Timestamp>()?);
    let note = recorded(app, &luis, &conversation, 42_000).await;
    app.travel(3.minutes());
    app.post(messages_url(&conversation))
        .acting_as(&luis)
        .json(message("", &[note]))
        .await
        .assert_redirect();

    let response = app
        .get(format!("/attachments/{note}/download{query}"))
        .acting_as(&ana)
        .await;

    response.assert_redirect();
    Ok(response.header("location").expect("the direct address").to_owned())
}

#[laravel::test]
async fn hu_12_7_a_voice_note_downloads_named_after_when_it_was_sent(app: Application) -> laravel::Result<()> {
    let address = download_address_of_a_voice_note(&app, "").await?;

    assert!(address.contains("response-content-disposition=attachment"), "{address}");
    // filename*=UTF-8''Nota%20de%20audio%202026-12-03%2009.08.webm, encoded once more as a query value.
    assert!(
        address.contains("UTF-8%27%27Nota%2520de%2520audio%25202026-12-03%252009.08.webm"),
        "{address}"
    );
    Ok(())
}

#[laravel::test]
async fn hu_12_7_a_voice_note_downloads_in_the_time_zone_of_whoever_downloads_it(
    app: Application,
) -> laravel::Result<()> {
    let address = download_address_of_a_voice_note(&app, "?tz=Asia/Kolkata").await?;

    assert!(
        address.contains("UTF-8%27%27Nota%2520de%2520audio%25202026-12-03%252014.38.webm"),
        "{address}"
    );
    Ok(())
}

#[laravel::test]
async fn hu_12_7_a_voice_note_downloads_in_utc_when_the_time_zone_is_not_valid(
    app: Application,
) -> laravel::Result<()> {
    let address = download_address_of_a_voice_note(&app, "?tz=Mars/Olympus_Mons").await?;

    assert!(
        address.contains("UTF-8%27%27Nota%2520de%2520audio%25202026-12-03%252009.08.webm"),
        "{address}"
    );
    Ok(())
}
