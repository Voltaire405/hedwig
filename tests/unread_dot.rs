use app::models::{Conversation, Message, User};
use laravel::model::create;
use laravel::testing::prelude::*;

mod support;

async fn pair() -> laravel::Result<(User, User, Conversation)> {
    let ana = create!(User::factory() { name: "Ana Pérez" }).await?;
    let luis = create!(User::factory() { name: "Luis Gómez" }).await?;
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

async fn has_unread_once_shown(app: &Application, user: &User, url: &str) -> serde_json::Value {
    let page = app
        .get(url)
        .acting_as(user)
        .header(support::CONVERSATION_READ, support::EVERYTHING)
        .header(support::THREAD_READ, support::EVERYTHING)
        .await
        .assert_inertia();
    page.prop("hasUnread").expect("the hasUnread prop").clone()
}

#[laravel::test]
async fn hu_05_12_an_unread_message_lights_the_dot_on_any_page(app: Application) -> laravel::Result<()> {
    let (ana, luis, conversation) = pair().await?;
    say(&conversation, &luis, "Hola").await?;

    for url in ["/", "/conversations", "/password/edit"] {
        assert_eq!(has_unread_once_shown(&app, &ana, url).await, true);
    }
    assert_eq!(has_unread_once_shown(&app, &luis, "/").await, false);

    Ok(())
}

#[laravel::test]
async fn hu_05_13_opening_the_conversation_turns_the_dot_off(app: Application) -> laravel::Result<()> {
    let (ana, luis, conversation) = pair().await?;
    say(&conversation, &luis, "Hola").await?;

    let url = format!("/conversations/{}", conversation.id);

    assert_eq!(has_unread_once_shown(&app, &ana, &url).await, false);

    Ok(())
}

#[laravel::test]
async fn hu_05_12_an_unread_reply_lights_the_dot_until_its_thread_is_opened(app: Application) -> laravel::Result<()> {
    let (ana, luis, conversation) = pair().await?;
    let message = say(&conversation, &ana, "Tema").await?;
    app.post(format!(
        "/conversations/{}/messages/{}/replies",
        conversation.id, message.id
    ))
    .acting_as(&luis)
    .form(support::message("Respuesta"))
    .await;

    assert_eq!(has_unread_once_shown(&app, &ana, "/").await, true);
    let thread = format!("/conversations/{}?thread={}", conversation.id, message.id);
    assert_eq!(has_unread_once_shown(&app, &ana, &thread).await, false);

    Ok(())
}

#[laravel::test]
async fn hu_05_14_the_dot_is_live_and_survives_partial_reloads(app: Application) -> laravel::Result<()> {
    let (ana, luis, conversation) = pair().await?;
    let page = app.get("/password/edit").acting_as(&ana).await.assert_inertia();
    assert!(page.page().metadata.live_props.contains_key("hasUnread"));

    say(&conversation, &luis, "Hola").await?;

    page.reload_only(&["can"]).await.equals("hasUnread", true);

    Ok(())
}
