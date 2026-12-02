use laravel::auth::{Authenticate, RedirectIfAuthenticated};
use laravel::prelude::*;

use crate::http::handlers::{home, password, registration, session, users};
use crate::http::middleware::{redirect_if_users_exist, redirect_to_registration_without_users};

pub fn routes(route: &mut Router) {
    route.middleware(redirect_if_users_exist).group(|route| {
        route.get("/register", registration::create);
        route.post("/register", registration::store);
    });

    route.middleware(redirect_to_registration_without_users).group(|route| {
        route.middleware(RedirectIfAuthenticated).group(|route| {
            route.get("/login", session::create);
            route.post("/login", session::store);
        });

        route.middleware(Authenticate).group(|route| {
            route.get("/", home::show);
            route.get("/password/edit", password::edit);
            route.put("/password", password::update);
            route.delete("/logout", session::destroy);
            route.get("/users/create", users::create);
            route.post("/users", users::store);
        });

        route.fallback(async || laravel::abort(404));
    });
}
