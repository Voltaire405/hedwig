use app::models::{Attachment, Conversation, Message, User};
use laravel::model::create;
use laravel::storage;
use laravel::stream::TryStreamExt;
use laravel::testing::TestResponse;
use laravel::testing::prelude::*;
use serde_json::json;

mod support;

use support::{attachments_url, message_with, messages_url, pair, pdf, sign, upload};

const GIGABYTE: i64 = 1024 * 1024 * 1024;

#[laravel::test]
async fn a_participant_gets_an_upload_url_for_a_file(app: Application) -> laravel::Result<()> {
    storage::fake("s3")?;
    let (ana, _, conversation) = pair().await?;

    let response = app
        .post(attachments_url(&conversation))
        .acting_as(&ana)
        .json(json!({ "kind": "file", "name": "informe.pdf", "content_type": "application/pdf", "size": 2048 }))
        .await;

    response.assert_created();
    let body = response.json();
    assert!(body["id"].as_i64().is_some());
    assert_eq!(body["method"], "PUT");
    assert!(body["url"].as_str().is_some_and(|url| !url.is_empty()));
    assert!(body["headers"].is_object());
    Ok(())
}

async fn sign_attempt(app: &Application, user: &User, conversation: &Conversation, size: i64) -> TestResponse {
    app.post(attachments_url(conversation))
        .acting_as(user)
        .json(json!({ "kind": "file", "name": "informe.pdf", "content_type": "application/pdf", "size": size }))
        .await
}

#[laravel::test]
async fn hu_10_11_an_empty_file_gets_no_upload_url(app: Application) -> laravel::Result<()> {
    storage::fake("s3")?;
    let (ana, _, conversation) = pair().await?;

    sign_attempt(&app, &ana, &conversation, 0)
        .await
        .assert_invalid(&["size"])
        .assert_invalid_messages(&[("size", "El Archivo está vacío.")]);

    assert_eq!(Attachment::query().count().await?, 0);
    Ok(())
}

#[laravel::test]
async fn hu_10_8_a_file_over_1_gb_gets_no_upload_url(app: Application) -> laravel::Result<()> {
    storage::fake("s3")?;
    let (ana, _, conversation) = pair().await?;

    sign_attempt(&app, &ana, &conversation, GIGABYTE + 1)
        .await
        .assert_invalid(&["size"])
        .assert_invalid_messages(&[("size", "Un Archivo pesa como máximo 1 GB.")]);

    assert_eq!(Attachment::query().count().await?, 0);
    Ok(())
}

#[laravel::test]
async fn hu_10_8_a_file_of_exactly_1_gb_gets_an_upload_url(app: Application) -> laravel::Result<()> {
    storage::fake("s3")?;
    let (ana, _, conversation) = pair().await?;

    sign_attempt(&app, &ana, &conversation, GIGABYTE).await.assert_created();

    Ok(())
}

#[laravel::test]
async fn hu_12_8_only_participants_get_an_upload_url(app: Application) -> laravel::Result<()> {
    storage::fake("s3")?;
    let (_, _, conversation) = pair().await?;
    let admin = support::admin().await?;

    app.post(attachments_url(&conversation))
        .acting_as(&admin)
        .json(json!({ "kind": "file", "name": "informe.pdf", "content_type": "application/pdf", "size": 2048 }))
        .await
        .assert_not_found();

    Ok(())
}

#[laravel::test]
async fn hu_02_2_a_message_can_carry_files_without_text(app: Application) -> laravel::Result<()> {
    storage::fake("s3")?;
    let (ana, luis, conversation) = pair().await?;
    let informe = upload(&app, &ana, &conversation, "informe.pdf", "%PDF-1.7").await;
    let anexo = upload(&app, &ana, &conversation, "anexo final.xlsx", "PK").await;

    app.post(messages_url(&conversation))
        .acting_as(&ana)
        .json(message_with("", &[anexo, informe]))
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
                .has_count("attachments", 2)
                .equals("attachments.0.name", "anexo final.xlsx")
                .equals("attachments.0.size", 2)
                .equals("attachments.0.content_type", "application/pdf")
                .equals("attachments.0.kind", "file")
                .equals("attachments.0.url", format!("/attachments/{anexo}"))
                .equals("attachments.0.download_url", format!("/attachments/{anexo}/download"))
                .equals("attachments.1.name", "informe.pdf")
                .etc()
        });

    Ok(())
}

