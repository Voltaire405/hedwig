use app::events::MessageSent;
use app::models::{Attachment, Conversation, Message, User};
use laravel::broadcast;
use laravel::model::create;
use laravel::storage;
use laravel::testing::prelude::*;

mod support;

use support::{message_with, pair};

// An Archivo whose bytes already reached the bucket, ready to go out with a Mensaje.
async fn uploaded(conversation: &Conversation, sender: &User, name: &str) -> laravel::Result<i64> {
    let attachment = create!(Attachment::factory() {
        conversation_id: conversation.id,
        user_id: sender.id,
        name,
        size: 2,
    })
    .await?;
    storage::put(&attachment.path, "PK").await?;

    Ok(attachment.id)
}

#[laravel::test]
async fn hu_09_3_a_message_notice_carries_the_sender_name_and_the_start_of_the_text(
    app: Application,
) -> laravel::Result<()> {
    let broadcasts = broadcast::fake();
    let (ana, luis, conversation) = pair().await?;

    app.post(format!("/conversations/{}/messages", conversation.id))
        .acting_as(&luis)
        .form(support::message("¿Revisas el informe?"))
        .await;

    broadcasts.assert_broadcasted_where::<MessageSent>(|event| {
        event.channels.contains(&format!("private-users.{}", ana.id))
            && event.payload["sender_name"] == "Luis Gómez"
            && event.payload["excerpt"] == "¿Revisas el informe?"
            && event.payload["thread"].is_null()
    });

    Ok(())
}

#[laravel::test]
async fn hu_09_3_the_notice_text_is_cut_to_the_length_of_the_list_excerpt(app: Application) -> laravel::Result<()> {
    let broadcasts = broadcast::fake();
    let (_, luis, conversation) = pair().await?;
    let body = format!("{}{}", "á".repeat(100), "z".repeat(50));

    app.post(format!("/conversations/{}/messages", conversation.id))
        .acting_as(&luis)
        .form(support::message(body))
        .await;

    broadcasts.assert_broadcasted_where::<MessageSent>(|event| event.payload["excerpt"] == "á".repeat(100));

    Ok(())
}

#[laravel::test]
async fn hu_09_2_a_reply_notice_names_its_thread_so_the_click_can_open_it(app: Application) -> laravel::Result<()> {
    let broadcasts = broadcast::fake();
    let (ana, luis, conversation) = pair().await?;
    let message = create!(Message {
        conversation_id: conversation.id,
        user_id: ana.id,
        body: "Tema"
    })
    .await?;

    app.post(format!(
        "/conversations/{}/messages/{}/replies",
        conversation.id, message.id
    ))
    .acting_as(&luis)
    .form(support::message("Esta tarde lo reviso"))
    .await;

    broadcasts.assert_broadcasted_where::<MessageSent>(|event| {
        event.payload["sender_name"] == "Luis Gómez"
            && event.payload["excerpt"] == "Esta tarde lo reviso"
            && event.payload["thread"]["parent_id"] == message.id
    });

    Ok(())
}

#[laravel::test]
async fn hu_09_8_the_page_knows_who_the_user_is_to_skip_their_own_messages(app: Application) -> laravel::Result<()> {
    let (ana, _, _) = pair().await?;

    app.get("/")
        .acting_as(&ana)
        .await
        .assert_inertia()
        .equals("auth.user.id", ana.id);

    Ok(())
}

#[laravel::test]
async fn hu_09_9_a_notice_of_a_message_with_one_file_and_no_text_shows_its_name(
    app: Application,
) -> laravel::Result<()> {
    storage::fake("s3")?;
    let broadcasts = broadcast::fake();
    let (_, luis, conversation) = pair().await?;
    let informe = uploaded(&conversation, &luis, "informe.pdf").await?;

    app.post(format!("/conversations/{}/messages", conversation.id))
        .acting_as(&luis)
        .json(message_with("", &[informe]))
        .await
        .assert_redirect();

    broadcasts.assert_broadcasted_where::<MessageSent>(|event| event.payload["excerpt"] == "informe.pdf");

    Ok(())
}

#[laravel::test]
async fn hu_09_9_a_notice_of_several_files_and_no_text_names_the_first_and_counts_the_rest(
    app: Application,
) -> laravel::Result<()> {
    storage::fake("s3")?;
    let broadcasts = broadcast::fake();
    let (_, luis, conversation) = pair().await?;
    let anexo = uploaded(&conversation, &luis, "anexo.xlsx").await?;
    let informe = uploaded(&conversation, &luis, "informe.pdf").await?;
    let foto = uploaded(&conversation, &luis, "foto.png").await?;

    app.post(format!("/conversations/{}/messages", conversation.id))
        .acting_as(&luis)
        .json(message_with("", &[informe, anexo, foto]))
        .await
        .assert_redirect();

    broadcasts
        .assert_broadcasted_where::<MessageSent>(|event| event.payload["excerpt"] == "informe.pdf y 2 archivos más");

    Ok(())
}

