use app::models::{Conversation, User};
use laravel::model::create;
use laravel::testing::TestResponse;
use laravel::testing::prelude::*;
use support::{PASSWORD, log_in, user};

mod support;

#[laravel::test]
async fn a_guest_sees_the_login_page(app: Application) -> laravel::Result<()> {
    user().await?;

    app.get("/login").await.assert_inertia().component("Auth/Login");

    Ok(())
}

#[laravel::test]
async fn hu_03_2_valid_credentials_lead_to_the_home(app: Application) -> laravel::Result<()> {
    let user = user().await?;

    log_in(&app, PASSWORD)
        .await
        .assert_redirect_to("/")
        .assert_authenticated_as(&user);

    Ok(())
}

#[laravel::test]
async fn hu_03_2_the_email_is_not_case_sensitive(app: Application) -> laravel::Result<()> {
    let user = user().await?;

    app.post("/login")
        .form([("email", "Ana@Hedwig.TEST"), ("password", PASSWORD)])
        .await
        .assert_redirect_to("/")
        .assert_authenticated_as(&user);

    Ok(())
}

#[laravel::test]
async fn hu_03_2_valid_credentials_lead_back_to_the_requested_page(app: Application) -> laravel::Result<()> {
    let user = user().await?;
    let requested = app.get("/?seccion=mensajes").await;

    app.post("/login")
        .with_cookies_from(&requested)
        .form([("email", "ana@hedwig.test"), ("password", PASSWORD)])
        .await
        .assert_redirect_to("/?seccion=mensajes")
        .assert_authenticated_as(&user);

    Ok(())
}

#[laravel::test]
async fn hu_03_3_a_wrong_password_gets_the_generic_message(app: Application) -> laravel::Result<()> {
    user().await?;

    app.post("/login")
        .from("/login")
        .form([("email", "ana@hedwig.test"), ("password", "Incorrecta#1")])
        .await
        .assert_redirect_back_with_errors(&["email"])
        .assert_invalid_messages(&[("email", "Las credenciales no son válidas")])
        .assert_valid(&["password"])
        .assert_guest();

    Ok(())
}

#[laravel::test]
async fn hu_03_3_an_unknown_email_gets_the_same_generic_message(app: Application) -> laravel::Result<()> {
    user().await?;

    app.post("/login")
        .from("/login")
        .form([("email", "nadie@hedwig.test"), ("password", PASSWORD)])
        .await
        .assert_redirect_back_with_errors(&["email"])
        .assert_invalid_messages(&[("email", "Las credenciales no son válidas")])
        .assert_valid(&["password"])
        .assert_guest();

    Ok(())
}

#[laravel::test]
async fn hu_03_5_remember_me_keeps_the_user_signed_in_across_browser_restarts(app: Application) -> laravel::Result<()> {
    user().await?;

    let response = app
        .post("/login")
        .form([("email", "ana@hedwig.test"), ("password", PASSWORD), ("remember", "on")])
        .await;
    let remember = response.cookie("remember_web").expect("the remember cookie is issued");

    app.get("/").cookie("remember_web", remember).await.assert_ok();

    Ok(())
}

#[laravel::test]
async fn hu_03_5_without_remember_me_no_remember_cookie_is_issued(app: Application) -> laravel::Result<()> {
    user().await?;

    log_in(&app, PASSWORD).await.assert_cookie_missing("remember_web");

    Ok(())
}

#[laravel::test]
async fn hu_03_6_a_signed_in_user_opening_the_login_goes_to_the_home(app: Application) -> laravel::Result<()> {
    let user = user().await?;

    app.get("/login").acting_as(&user).await.assert_redirect_to("/");

    Ok(())
}

#[laravel::test]
async fn hu_03_5_remember_me_is_accepted_as_the_login_form_sends_it(app: Application) -> laravel::Result<()> {
    user().await?;

    app.post("/login")
        .json(json!({ "email": "ana@hedwig.test", "password": PASSWORD, "remember": "on" }))
        .await
        .assert_cookie_present("remember_web");

    Ok(())
}

#[laravel::test]
async fn hu_04_1_signing_out_leads_to_the_login_as_a_guest(app: Application) -> laravel::Result<()> {
    user().await?;
    let login = log_in(&app, PASSWORD).await;

    let logout = app.delete("/logout").with_cookies_from(&login).await;
    logout.assert_redirect_to("/login");

    app.get("/")
        .with_cookies_from(&logout)
        .await
        .assert_redirect_to("/login")
        .assert_guest();

    Ok(())
}

