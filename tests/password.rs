use app::models::User;
use laravel::model::create;
use laravel::testing::TestResponse;
use laravel::testing::prelude::*;
use support::{PASSWORD, log_in, user};

mod support;

#[laravel::test]
async fn hu_03_1_a_guest_is_sent_to_the_login(app: Application) -> laravel::Result<()> {
    user().await?;

    app.get("/password/edit").await.assert_redirect_to("/login");

    Ok(())
}

#[laravel::test]
async fn hu_03_1_a_guest_cannot_change_a_password(app: Application) -> laravel::Result<()> {
    user().await?;

    app.put("/password")
        .form([
            ("current_password", PASSWORD),
            ("password", NEW_PASSWORD),
            ("password_confirmation", NEW_PASSWORD),
        ])
        .await
        .assert_redirect_to("/login");

    Ok(())
}

#[laravel::test]
async fn hu_05_2_a_user_sees_the_change_password_page(app: Application) -> laravel::Result<()> {
    let user = user().await?;

    app.get("/password/edit")
        .acting_as(&user)
        .await
        .assert_inertia()
        .component("Password/Edit");

    Ok(())
}

const NEW_PASSWORD: &str = "Nueva#Clave2027";

const MISMATCH: &str = "La confirmación no coincide con la nueva contraseña.";

#[laravel::test]
async fn hu_05_3_a_wrong_current_password_changes_nothing(app: Application) -> laravel::Result<()> {
    let user = user().await?;
    let session = log_in(&app, PASSWORD).await;

    app.put("/password")
        .with_cookies_from(&session)
        .from("/password/edit")
        .form([
            ("current_password", "Incorrecta#1"),
            ("password", NEW_PASSWORD),
            ("password_confirmation", NEW_PASSWORD),
        ])
        .await
        .assert_redirect_back_with_errors(&["current_password"])
        .assert_invalid_messages(&[("current_password", "La contraseña actual no es correcta")]);

    log_in(&app, NEW_PASSWORD).await.assert_guest();
    log_in(&app, PASSWORD).await.assert_authenticated_as(&user);

    Ok(())
}

#[laravel::test]
async fn hu_05_2_the_current_and_new_passwords_are_required(app: Application) -> laravel::Result<()> {
    user().await?;
    let session = log_in(&app, PASSWORD).await;

    app.put("/password")
        .with_cookies_from(&session)
        .from("/password/edit")
        .form([
            ("current_password", ""),
            ("password", ""),
            ("password_confirmation", ""),
        ])
        .await
        .assert_redirect_back_with_errors(&["current_password", "password", "password_confirmation"])
        .assert_invalid_messages(&[
            ("current_password", "Introduce tu contraseña actual."),
            ("password", "Introduce la nueva contraseña."),
            ("password_confirmation", "Confirma la nueva contraseña."),
        ]);

    Ok(())
}

#[laravel::test]
async fn hu_05_4_the_new_password_must_follow_the_password_rule(app: Application) -> laravel::Result<()> {
    let user = user().await?;
    let session = log_in(&app, PASSWORD).await;

    app.put("/password")
        .with_cookies_from(&session)
        .from("/password/edit")
        .form([
            ("current_password", PASSWORD),
            ("password", "sinreglas"),
            ("password_confirmation", "sinreglas"),
        ])
        .await
        .assert_redirect_back_with_errors(&["password"])
        .assert_invalid_messages(&[(
            "password",
            "La contraseña debe tener entre 8 y 64 caracteres e incluir mayúsculas, minúsculas, números y símbolos.",
        )]);

    log_in(&app, "sinreglas").await.assert_guest();
    log_in(&app, PASSWORD).await.assert_authenticated_as(&user);

    Ok(())
}

#[laravel::test]
async fn hu_05_4_the_confirmation_must_match_the_new_password(app: Application) -> laravel::Result<()> {
    let user = user().await?;
    let session = log_in(&app, PASSWORD).await;

    app.put("/password")
        .with_cookies_from(&session)
        .from("/password/edit")
        .form([
            ("current_password", PASSWORD),
            ("password", NEW_PASSWORD),
            ("password_confirmation", "Otra#Clave2027"),
        ])
        .await
        .assert_redirect_back_with_errors(&["password"])
        .assert_invalid_messages(&[("password", MISMATCH)]);

    log_in(&app, NEW_PASSWORD).await.assert_guest();
    log_in(&app, PASSWORD).await.assert_authenticated_as(&user);

    Ok(())
}

async fn change_password(app: &Application, session: &TestResponse) -> TestResponse {
    app.put("/password")
        .with_cookies_from(session)
        .form([
            ("current_password", PASSWORD),
            ("password", NEW_PASSWORD),
            ("password_confirmation", NEW_PASSWORD),
        ])
        .await
}

#[laravel::test]
async fn hu_05_5_after_the_change_only_the_new_password_logs_in(app: Application) -> laravel::Result<()> {
    let user = user().await?;
    let session = log_in(&app, PASSWORD).await;

    change_password(&app, &session)
        .await
        .assert_redirect_to("/password/edit")
        .assert_authenticated_as(&user);

    log_in(&app, PASSWORD).await.assert_guest();
    log_in(&app, NEW_PASSWORD).await.assert_authenticated_as(&user);

    Ok(())
}

