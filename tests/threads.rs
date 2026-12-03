use app::events::MessageSent;
use app::models::{Conversation, Message, User};
use laravel::model::create;
use laravel::testing::prelude::*;

mod support;

async fn pair() -> laravel::Result<(User, User, Conversation)> {
    let ana = create!(User::factory() { name: "Ana Pérez", email: "ana@hedwig.test" }).await?;
    let luis = create!(User::factory() { name: "Luis Gómez", email: "luis@hedwig.test" }).await?;
    let conversation = Conversation::between(&ana, &luis).await?;

    Ok((ana, luis, conversation))
}

async fn say(conversation: &Conversation, sender: &User, body: &str) -> laravel::Result<Message> {
    create!(Message {
        conversation_id: conversation.id,
        user_id: sender.id,
        body,
    })
    .await
}

fn replies_url(conversation: &Conversation, message: &Message) -> String {
    format!("/conversations/{}/messages/{}/replies", conversation.id, message.id)
}

fn thread_url(conversation: &Conversation, message: &Message) -> String {
    format!("/conversations/{}?thread={}", conversation.id, message.id)
}

#[laravel::test]
async fn hu_06_1_a_reply_appears_in_the_thread_of_its_message(app: Application) -> laravel::Result<()> {
    let (ana, luis, conversation) = pair().await?;
    let message = say(&conversation, &ana, "¿Revisas el informe?").await?;

    app.post(replies_url(&conversation, &message))
        .acting_as(&luis)
        .form(support::message("Sí, esta tarde"))
        .await
        .assert_redirect_to(thread_url(&conversation, &message));

    app.get(thread_url(&conversation, &message))
        .acting_as(&luis)
        .await
        .assert_inertia()
        .equals("thread.parent.body", "¿Revisas el informe?")
        .has_count("thread.replies", 1)
        .first("thread.replies", |reply| {
            reply
                .equals("body", "Sí, esta tarde")
                .equals("sender.name", "Luis Gómez")
                .has("sent_at")
                .etc()
        });

    Ok(())
}

#[laravel::test]
async fn hu_06_3_replying_again_continues_the_same_thread(app: Application) -> laravel::Result<()> {
    let (ana, luis, conversation) = pair().await?;
    let message = say(&conversation, &ana, "Tema").await?;

    for (sender, body) in [(&luis, "Uno"), (&ana, "Dos")] {
        app.post(replies_url(&conversation, &message))
            .acting_as(sender)
            .form(support::message(body))
            .await;
    }

    app.get(thread_url(&conversation, &message))
        .acting_as(&ana)
        .await
        .assert_inertia()
        .has_count("thread.replies", 2)
        .equals("thread.replies.0.body", "Uno")
        .equals("thread.replies.1.body", "Dos");

    Ok(())
}

#[laravel::test]
async fn hu_06_2_a_reply_cannot_start_another_thread(app: Application) -> laravel::Result<()> {
    let (ana, luis, conversation) = pair().await?;
    let message = say(&conversation, &ana, "Tema").await?;
    app.post(replies_url(&conversation, &message))
        .acting_as(&luis)
        .form(support::message("Respuesta"))
        .await;
    let reply = Message::query()
        .filter(Message::parent_id.eq(message.id))
        .first_or_fail()
        .await?;

    app.post(replies_url(&conversation, &reply))
        .acting_as(&ana)
        .form(support::message("Hilo dentro de hilo"))
        .await
        .assert_not_found();
    app.get(thread_url(&conversation, &reply))
        .acting_as(&ana)
        .await
        .assert_not_found();

    assert_eq!(Message::query().count().await?, 2);
    Ok(())
}

#[laravel::test]
async fn a_message_of_another_conversation_cannot_be_replied_here(app: Application) -> laravel::Result<()> {
    let (ana, luis, conversation) = pair().await?;
    let own = Conversation::between(&ana, &ana).await?;
    let elsewhere = say(&own, &ana, "Nota").await?;

    app.post(replies_url(&conversation, &elsewhere))
        .acting_as(&luis)
        .form(support::message("Hola"))
        .await
        .assert_not_found();

    Ok(())
}

#[laravel::test]
async fn hu_06_4_a_reply_is_not_among_the_messages_of_the_conversation(app: Application) -> laravel::Result<()> {
    let (ana, luis, conversation) = pair().await?;
    let message = say(&conversation, &ana, "Tema").await?;
    app.post(replies_url(&conversation, &message))
        .acting_as(&luis)
        .form(support::message("Respuesta"))
        .await;

    app.get(format!("/conversations/{}", conversation.id))
        .acting_as(&ana)
        .await
        .assert_inertia()
        .has_count("messages", 1)
        .equals("messages.0.body", "Tema");
    app.get(format!(
        "/conversations/{}/messages?before={}",
        conversation.id,
        i64::MAX
    ))
    .acting_as(&ana)
    .await
    .assert_json_count_at("messages", 1);

    Ok(())
}

#[laravel::test]
async fn hu_06_5_a_reply_follows_the_length_rules_of_a_message(app: Application) -> laravel::Result<()> {
    let (ana, _, conversation) = pair().await?;
    let message = say(&conversation, &ana, "Tema").await?;

    for body in ["   ".to_string(), "ñ".repeat(4001)] {
        app.post(replies_url(&conversation, &message))
            .acting_as(&ana)
            .from(&format!("/conversations/{}", conversation.id))
            .form(support::message(body))
            .await
            .assert_redirect_back_with_errors(&["body"]);
    }

    assert_eq!(Message::query().count().await?, 1);
    Ok(())
}

