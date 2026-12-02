use laravel::model::create;
use laravel::prelude::*;

use crate::http::handlers::conversations;
use crate::models::{Conversation, ConversationPolicy, Message, User};

#[laravel::input]
#[validate(authorize(ConversationPolicy::view, route("conversation")))]
pub struct StoreMessage {
    #[validate(
        required.message("Escribe un Mensaje."),
        max_length(4000).message("El Mensaje no puede superar los 4000 caracteres."),
        label = "mensaje",
    )]
    body: String,
}

pub async fn store(
    user: Authenticated<User>,
    conversation: Conversation,
    Valid(input): Valid<StoreMessage>,
) -> laravel::Result<Redirect> {
    create!(Message {
        conversation_id: conversation.id,
        user_id: user.id,
        body: input.body,
    })
    .await?;

    Ok(redirect!(conversations::show, &conversation))
}
