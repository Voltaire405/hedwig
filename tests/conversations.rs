use app::models::{Conversation, User};
use laravel::model::create;
use laravel::testing::prelude::*;
use serde_json::json;

mod support;

async fn user_named(name: &str, email: &str) -> laravel::Result<User> {
    create!(User::factory() { name, email }).await
}

#[laravel::test]
async fn hu_03_1_a_guest_is_sent_to_the_login(app: Application) -> laravel::Result<()> {
    support::admin().await?;

    app.get("/conversations/create").await.assert_redirect_to("/login");

    Ok(())
}

#[laravel::test]
async fn hu_01_1_finds_users_by_part_of_their_name(app: Application) -> laravel::Result<()> {
    let ana = user_named("Ana Pérez", "ana@hedwig.test").await?;
    let luis = user_named("Luis Gómez", "luis@hedwig.test").await?;

    app.get("/conversations/create?q=gómez")
        .acting_as(&ana)
        .await
        .assert_inertia()
        .component("Conversations/Create")
        .has_count("users", 1)
        .contains(
            "users",
            json!({ "id": luis.id, "name": "Luis Gómez", "email": "luis@hedwig.test" }),
        );

    Ok(())
}

#[laravel::test]
async fn hu_01_1_finds_users_by_part_of_their_email(app: Application) -> laravel::Result<()> {
    let ana = user_named("Ana Pérez", "ana@hedwig.test").await?;
    let luis = user_named("Luis Gómez", "luis.gomez@hedwig.test").await?;

    app.get("/conversations/create?q=LUIS.G")
        .acting_as(&ana)
        .await
        .assert_inertia()
        .has_count("users", 1)
        .equals("users.0.id", luis.id);

    Ok(())
}

#[laravel::test]
async fn hu_01_2_the_search_includes_administradores_and_the_user_themselves(app: Application) -> laravel::Result<()> {
    let ana = user_named("Ana Pérez", "ana@hedwig.test").await?;
    create!(User::factory().admin() { name: "Andrés Ruiz", email: "andres@hedwig.test" }).await?;

    app.get("/conversations/create?q=an")
        .acting_as(&ana)
        .await
        .assert_inertia()
        .has_count("users", 2);

    Ok(())
}

#[laravel::test]
async fn hu_01_6_a_search_without_matches_returns_no_users(app: Application) -> laravel::Result<()> {
    let ana = user_named("Ana Pérez", "ana@hedwig.test").await?;

    app.get("/conversations/create?q=zzz")
        .acting_as(&ana)
        .await
        .assert_inertia()
        .has_count("users", 0);

    Ok(())
}

#[laravel::test]
async fn hu_01_4_opening_a_conversation_with_a_new_user_shows_it_empty(app: Application) -> laravel::Result<()> {
    let ana = user_named("Ana Pérez", "ana@hedwig.test").await?;
    let luis = user_named("Luis Gómez", "luis@hedwig.test").await?;

    app.post("/conversations")
        .acting_as(&ana)
        .form([("user_id", luis.id.to_string())])
        .follow_redirects()
        .await
        .assert_inertia()
        .component("Conversations/Show")
        .equals(
            "participant",
            json!({ "id": luis.id, "name": "Luis Gómez", "email": "luis@hedwig.test" }),
        );

    Ok(())
}

#[laravel::test]
async fn hu_01_3_there_is_a_single_conversation_per_pair(app: Application) -> laravel::Result<()> {
    let ana = user_named("Ana Pérez", "ana@hedwig.test").await?;
    let luis = user_named("Luis Gómez", "luis@hedwig.test").await?;

    let first = app
        .post("/conversations")
        .acting_as(&ana)
        .form([("user_id", luis.id.to_string())])
        .await;
    let second = app
        .post("/conversations")
        .acting_as(&luis)
        .form([("user_id", ana.id.to_string())])
        .await;

    let conversation = Conversation::query().first_or_fail().await?;
    first.assert_redirect_to(format!("/conversations/{}", conversation.id));
    second.assert_redirect_to(format!("/conversations/{}", conversation.id));
    assert_eq!(Conversation::query().count().await?, 1);

    Ok(())
}

#[laravel::test]
async fn hu_01_2_a_user_can_open_a_conversation_with_themselves(app: Application) -> laravel::Result<()> {
    let ana = user_named("Ana Pérez", "ana@hedwig.test").await?;

    for _ in 0..2 {
        app.post("/conversations")
            .acting_as(&ana)
            .form([("user_id", ana.id.to_string())])
            .follow_redirects()
            .await
            .assert_inertia()
            .equals("participant.id", ana.id);
    }
    assert_eq!(Conversation::query().count().await?, 1);

    Ok(())
}

#[laravel::test]
async fn a_conversation_needs_an_existing_user(app: Application) -> laravel::Result<()> {
    let ana = user_named("Ana Pérez", "ana@hedwig.test").await?;

    app.post("/conversations")
        .acting_as(&ana)
        .from("/conversations/create")
        .form([("user_id", "999999")])
        .await
        .assert_redirect_back_with_errors(&["user_id"]);

    Ok(())
}

#[laravel::test]
async fn hu_04_5_another_user_cannot_open_the_conversation(app: Application) -> laravel::Result<()> {
    let ana = user_named("Ana Pérez", "ana@hedwig.test").await?;
    let luis = user_named("Luis Gómez", "luis@hedwig.test").await?;
    let admin = support::admin().await?;
    let conversation = Conversation::between(&ana, &luis).await?;

    app.get(format!("/conversations/{}", conversation.id))
        .acting_as(&admin)
        .await
        .assert_not_found();

    Ok(())
}