#[laravel::test]
async fn hu_09_9_a_notice_of_a_message_with_text_and_files_shows_the_text(app: Application) -> laravel::Result<()> {
    storage::fake("s3")?;
    let broadcasts = broadcast::fake();
    let (_, luis, conversation) = pair().await?;
    let informe = uploaded(&conversation, &luis, "informe.pdf").await?;

    app.post(format!("/conversations/{}/messages", conversation.id))
        .acting_as(&luis)
        .json(message_with("Te paso el informe", &[informe]))
        .await
        .assert_redirect();

    broadcasts.assert_broadcasted_where::<MessageSent>(|event| event.payload["excerpt"] == "Te paso el informe");

    Ok(())
}

#[laravel::test]
async fn hu_09_9_a_notice_of_a_reply_with_only_files_shows_the_file_name(app: Application) -> laravel::Result<()> {
    storage::fake("s3")?;
    let broadcasts = broadcast::fake();
    let (ana, luis, conversation) = pair().await?;
    let message = create!(Message {
        conversation_id: conversation.id,
        user_id: ana.id,
        body: "Tema"
    })
    .await?;
    let informe = uploaded(&conversation, &luis, "informe.pdf").await?;

    app.post(format!(
        "/conversations/{}/messages/{}/replies",
        conversation.id, message.id
    ))
    .acting_as(&luis)
    .json(message_with("", &[informe]))
    .await
    .assert_redirect();

    broadcasts.assert_broadcasted_where::<MessageSent>(|event| {
        event.payload["excerpt"] == "informe.pdf" && event.payload["thread"]["parent_id"] == message.id
    });

    Ok(())
}

#[laravel::test]
async fn hu_09_9_the_notice_of_a_retried_message_still_shows_its_file_name(app: Application) -> laravel::Result<()> {
    storage::fake("s3")?;
    let broadcasts = broadcast::fake();
    let (_, luis, conversation) = pair().await?;
    let informe = uploaded(&conversation, &luis, "informe.pdf").await?;
    let body = message_with("", &[informe]);

    for _ in 0..2 {
        app.post(format!("/conversations/{}/messages", conversation.id))
            .acting_as(&luis)
            .json(body.clone())
            .await
            .assert_redirect();
    }

    broadcasts.assert_broadcasted_times::<MessageSent>(2);
    broadcasts.assert_broadcasted_where::<MessageSent>(|event| event.payload["excerpt"] == "informe.pdf");

    Ok(())
}

#[laravel::test]
async fn hu_09_9_a_retry_cannot_use_the_notice_to_show_the_name_of_someone_elses_file(
    app: Application,
) -> laravel::Result<()> {
    storage::fake("s3")?;
    let broadcasts = broadcast::fake();
    let (ana, luis, conversation) = pair().await?;
    let secreto = uploaded(&conversation, &ana, "secreto.pdf").await?;
    let mut sent = message_with("Hola", &[]);

    app.post(format!("/conversations/{}/messages", conversation.id))
        .acting_as(&luis)
        .json(sent.clone())
        .await
        .assert_redirect();
    sent["attachment_ids"] = serde_json::json!([secreto]);
    sent["body"] = "".into();
    app.post(format!("/conversations/{}/messages", conversation.id))
        .acting_as(&luis)
        .json(sent)
        .await
        .assert_redirect();

    broadcasts.assert_broadcasted_times::<MessageSent>(2);
    broadcasts.assert_broadcasted_where::<MessageSent>(|event| event.payload["excerpt"] == "");

    Ok(())
}

#[laravel::test]
async fn hu_04_8_a_notice_names_its_message_so_what_arrived_can_be_marked(app: Application) -> laravel::Result<()> {
    let broadcasts = broadcast::fake();
    let (_, luis, conversation) = pair().await?;

    app.post(format!("/conversations/{}/messages", conversation.id))
        .acting_as(&luis)
        .json(message_with("Hola", &[]))
        .await
        .assert_redirect();

    let message = Message::query().first().await?.expect("the stored Mensaje");
    broadcasts.assert_broadcasted_where::<MessageSent>(|event| event.payload["message_id"] == message.id);

    Ok(())
}

#[laravel::test]
async fn hu_04_8_the_notice_of_a_retry_names_the_message_already_stored(app: Application) -> laravel::Result<()> {
    let (_, luis, conversation) = pair().await?;
    let body = message_with("Hola", &[]);
    let send = || {
        app.post(format!("/conversations/{}/messages", conversation.id))
            .acting_as(&luis)
            .json(body.clone())
    };
    send().await.assert_redirect();
    let message = Message::query().first().await?.expect("the stored Mensaje");

    let broadcasts = broadcast::fake();
    send().await.assert_redirect();

    broadcasts.assert_broadcasted_where::<MessageSent>(|event| event.payload["message_id"] == message.id);

    Ok(())
}
