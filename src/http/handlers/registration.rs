use laravel::auth::Auth;
use laravel::db;
use laravel::hash::Password;
use laravel::inertia::{self, Page, props};
use laravel::model::create;
use laravel::prelude::*;

use crate::http::handlers::{home, session};
use crate::models::{Role, User};

// Repeats the `confirmed` message below, which only takes a literal: the page needs it to tell that
// notice apart from the other notices of the password.
const CONFIRMATION_MISMATCH: &str = "La confirmación de la contraseña no coincide.";

#[laravel::input]
#[validate(anyone)]
pub struct Register {
    #[validate(
        required.message("Introduce tu nombre."),
        max_length(255).message("El nombre no puede superar los 255 caracteres."),
        label = "nombre"
    )]
    name: String,
    #[transform(lowercase)]
    #[validate(
        required.message("Introduce tu email."),
        email.message("Introduce un email válido."),
        // `email` also admits accented letters, which the browser's own check used to turn away.
        ascii.message("Introduce un email válido."),
        max_length(255).message("El email no puede superar los 255 caracteres."),
        label = "email"
    )]
    email: String,
    #[validate(
        required.message("Introduce una contraseña."),
        password.message(
            "La contraseña debe tener entre 8 y 64 caracteres e incluir mayúsculas, minúsculas, números y símbolos."
        ),
        confirmed.message("La confirmación de la contraseña no coincide."),
        invalid = "La contraseña es demasiado larga: admite como máximo 64 caracteres, menos si lleva letras acentuadas, eñes o emojis.",
        label = "contraseña"
    )]
    password: Password,
    #[validate(required.message("Confirma la contraseña."), label = "confirmación de la contraseña")]
    password_confirmation: String,
}

pub async fn create() -> Page {
    inertia::render(
        "Auth/Register",
        props! { confirmation_mismatch => CONFIRMATION_MISMATCH },
    )
}

pub async fn store(auth: Auth<User>, Valid(register): Valid<Register>) -> laravel::Result<Redirect> {
    let Some(admin) = create_first_admin(&register).await? else {
        return Ok(redirect!(session::create));
    };

    auth.login(&admin).await?;

    Ok(redirect!(home::show))
}

async fn create_first_admin(register: &Register) -> laravel::Result<Option<User>> {
    db::transaction(async |tx| {
        db::query!(tx, "LOCK TABLE users IN EXCLUSIVE MODE").statement().await?;

        if User::query().exists().await? {
            return Ok(None);
        }

        let admin = create!(User {
            name: &register.name,
            email: &register.email,
            password: &register.password,
            role: Role::Admin,
        })
        .await?;

        Ok(Some(admin))
    })
    .await
}
