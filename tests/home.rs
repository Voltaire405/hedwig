use app::models::{Conversation, Message, User};
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn hu_03_1_a_guest_is_sent_to_the_login(app: Application) -> laravel::Result<()> {
    User::factory().create().await?;

    app.get("/").await.assert_redirect_to("/login");

    Ok(())
}

#[laravel::test]
async fn a_user_sees_the_home_with_their_name_email_and_role(app: Application) -> laravel::Result<()> {
    let user = User::factory().admin().create().await?;

    app.get("/")
        .acting_as(&user)
        .await
        .assert_inertia()
        .component("Home")
        .scope("auth.user", |shared| {
            shared
                .equals("id", user.id)
                .equals("name", &user.name)
                .equals("email", &user.email)
                .equals("role", "admin")
        });

    Ok(())
}

#[laravel::test]
async fn hu_03_1_a_guest_opening_a_missing_address_is_sent_to_the_login(app: Application) -> laravel::Result<()> {
    User::factory().create().await?;

    app.get("/no-existe").await.assert_redirect_to("/login");

    Ok(())
}

#[laravel::test]
async fn a_user_opening_a_missing_address_gets_not_found(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.get("/no-existe")
        .acting_as(&user)
        .await
        .assert_not_found()
        .assert_inertia()
        .component("Error")
        .equals("error.status", 404);

    Ok(())
}

#[laravel::test]
async fn hu_05_8_home_shows_the_list_of_conversaciones(app: Application) -> laravel::Result<()> {
    let ana = create!(User::factory() { name: "Ana Pérez", email: "ana@hedwig.test" }).await?;
    let luis = create!(User::factory() { name: "Luis Gómez", email: "luis@hedwig.test" }).await?;
    let conversation = Conversation::between(&ana, &luis).await?;
    create!(Message {
        conversation_id: conversation.id,
        user_id: luis.id,
        body: "Hola, Ana"
    })
    .await?;

    let page = app.get("/").acting_as(&ana).await.assert_inertia();
    page.component("Home")
        .has_count("conversations", 1)
        .equals("conversations.0.participant.name", "Luis Gómez")
        .equals("conversations.0.last_message.body", "Hola, Ana")
        .equals("conversations.0.unread", 1);
    assert!(page.page().metadata.live_props.contains_key("conversations"));

    Ok(())
}
