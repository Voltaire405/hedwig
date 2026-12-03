use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("thread_reads", |table| {
            table.id();
            table.foreign_id("user_id").references("users").cascade_on_delete();
            table.foreign_id("message_id").references("messages").cascade_on_delete();
            table.big_integer("last_read_reply_id");
            table.timestamps();
            table.unique(["user_id", "message_id"]);
        })
        .await
}
