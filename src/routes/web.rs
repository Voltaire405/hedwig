use laravel::auth::{Authenticate, RedirectIfAuthenticated};
use laravel::http::middleware::Timeout;
use laravel::prelude::*;

use crate::http::handlers::{
    attachment_downloads, attachments, conversations, home, messages, missing_pages, notification_prompt, password,
    registration, replies, session, users,
};
use crate::http::middleware::{redirect_if_users_exist, redirect_to_registration_without_users};

pub fn routes(route: &mut Router) {
    route.middleware(redirect_if_users_exist).group(|route| {
        route.get("/register", registration::create);
        route.post("/register", registration::store);
    });

    route.middleware(redirect_to_registration_without_users).group(|route| {
        route.middleware(RedirectIfAuthenticated).group(|route| {
            route.get("/login", session::create);
            route.post("/login", session::store);
        });

        route.middleware(Authenticate).group(|route| {
            route.get("/", home::show);
            route.get("/password/edit", password::edit);
            route.put("/password", password::update);
            route.delete("/logout", session::destroy);
            route.delete("/notification-prompt", notification_prompt::destroy);
            route.get("/conversations", conversations::index);
            route.post("/conversations", conversations::store);
            route.get("/conversations/{conversation}", conversations::show);
            route.get("/conversations/{conversation}/messages", messages::index);
            route
                .post("/conversations/{conversation}/messages", messages::store)
                .middleware(sending_files());
            route.post("/conversations/{conversation}/attachments", attachments::store);
            route
                .post(
                    "/conversations/{conversation}/messages/{message}/replies",
                    replies::store,
                )
                .middleware(sending_files());
            route.get("/attachments/{attachment}", attachments::show);
            route.get("/attachments/{attachment}/download", attachment_downloads::show);
            route.get("/users", users::index);
            route.get("/users/create", users::create);
            route.post("/users", users::store);
        });

        // Only forms and scripts use these addresses. Without a GET route, opening one gets the
        // router's own 405, which comes before the session and so offers no way back into Hedwig.
        // A new route that only accepts actions belongs in this list too.
        for action_only in [
            "/password",
            "/logout",
            "/notification-prompt",
            "/conversations/{conversation}/attachments",
            "/conversations/{conversation}/messages/{message}/replies",
            "/broadcasting/auth",
        ] {
            route.get(action_only, missing_pages::show);
        }

        route.fallback(missing_pages::show);
    });
}

// Sending copies each Archivo in the bucket, and R2 copies 1 GB in up to 35 s. Even one after
// another, a Mensaje's 10 Archivos fit in 6 minutes.
fn sending_files() -> Timeout {
    Timeout::after(10.minutes())
}
