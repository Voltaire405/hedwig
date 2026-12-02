use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::http::handlers::conversations;
use crate::models::User;

#[laravel::auth::page(home)]
pub async fn show(user: Authenticated<User>) -> laravel::Result<Page> {
    Ok(inertia::render(
        "Home",
        props! {
            conversations => conversations::live_list(&user).await?,
        },
    ))
}
