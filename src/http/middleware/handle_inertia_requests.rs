use laravel::inertia::{self, Props, props};
use laravel::prelude::*;
use serde_json::json;

use crate::http::handlers::notification_prompt;
use crate::models::{User, UserPolicy};

pub struct HandleInertiaRequests;

impl inertia::Middleware for HandleInertiaRequests {
    async fn share(&self, request: &Request) -> laravel::Result<Props> {
        let user: Option<User> = request.user().await?;

        Ok(props! {
            name => laravel::config().app.name.clone(),
            auth => json!({
                "user": user.map(|user| json!({
                    "name": user.name,
                    "email": user.email,
                    "role": user.role,
                })),
            }),
            notificationPrompt => !request.session()?.get::<bool>(notification_prompt::DISMISSED).unwrap_or(false),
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
