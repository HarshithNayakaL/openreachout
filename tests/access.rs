use axum::{
    Router,
    body::Body,
    http::{Request, StatusCode},
};
use http_body_util::BodyExt;
use reachwork::{AppState, access::AccessConfig, providers::Config, router, store};
use serde_json::{Value, json};
use std::sync::Arc;
use tower::ServiceExt;

const PASSWORD: &str = "workspace-fixture-password";

async fn setup(password: &str, origin: &str) -> (AppState, Router) {
    let db = store::connect("sqlite::memory:").await.unwrap();
    store::migrate(&db, 1_000_000).await.unwrap();
    let config = Config {
        access: AccessConfig::new(password, false, origin).unwrap(),
        origin: origin.into(),
        ..Config::defaults()
    };
    let state = AppState {
        db,
        config: Arc::new(config),
        client: reqwest::Client::new(),
        operation_lock: Arc::default(),
    };
    let app = router(state.clone());
    (state, app)
}

async fn request(
    app: &Router,
    method: &str,
    path: &str,
    body: Value,
    cookie: &str,
) -> (StatusCode, Value, String) {
    let response = app
        .clone()
        .oneshot(
            Request::builder()
                .method(method)
                .uri(path)
                .header("content-type", "application/json")
                .header("x-reachwork-request", "1")
                .header("cookie", cookie)
                .body(Body::from(body.to_string()))
                .unwrap(),
        )
        .await
        .unwrap();
    let status = response.status();
    let cookie = response
        .headers()
        .get("set-cookie")
        .and_then(|v| v.to_str().ok())
        .unwrap_or_default()
        .to_string();
    let bytes = response.into_body().collect().await.unwrap().to_bytes();
    (
        status,
        serde_json::from_slice(&bytes).unwrap_or(Value::Null),
        cookie,
    )
}

#[tokio::test]
async fn anonymous_data_and_provider_actions_are_blocked_before_work_is_started() {
    let (state, app) = setup(PASSWORD, "http://127.0.0.1:3000").await;
    for (method, path) in [
        ("GET", "/api/settings"),
        ("PUT", "/api/settings"),
        ("GET", "/api/lists"),
        ("POST", "/api/requirements"),
        ("GET", "/api/lists/secret"),
        ("PUT", "/api/lists/secret"),
        ("POST", "/api/lists/secret/research"),
        ("POST", "/api/lists/secret/enrich"),
        ("POST", "/api/lists/secret/context"),
        ("GET", "/api/leads/secret/context"),
        ("PUT", "/api/leads/secret/context"),
        ("GET", "/api/lists/secret/export"),
        ("PUT", "/api/leads/secret"),
        ("DELETE", "/api/leads/secret"),
        ("GET", "/api/drafts"),
        ("POST", "/api/drafts"),
        ("PUT", "/api/drafts/secret"),
        ("POST", "/api/drafts/secret/regenerate"),
        ("GET", "/api/drafts/secret/compose"),
        ("GET", "/api/operations/secret"),
        ("POST", "/api/operations/secret/resume"),
        ("POST", "/api/operations/secret/cancel"),
        ("POST", "/api/mode"),
        ("GET", "/api/cache"),
        ("DELETE", "/api/cache"),
        ("GET", "/api/future-feature"),
    ] {
        assert_eq!(
            request(&app, method, path, json!({}), "").await.0,
            StatusCode::UNAUTHORIZED,
            "{method} {path}"
        );
    }
    for table in ["operations", "provider_calls", "lead_lists"] {
        let count: i64 = sqlx::query_scalar(&format!("SELECT COUNT(*) FROM {table}"))
            .fetch_one(&state.db)
            .await
            .unwrap();
        assert_eq!(count, 0);
    }
}

#[tokio::test]
async fn login_cookie_unlocks_workspace_and_logout_revokes_copied_cookie() {
    let (_, app) = setup(PASSWORD, "https://workspace.example").await;
    assert_eq!(
        request(
            &app,
            "POST",
            "/api/access/login",
            json!({"password":"wrong-password"}),
            ""
        )
        .await
        .0,
        StatusCode::UNAUTHORIZED
    );
    let (status, _, set_cookie) = request(
        &app,
        "POST",
        "/api/access/login",
        json!({"password":PASSWORD}),
        "",
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    for flag in ["HttpOnly", "SameSite=Strict", "Secure", "Path=/"] {
        assert!(set_cookie.contains(flag), "missing {flag}");
    }
    assert!(!set_cookie.contains(PASSWORD));
    let cookie = set_cookie.split(';').next().unwrap();
    assert_eq!(
        request(&app, "GET", "/api/settings", Value::Null, cookie)
            .await
            .0,
        StatusCode::OK
    );
    assert_eq!(
        request(&app, "GET", "/api/access/status", Value::Null, cookie)
            .await
            .1["authenticated"],
        true
    );
    assert_eq!(
        request(&app, "POST", "/api/access/logout", json!({}), cookie)
            .await
            .0,
        StatusCode::OK
    );
    assert_eq!(
        request(&app, "GET", "/api/settings", Value::Null, cookie)
            .await
            .0,
        StatusCode::UNAUTHORIZED
    );
}
