use laravel::db::seeder;
use laravel::model::create;

use crate::models::{Conversation, Message, User};

const PASSWORD: &str = "password";
const HISTORY_LENGTH: usize = 120;

// More Mensajes than one batch, so scrolling up in the Conversación has older ones to load.
#[seeder(without_events)]
pub async fn messaging() -> laravel::Result<()> {
    let ana = User::first_or_create(
        User::email.eq("ana@hedwig.test"),
        create!(User::factory() { name: "Ana Pérez", email: "ana@hedwig.test", password: PASSWORD }),
    )
    .await?;
    let luis = User::first_or_create(
        User::email.eq("luis@hedwig.test"),
        create!(User::factory() { name: "Luis Gómez", email: "luis@hedwig.test", password: PASSWORD }),
    )
    .await?;
    let conversation = Conversation::between(&ana, &luis).await?;
    let existing = Message::query()
        .filter(Message::conversation_id.eq(conversation.id))
        .count()
        .await? as usize;

    for n in existing + 1..=HISTORY_LENGTH {
        let sender = if n % 2 == 0 { &ana } else { &luis };
        create!(Message {
            conversation_id: conversation.id,
            user_id: sender.id,
            body: format!("Mensaje {n}"),
        })
        .await?;
    }

    Ok(())
}
