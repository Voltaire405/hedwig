use laravel::db::seeder;

mod messaging;

pub use messaging::messaging;

#[seeder(default, without_events)]
pub async fn database() -> laravel::Result<()> {
    messaging().await
}
