use std::sync::Mutex;
use std::time::{Duration, Instant};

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