#[laravel::test]
async fn hu_10_5_a_file_that_never_arrived_is_not_sent(app: Application) -> laravel::Result<()> {
    storage::fake("s3")?;
    let (ana, _, conversation) = pair().await?;
    let missing = sign(&app, &ana, &conversation, pdf("informe.pdf", 8)).await;

    app.post(messages_url(&conversation))
        .acting_as(&ana)
        .json(message_with("", &[missing.id]))
        .await
        .assert_invalid(&["attachment_ids.0"]);

    assert_eq!(Message::query().count().await?, 0);
    assert_eq!(Attachment::find_or_fail(missing.id).await?.message_id, None);
    Ok(())
}

#[laravel::test]
async fn hu_10_5_a_file_that_arrived_incomplete_is_not_sent(app: Application) -> laravel::Result<()> {
    storage::fake("s3")?;
    let (ana, _, conversation) = pair().await?;
    let whole = upload(&app, &ana, &conversation, "anexo.pdf", "%PDF-1.7").await;
    let cut = sign(&app, &ana, &conversation, pdf("informe.pdf", 8)).await;
    storage::put(&cut.path, "%PDF").await?;

    app.post(messages_url(&conversation))
        .acting_as(&ana)
        .json(json!({ "body": "Te mando los dos", "attachment_ids": [whole, cut.id], "client_id": laravel::str::uuid().to_string() }))
        .await
        .assert_invalid(&["attachment_ids.1"])
        .assert_valid(&["attachment_ids.0"]);

    assert_eq!(Message::query().count().await?, 0);
    assert_eq!(Attachment::find_or_fail(whole).await?.message_id, None);
    Ok(())
}

#[laravel::test]
async fn hu_10_10_someone_elses_file_cannot_be_sent(app: Application) -> laravel::Result<()> {
    storage::fake("s3")?;
    let (ana, luis, conversation) = pair().await?;
    let lucia = create!(User::factory() { name: "Lucía Díaz" }).await?;
    let other_conversation = Conversation::between(&ana, &lucia).await?;
    let luis_file = upload(&app, &luis, &conversation, "de-luis.pdf", "%PDF").await;
    let elsewhere = upload(&app, &ana, &other_conversation, "de-otra.pdf", "%PDF").await;
    let sent = upload(&app, &ana, &conversation, "enviado.pdf", "%PDF").await;
    app.post(messages_url(&conversation))
        .acting_as(&ana)
        .json(message_with("", &[sent]))
        .await
        .assert_redirect();

    let stranger = Attachment::factory().create().await?;
    let luis_pending = create!(Attachment::factory() { conversation_id: conversation.id, user_id: luis.id }).await?;

    for ids in [
        [luis_file],
        [elsewhere],
        [sent],
        [i64::MAX],
        [stranger.id],
        [luis_pending.id],
    ] {
        app.post(messages_url(&conversation))
            .acting_as(&ana)
            .json(message_with("", &ids))
            .await
            .assert_invalid(&["attachment_ids.0"]);
    }

    assert_eq!(Message::query().count().await?, 1);
    Ok(())
}

