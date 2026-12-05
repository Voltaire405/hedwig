use laravel::auth::Auth;
use laravel::prelude::*;

use crate::http::handlers::session;
use crate::models::User;

// Not behind `Authenticate`: it would remember the missing address as the page to return to after
// logging in, so a stray request, such as for an icon, would replace the page the guest asked for.
pub async fn show(auth: Auth<User>) -> laravel::Result<Redirect> {
    match auth.user().await? {
        Some(_) => Err(laravel::abort(404)),
        None => Ok(redirect!(session::create)),
    }
}
