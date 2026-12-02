use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::inertia::{self, Page};
use laravel::prelude::*;
use laravel::validation::invalid;

use crate::http::handlers::home;
use crate::models::User;

#[laravel::input]
#[validate(anyone)]
pub struct Login {
    #[transform(lowercase)]
    #[validate(required.message("Introduce tu email."), label = "email")]
    email: String,
    #[validate(required.message("Introduce tu contraseña."), label = "contraseña")]
    password: Password,
    #[serde(default)]
    remember: bool,
}

#[laravel::auth::page(login)]
pub async fn create() -> Page {
    inertia::render("Auth/Login", ())
}

pub async fn store(auth: Auth<User>, Valid(login): Valid<Login>) -> laravel::Result<Redirect> {
    let Some(user) = auth.validate(&login.email, &login.password).await? else {
        invalid!(email => "Las credenciales no son válidas");
    };

    auth.login(&user).remember(login.remember).await?;

    Ok(Redirect::intended(home::show, ()))
}

pub async fn destroy(auth: Auth<User>) -> laravel::Result<Redirect> {
    auth.logout().await?;

    Ok(redirect!(create))
}