#[laravel::test]
async fn hu_05_5_the_user_is_told_the_password_changed(app: Application) -> laravel::Result<()> {
    user().await?;
    let session = log_in(&app, PASSWORD).await;
    let changed = change_password(&app, &session).await;

    app.get("/password/edit")
        .with_cookies_from(&changed)
        .await
        .assert_inertia()
        .flash("status", "Tu contraseña se ha cambiado.");

    Ok(())
}

#[laravel::test]
async fn hu_05_7_other_devices_are_logged_out_and_the_current_one_stays(app: Application) -> laravel::Result<()> {
    let user = user().await?;
    let other_device = app
        .post("/login")
        .form([("email", "ana@hedwig.test"), ("password", PASSWORD), ("remember", "on")])
        .await;
    let remember = other_device
        .cookie("remember_web")
        .expect("the remember cookie is issued");
    let this_device = log_in(&app, PASSWORD).await;

    app.get("/").with_cookies_from(&other_device).await.assert_ok();

    let changed = change_password(&app, &this_device).await;

    app.get("/")
        .with_cookies_from(&other_device)
        .await
        .assert_redirect_to("/login");
    app.get("/")
        .cookie("remember_web", remember)
        .await
        .assert_redirect_to("/login");
    app.get("/")
        .with_cookies_from(&changed)
        .await
        .assert_ok()
        .assert_authenticated_as(&user);

    Ok(())
}

#[laravel::test]
async fn hu_05_3_a_current_password_over_72_bytes_is_not_correct(app: Application) -> laravel::Result<()> {
    user().await?;
    let session = log_in(&app, PASSWORD).await;
    let too_long = format!("{PASSWORD}{}", "x".repeat(61));

    let response = app
        .put("/password")
        .with_cookies_from(&session)
        .from("/password/edit")
        .form([
            ("current_password", too_long.as_str()),
            ("password", NEW_PASSWORD),
            ("password_confirmation", NEW_PASSWORD),
        ])
        .await;

    response.assert_redirect_back_with_errors(&["current_password"]);
    assert_eq!(
        response
            .session("errors")
            .map(|errors| &errors["default"]["current_password"]),
        Some(&json!(["La contraseña actual no es correcta"]))
    );

    Ok(())
}

#[laravel::test]
async fn hu_05_4_a_new_password_over_72_bytes_gets_a_spanish_message(app: Application) -> laravel::Result<()> {
    user().await?;
    let session = log_in(&app, PASSWORD).await;
    let too_long = format!("Aa1#{}", "x".repeat(69));

    let response = app
        .put("/password")
        .with_cookies_from(&session)
        .from("/password/edit")
        .form([
            ("current_password", PASSWORD),
            ("password", too_long.as_str()),
            ("password_confirmation", too_long.as_str()),
        ])
        .await;

    response.assert_redirect_back_with_errors(&["password"]);
    assert_eq!(
        response.session("errors").map(|errors| &errors["default"]["password"]),
        Some(&json!([
            "La contraseña es demasiado larga: admite como máximo 64 caracteres, menos si lleva letras acentuadas, eñes o emojis."
        ]))
    );

    Ok(())
}

async fn fail_to_change_password(app: &Application, session: &TestResponse, times: usize) {
    for _ in 0..times {
        app.put("/password")
            .with_cookies_from(session)
            .form([
                ("current_password", "Incorrecta#1"),
                ("password", NEW_PASSWORD),
                ("password_confirmation", NEW_PASSWORD),
            ])
            .await;
    }
}

#[laravel::test]
async fn hu_05_9_after_five_wrong_current_passwords_the_change_is_locked_for_a_minute(
    app: Application,
) -> laravel::Result<()> {
    let user = user().await?;
    let session = log_in(&app, PASSWORD).await;
    app.freeze_time();
    fail_to_change_password(&app, &session, 5).await;

    app.put("/password")
        .with_cookies_from(&session)
        .from("/password/edit")
        .form([
            ("current_password", PASSWORD),
            ("password", NEW_PASSWORD),
            ("password_confirmation", NEW_PASSWORD),
        ])
        .await
        .assert_redirect_back_with_errors(&["current_password"])
        .assert_invalid_messages(&[(
            "current_password",
            "Demasiados intentos. Vuelve a intentarlo en 60 segundos.",
        )]);

    app.travel(59.seconds());

    app.put("/password")
        .with_cookies_from(&session)
        .from("/password/edit")
        .form([
            ("current_password", PASSWORD),
            ("password", NEW_PASSWORD),
            ("password_confirmation", NEW_PASSWORD),
        ])
        .await
        .assert_invalid_messages(&[(
            "current_password",
            "Demasiados intentos. Vuelve a intentarlo en 1 segundo.",
        )]);

    app.travel(1.seconds());

    change_password(&app, &session)
        .await
        .assert_redirect_to("/password/edit")
        .assert_authenticated_as(&user);
    log_in(&app, NEW_PASSWORD).await.assert_authenticated_as(&user);

    Ok(())
}

