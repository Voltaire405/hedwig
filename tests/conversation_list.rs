use app::models::{Conversation, Message, User};
use laravel::model::create;
use laravel::testing::prelude::*;

mod support;

async fn named(name: &str) -> laravel::Result<User> {
    create!(User::factory() { name }).await
}

async fn say(conversation: &Conversation, sender: &User, body: &str) -> laravel::Result<Message> {
    create!(Message {
        conversation_id: conversation.id,
        user_id: sender.id,
        body,
    })
    .await
}

#[laravel::test]
async fn hu_05_7_a_user_without_conversations_has_an_empty_list(app: Application) -> laravel::Result<()> {
    let ana = named("Ana").await?;

    app.get("/conversations")
        .acting_as(&ana)
        .await
        .assert_inertia()
        .component("Conversations/Index")
        .has_count("conversations", 0);

    Ok(())
}

#[laravel::test]
async fn hu_01_5_a_conversation_without_messages_is_not_listed(app: Application) -> laravel::Result<()> {
    let ana = named("Ana").await?;
    let luis = named("Luis").await?;
    Conversation::between(&ana, &luis).await?;

    for user in [&ana, &luis] {
        app.get("/conversations")
            .acting_as(user)
            .await
            .assert_inertia()
            .has_count("conversations", 0);
    }

    Ok(())
}

#[laravel::test]
async fn hu_05_1_the_most_recent_conversation_comes_first(app: Application) -> laravel::Result<()> {
    let ana = named("Ana").await?;
    let luis = named("Luis").await?;
    let eva = named("Eva").await?;
    let with_luis = Conversation::between(&ana, &luis).await?;
    let with_eva = Conversation::between(&ana, &eva).await?;
    say(&with_luis, &luis, "Primero").await?;
    say(&with_eva, &eva, "Segundo").await?;
    say(&with_luis, &ana, "Tercero").await?;

    app.get("/conversations")
        .acting_as(&ana)
        .await
        .assert_inertia()
        .has_count("conversations", 2)
        .equals("conversations.0.id", with_luis.id)
        .equals("conversations.1.id", with_eva.id);

    Ok(())
}

#[laravel::test]
async fn hu_05_2_each_conversation_shows_the_other_participant_and_the_last_message(
    app: Application,
) -> laravel::Result<()> {
    let ana = named("Ana").await?;
    let luis = named("Luis").await?;
    let conversation = Conversation::between(&ana, &luis).await?;
    say(&conversation, &luis, "Hola").await?;
    say(&conversation, &ana, "¿Qué tal?").await?;

    app.get("/conversations")
        .acting_as(&ana)
        .await
        .assert_inertia()
        .first("conversations", |item| {
            item.equals("participant.name", "Luis")
                .equals("last_message.body", "¿Qué tal?")
                .equals("last_message.mine", true)
                .has("last_message.sent_at")
                .etc()
        });

    Ok(())
}

#[laravel::test]
async fn hu_05_2_the_excerpt_is_cut_to_100_characters(app: Application) -> laravel::Result<()> {
    let ana = named("Ana").await?;
    let luis = named("Luis").await?;
    let conversation = Conversation::between(&ana, &luis).await?;
    say(&conversation, &luis, &"ñ".repeat(150)).await?;

    app.get("/conversations")
        .acting_as(&ana)
        .await
        .assert_inertia()
        .equals("conversations.0.last_message.body", "ñ".repeat(100));

    Ok(())
}

#[laravel::test]
async fn hu_05_3_messages_from_the_other_participant_are_unread_until_opened(app: Application) -> laravel::Result<()> {
    let ana = named("Ana").await?;
    let luis = named("Luis").await?;
    let conversation = Conversation::between(&ana, &luis).await?;
    say(&conversation, &luis, "Uno").await?;
    say(&conversation, &luis, "Dos").await?;

    app.get("/conversations")
        .acting_as(&ana)
        .await
        .assert_inertia()
        .equals("conversations.0.unread", 2);

    app.get(format!("/conversations/{}", conversation.id))
        .acting_as(&ana)
        .await
        .assert_ok();

    app.get("/conversations")
        .acting_as(&ana)
        .await
        .assert_inertia()
        .equals("conversations.0.unread", 0);

    say(&conversation, &luis, "Tres").await?;
    app.get("/conversations")
        .acting_as(&ana)
        .await
        .assert_inertia()
        .equals("conversations.0.unread", 1);

    Ok(())
}

#[laravel::test]
async fn hu_05_5_own_messages_are_never_unread(app: Application) -> laravel::Result<()> {
    let ana = named("Ana").await?;
    let luis = named("Luis").await?;
    let with_luis = Conversation::between(&ana, &luis).await?;
    let with_herself = Conversation::between(&ana, &ana).await?;
    say(&with_luis, &ana, "Hola").await?;
    say(&with_herself, &ana, "Nota").await?;

    app.get("/conversations")
        .acting_as(&ana)
        .await
        .assert_inertia()
        .has_count("conversations", 2)
        .each("conversations", |item| item.equals("unread", 0).etc());

    Ok(())
}

#[laravel::test]
async fn hu_05_2_the_conversation_with_oneself_shows_the_user(app: Application) -> laravel::Result<()> {
    let ana = named("Ana").await?;
    let conversation = Conversation::between(&ana, &ana).await?;
    say(&conversation, &ana, "Nota").await?;

    app.get("/conversations")
        .acting_as(&ana)
        .await
        .assert_inertia()
        .equals("conversations.0.participant.name", "Ana")
        .equals("conversations.0.participant.myself", true);

    Ok(())
}

#[laravel::test]
async fn the_list_is_shared_with_the_open_conversation(app: Application) -> laravel::Result<()> {
    let ana = named("Ana").await?;
    let luis = named("Luis").await?;
    let conversation = Conversation::between(&ana, &luis).await?;
    say(&conversation, &luis, "Hola").await?;

    app.get(format!("/conversations/{}", conversation.id))
        .acting_as(&ana)
        .await
        .assert_inertia()
        .has_count("conversations", 1)
        .equals("conversations.0.unread", 0);

    Ok(())
}

#[laravel::test]
async fn hu_03_1_a_guest_is_sent_to_the_login(app: Application) -> laravel::Result<()> {
    support::admin().await?;

    app.get("/conversations").await.assert_redirect_to("/login");

    Ok(())
}
