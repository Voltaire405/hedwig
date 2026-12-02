use app::models::User;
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

    app.get("/no-existe").acting_as(&user).await.assert_not_found();

    Ok(())
}
