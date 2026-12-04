use laravel::testing::prelude::*;
use support::{PASSWORD, admin, registration_form};

mod support;

#[laravel::test]
async fn hu_01_1_without_users_the_registration_form_is_shown(app: Application) {
    app.get("/register").await.assert_inertia().component("Auth/Register");
}

#[laravel::test]
async fn hu_01_5_a_valid_form_creates_an_administrator_and_signs_them_in(app: Application) {
    let registered = app.post("/register").form(registration_form()).await;

    registered.assert_redirect_to("/").assert_authenticated();

    app.get("/")
        .with_cookies_from(&registered)
        .await
        .assert_inertia()
        .scope("auth.user", |shared| {
            shared
                .has("id")
                .equals("name", "Ana Pérez")
                .equals("email", "ana@hedwig.test")
                .equals("role", "admin")
        });
}

#[laravel::test]
async fn hu_01_6_with_a_user_the_registration_page_leads_to_the_login(app: Application) -> laravel::Result<()> {
    admin().await?;

    app.get("/register").await.assert_redirect_to("/login");

    Ok(())
}

#[laravel::test]
async fn hu_01_6_with_a_user_a_valid_form_creates_no_account_and_leads_to_the_login(
    app: Application,
) -> laravel::Result<()> {
    admin().await?;

    app.post("/register")
        .form(registration_form())
        .await
        .assert_redirect_to("/login")
        .assert_guest();

    app.post("/login")
        .from("/login")
        .form([("email", "ana@hedwig.test"), ("password", PASSWORD)])
        .await
        .assert_redirect_back_with_errors(&["email"])
        .assert_guest();

    Ok(())
}

#[laravel::test]
async fn hu_01_6_with_a_user_an_invalid_form_also_leads_to_the_login(app: Application) -> laravel::Result<()> {
    admin().await?;

    app.post("/register")
        .from("/register")
        .form([("email", "no-es-un-email")])
        .await
        .assert_redirect_to("/login");

    Ok(())
}

#[laravel::test]
async fn hu_01_2_name_email_and_password_are_required(app: Application) {
    app.post("/register")
        .from("/register")
        .form([
            ("name", ""),
            ("email", ""),
            ("password", ""),
            ("password_confirmation", ""),
        ])
        .await
        .assert_redirect_back_with_errors(&["name", "email", "password", "password_confirmation"])
        .assert_invalid_messages(&[
            ("name", "Introduce tu nombre."),
            ("email", "Introduce tu email."),
            ("password", "Introduce una contraseña."),
            ("password_confirmation", "Confirma la contraseña."),
        ])
        .assert_guest();
}

#[laravel::test]
async fn hu_06_7_an_empty_confirmation_is_flagged_next_to_both_fields(app: Application) {
    app.post("/register")
        .from("/register")
        .form([
            ("name", "Ana Pérez"),
            ("email", "ana@hedwig.test"),
            ("password", PASSWORD),
            ("password_confirmation", ""),
        ])
        .await
        .assert_redirect_back_with_errors(&["password", "password_confirmation"])
        .assert_invalid_messages(&[
            ("password", MISMATCH),
            ("password_confirmation", "Confirma la contraseña."),
        ])
        .assert_guest();
}

#[laravel::test]
async fn hu_01_3_the_email_must_have_a_valid_format(app: Application) {
    app.post("/register")
        .from("/register")
        .form([
            ("name", "Ana Pérez"),
            ("email", "ana.hedwig.test"),
            ("password", PASSWORD),
            ("password_confirmation", PASSWORD),
        ])
        .await
        .assert_redirect_back_with_errors(&["email"])
        .assert_invalid_messages(&[("email", "Introduce un email válido.")])
        .assert_valid(&["name", "password"])
        .assert_guest();
}

const MISMATCH: &str = "La confirmación de la contraseña no coincide.";

const TOO_LONG: &str = "La contraseña es demasiado larga: admite como máximo 64 caracteres, menos si lleva letras acentuadas, eñes o emojis.";

const WEAK_PASSWORD: &str =
    "La contraseña debe tener entre 8 y 64 caracteres e incluir mayúsculas, minúsculas, números y símbolos.";

async fn assert_password_rejected(app: &Application, password: &str, message: &str) {
    app.post("/register")
        .from("/register")
        .form([
            ("name", "Ana Pérez"),
            ("email", "ana@hedwig.test"),
            ("password", password),
            ("password_confirmation", password),
        ])
        .await
        .assert_redirect_back_with_errors(&["password"])
        .assert_invalid_messages(&[("password", message)])
        .assert_valid(&["name", "email"])
        .assert_guest();
}

#[laravel::test]
async fn hu_01_4_the_password_needs_at_least_8_characters(app: Application) {
    assert_password_rejected(&app, "Se#2026", WEAK_PASSWORD).await;
}

#[laravel::test]
async fn hu_01_4_the_password_needs_an_uppercase_letter(app: Application) {
    assert_password_rejected(&app, "secreta#2026", WEAK_PASSWORD).await;
}

#[laravel::test]
async fn hu_01_4_the_password_needs_a_lowercase_letter(app: Application) {
    assert_password_rejected(&app, "SECRETA#2026", WEAK_PASSWORD).await;
}

