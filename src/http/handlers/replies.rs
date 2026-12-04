use laravel::prelude::*;

use crate::http::handlers::conversations;
use crate::http::handlers::messages::StoreMessage;
use crate::models::{Conversation, Message, User, delivery};

pub async fn store(
    user: Authenticated<User>,
    conversation: Conversation,
    message: Message,
    Valid(input): Valid<StoreMessage>,
) -> laravel::Result<Redirect> {
    if !message.starts_thread_in(&conversation) {
        return Err(laravel::abort(404));
    }
    delivery::deliver(&user, &conversation, Some(&message), input.into()).await?;

    Ok(redirect!(conversations::show, &conversation).with_query([("thread", message.id)]))
}
