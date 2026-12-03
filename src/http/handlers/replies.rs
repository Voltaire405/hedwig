use laravel::prelude::*;

use crate::http::handlers::conversations;
use crate::http::handlers::messages::{self, StoreMessage};
use crate::models::{Conversation, Message, User};

pub async fn store(
    user: Authenticated<User>,
    conversation: Conversation,
    message: Message,
    Valid(input): Valid<StoreMessage>,
) -> laravel::Result<Redirect> {
    if !message.starts_thread_in(&conversation) {
        return Err(laravel::abort(404));
    }
    messages::deliver(&user, &conversation, Some(&message), input).await?;

    Ok(redirect!(conversations::show, &conversation).with_query([("thread", message.id)]))
}
