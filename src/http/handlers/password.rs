use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::inertia::{self, Page};
use laravel::prelude::*;
use laravel::validation::invalid;

use crate::models::User;

#[laravel::input]
#[validate(authenticated)]
pub struct UpdatePassword {
    #[validate(required.message("Introduce tu contraseña actual."), label = "contraseña actual")]
    current_password: Password,
    #[validate(
        required.message("Introduce la nueva contraseña."),
        password.message(
            "La nueva contraseña debe tener al menos 8 caracteres e incluir mayúsculas, minúsculas, números y símbolos."
        ),
        confirmed.message("La confirmación no coincide con la nueva contraseña."),
        label = "nueva contraseña"
    )]
    password: Password,
}

pub async fn edit() -> Page {
    inertia::render("Password/Edit", ())
}

pub async fn update(auth: Auth<User>, Valid(input): Valid<UpdatePassword>) -> laravel::Result<Redirect> {
    if !auth.check_password(&input.current_password).await? {
        invalid!(current_password => "La contraseña actual no es correcta");
    }

    auth.update_password(&input.password).await?;
    inertia::flash("status", "Tu contraseña se ha cambiado.")?;

    Ok(Redirect::route(edit, ()))
}
