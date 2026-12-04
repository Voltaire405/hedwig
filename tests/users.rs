use app::models::User;
use laravel::model::create;
use laravel::testing::prelude::*;
use serde_json::Value;
use support::admin;

mod support;

#[laravel::test]
async fn hu_03_1_a_guest_is_sent_to_the_login(app: Application) -> laravel::Result<()> {
    admin().await?;

    app.get("/users/create").await.assert_redirect_to("/login");

    Ok(())
}

#[laravel::test]
async fn hu_02_1_an_administrador_sees_the_account_form(app: Application) -> laravel::Result<()> {
    let admin = admin().await?;

    app.get("/users/create")
        .acting_as(&admin)
        .await
        .assert_inertia()
        .component("Users/Create");

    Ok(())
}

#[laravel::test]
async fn hu_02_1_an_empleado_cannot_open_the_account_form(app: Application) -> laravel::Result<()> {
    let employee = User::factory().create().await?;

    app.get("/users/create")
        .acting_as(&employee)
        .await
        .assert_forbidden()
        .assert_inertia()
        .component("Error")
        .equals("error.status", 403);

    Ok(())
}

#[laravel::test]
async fn hu_02_1_only_an_administrador_is_offered_to_create_accounts(app: Application) -> laravel::Result<()> {
    let admin = admin().await?;
    let employee = User::factory().create().await?;

    app.get("/")
        .acting_as(&admin)
        .await
        .assert_inertia()
        .equals("can.createUser", true);
    app.get("/")
        .acting_as(&employee)
        .await
        .assert_inertia()
        .equals("can.createUser", false);

    Ok(())
}

#[laravel::test]
async fn hu_02_1_an_empleado_cannot_create_accounts(app: Application) -> laravel::Result<()> {
    let employee = User::factory().create().await?;

    app.post("/users")
        .acting_as(&employee)
        .form([("name", "Luis Pérez"), ("email", "luis@hedwig.test"), ("role", "admin")])
        .await
        .assert_forbidden();

    Ok(())
}

#[laravel::test]
async fn hu_02_2_name_email_and_role_are_required(app: Application) -> laravel::Result<()> {
    let admin = admin().await?;

    app.post("/users")
        .acting_as(&admin)
        .from("/users/create")
        .form([("name", ""), ("email", ""), ("role", "")])
        .await
        .assert_redirect_back_with_errors(&["name", "email", "role"])
        .assert_invalid_messages(&[
            ("name", "Introduce el nombre."),
            ("email", "Introduce el email."),
            ("role", "Elige el rol."),
        ]);

    Ok(())
}

#[laravel::test]
async fn hu_02_2_the_role_is_empleado_or_administrador(app: Application) -> laravel::Result<()> {
    let admin = admin().await?;

    app.post("/users")
        .acting_as(&admin)
        .from("/users/create")
        .form([("name", "Luis Pérez"), ("email", "luis@hedwig.test"), ("role", "jefe")])
        .await
        .assert_redirect_back_with_errors(&["role"])
        .assert_invalid_messages(&[("role", "Elige Empleado o Administrador.")]);

    Ok(())
}

#[laravel::test]
async fn hu_02_3_the_email_must_be_valid(app: Application) -> laravel::Result<()> {
    let admin = admin().await?;

    app.post("/users")
        .acting_as(&admin)
        .from("/users/create")
        .form([("name", "Luis Pérez"), ("email", "luis"), ("role", "employee")])
        .await
        .assert_redirect_back_with_errors(&["email"])
        .assert_invalid_messages(&[("email", "Introduce un email válido.")]);

    Ok(())
}

#[laravel::test]
async fn hu_02_4_the_email_cannot_belong_to_another_user_whatever_its_case(app: Application) -> laravel::Result<()> {
    let admin = admin().await?;
    create!(User::factory() { email: "luis@hedwig.test" }).await?;

    app.post("/users")
        .acting_as(&admin)
        .from("/users/create")
        .form([
            ("name", "Luis Pérez"),
            ("email", "Luis@Hedwig.TEST"),
            ("role", "employee"),
        ])
        .await
        .assert_redirect_back_with_errors(&["email"])
        .assert_invalid_messages(&[("email", "Ya existe un Usuario con ese email.")]);

    Ok(())
}

async fn create_account(app: &Application, role: &str) -> laravel::Result<Value> {
    let admin = admin().await?;

    let response = app
        .post("/users")
        .acting_as(&admin)
        .form([("name", "Luis Pérez"), ("email", "Luis@Hedwig.test"), ("role", role)])
        .follow_redirects()
        .await;
    let page = response.assert_inertia();
    page.component("Users/Create").has_flash("account");

    Ok(page.page().flash["account"].clone())
}

#[laravel::test]
async fn hu_02_5_the_summary_has_the_name_email_role_and_login_link(app: Application) -> laravel::Result<()> {
    let account = create_account(&app, "employee").await?;

    assert_eq!(account["name"], "Luis Pérez");
    assert_eq!(account["email"], "luis@hedwig.test");
    assert_eq!(account["role"], "employee");
    let login_url = account["login_url"].as_str().expect("the login link is text");
    assert!(login_url.starts_with("http://"), "{login_url} is not absolute");
    assert!(login_url.ends_with("/login"), "{login_url} is not the login page");

    Ok(())
}

