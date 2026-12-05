// Each test binary compiles this module and uses only some of its helpers.
#![allow(dead_code)]

use app::models::{Attachment, Conversation, User};
use laravel::model::create;
use laravel::storage;
use laravel::testing::TestResponse;
use laravel::testing::prelude::*;
use serde_json::json;

pub const PASSWORD: &str = "Secreta#2026";

// What a page showing the Conversación, or the Hilo, sends to mark it read.
pub const CONVERSATION_READ: &str = "x-conversation-read-up-to";
pub const THREAD_READ: &str = "x-thread-read-up-to";
pub const EVERYTHING: &str = "9223372036854775807";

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

pub async fn pair() -> laravel::Result<(User, User, Conversation)> {
    let ana = create!(User::factory() { name: "Ana Pérez", email: "ana@hedwig.test" }).await?;
    let luis = create!(User::factory() { name: "Luis Gómez", email: "luis@hedwig.test" }).await?;
    let conversation = Conversation::between(&ana, &luis).await?;

    Ok((ana, luis, conversation))
}

pub fn attachments_url(conversation: &Conversation) -> String {
    format!("/conversations/{}/attachments", conversation.id)
}

pub fn messages_url(conversation: &Conversation) -> String {
    format!("/conversations/{}/messages", conversation.id)
}

pub fn pdf(name: &str, size: usize) -> serde_json::Value {
    json!({ "kind": "file", "name": name, "content_type": "application/pdf", "size": size })
}

pub fn voice_note(duration_ms: serde_json::Value) -> serde_json::Value {
    json!({
        "kind": "voice_note",
        "name": "Nota de audio",
        "content_type": "audio/webm;codecs=opus",
        "size": 4,
        "duration_ms": duration_ms,
    })
}

pub async fn sign(
    app: &Application,
    user: &User,
    conversation: &Conversation,
    description: serde_json::Value,
) -> Attachment {
    let response = app
        .post(attachments_url(conversation))
        .acting_as(user)
        .json(description)
        .await;
    response.assert_created();
    let id = response.json()["id"].as_i64().expect("the signed Archivo's id");

    Attachment::find_or_fail(id).await.expect("the pending Archivo")
}

pub async fn upload(app: &Application, user: &User, conversation: &Conversation, name: &str, contents: &str) -> i64 {
    put_signed(app, user, conversation, pdf(name, contents.len()), contents).await
}

pub async fn recorded(app: &Application, user: &User, conversation: &Conversation, duration_ms: i64) -> i64 {
    put_signed(app, user, conversation, voice_note(json!(duration_ms)), "OggS").await
}

// The browser PUTs the bytes straight to the bucket; here they go to the fake disk at the signed key.
async fn put_signed(
    app: &Application,
    user: &User,
    conversation: &Conversation,
    description: serde_json::Value,
    contents: &str,
) -> i64 {
    let attachment = sign(app, user, conversation, description).await;
    storage::put(&attachment.path, contents).await.expect("the upload");

    attachment.id
}

// Like the browser, which sends the text field along with the Archivos even when it is empty.
pub fn message_with(body: &str, attachment_ids: &[i64]) -> serde_json::Value {
    json!({ "body": body, "attachment_ids": attachment_ids, "client_id": laravel::str::uuid().to_string() })
}