#[laravel::test]
async fn hu_04_2_after_signing_out_the_previous_remember_cookie_no_longer_signs_in(
    app: Application,
) -> laravel::Result<()> {
    user().await?;

    let login = app
        .post("/login")
        .form([("email", "ana@hedwig.test"), ("password", PASSWORD), ("remember", "on")])
        .await;
    let remember = login.cookie("remember_web").expect("the remember cookie is issued");

    app.delete("/logout")
        .with_cookies_from(&login)
        .await
        .assert_redirect_to("/login");

    app.get("/")
        .cookie("remember_web", remember)
        .await
        .assert_redirect_to("/login")
        .assert_guest();

    Ok(())
}

#[laravel::test]
async fn hu_04_4_signing_out_keeps_the_other_open_sessions(app: Application) -> laravel::Result<()> {
    let user = user().await?;
    let credentials = [("email", "ana@hedwig.test"), ("password", PASSWORD)];
    let this_browser = app.post("/login").form(credentials).await;
    let other_browser = app.post("/login").form(credentials).await;

    app.delete("/logout")
        .with_cookies_from(&this_browser)
        .await
        .assert_redirect_to("/login");

    app.get("/")
        .with_cookies_from(&other_browser)
        .await
        .assert_ok()
        .assert_authenticated_as(&user);

    Ok(())
}

#[laravel::test]
async fn a_guest_signing_out_is_sent_to_the_login(app: Application) -> laravel::Result<()> {
    user().await?;

    app.delete("/logout").await.assert_redirect_to("/login");

    Ok(())
}

async fn fail_to_log_in(app: &Application, email: &str, times: usize) {
    for _ in 0..times {
        app.post("/login")
            .form([("email", email), ("password", "Incorrecta#1")])
            .await;
    }
}

#[laravel::test]
async fn hu_03_4_after_five_failures_the_email_is_locked_for_a_minute_even_with_the_right_password(
    app: Application,
) -> laravel::Result<()> {
    user().await?;
    app.freeze_time();
    fail_to_log_in(&app, "ana@hedwig.test", 5).await;

    app.post("/login")
        .from("/login")
        .form([("email", "ana@hedwig.test"), ("password", PASSWORD)])
        .await
        .assert_redirect_back_with_errors(&["email"])
        .assert_invalid_messages(&[("email", "Demasiados intentos. Vuelve a intentarlo en 60 segundos.")])
        .assert_guest();

    app.travel(30.seconds());

    app.post("/login")
        .from("/login")
        .form([("email", "ana@hedwig.test"), ("password", PASSWORD)])
        .await
        .assert_invalid_messages(&[("email", "Demasiados intentos. Vuelve a intentarlo en 30 segundos.")])
        .assert_guest();

    app.travel(29.seconds());

    app.post("/login")
        .from("/login")
        .form([("email", "ana@hedwig.test"), ("password", PASSWORD)])
        .await
        .assert_invalid_messages(&[("email", "Demasiados intentos. Vuelve a intentarlo en 1 segundo.")])
        .assert_guest();

    app.travel(1.seconds());

    log_in(&app, PASSWORD)
        .await
        .assert_redirect_to("/")
        .assert_authenticated();

    Ok(())
}

#[laravel::test]
async fn hu_03_4_four_failures_do_not_lock_the_email(app: Application) -> laravel::Result<()> {
    let user = user().await?;
    fail_to_log_in(&app, "ana@hedwig.test", 4).await;

    log_in(&app, PASSWORD)
        .await
        .assert_redirect_to("/")
        .assert_authenticated_as(&user);

    Ok(())
}

#[laravel::test]
async fn hu_03_4_the_lockout_does_not_affect_another_email(app: Application) -> laravel::Result<()> {
    user().await?;
    let other = create!(User::factory() { email: "luis@hedwig.test", password: PASSWORD }).await?;
    fail_to_log_in(&app, "ana@hedwig.test", 5).await;

    app.post("/login")
        .form([("email", "luis@hedwig.test"), ("password", PASSWORD)])
        .await
        .assert_redirect_to("/")
        .assert_authenticated_as(&other);

    Ok(())
}

#[laravel::test]
async fn hu_03_4_failures_in_another_capitalisation_count_for_the_same_email(app: Application) -> laravel::Result<()> {
    user().await?;
    fail_to_log_in(&app, "Ana@Hedwig.TEST", 5).await;

    app.post("/login")
        .from("/login")
        .form([("email", "ana@hedwig.test"), ("password", PASSWORD)])
        .await
        .assert_redirect_back_with_errors(&["email"])
        .assert_guest();

    Ok(())
}

