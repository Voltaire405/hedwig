use laravel::cookie::Cookie;
use laravel::prelude::*;

pub const DISMISSED: &str = "notification_prompt_dismissed";

// A cookie and not session data: «Recordarme» reopens an expired session as an empty one, and that
// is not a new login. Only logging in removes it.
pub async fn destroy() -> Redirect {
    Redirect::back().with_cookie(Cookie::new(DISMISSED, "1").forever())
}
