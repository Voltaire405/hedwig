use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("messages", |table| {
            table.foreign_id("parent_id").nullable().references("messages").cascade_on_delete();
            table.index(["parent_id", "id"]);
        })
        .await
}
