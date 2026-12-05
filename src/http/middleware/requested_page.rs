use laravel::http::{Next, StatusCode, middleware};
use laravel::prelude::*;

use crate::http::handlers::home;

// Flashed by the login, so only the request that follows it carries it.
pub const JUST_SIGNED_IN: &str = "just_signed_in";

#[middleware]
pub async fn redirect_home_from_inaccessible_requested_page(request: Request, next: Next) -> laravel::Result<Response> {
    let just_signed_in = request.session()?.has(JUST_SIGNED_IN);
    let response = next.run(request).await;

    // Both statuses alike, so that the answer does not reveal whether the address exists.
    if just_signed_in && matches!(response.status(), StatusCode::FORBIDDEN | StatusCode::NOT_FOUND) {
        return Ok(redirect!(home::show).into_response());
    }

    Ok(response)
}
