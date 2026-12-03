use app::events::MessageSent;
use app::models::{Conversation, Message, User};
use laravel::broadcast;
use laravel::model::create;
use laravel::testing::prelude::*;

mod support;

async fn pair() -> laravel::Result<(User, User, Conversation)> {
    let ana = create!(User::factory() { name: "Ana Pérez", email: "ana@hedwig.test" }).await?;
    let luis = create!(User::factory() { name: "Luis Gómez", email: "luis@hedwig.test" }).await?;
    let conversation = Conversation::between(&ana, &luis).await?;

    Ok((ana, luis, conversation))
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
