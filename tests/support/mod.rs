// Each test binary compiles this module and uses only some of its helpers.
#![allow(dead_code)]

use app::models::User;
use laravel::model::create;
use laravel::testing::TestResponse;
use laravel::testing::prelude::*;

pub const PASSWORD: &str = "Secreta#2026";

pub async fn user() -> laravel::Result<User> {
    create!(User::factory() { email: "ana@hedwig.test", password: PASSWORD }).await
}

pub async fn admin() -> laravel::Result<User> {
    User::factory().admin().create().await
}

pub async fn log_in(app: &Application, password: &str) -> TestResponse {
    app.post("/login")
        .form([("email", "ana@hedwig.test"), ("password", password)])
        .await
}

pub fn registration_form() -> [(&'static str, &'static str); 4] {
    [
        ("name", "Ana Pérez"),
        ("email", "ana@hedwig.test"),
        ("password", PASSWORD),
        ("password_confirmation", PASSWORD),
    ]
}

pub fn message(body: impl Into<String>) -> [(&'static str, String); 2] {
    [("body", body.into()), ("client_id", laravel::str::uuid().to_string())]
}