#[laravel::test]
async fn hu_10_7_a_message_carries_at_most_10_files(app: Application) -> laravel::Result<()> {
    storage::fake("s3")?;
    let (ana, _, conversation) = pair().await?;
    let mut ids = Vec::new();
    for number in 1..=11 {
        ids.push(upload(&app, &ana, &conversation, &format!("{number}.pdf"), "%PDF").await);
    }

    app.post(messages_url(&conversation))
        .acting_as(&ana)
        .json(message_with("", &ids))
        .await
        .assert_invalid(&["attachment_ids"])
        .assert_invalid_messages(&[("attachment_ids", "Un Mensaje lleva como máximo 10 Archivos.")]);
    assert_eq!(Message::query().count().await?, 0);

    app.post(messages_url(&conversation))
        .acting_as(&ana)
        .json(message_with("", &ids[..10]))
        .await
        .assert_redirect_to(format!("/conversations/{}", conversation.id));
    assert_eq!(Message::query().count().await?, 1);
    Ok(())
}

#[laravel::test]
async fn hu_10_7_a_reply_carries_at_most_10_files(app: Application) -> laravel::Result<()> {
    storage::fake("s3")?;
    let (ana, luis, conversation) = pair().await?;
    let parent = create!(Message {
        conversation_id: conversation.id,
        user_id: ana.id,
        body: "Mira esto"
    })
    .await?;
    let mut ids = Vec::new();
    for number in 1..=11 {
        ids.push(upload(&app, &luis, &conversation, &format!("{number}.pdf"), "%PDF").await);
    }

    app.post(format!(
        "/conversations/{}/messages/{}/replies",
        conversation.id, parent.id
    ))
    .acting_as(&luis)
    .json(message_with("", &ids))
    .await
    .assert_invalid(&["attachment_ids"]);

    assert_eq!(Message::query().count().await?, 1);
    Ok(())
}

#[laravel::test]
async fn hu_02_7_retrying_a_message_with_files_does_not_duplicate_it(app: Application) -> laravel::Result<()> {
    storage::fake("s3")?;
    let (ana, _, conversation) = pair().await?;
    let informe = upload(&app, &ana, &conversation, "informe.pdf", "%PDF-1.7").await;
    let message = message_with("", &[informe]);

    for _ in 0..2 {
        app.post(messages_url(&conversation))
            .acting_as(&ana)
            .json(message.clone())
            .await
            .assert_redirect_to(format!("/conversations/{}", conversation.id));
    }

    assert_eq!(Message::query().count().await?, 1);
    Ok(())
}

#[laravel::test]
async fn hu_10_10_a_sent_file_moves_to_a_key_the_upload_url_never_covered(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("s3")?;
    let (ana, _, conversation) = pair().await?;
    let pending = sign(&app, &ana, &conversation, pdf("informe.pdf", 8)).await;
    storage::put(&pending.path, "%PDF-1.7").await?;
    assert!(pending.path.starts_with(&format!("uploads/{}/", conversation.id)));

    app.post(messages_url(&conversation))
        .acting_as(&ana)
        .json(message_with("", &[pending.id]))
        .await
        .assert_redirect();

    let sent = Attachment::find_or_fail(pending.id).await?;
    assert!(sent.path.starts_with(&format!("attachments/{}/", conversation.id)));
    assert_ne!(sent.path.rsplit('/').next(), pending.path.rsplit('/').next());
    disk.assert_contents(&sent.path, "%PDF-1.7").await;
    disk.assert_missing(&pending.path).await;
    Ok(())
}

#[laravel::test]
async fn hu_10_10_replacing_the_upload_after_sending_leaves_the_sent_file_alone(
    app: Application,
) -> laravel::Result<()> {
    let disk = storage::fake("s3")?;
    let (ana, _, conversation) = pair().await?;
    let pending = sign(&app, &ana, &conversation, pdf("informe.pdf", 8)).await;
    storage::put(&pending.path, "%PDF-1.7").await?;
    let message = message_with("", &[pending.id]);
    app.post(messages_url(&conversation))
        .acting_as(&ana)
        .json(message.clone())
        .await
        .assert_redirect();
    let sent_path = Attachment::find_or_fail(pending.id).await?.path;

    storage::put(&pending.path, "EVIL-BYTES!").await?;
    app.post(messages_url(&conversation))
        .acting_as(&ana)
        .json(message)
        .await
        .assert_redirect();

    assert_eq!(Attachment::find_or_fail(pending.id).await?.path, sent_path);
    disk.assert_contents(&sent_path, "%PDF-1.7").await;
    disk.assert_contents(&pending.path, "EVIL-BYTES!").await;
    assert_eq!(Message::query().count().await?, 1);
    Ok(())
}

