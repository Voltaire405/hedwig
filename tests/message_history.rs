use app::models::{Conversation, Message, User};
use laravel::model::create;
use laravel::testing::prelude::*;

mod support;

async fn conversation_with(count: usize) -> laravel::Result<(User, Conversation, Vec<i64>)> {
    let ana = create!(User::factory() { name: "Ana Pérez", email: "ana@hedwig.test" }).await?;
    let luis = create!(User::factory() { name: "Luis Gómez", email: "luis@hedwig.test" }).await?;
    let conversation = Conversation::between(&ana, &luis).await?;
    let mut ids = Vec::new();
    for n in 1..=count {
        let message = create!(Message {
            conversation_id: conversation.id,
            user_id: ana.id,
            body: format!("Mensaje {n}"),
        })
        .await?;
        ids.push(message.id);
    }

    Ok((ana, conversation, ids))
}

fn history_url(conversation: &Conversation, before: i64) -> String {
    format!("/conversations/{}/messages?before={before}", conversation.id)
}

#[laravel::test]
async fn hu_04_2_the_conversation_says_whether_there_are_older_messages(app: Application) -> laravel::Result<()> {
    let (ana, conversation, _) = conversation_with(51).await?;

    app.get(format!("/conversations/{}", conversation.id))
        .acting_as(&ana)
        .await
        .assert_inertia()
        .has_count("messages", 50)
        .equals("has_older", true);

    Ok(())
}

#[laravel::test]
async fn hu_04_2_older_messages_load_in_batches_until_the_first(app: Application) -> laravel::Result<()> {
    let (ana, conversation, ids) = conversation_with(120).await?;

    let first_batch = app.get(history_url(&conversation, ids[70])).acting_as(&ana).await;
    first_batch
        .assert_json_count_at("messages", 50)
        .assert_json_path("messages.0.id", ids[20])
        .assert_json_path("messages.49.id", ids[69])
        .assert_json_path("messages.0.body", "Mensaje 21")
        .assert_json_path("messages.0.sender.name", "Ana Pérez")
        .assert_json_path("has_older", true);

    app.get(history_url(&conversation, ids[20]))
        .acting_as(&ana)
        .await
        .assert_json_count_at("messages", 20)
        .assert_json_path("messages.0.id", ids[0])
        .assert_json_path("messages.19.id", ids[19])
        .assert_json_path("has_older", false);

    Ok(())
}

#[laravel::test]
async fn hu_04_2_new_messages_do_not_shift_the_batches(app: Application) -> laravel::Result<()> {
    let (ana, conversation, ids) = conversation_with(60).await?;
    create!(Message {
        conversation_id: conversation.id,
        user_id: ana.id,
        body: "Nuevo"
    })
    .await?;

    app.get(history_url(&conversation, ids[10]))
        .acting_as(&ana)
        .await
        .assert_json_count_at("messages", 10)
        .assert_json_path("messages.9.id", ids[9]);

    Ok(())
}

#[laravel::test]
async fn hu_04_5_another_user_cannot_load_the_history(app: Application) -> laravel::Result<()> {
    let (_, conversation, ids) = conversation_with(1).await?;
    let admin = support::admin().await?;

    app.get(history_url(&conversation, ids[0] + 1))
        .acting_as(&admin)
        .await
        .assert_not_found();

    Ok(())
}