#[laravel::test]
async fn hu_05_9_four_wrong_current_passwords_do_not_lock_the_change(app: Application) -> laravel::Result<()> {
    let user = user().await?;
    let session = log_in(&app, PASSWORD).await;
    fail_to_change_password(&app, &session, 4).await;

    change_password(&app, &session)
        .await
        .assert_redirect_to("/password/edit")
        .assert_authenticated_as(&user);

    Ok(())
}

#[laravel::test]
async fn hu_05_9_the_lockout_does_not_affect_another_user(app: Application) -> laravel::Result<()> {
    user().await?;
    let other = create!(User::factory() { email: "luis@hedwig.test", password: PASSWORD }).await?;
    let session = log_in(&app, PASSWORD).await;
    fail_to_change_password(&app, &session, 5).await;

    let other_session = app
        .post("/login")
        .form([("email", "luis@hedwig.test"), ("password", PASSWORD)])
        .await;

    change_password(&app, &other_session)
        .await
        .assert_redirect_to("/password/edit")
        .assert_authenticated_as(&other);

    Ok(())
}

#[laravel::test]
async fn hu_05_9_current_passwords_over_72_bytes_count_as_wrong(app: Application) -> laravel::Result<()> {
    user().await?;
    let session = log_in(&app, PASSWORD).await;
    let too_long = format!("{PASSWORD}{}", "x".repeat(61));
    for _ in 0..5 {
        app.put("/password")
            .with_cookies_from(&session)
            .form([
                ("current_password", too_long.as_str()),
                ("password", NEW_PASSWORD),
                ("password_confirmation", NEW_PASSWORD),
            ])
            .await;
    }

    change_password(&app, &session).await.assert_invalid_messages(&[(
        "current_password",
        "Demasiados intentos. Vuelve a intentarlo en 60 segundos.",
    )]);

    Ok(())
}

#[laravel::test]
async fn hu_05_8_the_new_password_must_differ_from_the_current_one(app: Application) -> laravel::Result<()> {
    let user = user().await?;
    let session = log_in(&app, PASSWORD).await;

    app.put("/password")
        .with_cookies_from(&session)
        .from("/password/edit")
        .form([
            ("current_password", PASSWORD),
            ("password", PASSWORD),
            ("password_confirmation", PASSWORD),
        ])
        .await
        .assert_redirect_back_with_errors(&["password"])
        .assert_invalid_messages(&[("password", "La nueva contraseña debe ser distinta de la actual.")]);

    log_in(&app, PASSWORD).await.assert_authenticated_as(&user);

    Ok(())
}

async fn assert_new_password_rejected(app: &Application, password: &str, message: &str) -> laravel::Result<()> {
    let user = user().await?;
    let session = log_in(app, PASSWORD).await;

    app.put("/password")
        .with_cookies_from(&session)
        .from("/password/edit")
        .form([
            ("current_password", PASSWORD),
            ("password", password),
            ("password_confirmation", password),
        ])
        .await
        .assert_redirect_back_with_errors(&["password"])
        .assert_invalid_messages(&[("password", message)]);

    log_in(app, PASSWORD).await.assert_authenticated_as(&user);

    Ok(())
}

#[laravel::test]
async fn hu_05_4_the_new_password_allows_at_most_64_characters(app: Application) -> laravel::Result<()> {
    let too_long = format!("Aa1#{}", "x".repeat(61));

    assert_new_password_rejected(
        &app,
        &too_long,
        "La contraseña debe tener entre 8 y 64 caracteres e incluir mayúsculas, minúsculas, números y símbolos.",
    )
    .await
}

#[laravel::test]
async fn hu_05_4_a_new_password_of_64_characters_over_72_bytes_gets_a_spanish_message(
    app: Application,
) -> laravel::Result<()> {
    let multibyte = format!("Aa1#{}", "ñ".repeat(60));

    assert_new_password_rejected(
        &app,
        &multibyte,
        "La contraseña es demasiado larga: admite como máximo 64 caracteres, menos si lleva letras acentuadas, eñes o emojis.",
    )
    .await
}

#[laravel::test]
async fn hu_06_4_the_form_knows_which_notice_is_the_confirmation_mismatch(app: Application) -> laravel::Result<()> {
    let user = user().await?;

    app.get("/password/edit")
        .acting_as(&user)
        .await
        .assert_inertia()
        .equals("confirmation_mismatch", MISMATCH);

    Ok(())
}

#[laravel::test]
async fn hu_06_7_an_empty_confirmation_is_flagged_next_to_both_fields(app: Application) -> laravel::Result<()> {
    user().await?;
    let session = log_in(&app, PASSWORD).await;

    app.put("/password")
        .with_cookies_from(&session)
        .from("/password/edit")
        .form([
            ("current_password", PASSWORD),
            ("password", NEW_PASSWORD),
            ("password_confirmation", ""),
        ])
        .await
        .assert_redirect_back_with_errors(&["password", "password_confirmation"])
        .assert_invalid_messages(&[
            ("password", MISMATCH),
            ("password_confirmation", "Confirma la nueva contraseña."),
        ]);

    Ok(())
}