#[laravel::test]
async fn hu_10_5_a_failed_send_leaves_every_file_pending_so_a_retry_still_works(
    app: Application,
) -> laravel::Result<()> {
    let disk = storage::fake("s3")?;
    let (ana, _, conversation) = pair().await?;
    let whole = sign(&app, &ana, &conversation, pdf("anexo.pdf", 8)).await;
    storage::put(&whole.path, "%PDF-1.7").await?;
    let cut = sign(&app, &ana, &conversation, pdf("informe.pdf", 8)).await;
    storage::put(&cut.path, "%PDF").await?;
    let message = json!({
        "body": "Te mando los dos",
        "attachment_ids": [whole.id, cut.id],
        "client_id": laravel::str::uuid().to_string(),
    });

    app.post(messages_url(&conversation))
        .acting_as(&ana)
        .json(message.clone())
        .await
        .assert_invalid(&["attachment_ids.1"])
        .assert_valid(&["attachment_ids.0"]);

    assert_eq!(Attachment::find_or_fail(whole.id).await?.path, whole.path);
    disk.assert_exists(&whole.path).await;
    let finals: Vec<String> = storage::all_files("attachments")?.try_collect().await?;
    assert!(finals.is_empty());

    storage::put(&cut.path, "%PDF-1.7").await?;
    app.post(messages_url(&conversation))
        .acting_as(&ana)
        .json(message)
        .await
        .assert_redirect();

    for pending in [&whole, &cut] {
        let sent = Attachment::find_or_fail(pending.id).await?;
        assert!(sent.path.starts_with("attachments/"));
        disk.assert_exists(&sent.path).await;
        disk.assert_missing(&pending.path).await;
    }
    Ok(())
}

#[laravel::test]
async fn hu_06_5_a_reply_can_carry_files(app: Application) -> laravel::Result<()> {
    storage::fake("s3")?;
    let (ana, luis, conversation) = pair().await?;
    let parent = create!(Message {
        conversation_id: conversation.id,
        user_id: ana.id,
        body: "¿Me pasas el informe?"
    })
    .await?;
    let informe = upload(&app, &luis, &conversation, "informe.pdf", "%PDF-1.7").await;

    app.post(format!(
        "/conversations/{}/messages/{}/replies",
        conversation.id, parent.id
    ))
    .acting_as(&luis)
    .json(message_with("", &[informe]))
    .await
    .assert_redirect();

    app.get(format!("/conversations/{}?thread={}", conversation.id, parent.id))
        .acting_as(&ana)
        .await
        .assert_inertia()
        .has_count("thread.replies", 1)
        .equals("thread.replies.0.attachments.0.name", "informe.pdf");

    Ok(())
}

async fn sent_file(app: &Application, sender: &User, conversation: &Conversation, name: &str) -> i64 {
    let id = upload(app, sender, conversation, name, "%PDF-1.7").await;
    app.post(messages_url(conversation))
        .acting_as(sender)
        .json(message_with("", &[id]))
        .await
        .assert_redirect();

    id
}

fn location(response: &laravel::testing::TestResponse) -> String {
    response.assert_redirect();
    response.header("location").expect("a redirect's location").to_owned()
}

#[laravel::test]
async fn hu_12_8_a_participant_opens_a_file_through_a_60_minute_direct_address(
    app: Application,
) -> laravel::Result<()> {
    storage::fake("s3")?;
    let (ana, luis, conversation) = pair().await?;
    let informe = sent_file(&app, &ana, &conversation, "informe.pdf").await;

    let address = location(&app.get(format!("/attachments/{informe}")).acting_as(&luis).await);

    assert!(
        address.starts_with("https://hedwig-test.r2.hedwig.invalid/attachments/"),
        "{address}"
    );
    assert!(address.contains("X-Amz-Expires=3600"), "{address}");
    assert!(address.contains("response-content-disposition=inline"), "{address}");
    assert!(address.contains("response-content-type=application%2Fpdf"), "{address}");
    Ok(())
}

