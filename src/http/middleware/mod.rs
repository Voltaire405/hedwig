mod handle_inertia_requests;
mod registration;

use laravel::http::{Next, middleware};
use laravel::prelude::*;

pub use handle_inertia_requests::HandleInertiaRequests;
pub use registration::{redirect_if_users_exist, redirect_to_registration_without_users};

#[middleware]
pub async fn example_middleware(request: Request, next: Next) -> Response {
    next.run(request).await
}
