use laravel::config::Section;
use serde::Serialize;

#[derive(Debug, Clone, Section)]
pub struct Sentry {
    #[env("SENTRY_DSN")]
    pub dsn: Option<String>,
}

/// Where browsers reach Reverb: behind a proxy it differs from where the app publishes. The `VITE_`
/// names keep one `.env` for the Vite dev server and the running app.
#[derive(Debug, Clone, Serialize, Section)]
pub struct ReverbClient {
    #[env("REVERB_APP_KEY")]
    pub key: Option<String>,
    #[env("VITE_REVERB_HOST")]
    pub host: Option<String>,
    #[env("VITE_REVERB_PORT")]
    pub port: Option<u16>,
    #[env("VITE_REVERB_SCHEME")]
    pub scheme: Option<String>,
}
