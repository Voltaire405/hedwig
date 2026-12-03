use laravel::inertia::{self, Prop, Props, props};
use laravel::prelude::*;
use serde_json::json;

use crate::http::handlers::{conversations, notification_prompt};
use crate::models::{User, UserPolicy};

pub struct HandleInertiaRequests;

// Lazy so it is counted after the handler has marked as read what the page shows, and always sent
// so that a partial reload which reads something also turns the dot off.
fn live_has_unread(user: User) -> laravel::Result<Prop> {
    let listeners = conversations::new_message_listeners(&user)?;

    Ok(inertia::always(inertia::lazy(async move || conversations::has_unread(&user).await)).live(listeners))
}

impl inertia::Middleware for HandleInertiaRequests {
    async fn share(&self, request: &Request) -> laravel::Result<Props> {
        let user: Option<User> = request.user().await?;

        let has_unread = match &user {
            Some(user) => live_has_unread(user.clone())?,
            None => inertia::always(false),
        };

        Ok(props! {
            hasUnread => has_unread,
            name => laravel::config().app.name.clone(),
            auth => json!({
                "user": user.map(|user| json!({
                    "id": user.id,
                    "name": user.name,
                    "email": user.email,
                    "role": user.role,
                })),
            }),
            notificationPrompt => request.cookie(notification_prompt::DISMISSED).is_none(),
            can => json!({
                "createUser": request.can(UserPolicy::create, ()).await?,
            }),
        })
    }

    fn configure(&self, config: inertia::Config) -> inertia::Config {
        config.encrypt_history(true)
    }

    fn error_page(&self) -> Option<&str> {
        Some("Error")
    }
}
