mod handle_inertia_requests;
mod registration;
mod requested_page;

use laravel::http::{Next, middleware};
use laravel::prelude::*;

pub use handle_inertia_requests::HandleInertiaRequests;
pub use registration::{redirect_if_users_exist, redirect_to_registration_without_users};
pub use requested_page::{JUST_SIGNED_IN, redirect_home_from_inaccessible_requested_page};

#[middleware]
pub async fn example_middleware(request: Request, next: Next) -> Response {
    next.run(request).await
}
