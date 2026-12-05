use app::events::MessageSent;
use app::models::{Conversation, Message, User};
use laravel::model::create;
use laravel::testing::prelude::*;

mod support;

const CONVERSATION_VISIBLE: &str = "x-conversation-visible";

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

async fn reply(app: &Application, conversation: &Conversation, parent: &Message, sender: &User, body: &str) {
    app.post(format!(
        "/conversations/{}/messages/{}/replies",
        conversation.id, parent.id
    ))
    .acting_as(sender)
    .form(support::message(body))
    .await;
}

fn conversation_url(conversation: &Conversation) -> String {
    format!("/conversations/{}", conversation.id)
}

fn thread_url(conversation: &Conversation, message: &Message) -> String {
    format!("/conversations/{}?thread={}", conversation.id, message.id)
}

async fn unread_for(app: &Application, user: &User) -> serde_json::Value {
    let page = app.get("/conversations").acting_as(user).await.assert_inertia();
    page.prop("conversations.0.unread").expect("the unread count").clone()
}

#[laravel::test]
async fn hu_05_10_a_reply_stays_unread_until_its_thread_is_opened(app: Application) -> laravel::Result<()> {
    let (ana, luis, conversation) = pair().await?;
    let message = say(&conversation, &ana, "Tema").await?;
    reply(&app, &conversation, &message, &luis, "Uno").await;
    reply(&app, &conversation, &message, &luis, "Dos").await;

    app.get(conversation_url(&conversation))
        .acting_as(&ana)
        .await
        .assert_ok();
    assert_eq!(unread_for(&app, &ana).await, 2);

    app.get(thread_url(&conversation, &message))
        .acting_as(&ana)
        .await
        .assert_ok();
    assert_eq!(unread_for(&app, &ana).await, 0);

    Ok(())
}

#[laravel::test]
async fn hu_05_3_the_counter_adds_unread_messages_and_replies(app: Application) -> laravel::Result<()> {
    let (ana, luis, conversation) = pair().await?;
    let message = say(&conversation, &ana, "Tema").await?;
    reply(&app, &conversation, &message, &luis, "Respuesta").await;
    say(&conversation, &luis, "Mensaje").await?;

    assert_eq!(unread_for(&app, &ana).await, 2);

    app.get(conversation_url(&conversation))
        .acting_as(&ana)
        .await
        .assert_ok();
    assert_eq!(unread_for(&app, &ana).await, 1);

    Ok(())
}

#[laravel::test]
async fn hu_05_5_own_replies_are_never_unread(app: Application) -> laravel::Result<()> {
    let (ana, luis, conversation) = pair().await?;
    let message = say(&conversation, &luis, "Tema").await?;
    app.get(conversation_url(&conversation))
        .acting_as(&ana)
        .await
        .assert_ok();
    reply(&app, &conversation, &message, &ana, "Mía").await;

    assert_eq!(unread_for(&app, &ana).await, 0);

    Ok(())
}

#[laravel::test]
async fn hu_05_5_replies_in_the_conversation_with_oneself_are_never_unread(app: Application) -> laravel::Result<()> {
    let (ana, _, _) = pair().await?;
    let own = Conversation::between(&ana, &ana).await?;
    let message = say(&own, &ana, "Nota").await?;
    reply(&app, &own, &message, &ana, "Apunte").await;

    assert_eq!(unread_for(&app, &ana).await, 0);

    Ok(())
}

#[laravel::test]
async fn hu_05_11_replies_arriving_with_the_thread_open_are_not_unread(app: Application) -> laravel::Result<()> {
    let (ana, luis, conversation) = pair().await?;
    let message = say(&conversation, &ana, "Tema").await?;
    let page = app
        .get(thread_url(&conversation, &message))
        .acting_as(&ana)
        .header(CONVERSATION_VISIBLE, "1")
        .await
        .assert_inertia();

    reply(&app, &conversation, &message, &luis, "Llega con el Hilo abierto").await;
    page.reload_only(&["thread"]).await.has_count("thread.replies", 1);

    assert_eq!(unread_for(&app, &ana).await, 0);

    Ok(())
}

