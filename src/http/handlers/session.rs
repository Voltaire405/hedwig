use laravel::auth::Auth;
use laravel::hash::{MAX_PASSWORD_BYTES, Password};
use laravel::inertia::{self, Page};
use laravel::prelude::*;

use crate::http::failed_attempts;
use crate::http::handlers::{home, notification_prompt};
use crate::http::middleware::JUST_SIGNED_IN;
use crate::models::User;

#[laravel::input]
#[validate(anyone)]
pub struct Login {
    #[transform(lowercase)]
    #[validate(required.message("Introduce tu email."), label = "email")]
    email: String,
    // Not `Password`: its 72-byte limit would fail validation on this field, while an over-long
    // password must get the generic credentials error and count as a failed attempt.
    #[validate(required.message("Introduce tu contraseña."), label = "contraseña")]
    password: String,
    #[serde(default)]
    remember: bool,
}

#[laravel::auth::page(login)]
pub async fn create() -> Page {
    inertia::render("Auth/Login", ())
}

pub async fn store(auth: Auth<User>, Valid(login): Valid<Login>) -> laravel::Result<Redirect> {
    let user = failed_attempts::limit(
        &format!("login:{}", login.email),
        "email",
        "Las credenciales no son válidas",
        async || authenticate(&auth, &login).await,
    )
    .await?;

    auth.login(&user).remember(login.remember).await?;

    Ok(Redirect::intended(home::show, ())
        .with(JUST_SIGNED_IN, true)
        .without_cookie(notification_prompt::DISMISSED))
}

pub async fn destroy(auth: Auth<User>) -> laravel::Result<Redirect> {
    auth.logout().await?;
    inertia::clear_history()?;

    Ok(redirect!(create))
}

async fn authenticate(auth: &Auth<User>, login: &Login) -> laravel::Result<Option<User>> {
    // bcrypt only compares the first 72 bytes, so a longer password would match one that shares them.
    if login.password.len() > MAX_PASSWORD_BYTES {
        return Ok(None);
    }

    auth.validate(&login.email, &Password::from(login.password.clone()))
        .await
}
