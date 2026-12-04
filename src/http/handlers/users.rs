use laravel::axum::http::Uri;
use laravel::db;
use laravel::inertia::{self, Page};
use laravel::model::create;
use laravel::prelude::*;
use laravel::str;
use laravel::validation::{Validate, ValidationError, invalid};
use serde_json::json;

use crate::http::handlers::conversations::Participant;
use crate::http::handlers::session;
use crate::models::{Role, User, UserPolicy};

#[laravel::input]
#[validate(authorize(UserPolicy::create))]
pub struct StoreUser {
    #[validate(
        required.message("Introduce el nombre."),
        max_length(255).message("El nombre no puede superar los 255 caracteres."),
        label = "nombre",
    )]
    name: String,
    #[transform(lowercase)]
    #[validate(
        required.message("Introduce el email."),
        email.message("Introduce un email válido."),
        // `email` also admits accented letters, which the browser's own check used to turn away.
        ascii.message("Introduce un email válido."),
        max_length(255).message("El email no puede superar los 255 caracteres."),
        unique(User::email).message("Ya existe un Usuario con ese email."),
        label = "email",
    )]
    email: String,
    #[validate(required.message("Elige el rol."), invalid = "Elige Empleado o Administrador.", label = "rol")]
    role: Role,
}

#[laravel::query]
pub struct UserSearch {
    #[default]
    q: String,
}

pub async fn index(
    _user: Authenticated<User>,
    Query(search): Query<UserSearch>,
) -> laravel::Result<Json<Vec<Participant>>> {
    let term = search.q.trim();
    if term.is_empty() {
        return Ok(Json(Vec::new()));
    }

    let users = User::query()
        .filter(db::any([User::name.contains(term), User::email.contains(term)]))
        .order_by(User::name)
        .limit(20)
        .get()
        .await?;

    Ok(Json(users.iter().map(Participant::from).collect()))
}

pub async fn create(user: Authenticated<User>) -> laravel::Result<Page> {
    user.authorize(UserPolicy::create, ()).await?;

    Ok(inertia::render("Users/Create", ()))
}

pub async fn store(Valid(input): Valid<StoreUser>) -> laravel::Result<Redirect> {
    let password = generate_password().await?;

    // `unique` can't stop two simultaneous requests for the same email; the index does.
    let user = match create!(User {
        name: input.name,
        email: input.email,
        password: password.as_str(),
        role: input.role,
    })
    .await
    {
        Ok(user) => user,
        Err(error) if db::is_unique_violation(&error) => invalid!(email => "Ya existe un Usuario con ese email."),
        Err(error) => return Err(error),
    };

    inertia::flash(
        "account",
        json!({
            "name": user.name,
            "email": user.email,
            "role": user.role,
            "password": password,
            "login_url": login_url()?,
        }),
    )?;

    Ok(redirect!(create))
}

// The account summary is shared outside the request, so the link must not depend on the host the
// Administrador happened to use.
fn login_url() -> laravel::Result<String> {
    let login: Uri = route!(session::create)?.parse()?;

    Ok(format!("{}{}", laravel::config().app.url, login.path()))
}

#[derive(Validate)]
struct GeneratedPassword {
    #[validate(password)]
    password: String,
}

// `str::password` guarantees letters, digits and symbols but not both cases, which the
// application's password rule also demands.
async fn generate_password() -> laravel::Result<String> {
    for _ in 0..100 {
        let candidate = GeneratedPassword {
            password: str::password(16),
        };
        match candidate.validate().await {
            Ok(()) => return Ok(candidate.password),
            Err(ValidationError::Invalid(_)) => continue,
            Err(ValidationError::Failed(error)) => return Err(error),
        }
    }

    Err(laravel::Error::msg(
        "no generated password met the password rule in 100 tries",
    ))
}
