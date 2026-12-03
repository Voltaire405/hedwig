use app::http::handlers::notification_prompt::DISMISSED;
use laravel::testing::prelude::*;
use support::{PASSWORD, log_in, user};

mod support;

#[laravel::test]
async fn hu_08_1_a_user_who_logs_in_is_offered_notifications(app: Application) -> laravel::Result<()> {
    let user = user().await?;

    app.get("/")
        .acting_as(&user)
        .await
        .assert_inertia()
        .equals("notificationPrompt", true);

    Ok(())
}

#[laravel::test]
async fn a_guest_dismissing_the_invitation_is_sent_to_the_login(app: Application) -> laravel::Result<()> {
    user().await?;

    app.delete("/notification-prompt").await.assert_redirect_to("/login");

    Ok(())
}

#[laravel::test]
async fn hu_08_4_a_dismissed_invitation_stays_hidden_for_the_session(app: Application) -> laravel::Result<()> {
    user().await?;
    let login = log_in(&app, PASSWORD).await;

    let dismissal = app.delete("/notification-prompt").with_cookies_from(&login).await;
    dismissal.assert_redirect();

    app.get("/")
        .with_cookies_from(&dismissal)
        .await
        .assert_inertia()
        .equals("notificationPrompt", false);

    Ok(())
}

#[laravel::test]
async fn hu_08_4_a_dismissed_invitation_stays_hidden_when_remember_me_reopens_the_session(
    app: Application,
) -> laravel::Result<()> {
    user().await?;
    let login = app
        .post("/login")
        .form([("email", "ana@hedwig.test"), ("password", PASSWORD), ("remember", "on")])
        .await;
    let dismissal = app.delete("/notification-prompt").with_cookies_from(&login).await;

    app.travel(1.days());

    app.get("/")
        .with_cookies_from(&dismissal)
        .cookie(
            "remember_web",
            login.cookie("remember_web").expect("the remember cookie is issued"),
        )
        .await
        .assert_inertia()
        .equals("notificationPrompt", false);

    Ok(())
}

#[laravel::test]
async fn hu_08_4_the_invitation_returns_on_the_next_login(app: Application) -> laravel::Result<()> {
    user().await?;
    let login = log_in(&app, PASSWORD).await;
    let dismissal = app.delete("/notification-prompt").with_cookies_from(&login).await;
    let logout = app.delete("/logout").with_cookies_from(&dismissal).await;

    let login_again = app
        .post("/login")
        .with_cookies_from(&logout)
        .form([("email", "ana@hedwig.test"), ("password", PASSWORD)])
        .await;

    login_again.assert_cookie_expired(DISMISSED);
    app.get("/")
        .with_cookies_from(&login_again)
        .await
        .assert_inertia()
        .equals("notificationPrompt", true);

    Ok(())
}