#[laravel::test]
async fn hu_12_7_a_file_downloads_with_its_original_name(app: Application) -> laravel::Result<()> {
    storage::fake("s3")?;
    let (ana, luis, conversation) = pair().await?;
    let informe = sent_file(&app, &ana, &conversation, "Informe «final» 2026.pdf").await;

    let address = location(
        &app.get(format!("/attachments/{informe}/download"))
            .acting_as(&luis)
            .await,
    );

    assert!(address.contains("X-Amz-Expires=3600"), "{address}");
    assert!(address.contains("response-content-disposition=attachment"), "{address}");
    // filename*=UTF-8''Informe%20%C2%ABfinal%C2%BB%202026.pdf, encoded once more as a query value.
    assert!(
        address.contains("UTF-8%27%27Informe%2520%25C2%25ABfinal%25C2%25BB%25202026.pdf"),
        "{address}"
    );
    Ok(())
}

#[laravel::test]
async fn hu_12_8_others_cannot_open_or_download_a_file(app: Application) -> laravel::Result<()> {
    storage::fake("s3")?;
    let (ana, _, conversation) = pair().await?;
    let admin = support::admin().await?;
    let informe = sent_file(&app, &ana, &conversation, "informe.pdf").await;

    for url in [
        format!("/attachments/{informe}"),
        format!("/attachments/{informe}/download"),
    ] {
        app.get(&url).acting_as(&admin).await.assert_not_found();
        app.get(&url).await.assert_redirect_to("/login");
    }
    app.get(format!("/attachments/{}", i64::MAX))
        .acting_as(&ana)
        .await
        .assert_not_found();

    Ok(())
}

#[laravel::test]
async fn hu_12_8_a_pending_file_is_only_for_whoever_uploaded_it(app: Application) -> laravel::Result<()> {
    storage::fake("s3")?;
    let (ana, luis, conversation) = pair().await?;
    let pending = upload(&app, &ana, &conversation, "borrador.pdf", "%PDF").await;

    app.get(format!("/attachments/{pending}"))
        .acting_as(&ana)
        .await
        .assert_redirect();
    app.get(format!("/attachments/{pending}"))
        .acting_as(&luis)
        .await
        .assert_not_found();
    app.get(format!("/attachments/{pending}/download"))
        .acting_as(&luis)
        .await
        .assert_not_found();

    Ok(())
}

#[laravel::test]
async fn hu_10_9_a_file_of_any_type_goes_with_its_text(app: Application) -> laravel::Result<()> {
    storage::fake("s3")?;
    let (ana, luis, conversation) = pair().await?;
    let signed = app
        .post(attachments_url(&conversation))
        .acting_as(&ana)
        .json(
            json!({ "kind": "file", "name": "instalador.exe", "content_type": "application/x-msdownload", "size": 2 }),
        )
        .await;
    signed.assert_created();
    let id = signed.json()["id"].as_i64().expect("the signed Archivo's id");
    storage::put(&Attachment::find_or_fail(id).await?.path, "MZ").await?;

    app.post(messages_url(&conversation))
        .acting_as(&ana)
        .json(json!({ "body": "El instalador", "attachment_ids": [id], "client_id": laravel::str::uuid().to_string() }))
        .await
        .assert_redirect_to(format!("/conversations/{}", conversation.id));

    app.get(format!("/conversations/{}", conversation.id))
        .acting_as(&luis)
        .await
        .assert_inertia()
        .equals("messages.0.body", "El instalador")
        .equals("messages.0.attachments.0.name", "instalador.exe")
        .equals("messages.0.attachments.0.content_type", "application/x-msdownload");

    Ok(())
}

