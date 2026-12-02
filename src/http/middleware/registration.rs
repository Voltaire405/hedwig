use laravel::http::{Next, middleware};
use laravel::prelude::*;

use crate::http::handlers::session;
use crate::models::User;

#[middleware]
pub async fn redirect_if_users_exist(request: Request, next: Next) -> laravel::Result<Response> {
    if User::query().exists().await? {
        return Ok(redirect!(session::create).into_response());
    }

    Ok(next.run(request).await)
}
