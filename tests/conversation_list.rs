use app::models::{Attachment, Conversation, Message, User};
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

async fn attach(message: &Message, names: &[&str]) -> laravel::Result<()> {
    for (position, name) in names.iter().enumerate() {
        create!(Attachment::factory() {
            conversation_id: message.conversation_id,
            user_id: message.user_id,
            message_id: Some(message.id),
            position: Some(position as i32),
            name: *name,
        })
        .await?;
    }

    Ok(())
}

async fn assert_last_excerpt(app: &Application, viewer: &User, expected: &str) {
    app.get("/conversations")
        .acting_as(viewer)
        .await
        .assert_inertia()
        .has_count("conversations", 1)
        .equals("conversations.0.last_message.body", expected);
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
        .header(support::CONVERSATION_READ, support::EVERYTHING)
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
        .header(support::CONVERSATION_READ, support::EVERYTHING)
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

#[laravel::test]
async fn hu_05_15_a_last_message_with_one_file_and_no_text_shows_the_file_name(
    app: Application,
) -> laravel::Result<()> {
    let ana = named("Ana").await?;
    let luis = named("Luis").await?;
    let conversation = Conversation::between(&ana, &luis).await?;
    let message = create!(Message {
        conversation_id: conversation.id,
        user_id: luis.id
    })
    .await?;
    attach(&message, &["informe.pdf"]).await?;

    app.get("/conversations")
        .acting_as(&ana)
        .await
        .assert_inertia()
        .equals("conversations.0.last_message.body", "informe.pdf");

    Ok(())
}

#[laravel::test]
async fn hu_05_15_with_several_files_and_no_text_the_excerpt_names_the_first_and_counts_the_rest(
    app: Application,
) -> laravel::Result<()> {
    let ana = named("Ana").await?;
    let luis = named("Luis").await?;
    let conversation = Conversation::between(&ana, &luis).await?;
    let message = create!(Message {
        conversation_id: conversation.id,
        user_id: luis.id
    })
    .await?;
    attach(&message, &["informe.pdf", "anexo.xlsx", "foto.png"]).await?;

    assert_last_excerpt(&app, &ana, "informe.pdf y 2 archivos más").await;

    Ok(())
}

#[laravel::test]
async fn hu_05_15_the_first_file_is_the_one_in_the_first_position(app: Application) -> laravel::Result<()> {
    let ana = named("Ana").await?;
    let luis = named("Luis").await?;
    let conversation = Conversation::between(&ana, &luis).await?;
    let message = create!(Message {
        conversation_id: conversation.id,
        user_id: luis.id
    })
    .await?;
    for (position, name) in [(1, "segundo.pdf"), (0, "primero.pdf")] {
        create!(Attachment::factory() {
            conversation_id: conversation.id,
            user_id: luis.id,
            message_id: Some(message.id),
            position: Some(position),
            name,
        })
        .await?;
    }

    assert_last_excerpt(&app, &ana, "primero.pdf y 1 archivo más").await;

    Ok(())
}

#[laravel::test]
async fn hu_05_15_the_text_is_the_excerpt_even_when_the_message_carries_files(app: Application) -> laravel::Result<()> {
    let ana = named("Ana").await?;
    let luis = named("Luis").await?;
    let conversation = Conversation::between(&ana, &luis).await?;
    let message = say(&conversation, &luis, "Te paso el informe").await?;
    attach(&message, &["informe.pdf", "anexo.xlsx"]).await?;

    assert_last_excerpt(&app, &ana, "Te paso el informe").await;

    Ok(())
}

#[laravel::test]
async fn hu_05_15_a_reply_with_only_files_gives_its_file_name_to_the_list(app: Application) -> laravel::Result<()> {
    let ana = named("Ana").await?;
    let luis = named("Luis").await?;
    let conversation = Conversation::between(&ana, &luis).await?;
    let parent = say(&conversation, &ana, "¿Me pasas el informe?").await?;
    let reply = create!(Message {
        conversation_id: conversation.id,
        user_id: luis.id,
        parent_id: parent.id,
    })
    .await?;
    attach(&reply, &["informe.pdf"]).await?;

    assert_last_excerpt(&app, &ana, "informe.pdf").await;

    Ok(())
}
