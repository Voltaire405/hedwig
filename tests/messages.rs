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

fn messages_url(conversation: &Conversation) -> String {
    format!("/conversations/{}/messages", conversation.id)
}

#[laravel::test]
async fn hu_02_1_a_sent_message_appears_in_the_conversation(app: Application) -> laravel::Result<()> {
    let (ana, _, conversation) = pair().await?;

    app.post(messages_url(&conversation))
        .acting_as(&ana)
        .form(support::message("Hola, Luis"))
        .follow_redirects()
        .await
        .assert_inertia()
        .component("Conversations/Show")
        .has_count("messages", 1)
        .first("messages", |message| {
            message
                .equals("body", "Hola, Luis")
                .equals("sender.name", "Ana Pérez")
                .has("sent_at")
                .etc()
        });

    Ok(())
}

#[laravel::test]
async fn hu_02_2_a_message_has_at_most_4000_characters(app: Application) -> laravel::Result<()> {
    let (ana, _, conversation) = pair().await?;

    app.post(messages_url(&conversation))
        .acting_as(&ana)
        .form(support::message("ñ".repeat(4000)))
        .await
        .assert_redirect();
    app.post(messages_url(&conversation))
        .acting_as(&ana)
        .from(&format!("/conversations/{}", conversation.id))
        .form(support::message("ñ".repeat(4001)))
        .await
        .assert_redirect_back_with_errors(&["body"]);

    assert_eq!(Message::query().count().await?, 1);
    Ok(())
}

#[laravel::test]
async fn hu_02_8_the_limit_counts_an_emoji_as_one_character(app: Application) -> laravel::Result<()> {
    let (ana, _, conversation) = pair().await?;

    app.post(messages_url(&conversation))
        .acting_as(&ana)
        .form(support::message("😀".repeat(4000)))
        .await
        .assert_redirect_to(format!("/conversations/{}", conversation.id));

    assert_eq!(Message::query().count().await?, 1);
    Ok(())
}

#[laravel::test]
async fn hu_02_8_the_limit_counts_a_line_break_as_one_character(app: Application) -> laravel::Result<()> {
    let (ana, _, conversation) = pair().await?;

    app.post(messages_url(&conversation))
        .acting_as(&ana)
        .form(support::message("a\n".repeat(2000)))
        .await
        .assert_redirect_to(format!("/conversations/{}", conversation.id));

    assert_eq!(Message::query().count().await?, 1);
    Ok(())
}

#[laravel::test]
async fn hu_02_2_a_blank_message_is_not_sent(app: Application) -> laravel::Result<()> {
    let (ana, _, conversation) = pair().await?;

    for body in ["", "   ", " \n\n \n"] {
        app.post(messages_url(&conversation))
            .acting_as(&ana)
            .from(&format!("/conversations/{}", conversation.id))
            .form(support::message(body))
            .await
            .assert_redirect_back_with_errors(&["body"]);
    }

    assert_eq!(Message::query().count().await?, 0);
    Ok(())
}

#[laravel::test]
async fn hu_02_3_line_breaks_are_kept(app: Application) -> laravel::Result<()> {
    let (ana, luis, conversation) = pair().await?;

    app.post(messages_url(&conversation))
        .acting_as(&ana)
        .form(support::message("Primera línea\n\nTercera <b>línea</b>"))
        .await;

    app.get(format!("/conversations/{}", conversation.id))
        .acting_as(&luis)
        .await
        .assert_inertia()
        .equals("messages.0.body", "Primera línea\n\nTercera <b>línea</b>");

    Ok(())
}

#[laravel::test]
async fn hu_02_4_only_participants_can_send(app: Application) -> laravel::Result<()> {
    let (_, _, conversation) = pair().await?;
    let admin = support::admin().await?;

    app.post(messages_url(&conversation))
        .acting_as(&admin)
        .form(support::message("Hola"))
        .await
        .assert_not_found();

    assert_eq!(Message::query().count().await?, 0);
    Ok(())
}

#[laravel::test]
async fn hu_04_1_messages_are_shown_from_oldest_to_newest(app: Application) -> laravel::Result<()> {
    let (ana, luis, conversation) = pair().await?;

    for (sender, body) in [(&ana, "Uno"), (&luis, "Dos"), (&ana, "Tres")] {
        app.post(messages_url(&conversation))
            .acting_as(sender)
            .form(support::message(body))
            .await;
    }

    app.get(format!("/conversations/{}", conversation.id))
        .acting_as(&ana)
        .await
        .assert_inertia()
        .has_count("messages", 3)
        .equals("messages.0.body", "Uno")
        .equals("messages.1.sender.name", "Luis Gómez")
        .equals("messages.2.body", "Tres");

    Ok(())
}

#[laravel::test]
async fn hu_04_1_only_the_most_recent_messages_are_shown_first(app: Application) -> laravel::Result<()> {
    let (ana, _, conversation) = pair().await?;
    for index in 1..=60 {
        create!(Message {
            conversation_id: conversation.id,
            user_id: ana.id,
            body: format!("Mensaje {index}"),
        })
        .await?;
    }

    app.get(format!("/conversations/{}", conversation.id))
        .acting_as(&ana)
        .await
        .assert_inertia()
        .has_count("messages", 50)
        .equals("messages.0.body", "Mensaje 11")
        .equals("messages.49.body", "Mensaje 60");

    Ok(())
}

#[laravel::test]
async fn hu_02_6_retrying_a_message_that_did_arrive_does_not_duplicate_it(app: Application) -> laravel::Result<()> {
    let (ana, _, conversation) = pair().await?;
    let form = support::message("Hola, Luis");

    for _ in 0..2 {
        app.post(messages_url(&conversation))
            .acting_as(&ana)
            .form(form.clone())
            .await
            .assert_redirect_to(format!("/conversations/{}", conversation.id));
    }

    assert_eq!(Message::query().count().await?, 1);

    Ok(())
}

#[laravel::test]
async fn hu_02_6_a_message_needs_its_client_identifier(app: Application) -> laravel::Result<()> {
    let (ana, _, conversation) = pair().await?;

    app.post(messages_url(&conversation))
        .acting_as(&ana)
        .from(&format!("/conversations/{}", conversation.id))
        .form([("body", "Hola")])
        .await
        .assert_redirect_back_with_errors(&["client_id"]);

    Ok(())
}