#[laravel::test]
async fn hu_07_4_a_message_shows_whether_its_thread_has_unread_replies(app: Application) -> laravel::Result<()> {
    let (ana, luis, conversation) = pair().await?;
    let unread = say(&conversation, &ana, "Con Respuestas nuevas").await?;
    let read = say(&conversation, &ana, "Ya leído").await?;
    let mine = say(&conversation, &ana, "Solo mías").await?;
    reply(&app, &conversation, &unread, &luis, "Nueva").await;
    reply(&app, &conversation, &read, &luis, "Vista").await;
    reply(&app, &conversation, &mine, &ana, "Propia").await;
    app.get(thread_url(&conversation, &read))
        .acting_as(&ana)
        .await
        .assert_ok();

    app.get(conversation_url(&conversation))
        .acting_as(&ana)
        .await
        .assert_inertia()
        .equals("messages.0.thread.unread", true)
        .equals("messages.1.thread.unread", false)
        .equals("messages.2.thread.unread", false);
    app.get(format!(
        "/conversations/{}/messages?before={}",
        conversation.id,
        i64::MAX
    ))
    .acting_as(&ana)
    .await
    .assert_json_path("messages.0.thread.unread", true)
    .assert_json_path("messages.1.thread.unread", false);
    app.get(conversation_url(&conversation))
        .acting_as(&luis)
        .await
        .assert_inertia()
        .equals("messages.0.thread.unread", false)
        .equals("messages.2.thread.unread", true);

    Ok(())
}

#[laravel::test]
async fn hu_07_5_the_thread_marks_its_first_unread_reply(app: Application) -> laravel::Result<()> {
    let (ana, luis, conversation) = pair().await?;
    let message = say(&conversation, &ana, "Tema").await?;
    reply(&app, &conversation, &message, &luis, "Leída").await;
    app.get(thread_url(&conversation, &message))
        .acting_as(&ana)
        .await
        .assert_ok();
    reply(&app, &conversation, &message, &ana, "Mía").await;
    reply(&app, &conversation, &message, &luis, "Nueva").await;
    reply(&app, &conversation, &message, &luis, "Otra nueva").await;
    let first_new = Message::query()
        .filter(Message::body.eq("Nueva"))
        .first_or_fail()
        .await?;

    app.get(thread_url(&conversation, &message))
        .acting_as(&ana)
        .await
        .assert_inertia()
        .equals("thread.first_unread_reply_id", first_new.id);
    app.get(thread_url(&conversation, &message))
        .acting_as(&ana)
        .await
        .assert_inertia()
        .equals("thread.first_unread_reply_id", serde_json::Value::Null);

    Ok(())
}

#[laravel::test]
async fn hu_05_4_messages_stay_unread_while_the_thread_covers_the_conversation(
    app: Application,
) -> laravel::Result<()> {
    let (ana, luis, conversation) = pair().await?;
    let message = say(&conversation, &ana, "Tema").await?;
    say(&conversation, &luis, "Llega con el Hilo tapando").await?;

    app.get(thread_url(&conversation, &message))
        .acting_as(&ana)
        .await
        .assert_ok();
    assert_eq!(unread_for(&app, &ana).await, 1);

    app.get(conversation_url(&conversation))
        .acting_as(&ana)
        .await
        .assert_ok();
    assert_eq!(unread_for(&app, &ana).await, 0);

    Ok(())
}

#[laravel::test]
async fn hu_05_4_messages_are_read_while_the_thread_sits_beside_the_conversation(
    app: Application,
) -> laravel::Result<()> {
    let (ana, luis, conversation) = pair().await?;
    let message = say(&conversation, &ana, "Tema").await?;
    say(&conversation, &luis, "Llega con el Hilo al lado").await?;

    app.get(thread_url(&conversation, &message))
        .acting_as(&ana)
        .header(CONVERSATION_VISIBLE, "1")
        .await
        .assert_ok();
    assert_eq!(unread_for(&app, &ana).await, 0);

    Ok(())
}