async fn send_twice_at_once(app: &Application, sender: &User, conversation: &Conversation, message: serde_json::Value) {
    let send = || {
        app.post(messages_url(conversation))
            .acting_as(sender)
            .json(message.clone())
    };
    let (first, second) = tokio::join!(send(), send());
    for response in [first, second] {
        response.assert_redirect_to(format!("/conversations/{}", conversation.id));
    }
}

#[laravel::test]
async fn hu_02_7_a_simultaneous_retry_with_files_does_not_duplicate_the_message(
    app: Application,
) -> laravel::Result<()> {
    storage::fake("s3")?;
    let (ana, _, conversation) = pair().await?;
    let informe = upload(&app, &ana, &conversation, "informe.pdf", "%PDF-1.7").await;
    let anexo = upload(&app, &ana, &conversation, "anexo.pdf", "%PDF").await;

    send_twice_at_once(&app, &ana, &conversation, message_with("", &[informe, anexo])).await;

    assert_eq!(Message::query().count().await?, 1);
    Ok(())
}

#[laravel::test]
async fn hu_02_7_the_retry_that_loses_the_race_leaves_no_copies_behind(app: Application) -> laravel::Result<()> {
    storage::fake("s3")?;
    let (ana, _, conversation) = pair().await?;
    let informe = upload(&app, &ana, &conversation, "informe.pdf", "%PDF-1.7").await;
    let anexo = upload(&app, &ana, &conversation, "anexo.pdf", "%PDF").await;

    send_twice_at_once(&app, &ana, &conversation, message_with("", &[informe, anexo])).await;

    let mut stored: Vec<String> = storage::all_files("attachments")?.try_collect().await?;
    stored.sort();
    let mut sent = vec![
        Attachment::find_or_fail(informe).await?.path,
        Attachment::find_or_fail(anexo).await?.path,
    ];
    sent.sort();
    assert_eq!(stored, sent);
    Ok(())
}

#[laravel::test]
async fn hu_10_6_every_refused_file_gets_its_own_error_so_only_those_go_up_again(
    app: Application,
) -> laravel::Result<()> {
    storage::fake("s3")?;
    let (ana, luis, conversation) = pair().await?;
    let whole = upload(&app, &ana, &conversation, "anexo.pdf", "%PDF-1.7").await;
    let luis_file = upload(&app, &luis, &conversation, "de-luis.pdf", "%PDF").await;
    let cut = sign(&app, &ana, &conversation, pdf("informe.pdf", 8)).await;
    storage::put(&cut.path, "%PDF").await?;

    app.post(messages_url(&conversation))
        .acting_as(&ana)
        .json(message_with("", &[whole, luis_file, cut.id]))
        .await
        .assert_invalid(&["attachment_ids.1", "attachment_ids.2"])
        .assert_valid(&["attachment_ids.0", "attachment_ids"]);

    assert_eq!(Message::query().count().await?, 0);
    Ok(())
}

#[laravel::test]
async fn hu_10_6_a_file_listed_twice_is_refused_the_second_time(app: Application) -> laravel::Result<()> {
    storage::fake("s3")?;
    let (ana, _, conversation) = pair().await?;
    let informe = upload(&app, &ana, &conversation, "informe.pdf", "%PDF-1.7").await;

    app.post(messages_url(&conversation))
        .acting_as(&ana)
        .json(message_with("", &[informe, informe]))
        .await
        .assert_invalid(&["attachment_ids.1"])
        .assert_valid(&["attachment_ids.0"]);

    assert_eq!(Message::query().count().await?, 0);
    Ok(())
}

