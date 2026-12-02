use laravel::broadcast::Channels;
use laravel::prelude::*;

use crate::models::User;

pub fn routes(channel: &mut Channels) {
    channel.private("users.{user}", own_channel);
}

async fn own_channel(Params(user_id): Params<i64>, user: Authenticated<User>) -> bool {
    user.id == user_id
}