#[laravel::test]
async fn hu_01_4_the_password_needs_a_number(app: Application) {
    assert_password_rejected(&app, "Secreta#dosmil", WEAK_PASSWORD).await;
}

#[laravel::test]
async fn hu_01_4_the_password_needs_a_symbol(app: Application) {
    assert_password_rejected(&app, "Secreta2026", WEAK_PASSWORD).await;
}

#[laravel::test]
async fn hu_01_4_the_confirmation_must_match(app: Application) {
    app.post("/register")
        .from("/register")
        .form([
            ("name", "Ana Pérez"),
            ("email", "ana@hedwig.test"),
            ("password", PASSWORD),
            ("password_confirmation", "Secreta#2027"),
        ])
        .await
        .assert_redirect_back_with_errors(&["password"])
        .assert_invalid_messages(&[("password", MISMATCH)])
        .assert_guest();
}

#[laravel::test]
async fn hu_01_2_the_name_and_email_fit_in_255_characters(app: Application) {
    let name = "a".repeat(256);
    let email = format!("{}@hedwig.test", "a".repeat(250));

    app.post("/register")
        .from("/register")
        .form([
            ("name", name.as_str()),
            ("email", email.as_str()),
            ("password", PASSWORD),
            ("password_confirmation", PASSWORD),
        ])
        .await
        .assert_redirect_back_with_errors(&["name", "email"])
        .assert_invalid_messages(&[
            ("name", "El nombre no puede superar los 255 caracteres."),
            ("email", "El email no puede superar los 255 caracteres."),
        ])
        .assert_guest();
}

#[laravel::test]
async fn hu_01_4_a_password_over_72_bytes_gets_a_spanish_message(app: Application) {
    let too_long = format!("Aa1#{}", "x".repeat(69));

    let response = app
        .post("/register")
        .from("/register")
        .form([
            ("name", "Ana Pérez"),
            ("email", "ana@hedwig.test"),
            ("password", too_long.as_str()),
            ("password_confirmation", too_long.as_str()),
        ])
        .await;

    response.assert_redirect_back_with_errors(&["password"]).assert_guest();
    assert_eq!(
        response.session("errors").map(|errors| &errors["default"]["password"]),
        Some(&json!([
            "La contraseña es demasiado larga: admite como máximo 64 caracteres, menos si lleva letras acentuadas, eñes o emojis."
        ]))
    );
}

#[laravel::test]
async fn hu_01_4_the_password_allows_at_most_64_characters(app: Application) {
    let too_long = format!("Aa1#{}", "x".repeat(61));

    assert_password_rejected(&app, &too_long, WEAK_PASSWORD).await;
}

#[laravel::test]
async fn hu_01_4_a_password_of_64_characters_is_accepted(app: Application) {
    let longest = format!("Aa1#{}", "x".repeat(60));

    app.post("/register")
        .form([
            ("name", "Ana Pérez"),
            ("email", "ana@hedwig.test"),
            ("password", longest.as_str()),
            ("password_confirmation", longest.as_str()),
        ])
        .await
        .assert_redirect_to("/")
        .assert_authenticated();
}

#[laravel::test]
async fn hu_01_4_a_password_of_64_characters_over_72_bytes_gets_a_spanish_message(app: Application) {
    let multibyte = format!("Aa1#{}", "ñ".repeat(60));

    assert_password_rejected(&app, &multibyte, TOO_LONG).await;
}

#[laravel::test]
async fn hu_01_7_without_users_every_page_leads_to_the_registration(app: Application) {
    for page in ["/", "/login", "/password/edit", "/users/create", "/no-existe"] {
        app.get(page).await.assert_redirect_to("/register");
    }
}

#[laravel::test]
async fn hu_01_7_without_users_the_health_check_and_static_files_are_served(app: Application) {
    app.get("/up").await.assert_ok();
    app.get("/favicon.ico").await.assert_ok();
}

#[laravel::test]
async fn hu_06_5_a_password_with_surrounding_spaces_still_matches_its_confirmation(app: Application) {
    let spaced = format!(" {PASSWORD} ");

    app.post("/register")
        .form([
            ("name", "Ana Pérez"),
            ("email", "ana@hedwig.test"),
            ("password", spaced.as_str()),
            ("password_confirmation", spaced.as_str()),
        ])
        .await
        .assert_redirect_to("/")
        .assert_authenticated();
}

#[laravel::test]
async fn hu_06_4_the_form_knows_which_notice_is_the_confirmation_mismatch(app: Application) {
    app.get("/register")
        .await
        .assert_inertia()
        .equals("confirmation_mismatch", MISMATCH);
}

#[laravel::test]
async fn hu_06_5_an_email_with_accented_letters_is_not_valid(app: Application) {
    for email in ["josé@hedwig.test", "ana@españa.test"] {
        app.post("/register")
            .from("/register")
            .form([
                ("name", "Ana Pérez"),
                ("email", email),
                ("password", PASSWORD),
                ("password_confirmation", PASSWORD),
            ])
            .await
            .assert_redirect_back_with_errors(&["email"])
            .assert_invalid_messages(&[("email", "Introduce un email válido.")])
            .assert_guest();
    }
}
