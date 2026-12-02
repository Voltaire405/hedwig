use laravel::http::{Next, middleware};
use laravel::prelude::*;

use crate::http::handlers::{registration, session};
use crate::models::User;

#[middleware]
pub async fn redirect_if_users_exist(request: Request, next: Next) -> laravel::Result<Response> {
    if User::query().exists().await? {
        return Ok(redirect!(session::create).into_response());
    }

    Ok(next.run(request).await)
}

#[middleware]
pub async fn redirect_to_registration_without_users(request: Request, next: Next) -> laravel::Result<Response> {
    if !User::query().exists().await? {
        return Ok(redirect!(registration::create).into_response());
    }

    Ok(next.run(request).await)
}
