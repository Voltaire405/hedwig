use laravel::auth::{Authenticate, RedirectIfAuthenticated};
use laravel::prelude::*;

use crate::http::handlers::{home, session, users};

pub fn routes(route: &mut Router) {
    route.middleware(RedirectIfAuthenticated).group(|route| {
        route.get("/login", session::create);
        route.post("/login", session::store);
    });

    route.middleware(Authenticate).group(|route| {
        route.get("/", home::show);
        route.delete("/logout", session::destroy);
        route.get("/users/create", users::create);
        route.post("/users", users::store);
    });

    route.fallback(async || laravel::abort(404));
}
