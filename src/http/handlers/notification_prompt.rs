use laravel::prelude::*;

pub const DISMISSED: &str = "notification_prompt_dismissed";

// Kept in the session so the invitation returns on the next login, which starts a new one.
pub async fn destroy(session: Session) -> Redirect {
    session.put(DISMISSED, true);

    Redirect::back()
}
