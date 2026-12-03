use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("attachments", |table| {
            table.id();
            table.foreign_id("conversation_id").constrained().cascade_on_delete();
            table.foreign_id("user_id").constrained().cascade_on_delete();
            table.foreign_id("message_id").nullable().references("messages").cascade_on_delete();
            table.enumeration("kind", ["file", "voice_note"]);
            table.string("path").unique();
            table.text("name");
            table.string("content_type");
            table.big_integer("size");
            table.integer("position").nullable();
            table.integer("duration_ms").nullable();
            table.timestamps();
            table.index(["message_id", "position"]);
            table.index(["message_id", "created_at"]);
        })
        .await
}
