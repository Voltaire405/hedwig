use laravel::testing::prelude::*;

#[laravel::test]
async fn hu_03_1_a_guest_is_sent_to_the_login(app: Application) {
    app.get("/").await.assert_redirect_to("/login");
}
