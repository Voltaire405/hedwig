use laravel::db::seeder;
use laravel::model::create;

use crate::models::{Conversation, Message, Role, User};

const PASSWORD: &str = "password";
const HISTORY_LENGTH: usize = 120;
// With Ana and Luis, more Usuarios than the search shows, so its limit can be seen.
const EXTRA_EMPLOYEES: usize = 20;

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

    administrator().await?;
    extra_employees().await
}

// Without Conversaciones, so the empty list can be seen too.
async fn administrator() -> laravel::Result<()> {
    User::first_or_create(
        User::email.eq("admin@hedwig.test"),
        create!(User::factory() {
            name: "Carmen Ruiz",
            email: "admin@hedwig.test",
            password: PASSWORD,
            role: Role::Admin,
        }),
    )
    .await?;
    Ok(())
}

async fn extra_employees() -> laravel::Result<()> {
    for n in 1..=EXTRA_EMPLOYEES {
        let email = format!("empleado{n:02}@hedwig.test");
        User::first_or_create(
            User::email.eq(email.clone()),
            create!(User::factory() { name: format!("Empleado {n:02}"), email: email, password: PASSWORD }),
        )
        .await?;
    }
    Ok(())
}
