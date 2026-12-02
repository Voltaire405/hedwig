use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("conversations", |table| {
            table.id();
            table.foreign_id("first_user_id").references("users").cascade_on_delete();
            table.foreign_id("second_user_id").references("users").cascade_on_delete();
            table.timestamps();
            table.unique(["first_user_id", "second_user_id"]);
        })
        .await
}
