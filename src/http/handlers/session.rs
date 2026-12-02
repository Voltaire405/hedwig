use laravel::auth::Auth;
use laravel::hash::{MAX_PASSWORD_BYTES, Password};
use laravel::inertia::{self, Page};
use laravel::prelude::*;
use laravel::rate_limit::{self, Limit};
use laravel::validation::invalid;

use crate::http::handlers::home;
use crate::models::User;

const FAILED_ATTEMPTS: Limit = Limit::per_minute(5);
const LOCKOUT: Limit = Limit::per_minute(1);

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
    let failed_attempts = format!("login:{}", login.email);
    let lockout = format!("login-lockout:{}", login.email);

    if let Err(locked) = rate_limit::check(&lockout, LOCKOUT).await? {
        let seconds = locked.retry_after().as_millis().div_ceil(1_000);
        invalid!(email => format!("Demasiados intentos. Vuelve a intentarlo en {seconds} segundos."));
    }

    let Some(user) = authenticate(&auth, &login).await? else {
        rate_limit::hit(&failed_attempts, FAILED_ATTEMPTS).await?;
        if rate_limit::check(&failed_attempts, FAILED_ATTEMPTS).await?.is_err() {
            rate_limit::hit(&lockout, LOCKOUT).await?;
        }
        invalid!(email => "Las credenciales no son válidas");
    };

    rate_limit::clear(&failed_attempts).await?;
    auth.login(&user).remember(login.remember).await?;

    Ok(Redirect::intended(home::show, ()))
}

pub async fn destroy(auth: Auth<User>) -> laravel::Result<Redirect> {
    auth.logout().await?;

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
