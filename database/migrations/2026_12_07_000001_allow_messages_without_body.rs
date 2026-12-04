use laravel::db::{self, AnyTransaction};

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    db::query!(tx, "ALTER TABLE messages ALTER COLUMN body DROP NOT NULL")
        .statement()
        .await?;
    Ok(())
}
