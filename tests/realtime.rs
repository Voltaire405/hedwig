use app::events::MessageSent;
use app::models::{Conversation, Message, User};
use laravel::broadcast;
use laravel::model::create;
use laravel::testing::TestRequest;
use laravel::testing::prelude::*;
use serde_json::json;

mod support;

fn app_signing_channels() -> Application {
    app::testing::configure()
        .with_envs([
            ("BROADCAST_CONNECTION", "reverb"),
            ("REVERB_APP_ID", "hedwig"),
            ("REVERB_APP_KEY", "key"),
            ("REVERB_APP_SECRET", "secret"),
        ])
        .create()
}

fn app_with_public_reverb() -> Application {
    app::testing::configure()
        .with_envs([
            ("REVERB_APP_KEY", "public-key"),
            ("VITE_REVERB_HOST", "ws.hedwig.test"),
            ("VITE_REVERB_PORT", "443"),
            ("VITE_REVERB_SCHEME", "https"),
        ])
        .create()
}

async fn pair() -> laravel::Result<(User, User, Conversation)> {
    let ana = create!(User::factory() { name: "Ana Pérez", email: "ana@hedwig.test" }).await?;
    let luis = create!(User::factory() { name: "Luis Gómez", email: "luis@hedwig.test" }).await?;
    let conversation = Conversation::between(&ana, &luis).await?;

    Ok((ana, luis, conversation))
}

fn authorize_channel(app: &Application, user: &User, channel: String) -> TestRequest {
    app.post("/broadcasting/auth")
        .acting_as(user)
        .json(json!({ "socket_id": "3.97", "channel_name": channel }))
}

#[laravel::test]
async fn hu_04_4_sending_a_message_notifies_both_participants(app: Application) -> laravel::Result<()> {
    let broadcasts = broadcast::fake();
    let (ana, luis, conversation) = pair().await?;

    app.post(format!("/conversations/{}/messages", conversation.id))
        .acting_as(&ana)
        .form(support::message("Hola, Luis"))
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
            && event.payload["sender_id"] == ana.id
    });

    Ok(())
}

#[laravel::test]
async fn hu_04_4_a_message_to_oneself_notifies_once(app: Application) -> laravel::Result<()> {
    let broadcasts = broadcast::fake();
    let ana = create!(User::factory() { name: "Ana Pérez", email: "ana@hedwig.test" }).await?;
    let conversation = Conversation::between(&ana, &ana).await?;

    app.post(format!("/conversations/{}/messages", conversation.id))
        .acting_as(&ana)
        .form(support::message("Nota"))
        .await;

    broadcasts.assert_broadcasted_where::<MessageSent>(|event| event.channels == [format!("private-users.{}", ana.id)]);

    Ok(())
}

#[laravel::test]
async fn a_rejected_message_is_not_broadcast(app: Application) -> laravel::Result<()> {
    let broadcasts = broadcast::fake();
    let (ana, _, conversation) = pair().await?;

    app.post(format!("/conversations/{}/messages", conversation.id))
        .acting_as(&ana)
        .form(support::message("   "))
        .await;

    broadcasts.assert_nothing_broadcasted();

    Ok(())
}

#[laravel::test(app = app_signing_channels)]
async fn hu_04_5_a_user_can_only_listen_on_their_own_channel(app: Application) -> laravel::Result<()> {
    let (ana, luis, _) = pair().await?;

    authorize_channel(&app, &ana, format!("private-users.{}", ana.id))
        .await
        .assert_ok();
    authorize_channel(&app, &ana, format!("private-users.{}", luis.id))
        .await
        .assert_status(403);
    app.post("/broadcasting/auth")
        .json(json!({ "socket_id": "3.97", "channel_name": format!("private-users.{}", ana.id) }))
        .await
        .assert_status(403);

    Ok(())
}

#[laravel::test]
async fn hu_05_4_a_message_arriving_with_the_conversation_open_is_read(app: Application) -> laravel::Result<()> {
    let (ana, luis, conversation) = pair().await?;
    let page = app
        .get(format!("/conversations/{}", conversation.id))
        .acting_as(&ana)
        .header(support::CONVERSATION_READ, support::EVERYTHING)
        .await
        .assert_inertia();

    app.post(format!("/conversations/{}/messages", conversation.id))
        .acting_as(&luis)
        .form(support::message("¿Sigues ahí?"))
        .await;

    page.reload_only(&["messages", "conversations"])
        .await
        .has_count("messages", 1)
        .equals("messages.0.body", "¿Sigues ahí?")
        .equals("conversations.0.unread", 0);

    Ok(())
}

