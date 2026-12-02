use app::models::User;
use laravel::testing::prelude::*;

#[laravel::test]
async fn hu_03_1_a_guest_is_sent_to_the_login(app: Application) {
    app.get("/").await.assert_redirect_to("/login");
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
