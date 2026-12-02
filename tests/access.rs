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

#[test]
fn unsafe_origins_weak_passwords_and_remote_preview_are_rejected() {
    for origin in [
        "http://workspace.example",
        "https://owner:secret@workspace.example",
        "https://workspace.example/path",
    ] {
        assert!(AccessConfig::new(PASSWORD, false, origin).is_err());
    }
    assert!(AccessConfig::new("short", false, "https://workspace.example").is_err());
    assert!(AccessConfig::new("", true, "https://workspace.example").is_err());
    assert!(
        AccessConfig::new("", true, "http://127.0.0.1:3000")
            .unwrap()
            .local_preview
    );
    assert!(
        !AccessConfig::new(PASSWORD, true, "http://localhost:3000")
            .unwrap()
            .local_preview
    );
}

#[tokio::test]
async fn unset_password_fails_closed_but_public_status_remains_available() {
    let (_, app) = setup("", "https://workspace.example").await;
    assert_eq!(
        request(&app, "GET", "/api/settings", Value::Null, "")
            .await
            .0,
        StatusCode::SERVICE_UNAVAILABLE
    );
    let (_, value, cookie) = request(&app, "GET", "/api/access/status", Value::Null, "").await;
    assert_eq!(value["configured"], false);
    assert_eq!(value["authenticated"], false);
    assert_eq!(value["preview"]["preview"], true);
    assert!(cookie.is_empty());
    assert_eq!(
        request(
            &app,
            "POST",
            "/api/access/login",
            json!({"password":PASSWORD}),
            ""
        )
        .await
        .0,
        StatusCode::SERVICE_UNAVAILABLE
    );
    let response = app
        .oneshot(
            Request::builder()
                .uri("/app/lists/private?tab=leads")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::OK);
    assert!(!response.headers().contains_key("location"));
}

#[tokio::test]
async fn requirements_can_be_prepared_anonymously_without_saving_or_calling_providers() {
    let (state, app) = setup(PASSWORD, "http://127.0.0.1:3000").await;
    let (status, value, _) = request(
        &app,
        "POST",
        "/api/requirements/preview",
        json!({"requirements":"SaaS founders in India","desired_count":10}),
        "",
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(value["list"]["requirements"], "SaaS founders in India");
    assert_eq!(value["list"]["desired_count"], 10);
    assert!(value["list"]["id"].is_null());
    for table in ["lead_lists", "operations", "provider_calls"] {
        let mut query = sqlx::QueryBuilder::<sqlx::Any>::new("SELECT COUNT(*) FROM ");
        query.push(table);
        let count: i64 = query
            .build_query_scalar()
            .fetch_one(&state.db)
            .await
            .unwrap();
        assert_eq!(count, 0);
    }
    assert_eq!(
        request(
            &app,
            "POST",
            "/api/requirements/preview",
            json!({"requirements":"short","desired_count":100}),
            ""
        )
        .await
        .0,
        StatusCode::BAD_REQUEST
    );
}

#[tokio::test]
async fn login_attempt_limit_covers_all_attempts_and_is_not_bypassed_by_headers() {
    let (_, app) = setup(PASSWORD, "http://127.0.0.1:3000").await;
    for _ in 0..10 {
        assert_eq!(
            request(
                &app,
                "POST",
                "/api/access/login",
                json!({"password":"bad"}),
                ""
            )
            .await
            .0,
            StatusCode::UNAUTHORIZED
        );
    }
    let response = app
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/api/access/login")
                .header("content-type", "application/json")
                .header("x-reachwork-request", "1")
                .header("x-forwarded-for", "203.0.113.123")
                .body(Body::from(json!({"password":PASSWORD}).to_string()))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::TOO_MANY_REQUESTS);
    assert_eq!(response.headers()["retry-after"], "60");
}

#[tokio::test]
async fn login_keeps_origin_host_and_body_size_protections() {
    let (_, app) = setup(PASSWORD, "https://workspace.example").await;
    for (key, value) in [
        ("origin", "https://attacker.example"),
        ("host", "attacker.example"),
        ("x-reachwork-request", "0"),
    ] {
        let response = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri("/api/access/login")
                    .header("content-type", "application/json")
                    .header(
                        "x-reachwork-request",
                        if key == "x-reachwork-request" {
                            "0"
                        } else {
                            "1"
                        },
                    )
                    .header(key, value)
                    .body(Body::from(json!({"password":PASSWORD}).to_string()))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(response.status(), StatusCode::FORBIDDEN);
    }
    assert_eq!(
        request(
            &app,
            "POST",
            "/api/access/login",
            json!({"password":"x".repeat(4096)}),
            ""
        )
        .await
        .0,
        StatusCode::PAYLOAD_TOO_LARGE
    );
    assert_eq!(
        request(
            &app,
            "GET",
            "/api/settings",
            Value::Null,
            "reachwork_session=forged"
        )
        .await
        .0,
        StatusCode::UNAUTHORIZED
    );
}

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
        let mut query = sqlx::QueryBuilder::<sqlx::Any>::new("SELECT COUNT(*) FROM ");
        query.push(table);
        let count: i64 = query
            .build_query_scalar()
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