#[laravel::test]
async fn hu_06_5_retrying_a_reply_does_not_duplicate_it(app: Application) -> laravel::Result<()> {
    let (ana, _, conversation) = pair().await?;
    let message = say(&conversation, &ana, "Tema").await?;
    let form = support::message("Una vez");

    for _ in 0..2 {
        app.post(replies_url(&conversation, &message))
            .acting_as(&ana)
            .form(form.clone())
            .await
            .assert_redirect_to(thread_url(&conversation, &message));
    }

    assert_eq!(Message::query().count().await?, 2);
    Ok(())
}

#[laravel::test]
async fn hu_07_8_only_participants_can_read_or_reply_in_a_thread(app: Application) -> laravel::Result<()> {
    let (ana, _, conversation) = pair().await?;
    let message = say(&conversation, &ana, "Tema").await?;
    let carmen = create!(User::factory() { name: "Carmen Ruiz", email: "carmen@hedwig.test" }).await?;
    let admin = support::admin().await?;

    for intruder in [&carmen, &admin] {
        app.get(thread_url(&conversation, &message))
            .acting_as(intruder)
            .await
            .assert_not_found();
        app.post(replies_url(&conversation, &message))
            .acting_as(intruder)
            .form(support::message("Hola"))
            .await
            .assert_not_found();
    }

    assert_eq!(Message::query().count().await?, 1);
    Ok(())
}

#[laravel::test]
async fn hu_07_1_each_message_shows_its_reply_count_and_last_reply(app: Application) -> laravel::Result<()> {
    let (ana, luis, conversation) = pair().await?;
    let with_thread = say(&conversation, &ana, "Con hilo").await?;
    say(&conversation, &ana, "Sin hilo").await?;
    for body in ["Uno", "Dos"] {
        app.post(replies_url(&conversation, &with_thread))
            .acting_as(&luis)
            .form(support::message(body))
            .await;
    }

    let page = app
        .get(format!("/conversations/{}", conversation.id))
        .acting_as(&ana)
        .await
        .assert_inertia();
    page.equals("messages.0.thread.replies", 2)
        .has("messages.0.thread.last_reply_at")
        .equals("messages.1.thread", serde_json::Value::Null);

    app.get(format!(
        "/conversations/{}/messages?before={}",
        conversation.id,
        i64::MAX
    ))
    .acting_as(&ana)
    .await
    .assert_json_path("messages.0.thread.replies", 2);

    Ok(())
}

#[laravel::test]
async fn hu_05_9_a_reply_is_the_last_message_of_its_conversation(app: Application) -> laravel::Result<()> {
    let (ana, luis, conversation) = pair().await?;
    let carmen = create!(User::factory() { name: "Carmen Ruiz", email: "carmen@hedwig.test" }).await?;
    let other = Conversation::between(&ana, &carmen).await?;
    let message = say(&conversation, &ana, "Tema").await?;
    say(&other, &carmen, "Después").await?;

    app.post(replies_url(&conversation, &message))
        .acting_as(&luis)
        .form(support::message("Respuesta reciente"))
        .await;

    app.get("/conversations")
        .acting_as(&ana)
        .await
        .assert_inertia()
        .equals("conversations.0.id", conversation.id)
        .equals("conversations.0.last_message.body", "Respuesta reciente");

    Ok(())
}

#[laravel::test]
async fn hu_07_7_a_reply_notifies_both_participants_with_the_thread_summary(app: Application) -> laravel::Result<()> {
    let broadcasts = laravel::broadcast::fake();
    let (ana, luis, conversation) = pair().await?;
    let message = say(&conversation, &ana, "Tema").await?;

    app.post(replies_url(&conversation, &message))
        .acting_as(&luis)
        .form(support::message("Respuesta"))
        .await;

    broadcasts.assert_broadcasted_where::<MessageSent>(|event| {
        let mut channels = event.channels.clone();
        channels.sort();
        let mut expected = vec![
            format!("private-users.{}", ana.id),
            format!("private-users.{}", luis.id),
        ];
        expected.sort();
        channels == expected
            && event.payload["conversation_id"] == conversation.id
            && event.payload["thread"]["parent_id"] == message.id
            && event.payload["thread"]["replies"] == 1
            && event.payload["thread"]["last_reply_at"].is_string()
    });

    Ok(())
}

#[laravel::test]
async fn hu_07_6_a_reply_appears_in_the_open_thread_without_reloading(app: Application) -> laravel::Result<()> {
    let (ana, luis, conversation) = pair().await?;
    let message = say(&conversation, &ana, "Tema").await?;
    let page = app
        .get(thread_url(&conversation, &message))
        .acting_as(&ana)
        .await
        .assert_inertia();
    assert!(
        page.page().metadata.live_props["thread"]
            .listeners
            .iter()
            .any(|listener| {
                listener.channel.name == format!("users.{}", ana.id)
                    && listener.events.iter().any(|event| event == "MessageSent")
            })
    );

    app.post(replies_url(&conversation, &message))
        .acting_as(&luis)
        .form(support::message("Ya llegó"))
        .await;

    page.reload_only(&["thread"])
        .await
        .has_count("thread.replies", 1)
        .equals("thread.replies.0.body", "Ya llegó");

    Ok(())
}