#[laravel::test]
async fn hu_03_4_a_successful_login_clears_the_failures(app: Application) -> laravel::Result<()> {
    let user = user().await?;
    fail_to_log_in(&app, "ana@hedwig.test", 4).await;
    app.post("/login")
        .form([("email", "ana@hedwig.test"), ("password", PASSWORD)])
        .await;
    fail_to_log_in(&app, "ana@hedwig.test", 4).await;

    log_in(&app, PASSWORD)
        .await
        .assert_redirect_to("/")
        .assert_authenticated_as(&user);

    Ok(())
}

#[laravel::test]
async fn hu_03_3_a_password_over_72_bytes_gets_the_generic_message(app: Application) -> laravel::Result<()> {
    user().await?;
    let too_long = "a".repeat(73);

    app.post("/login")
        .from("/login")
        .form([("email", "ana@hedwig.test"), ("password", too_long.as_str())])
        .await
        .assert_redirect_back_with_errors(&["email"])
        .assert_invalid_messages(&[("email", "Las credenciales no son válidas")])
        .assert_valid(&["password"])
        .assert_guest();

    Ok(())
}

#[laravel::test]
async fn hu_03_3_the_first_72_bytes_of_the_password_are_not_enough(app: Application) -> laravel::Result<()> {
    let exactly_72 = format!("Aa1#{}", "x".repeat(68));
    create!(User::factory() { email: "ana@hedwig.test", password: exactly_72.as_str() }).await?;

    app.post("/login")
        .form([
            ("email", "ana@hedwig.test"),
            ("password", format!("{exactly_72}y").as_str()),
        ])
        .await
        .assert_guest();

    Ok(())
}

#[laravel::test]
async fn hu_03_4_passwords_over_72_bytes_count_as_failed_attempts(app: Application) -> laravel::Result<()> {
    user().await?;
    let too_long = "a".repeat(73);
    for _ in 0..5 {
        app.post("/login")
            .form([("email", "ana@hedwig.test"), ("password", too_long.as_str())])
            .await;
    }

    app.post("/login")
        .from("/login")
        .form([("email", "ana@hedwig.test"), ("password", PASSWORD)])
        .await
        .assert_redirect_back_with_errors(&["email"])
        .assert_guest();

    Ok(())
}

#[laravel::test]
async fn hu_03_4_failures_spread_over_less_than_a_minute_also_lock_the_email(app: Application) -> laravel::Result<()> {
    user().await?;
    app.freeze_time();
    for _ in 0..5 {
        fail_to_log_in(&app, "ana@hedwig.test", 1).await;
        app.travel(10.seconds());
    }

    app.post("/login")
        .from("/login")
        .form([("email", "ana@hedwig.test"), ("password", PASSWORD)])
        .await
        .assert_invalid_messages(&[("email", "Demasiados intentos. Vuelve a intentarlo en 50 segundos.")])
        .assert_guest();

    Ok(())
}

#[laravel::test]
async fn hu_03_4_after_the_lockout_the_email_gets_five_attempts_again(app: Application) -> laravel::Result<()> {
    let user = user().await?;
    app.freeze_time();
    fail_to_log_in(&app, "ana@hedwig.test", 5).await;
    app.travel(1.minutes());
    fail_to_log_in(&app, "ana@hedwig.test", 4).await;

    log_in(&app, PASSWORD)
        .await
        .assert_redirect_to("/")
        .assert_authenticated_as(&user);

    Ok(())
}

#[laravel::test]
async fn hu_03_4_simultaneous_failures_check_at_most_five_passwords(app: Application) -> laravel::Result<()> {
    user().await?;
    let attempt = || {
        app.post("/login")
            .from("/login")
            .form([("email", "ana@hedwig.test"), ("password", "Incorrecta#1")])
    };

    let responses = tokio::join!(
        attempt(),
        attempt(),
        attempt(),
        attempt(),
        attempt(),
        attempt(),
        attempt(),
        attempt()
    );
    let responses = [
        responses.0,
        responses.1,
        responses.2,
        responses.3,
        responses.4,
        responses.5,
        responses.6,
        responses.7,
    ];

    let checked = responses
        .iter()
        .filter(|response| {
            response
                .error()
                .is_some_and(|error| error.to_string() == "Las credenciales no son válidas")
        })
        .count();
    assert!(checked <= 5, "{checked} passwords were checked");

    Ok(())
}

#[laravel::test]
async fn hu_03_2_a_missing_address_requested_meanwhile_does_not_replace_the_requested_page(
    app: Application,
) -> laravel::Result<()> {
    let user = user().await?;
    let requested = app.get("/password/edit").await;
    let missing = app
        .get("/apple-touch-icon-precomposed.png")
        .with_cookies_from(&requested)
        .await;

    app.post("/login")
        .with_cookies_from(&missing)
        .form([("email", "ana@hedwig.test"), ("password", PASSWORD)])
        .await
        .assert_redirect_to("/password/edit")
        .assert_authenticated_as(&user);

    Ok(())
}

