use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("conversations", |table| {
            table.big_integer("first_user_last_read_message_id").nullable();
            table.big_integer("second_user_last_read_message_id").nullable();
        })
        .await
}
