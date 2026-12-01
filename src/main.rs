use reachwork::{AppState, providers::Config, router, store};
use std::sync::Arc;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    dotenvy::dotenv().ok();
    tracing_subscriber::fmt()
        .with_env_filter("reachwork=info")
        .init();
    let config = Config::from_env()?;
    if config.access.local_preview {
        tracing::warn!("Local preview is unlocked. Set ACCESS_PASSWORD before hosting.");
    } else if !config.access.configured() {
        tracing::info!("Paid actions locked: ACCESS_PASSWORD has not been configured.");
    }
    let address = std::env::var("BIND_ADDRESS")
        .unwrap_or_else(|_| "127.0.0.1:3000".into())
        .parse::<std::net::SocketAddr>()?;
    anyhow::ensure!(
        address.ip().is_loopback(),
        "Bind to a loopback address. Public multi-user hosting is outside this product's scope."
    );
    std::fs::create_dir_all("data")?;
    let db = store::connect(
        &std::env::var("DATABASE_URL")
            .unwrap_or_else(|_| "sqlite://data/reachwork-v2.db?mode=rwc".into()),
    )
    .await?;
    store::migrate(&db, config.default_budget_micro).await?;
    let client = reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .connect_timeout(std::time::Duration::from_secs(10))
        .timeout(std::time::Duration::from_secs(120))
        .build()?;
    let state = AppState {
        db,
        config: Arc::new(config),
        client,
        operation_lock: Arc::default(),
    };
    sqlx::query("UPDATE operations SET state='attention',error='The app restarted with cancellation pending. Cancel again to confirm remote cancellation before starting another task.' WHERE state='cancel_requested'").execute(&state.db).await?;
    sqlx::query("UPDATE operations SET state='interrupted',error='The app restarted. Review and resume this operation; it keeps the original idempotency key.' WHERE state IN('running','queued')").execute(&state.db).await?;
    let listener = tokio::net::TcpListener::bind(address).await?;
    tracing::info!(%address,"Reachwork started");
    axum::serve(listener, router(state))
        .with_graceful_shutdown(async {
            tokio::signal::ctrl_c().await.ok();
        })
        .await?;
    Ok(())
}