#[laravel::test]
async fn hu_07_7_a_reply_notice_names_its_sender(app: Application) -> laravel::Result<()> {
    let broadcasts = laravel::broadcast::fake();
    let (ana, luis, conversation) = pair().await?;
    let message = say(&conversation, &ana, "Tema").await?;

    reply(&app, &conversation, &message, &luis, "Respuesta").await;

    broadcasts.assert_broadcasted_where::<MessageSent>(|event| {
        event.payload["sender_id"] == luis.id && event.payload["thread"].get("unread").is_none()
    });

    Ok(())
}

async fn first_unread_message(app: &Application, user: &User, url: String) -> serde_json::Value {
    let page = app.get(url).acting_as(user).await.assert_inertia();
    page.prop("first_unread_message_id")
        .expect("the first_unread_message_id prop")
        .clone()
}

#[laravel::test]
async fn hu_04_6_the_conversation_marks_its_first_unread_message(app: Application) -> laravel::Result<()> {
    let (ana, luis, conversation) = pair().await?;
    say(&conversation, &luis, "Leído").await?;
    app.get(conversation_url(&conversation))
        .acting_as(&ana)
        .await
        .assert_ok();
    let first_new = say(&conversation, &luis, "Nuevo").await?;
    say(&conversation, &luis, "Otro nuevo").await?;

    let url = conversation_url(&conversation);
    assert_eq!(first_unread_message(&app, &ana, url.clone()).await, first_new.id);
    app.get(url)
        .acting_as(&ana)
        .await
        .assert_inertia()
        .equals("first_unread_message_id", serde_json::Value::Null);

    Ok(())
}

#[laravel::test]
async fn hu_04_6_nothing_is_marked_when_every_message_is_read(app: Application) -> laravel::Result<()> {
    let (ana, luis, conversation) = pair().await?;
    say(&conversation, &luis, "Leído").await?;
    app.get(conversation_url(&conversation))
        .acting_as(&ana)
        .await
        .assert_ok();

    let url = conversation_url(&conversation);
    app.get(url)
        .acting_as(&ana)
        .await
        .assert_inertia()
        .equals("first_unread_message_id", serde_json::Value::Null);

    Ok(())
}

#[laravel::test]
async fn hu_04_6_own_messages_and_replies_are_not_the_first_unread_message(app: Application) -> laravel::Result<()> {
    let (ana, luis, conversation) = pair().await?;
    let topic = say(&conversation, &ana, "Mía").await?;
    reply(&app, &conversation, &topic, &luis, "Respuesta sin leer").await;
    let first_new = say(&conversation, &luis, "Suyo").await?;

    let url = conversation_url(&conversation);
    assert_eq!(first_unread_message(&app, &ana, url).await, first_new.id);

    Ok(())
}

#[laravel::test]
async fn hu_04_6_a_thread_covering_the_conversation_keeps_its_unread_messages_marked(
    app: Application,
) -> laravel::Result<()> {
    let (ana, luis, conversation) = pair().await?;
    let first_new = say(&conversation, &luis, "Suyo").await?;

    let thread = thread_url(&conversation, &first_new);
    assert_eq!(first_unread_message(&app, &ana, thread).await, first_new.id);
    let url = conversation_url(&conversation);
    assert_eq!(first_unread_message(&app, &ana, url).await, first_new.id);

    Ok(())
}

// Going back loads the document from the browser's HTTP cache without asking, so a kept copy would
// show the Conversación as it was and mark nothing read.
#[laravel::test]
async fn hu_04_9_the_browser_may_not_keep_a_conversation(app: Application) -> laravel::Result<()> {
    let (ana, luis, conversation) = pair().await?;
    let message = say(&conversation, &luis, "Tema").await?;

    for url in [conversation_url(&conversation), thread_url(&conversation, &message)] {
        app.get(url)
            .acting_as(&ana)
            .await
            .assert_ok()
            .assert_header("cache-control", "no-store");
    }

    Ok(())
}
