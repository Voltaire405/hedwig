mod inspire;
mod stale_attachments;

use laravel::schedule::{self, Schedule};

pub use stale_attachments::purge_stale_attachments;

#[schedule::tasks]
fn schedule(schedule: &mut Schedule) {
    schedule.command("inspire").hourly();
    schedule.call(purge_stale_attachments).hourly();
}
