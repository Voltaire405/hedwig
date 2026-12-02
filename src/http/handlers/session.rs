use laravel::auth::Auth;
use laravel::cache::{self, LockTimeout};
use laravel::hash::{MAX_PASSWORD_BYTES, Password};
use laravel::inertia::{self, Page};
use laravel::prelude::*;
use laravel::rate_limit::{self, Limit, TooManyAttempts};
use laravel::validation::invalid;
use sha2::{Digest, Sha256};

use crate::http::handlers::home;
use crate::models::User;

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
    // Without it, simultaneous attempts all pass the lockout check before any failure is counted,
    // so far more than five passwords could be tried. The email is hashed because the database
    // store keeps lock names in a 255-character column.
    let email = hex::encode(Sha256::digest(&login.email));
    let one_attempt_at_a_time = cache::lock(&format!("login-attempt:{email}"), 10.seconds())?;

    match one_attempt_at_a_time
        .block(5.seconds())
        .get(async || attempt(&auth, &login).await)
        .await
    {
        Err(error) if error.is::<LockTimeout>() => {
            invalid!(email => "Hay otro intento en curso. Vuelve a intentarlo en unos segundos.")
        }
        result => result,
    }
}

async fn attempt(auth: &Auth<User>, login: &Login) -> laravel::Result<Redirect> {
    let failed_attempts = format!("login:{}", login.email);
    let lockout = format!("login-lockout:{}", login.email);

    if let Err(locked) = rate_limit::check(&lockout, LOCKOUT).await? {
        invalid!(email => format!("Demasiados intentos. Vuelve a intentarlo en {}.", seconds(&locked)));
    }

    let Some(user) = authenticate(auth, login).await? else {
        record_failed_attempt(&failed_attempts, &lockout).await?;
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

async fn record_failed_attempt(failed_attempts: &str, lockout: &str) -> laravel::Result<()> {
    // Each failure is forgiven a minute after it. `per_minute(5)` would forgive one every 12
    // seconds, so failures at a typing pace would never lock the email.
    let limit = Limit::per(5, 5.minutes());

    rate_limit::hit(failed_attempts, limit).await?;

    if rate_limit::check(failed_attempts, limit).await?.is_err() {
        rate_limit::hit(lockout, LOCKOUT).await?;
        rate_limit::clear(failed_attempts).await?;
    }

    Ok(())
}

fn seconds(locked: &TooManyAttempts) -> String {
    match locked.retry_after().as_millis().div_ceil(1_000) {
        1 => "1 segundo".to_owned(),
        seconds => format!("{seconds} segundos"),
    }
}
