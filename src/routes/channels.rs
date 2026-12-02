use laravel::broadcast::Channels;
use laravel::prelude::*;

use crate::models::{Conversation, User};

pub fn routes(channel: &mut Channels) {
    channel.private("users.{user}", own_channel);
    channel.private("conversations.{conversation}", conversation_channel);
}

async fn own_channel(Params(user_id): Params<i64>, user: Authenticated<User>) -> bool {
    user.id == user_id
}

async fn conversation_channel(conversation: Conversation, user: Authenticated<User>) -> bool {
    conversation.has_participant(&user)
}
