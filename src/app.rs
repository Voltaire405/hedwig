use laravel::foundation::ApplicationBuilder;
use laravel::validation::PasswordRule;
use laravel::{Application, inertia, model};

use crate::config::services::ReverbClient;
use crate::http::middleware::{
    HandleInertiaRequests, example_middleware, redirect_home_from_inaccessible_requested_page,
};
use crate::models::User;
use crate::routes;

pub fn configure() -> ApplicationBuilder {
    Application::configure()
        .with_migrations(laravel::db::migrations!("database/migrations"))
        .with_schema(laravel::db::schema!("database/schema"))
        .with_services(|app| {
            app.instance(PasswordRule::min(8).max(64).mixed_case().numbers().symbols());
        })
        .with_views(|views, config| {
            views.share("reverb", config.section::<ReverbClient>().clone());
        })
        .with_auth(|auth, _| {
            auth.session::<model::Users<User>>();
        })
        .with_routing(|routing, _| {
            routing
                .web(routes::web::routes)
                .api(routes::api::routes)
                .channels(routes::channels::routes)
                .health("/up");
        })
        .with_middleware(|middleware, _| {
            // In production the only way in is the platform's proxy (Coolify's Traefik), on a private Docker network...
            middleware.trust_proxies(["10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16"]);
            middleware.web(|web| {
                // Ahead of Inertia's, so that it sees the final status of the error page that one renders.
                web.append(redirect_home_from_inaccessible_requested_page)
                    .append(inertia::middleware(HandleInertiaRequests))
                    .append(example_middleware);
            });
        })
}

pub fn create() -> Application {
    configure().create()
}
