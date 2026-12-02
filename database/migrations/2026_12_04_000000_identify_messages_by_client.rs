use laravel::db::AnyTransaction;

// The browser names each Mensaje before sending it, so a retry of a send that did reach the
// server finds the stored row instead of creating a second one.
pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("messages", |table| {
            table.uuid("client_id").nullable();
            table.unique(["user_id", "client_id"]);
        })
        .await
}
