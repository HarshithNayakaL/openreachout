pub mod access;
pub mod agent;
pub mod ai;
pub mod api;
pub mod decisions;
pub mod domain;
pub mod lookup_cache;
pub mod providers;
pub mod store;
pub mod workflows;

use axum::{
    Router,
    extract::DefaultBodyLimit,
    middleware,
    routing::{get, post, put},
};
use std::sync::Arc;
use tower_http::services::{ServeDir, ServeFile};

#[derive(Clone)]
pub struct AppState {
    pub db: sqlx::AnyPool,
    pub config: Arc<providers::Config>,
    pub client: reqwest::Client,
    pub operation_lock: Arc<tokio::sync::Mutex<()>>,
}

pub fn router(state: AppState) -> Router {
    let sessions = tower_sessions::SessionManagerLayer::new(tower_sessions::MemoryStore::default())
        .with_name("reachwork_session")
        .with_http_only(true)
        .with_same_site(tower_sessions::cookie::SameSite::Strict)
        .with_secure(state.config.access.secure_cookie)
        .with_expiry(tower_sessions::Expiry::OnInactivity(
            time::Duration::seconds(access::SESSION_SECONDS),
        ));
    Router::new()
        .route("/api/access/status", get(access::status))
        .route(
            "/api/access/login",
            post(access::login).layer(DefaultBodyLimit::max(2048)),
        )
        .route("/api/access/logout", post(access::logout))
        .route("/api/health", get(api::health))
        .route("/api/settings", get(api::settings).put(api::save_settings))
        .route("/api/lists", get(api::lists))
        .route("/api/requirements", post(api::interpret))
        .route("/api/requirements/preview", post(api::preview_requirements))
        .route("/api/lists/{id}", get(api::list_detail).put(api::save_list))
        .route("/api/lists/{id}/research", post(api::research))
        .route("/api/lists/{id}/enrich", post(workflows::enrich))
        .route("/api/lists/{id}/context", post(workflows::context))
        .route(
            "/api/leads/{id}/context",
            get(workflows::get_context).put(workflows::approve_context),
        )
        .route("/api/lists/{id}/export", get(api::export))
        .route(
            "/api/leads/{id}",
            put(api::edit_lead).delete(api::remove_lead),
        )
        .route("/api/drafts", get(api::drafts).post(api::generate_drafts))
        .route("/api/drafts/{id}", put(api::edit_draft))
        .route("/api/drafts/{id}/regenerate", post(api::regenerate))
        .route("/api/drafts/{id}/compose", get(api::compose))
        .route("/api/operations/{id}", get(api::operation))
        .route("/api/operations/{id}/resume", post(api::resume_operation))
        .route("/api/operations/{id}/cancel", post(workflows::cancel))
        .route("/api/mode", post(api::set_mode))
        .route("/api/cache", get(api::cache_stats).delete(api::clear_cache))
        .nest_service("/assets", ServeDir::new("web"))
        .fallback_service(ServeFile::new("web/index.html"))
        .layer(DefaultBodyLimit::max(512 * 1024))
        .layer(middleware::from_fn_with_state(
            state.clone(),
            access::require_access,
        ))
        .layer(sessions)
        .layer(middleware::from_fn_with_state(state.clone(), api::security))
        .with_state(state)
}