#[laravel::test]
async fn hu_02_5_the_generated_password_is_secure(app: Application) -> laravel::Result<()> {
    let account = create_account(&app, "employee").await?;

    let password = account["password"].as_str().expect("the password is text");
    assert_eq!(password.chars().count(), 16);
    assert!(
        password.chars().any(|c| c.is_ascii_uppercase()),
        "{password} has no uppercase letter"
    );
    assert!(
        password.chars().any(|c| c.is_ascii_lowercase()),
        "{password} has no lowercase letter"
    );
    assert!(password.chars().any(|c| c.is_ascii_digit()), "{password} has no number");
    assert!(
        password.chars().any(|c| !c.is_alphanumeric()),
        "{password} has no symbol"
    );

    Ok(())
}

#[laravel::test]
async fn hu_02_5_the_new_user_signs_in_with_the_generated_password_and_their_role(
    app: Application,
) -> laravel::Result<()> {
    let account = create_account(&app, "admin").await?;
    let password = account["password"].as_str().expect("the password is text");

    let login = app
        .post("/login")
        .form([("email", "luis@hedwig.test"), ("password", password)])
        .await;
    login.assert_redirect_to("/");

    app.get("/")
        .with_cookies_from(&login)
        .await
        .assert_inertia()
        .equals("auth.user.email", "luis@hedwig.test")
        .equals("auth.user.role", "admin");

    Ok(())
}

#[laravel::test]
async fn hu_02_8_the_password_is_not_shown_again(app: Application) -> laravel::Result<()> {
    let admin = admin().await?;

    let created = app
        .post("/users")
        .acting_as(&admin)
        .form([
            ("name", "Luis Pérez"),
            ("email", "luis@hedwig.test"),
            ("role", "employee"),
        ])
        .follow_redirects()
        .await;
    created.assert_inertia().has_flash("account");

    app.get("/users/create")
        .acting_as(&admin)
        .with_cookies_from(&created)
        .await
        .assert_inertia()
        .missing_flash("account");

    Ok(())
}

#[laravel::test]
async fn hu_02_2_the_name_and_email_fit_in_255_characters(app: Application) -> laravel::Result<()> {
    let admin = admin().await?;
    let name = "a".repeat(256);
    let email = format!("{}@hedwig.test", "a".repeat(250));

    app.post("/users")
        .acting_as(&admin)
        .from("/users/create")
        .form([("name", name.as_str()), ("email", email.as_str()), ("role", "employee")])
        .await
        .assert_redirect_back_with_errors(&["name", "email"])
        .assert_invalid_messages(&[
            ("name", "El nombre no puede superar los 255 caracteres."),
            ("email", "El email no puede superar los 255 caracteres."),
        ]);

    Ok(())
}

#[laravel::test]
async fn hu_02_4_two_simultaneous_accounts_with_the_same_email_create_only_one(
    app: Application,
) -> laravel::Result<()> {
    let admin = admin().await?;
    let create_luis = || {
        app.post("/users").acting_as(&admin).from("/users/create").form([
            ("name", "Luis Pérez"),
            ("email", "luis@hedwig.test"),
            ("role", "employee"),
        ])
    };

    let (first, second) = tokio::join!(create_luis(), create_luis());

    let responses = [first, second];
    for response in &responses {
        response.assert_redirect_to("/users/create");
    }
    let rejected: Vec<_> = responses.iter().filter(|response| response.error().is_some()).collect();
    assert_eq!(rejected.len(), 1, "exactly one account is rejected");
    rejected[0].assert_invalid_messages(&[("email", "Ya existe un Usuario con ese email.")]);

    Ok(())
}

#[laravel::test]
async fn hu_02_5_the_login_link_uses_the_application_url_whatever_the_request_host(
    app: Application,
) -> laravel::Result<()> {
    let admin = admin().await?;

    let response = app
        .post("/users")
        .acting_as(&admin)
        .header("host", "otro-host.test")
        .form([
            ("name", "Luis Pérez"),
            ("email", "luis@hedwig.test"),
            ("role", "employee"),
        ])
        .follow_redirects()
        .await;

    let page = response.assert_inertia();
    assert_eq!(
        page.page().flash["account"]["login_url"],
        format!("{}/login", app.config().app.url)
    );

    Ok(())
}

#[laravel::test]
async fn hu_06_3_a_form_without_a_chosen_role_asks_for_it(app: Application) -> laravel::Result<()> {
    let admin = admin().await?;

    // A browser sends no key at all for a radio group with nothing selected.
    app.post("/users")
        .acting_as(&admin)
        .from("/users/create")
        .form([("name", "Luis Pérez"), ("email", "luis@hedwig.test")])
        .await
        .assert_redirect_back_with_errors(&["role"])
        .assert_invalid_messages(&[("role", "Elige el rol.")]);

    Ok(())
}

#[laravel::test]
async fn hu_06_5_an_email_with_accented_letters_is_not_valid(app: Application) -> laravel::Result<()> {
    let admin = admin().await?;

    app.post("/users")
        .acting_as(&admin)
        .from("/users/create")
        .form([
            ("name", "José Pérez"),
            ("email", "josé@hedwig.test"),
            ("role", "employee"),
        ])
        .await
        .assert_redirect_back_with_errors(&["email"])
        .assert_invalid_messages(&[("email", "Introduce un email válido.")]);

    Ok(())
}