// What the browser does: it opens the page without a session, signs in and follows the redirect.
async fn sign_in_towards(app: &Application, page: &str) -> TestResponse {
    let requested = app.get(page).await;
    let login = app
        .post("/login")
        .with_cookies_from(&requested)
        .form([("email", "ana@hedwig.test"), ("password", PASSWORD)])
        .await;
    login.assert_redirect_to(page);

    app.get(page).with_cookies_from(&login).await
}

async fn conversation_of_other_users() -> laravel::Result<String> {
    let luis = User::factory().create().await?;
    let carmen = User::factory().create().await?;
    let conversation = Conversation::between(&luis, &carmen).await?;

    Ok(format!("/conversations/{}", conversation.id))
}

#[laravel::test]
async fn hu_03_8_a_requested_conversation_of_other_users_leads_to_the_home(app: Application) -> laravel::Result<()> {
    user().await?;
    let page = conversation_of_other_users().await?;

    sign_in_towards(&app, &page).await.assert_redirect_to("/");

    Ok(())
}

#[laravel::test]
async fn hu_03_8_a_requested_address_that_does_not_exist_leads_to_the_home(app: Application) -> laravel::Result<()> {
    user().await?;

    sign_in_towards(&app, "/conversations/999999")
        .await
        .assert_redirect_to("/");

    Ok(())
}

#[laravel::test]
async fn hu_03_8_a_requested_page_forbidden_to_the_user_leads_to_the_home(app: Application) -> laravel::Result<()> {
    user().await?;

    sign_in_towards(&app, "/users/create").await.assert_redirect_to("/");

    Ok(())
}

#[laravel::test]
async fn hu_03_8_an_accessible_requested_page_is_shown(app: Application) -> laravel::Result<()> {
    user().await?;

    sign_in_towards(&app, "/password/edit")
        .await
        .assert_inertia()
        .component("Password/Edit");

    Ok(())
}

#[laravel::test]
async fn hu_03_8_only_the_requested_page_leads_to_the_home_instead_of_the_error(
    app: Application,
) -> laravel::Result<()> {
    user().await?;
    let page = conversation_of_other_users().await?;
    let redirected = sign_in_towards(&app, &page).await;

    app.get(&page)
        .with_cookies_from(&redirected)
        .await
        .assert_not_found()
        .assert_inertia()
        .component("Error");

    Ok(())
}

#[laravel::test]
async fn hu_03_8_after_an_accessible_requested_page_an_inaccessible_one_shows_the_error(
    app: Application,
) -> laravel::Result<()> {
    user().await?;
    let shown = sign_in_towards(&app, "/password/edit").await;

    app.get("/users/create")
        .with_cookies_from(&shown)
        .await
        .assert_forbidden()
        .assert_inertia()
        .component("Error");

    Ok(())
}

#[laravel::test]
async fn hu_04_5_pages_seen_with_the_session_open_are_encrypted_in_the_history(
    app: Application,
) -> laravel::Result<()> {
    let user = user().await?;

    let page = app.get("/").acting_as(&user).await.assert_inertia();

    assert!(page.page().encrypt_history);

    Ok(())
}

#[laravel::test]
async fn hu_04_5_signing_out_clears_the_history(app: Application) -> laravel::Result<()> {
    user().await?;
    let login = log_in(&app, PASSWORD).await;
    let logout = app.delete("/logout").with_cookies_from(&login).await;

    let page = app.get("/login").with_cookies_from(&logout).await.assert_inertia();

    assert!(page.page().clear_history);

    Ok(())
}

#[laravel::test]
async fn hu_06_3_an_empty_login_names_each_missing_field(app: Application) -> laravel::Result<()> {
    user().await?;

    app.post("/login")
        .from("/login")
        .form([("email", ""), ("password", "")])
        .await
        .assert_redirect_back_with_errors(&["email", "password"])
        .assert_invalid_messages(&[
            ("email", "Introduce tu email."),
            ("password", "Introduce tu contraseña."),
        ])
        .assert_guest();

    Ok(())
}

#[laravel::test]
async fn hu_03_7_an_email_without_a_valid_format_gets_the_generic_message(app: Application) -> laravel::Result<()> {
    user().await?;

    app.post("/login")
        .from("/login")
        .form([("email", "ana.hedwig.test"), ("password", PASSWORD)])
        .await
        .assert_redirect_back_with_errors(&["email"])
        .assert_invalid_messages(&[("email", "Las credenciales no son válidas")])
        .assert_guest();

    Ok(())
}
