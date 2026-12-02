use laravel::cache::{self, LockTimeout};
use laravel::prelude::*;
use laravel::rate_limit::{self, Limit, TooManyAttempts};
use laravel::validation::invalid;
use sha2::{Digest, Sha256};

const LOCKOUT: Limit = Limit::per_minute(1);

pub async fn limit<T>(
    key: &str,
    field: &str,
    failure: &str,
    check: impl AsyncFnOnce() -> laravel::Result<Option<T>>,
) -> laravel::Result<T> {
    // The key is hashed because the database store keeps cache keys and lock names in a
    // 255-character column.
    let key = hex::encode(Sha256::digest(key));
    // Without it, simultaneous attempts all pass the lockout check before any failure is counted,
    // so far more than five could be checked.
    let one_attempt_at_a_time = cache::lock(&format!("attempt:{key}"), 10.seconds())?;

    match one_attempt_at_a_time
        .block(5.seconds())
        .get(async move || attempt(&key, field, failure, check).await)
        .await
    {
        Err(error) if error.is::<LockTimeout>() => {
            invalid!((field) => "Hay otro intento en curso. Vuelve a intentarlo en unos segundos.")
        }
        result => result,
    }
}

async fn attempt<T>(
    key: &str,
    field: &str,
    failure: &str,
    check: impl AsyncFnOnce() -> laravel::Result<Option<T>>,
) -> laravel::Result<T> {
    let failures = format!("failures:{key}");
    let lockout = format!("lockout:{key}");

    if let Err(locked) = rate_limit::check(&lockout, LOCKOUT).await? {
        invalid!((field) => format!("Demasiados intentos. Vuelve a intentarlo en {}.", seconds(&locked)));
    }

    let Some(passed) = check().await? else {
        record_failure(&failures, &lockout).await?;
        invalid!((field) => failure);
    };

    rate_limit::clear(&failures).await?;

    Ok(passed)
}

async fn record_failure(failures: &str, lockout: &str) -> laravel::Result<()> {
    // Each failure is forgiven a minute after it. `per_minute(5)` would forgive one every 12
    // seconds, so failures at a typing pace would never lock the key out.
    let limit = Limit::per(5, 5.minutes());

    rate_limit::hit(failures, limit).await?;

    if rate_limit::check(failures, limit).await?.is_err() {
        rate_limit::hit(lockout, LOCKOUT).await?;
        rate_limit::clear(failures).await?;
    }

    Ok(())
}

fn seconds(locked: &TooManyAttempts) -> String {
    match locked.retry_after().as_millis().div_ceil(1_000) {
        1 => "1 segundo".to_owned(),
        seconds => format!("{seconds} segundos"),
    }
}
