use crate::{AppState, api::ApiError, store::now};
use axum::{
    Json,
    extract::State,
    http::{StatusCode, header},
    response::{IntoResponse, Response},
};
use serde::Deserialize;
use serde_json::json;
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tower_sessions::Session;

const SIGNED_IN: &str = "signed_in_at";
pub const SESSION_SECONDS: i64 = 8 * 60 * 60;

async fn authenticated(session: &Session) -> Result<bool, ApiError> {
    let signed_in: Option<i64> = session.get(SIGNED_IN).await.map_err(session_error)?;
    let valid = signed_in.is_some_and(|at| at <= now() && now() - at < SESSION_SECONDS);
    if signed_in.is_some() && !valid {
        session.flush().await.map_err(session_error)?;
    }
    Ok(valid)
}

fn session_error(_: tower_sessions::session::Error) -> ApiError {
    ApiError(
        StatusCode::INTERNAL_SERVER_ERROR,
        "Could not update the workspace session. Try again.".into(),
    )
}

pub async fn status(
    State(s): State<AppState>,
    session: Session,
) -> Result<Json<serde_json::Value>, ApiError> {
    Ok(Json(json!({"configured":s.config.access.configured(),
        "local_preview":s.config.access.local_preview,
        "authenticated":s.config.access.local_preview || authenticated(&session).await?})))
}

#[derive(Deserialize)]
pub struct Login {
    password: String,
}

pub async fn login(
    State(s): State<AppState>,
    session: Session,
    Json(body): Json<Login>,
) -> Result<Response, ApiError> {
    let access = &s.config.access;
    let Some(hash) = access.password_hash.clone() else {
        return Err(ApiError(
            StatusCode::SERVICE_UNAVAILABLE,
            "Set ACCESS_PASSWORD on the server to unlock this workspace.".into(),
        ));
    };
    if !access.allow_attempt() {
        let mut response = ApiError(
            StatusCode::TOO_MANY_REQUESTS,
            "Too many unlock attempts. Wait one minute and try again.".into(),
        )
        .into_response();
        response
            .headers_mut()
            .insert(header::RETRY_AFTER, "60".parse().unwrap());
        return Ok(response);
    }
    if body.password.len() > 128 || body.password.len() < 12 {
        return Err(ApiError(
            StatusCode::UNAUTHORIZED,
            "Incorrect workspace password.".into(),
        ));
    }
    let verified = tokio::task::spawn_blocking(move || {
        password_auth::verify_password(body.password, &hash).is_ok()
    })
    .await
    .map_err(|_| {
        ApiError(
            StatusCode::INTERNAL_SERVER_ERROR,
            "Could not check the password.".into(),
        )
    })?;
    if !verified {
        return Err(ApiError(
            StatusCode::UNAUTHORIZED,
            "Incorrect workspace password.".into(),
        ));
    }
    session.cycle_id().await.map_err(session_error)?;
    session
        .insert(SIGNED_IN, now())
        .await
        .map_err(session_error)?;
    Ok(Json(json!({"authenticated":true})).into_response())
}

pub async fn logout(session: Session) -> Result<Json<serde_json::Value>, ApiError> {
    session.flush().await.map_err(session_error)?;
    Ok(Json(json!({"authenticated":false})))
}

pub async fn require_access(
    State(s): State<AppState>,
    session: Session,
    request: axum::extract::Request,
    next: axum::middleware::Next,
) -> Response {
    let path = request.uri().path();
    let protected = (path == "/app" || path.starts_with("/app/"))
        || (path.starts_with("/api/")
            && !matches!(
                path,
                "/api/health" | "/api/access/status" | "/api/access/login" | "/api/access/logout"
            ));
    if !protected || s.config.access.local_preview {
        return next.run(request).await;
    }
    match authenticated(&session).await {
        Ok(true) => next.run(request).await,
        Err(error) => error.into_response(),
        Ok(false) if path == "/app" || path.starts_with("/app/") => {
            let target = request
                .uri()
                .path_and_query()
                .map(|p| p.as_str())
                .unwrap_or("/app");
            let query = url::form_urlencoded::Serializer::new(String::new())
                .append_pair("next", target)
                .finish();
            axum::response::Redirect::to(&format!("/login?{query}")).into_response()
        }
        Ok(false) => ApiError(
            if s.config.access.configured() {
                StatusCode::UNAUTHORIZED
            } else {
                StatusCode::SERVICE_UNAVAILABLE
            },
            if s.config.access.configured() {
                "Unlock the workspace to continue."
            } else {
                "Set ACCESS_PASSWORD on the server to unlock this workspace."
            }
            .into(),
        )
        .into_response(),
    }
}

/// Server-only access configuration. Never serialize or log this value.
pub struct AccessConfig {
    password_hash: Option<String>,
    pub local_preview: bool,
    pub secure_cookie: bool,
    attempts: Mutex<(Instant, u32)>,
}

impl AccessConfig {
    pub fn new(password: &str, allow_local: bool, origin: &str) -> anyhow::Result<Self> {
        let url = url::Url::parse(origin)?;
        let loopback = url.host_str().is_some_and(|host| {
            host == "localhost"
                || host
                    .trim_matches(['[', ']'])
                    .parse::<std::net::IpAddr>()
                    .is_ok_and(|ip| ip.is_loopback())
        });
        anyhow::ensure!(
            url.scheme() == "https" || (url.scheme() == "http" && loopback),
            "APP_ORIGIN must use HTTPS, or HTTP on loopback for local development."
        );
        anyhow::ensure!(
            url.username().is_empty()
                && url.password().is_none()
                && url.query().is_none()
                && url.fragment().is_none()
                && url.path() == "/",
            "APP_ORIGIN must contain only a scheme, host, and optional port."
        );
        anyhow::ensure!(
            !allow_local || loopback,
            "ALLOW_UNAUTHENTICATED_LOCAL is only allowed with a loopback APP_ORIGIN."
        );
        anyhow::ensure!(
            password.is_empty() || (12..=128).contains(&password.len()),
            "ACCESS_PASSWORD must be 12–128 bytes, or empty to leave the workspace locked."
        );
        Ok(Self {
            password_hash: (!password.is_empty()).then(|| password_auth::generate_hash(password)),
            local_preview: allow_local && password.is_empty(),
            secure_cookie: url.scheme() == "https",
            attempts: Mutex::new((Instant::now(), 0)),
        })
    }

    pub fn configured(&self) -> bool {
        self.password_hash.is_some()
    }

    /// One shared ten-attempt window. Does not trust proxy headers or grow per-IP maps.
    fn allow_attempt(&self) -> bool {
        let mut attempts = self.attempts.lock().unwrap_or_else(|e| e.into_inner());
        if attempts.0.elapsed() >= Duration::from_secs(60) {
            *attempts = (Instant::now(), 0);
        }
        if attempts.1 >= 10 {
            return false;
        }
        attempts.1 += 1;
        true
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn absolute_expiry_and_future_timestamps_cannot_unlock_a_session() {
        for timestamp in [now() - SESSION_SECONDS, now() + 100] {
            let session = Session::new(
                None,
                std::sync::Arc::new(tower_sessions::MemoryStore::default()),
                None,
            );
            session.insert(SIGNED_IN, timestamp).await.unwrap();
            assert!(matches!(authenticated(&session).await, Ok(false)));
            assert!(session.get::<i64>(SIGNED_IN).await.unwrap().is_none());
        }
    }
}