#[laravel::test]
async fn hu_05_6_the_list_refreshes_with_the_new_message_first(app: Application) -> laravel::Result<()> {
    let (ana, luis, conversation) = pair().await?;
    let carmen = create!(User::factory() { name: "Carmen Ruiz", email: "carmen@hedwig.test" }).await?;
    let other = Conversation::between(&ana, &carmen).await?;
    app.post(format!("/conversations/{}/messages", other.id))
        .acting_as(&carmen)
        .form(support::message("Primero"))
        .await;
    let page = app.get("/conversations").acting_as(&ana).await.assert_inertia();

    app.post(format!("/conversations/{}/messages", conversation.id))
        .acting_as(&luis)
        .form(support::message("Después"))
        .await;

    page.reload_only(&["conversations"])
        .await
        .equals("conversations.0.id", conversation.id)
        .equals("conversations.0.last_message.body", "Después")
        .equals("conversations.0.unread", 1);

    Ok(())
}

fn listens_on_own_channel(page: &laravel::inertia::AssertablePage, prop: &str, user: &User) -> bool {
    page.page().metadata.live_props[prop].listeners.iter().any(|listener| {
        listener.channel.name == format!("users.{}", user.id)
            && listener.events.iter().any(|event| event == "MessageSent")
    })
}

#[laravel::test]
async fn hu_04_4_the_open_conversation_and_list_listen_for_new_messages(app: Application) -> laravel::Result<()> {
    let (ana, _, conversation) = pair().await?;

    let show = app
        .get(format!("/conversations/{}", conversation.id))
        .acting_as(&ana)
        .await
        .assert_inertia();
    assert!(listens_on_own_channel(&show, "messages", &ana));
    assert!(listens_on_own_channel(&show, "conversations", &ana));

    let index = app.get("/conversations").acting_as(&ana).await.assert_inertia();
    assert!(listens_on_own_channel(&index, "conversations", &ana));

    Ok(())
}

#[laravel::test(app = app_signing_channels)]
async fn hu_03_3_only_participants_can_join_the_conversation_channel(app: Application) -> laravel::Result<()> {
    let (ana, luis, conversation) = pair().await?;
    let carmen = create!(User::factory() { name: "Carmen Ruiz", email: "carmen@hedwig.test" }).await?;
    let channel = format!("private-conversations.{}", conversation.id);

    authorize_channel(&app, &ana, channel.clone()).await.assert_ok();
    authorize_channel(&app, &luis, channel.clone()).await.assert_ok();
    authorize_channel(&app, &carmen, channel.clone())
        .await
        .assert_status(403);
    authorize_channel(&app, &carmen, "private-conversations.999999".into())
        .await
        .assert_status(403);

    Ok(())
}

#[laravel::test]
async fn hu_03_4_the_page_can_tell_a_conversation_with_oneself(app: Application) -> laravel::Result<()> {
    let ana = create!(User::factory() { name: "Ana Pérez", email: "ana@hedwig.test" }).await?;
    let own = Conversation::between(&ana, &ana).await?;

    app.get(format!("/conversations/{}", own.id))
        .acting_as(&ana)
        .await
        .assert_inertia()
        .equals("conversation.viewer_id", ana.id)
        .equals("participant.id", ana.id);

    Ok(())
}

#[laravel::test]
async fn hu_02_7_retrying_a_stored_message_notifies_again(app: Application) -> laravel::Result<()> {
    let broadcasts = broadcast::fake();
    let (ana, _, conversation) = pair().await?;
    let form = support::message("Una sola vez");

    for _ in 0..2 {
        app.post(format!("/conversations/{}/messages", conversation.id))
            .acting_as(&ana)
            .form(form.clone())
            .await;
    }

    broadcasts.assert_broadcasted_times::<MessageSent>(2);
    assert_eq!(Message::query().count().await?, 1);

    Ok(())
}

#[laravel::test(app = app_with_public_reverb)]
async fn the_page_tells_the_browser_where_reverb_listens(app: Application) -> laravel::Result<()> {
    app.get("/register")
        .await
        .assert_ok()
        .assert_see(r#"{"key":"public-key","host":"ws.hedwig.test","port":443,"scheme":"https"}"#);

    Ok(())
}
