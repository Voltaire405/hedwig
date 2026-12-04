use laravel::auth::Auth;
use laravel::hash::{MAX_PASSWORD_BYTES, Password};
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::http::failed_attempts;
use crate::models::User;

// Repeats the `confirmed` message below, which only takes a literal: the page needs it to tell that
// notice apart from the other notices of the password.
const CONFIRMATION_MISMATCH: &str = "La confirmación no coincide con la nueva contraseña.";

#[laravel::input]
#[validate(authenticated)]
pub struct UpdatePassword {
    // Not `Password` nor the `current_password` rule: both would reject a wrong password during
    // validation, before it can be counted towards the lockout.
    #[validate(required.message("Introduce tu contraseña actual."), label = "contraseña actual")]
    current_password: String,
    #[validate(
        required.message("Introduce la nueva contraseña."),
        password.message(
            "La contraseña debe tener entre 8 y 64 caracteres e incluir mayúsculas, minúsculas, números y símbolos."
        ),
        confirmed.message("La confirmación no coincide con la nueva contraseña."),
        different(current_password).message("La nueva contraseña debe ser distinta de la actual."),
        invalid = "La contraseña es demasiado larga: admite como máximo 64 caracteres, menos si lleva letras acentuadas, eñes o emojis.",
        label = "nueva contraseña"
    )]
    password: Password,
    #[validate(required.message("Confirma la nueva contraseña."), label = "confirmación de la nueva contraseña")]
    password_confirmation: String,
}

pub async fn edit() -> Page {
    inertia::render(
        "Password/Edit",
        props! { confirmation_mismatch => CONFIRMATION_MISMATCH },
    )
}

pub async fn update(
    auth: Auth<User>,
    Authenticated(user): Authenticated<User>,
    Valid(input): Valid<UpdatePassword>,
) -> laravel::Result<Redirect> {
    failed_attempts::limit(
        &format!("password-change:{}", user.id),
        "current_password",
        "La contraseña actual no es correcta",
        async || check_current_password(&auth, &input.current_password).await,
    )
    .await?;

    auth.update_password(&input.password).await?;
    inertia::flash("status", "Tu contraseña se ha cambiado.")?;

    Ok(Redirect::route(edit, ()))
}

async fn check_current_password(auth: &Auth<User>, current_password: &str) -> laravel::Result<Option<()>> {
    // bcrypt only compares the first 72 bytes, so a longer password would match one that shares them.
    if current_password.len() > MAX_PASSWORD_BYTES {
        return Ok(None);
    }

    let correct = auth
        .check_password(&Password::from(current_password.to_owned()))
        .await?;

    Ok(correct.then_some(()))
}