#[laravel::test]
async fn hu_10_10_two_messages_racing_for_one_file_send_it_once_and_leave_no_copies(
    app: Application,
) -> laravel::Result<()> {
    storage::fake("s3")?;
    let (ana, _, conversation) = pair().await?;
    let informe = upload(&app, &ana, &conversation, "informe.pdf", "%PDF-1.7").await;
    let send = || {
        app.post(messages_url(&conversation))
            .acting_as(&ana)
            .json(message_with("", &[informe]))
    };

    let (first, second) = tokio::join!(send(), send());

    let refused: Vec<_> = [&first, &second]
        .into_iter()
        .filter(|response| response.status() == 422)
        .collect();
    assert_eq!(refused.len(), 1, "exactly one Mensaje is refused");
    refused[0].assert_invalid(&["attachment_ids.0"]);
    assert_eq!(Message::query().count().await?, 1);
    let stored: Vec<String> = storage::all_files("attachments")?.try_collect().await?;
    assert_eq!(stored, [Attachment::find_or_fail(informe).await?.path]);
    Ok(())
}

#[laravel::test]
async fn hu_10_10_another_message_naming_a_sent_file_cannot_replace_it(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("s3")?;
    let (ana, _, conversation) = pair().await?;
    let pending = sign(&app, &ana, &conversation, pdf("informe.pdf", 8)).await;
    storage::put(&pending.path, "%PDF-1.7").await?;
    app.post(messages_url(&conversation))
        .acting_as(&ana)
        .json(message_with("", &[pending.id]))
        .await
        .assert_redirect();
    let sent_path = Attachment::find_or_fail(pending.id).await?.path;

    storage::put(&pending.path, "EVIL-BYTE").await?;
    app.post(messages_url(&conversation))
        .acting_as(&ana)
        .json(message_with("", &[pending.id]))
        .await
        .assert_invalid(&["attachment_ids.0"]);

    disk.assert_contents(&sent_path, "%PDF-1.7").await;
    assert_eq!(Message::query().count().await?, 1);
    Ok(())
}

async fn final_copies() -> laravel::Result<Vec<String>> {
    let mut copies: Vec<String> = storage::all_files("attachments")?.try_collect().await?;
    copies.sort();
    Ok(copies)
}

#[laravel::test]
async fn hu_02_7_retrying_a_send_cut_off_after_copying_leaves_no_orphan_copies(
    app: Application,
) -> laravel::Result<()> {
    let disk = storage::fake("s3")?;
    let (ana, _, conversation) = pair().await?;
    let informe = upload(&app, &ana, &conversation, "informe.pdf", "%PDF-1.7").await;
    let anexo = upload(&app, &ana, &conversation, "anexo.pdf", "%PDF").await;
    let pending_paths = [
        Attachment::find_or_fail(informe).await?.path,
        Attachment::find_or_fail(anexo).await?.path,
    ];
    let message = message_with("", &[informe, anexo]);
    let send = app
        .post(messages_url(&conversation))
        .acting_as(&ana)
        .json(message.clone())
        .into_future();

    // Drops the request, as the timeout or a closed tab do, as soon as the first copy lands.
    let mut send = Box::pin(send);
    while final_copies().await?.is_empty() {
        tokio::select! {
            biased;
            _ = &mut send => panic!("the send finished before it could be cut off"),
            () = tokio::task::yield_now() => {}
        }
    }
    drop(send);
    app.post(messages_url(&conversation))
        .acting_as(&ana)
        .json(message)
        .await
        .assert_redirect_to(format!("/conversations/{}", conversation.id));
    for _ in 0..500 {
        if Message::query().count().await? == 1 && disk_holds_no(&pending_paths).await? {
            break;
        }
        tokio::time::sleep(std::time::Duration::from_millis(10)).await;
    }

    assert_eq!(Message::query().count().await?, 1);
    let mut sent = vec![
        Attachment::find_or_fail(informe).await?.path,
        Attachment::find_or_fail(anexo).await?.path,
    ];
    sent.sort();
    assert_eq!(final_copies().await?, sent);
    for path in &pending_paths {
        disk.assert_missing(path).await;
    }
    Ok(())
}

async fn disk_holds_no(paths: &[String]) -> laravel::Result<bool> {
    for path in paths {
        if storage::exists(path).await? {
            return Ok(false);
        }
    }
    Ok(true)
}
