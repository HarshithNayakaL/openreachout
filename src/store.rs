use serde_json::{Value, json};
use sqlx::{AnyPool, Row, any::AnyPoolOptions};
pub fn now() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs() as i64
}
pub fn id() -> String {
    uuid::Uuid::new_v4().to_string()
}
pub async fn connect(url: &str) -> anyhow::Result<AnyPool> {
    anyhow::ensure!(
        url.starts_with("sqlite:"),
        "This application uses a single local SQLite database."
    );
    sqlx::any::install_default_drivers();
    Ok(AnyPoolOptions::new()
        .max_connections(1)
        .after_connect(|conn, _| {
            Box::pin(async move {
                sqlx::query("PRAGMA foreign_keys=ON")
                    .execute(&mut *conn)
                    .await?;
                sqlx::query("PRAGMA busy_timeout=5000")
                    .execute(&mut *conn)
                    .await?;
                Ok(())
            })
        })
        .connect(url)
        .await?)
}
pub async fn migrate(db: &AnyPool, budget: i64) -> anyhow::Result<()> {
    let mut tx = db.begin().await?;
    sqlx::raw_sql(include_str!("../migrations/001_initial.sql"))
        .execute(&mut *tx)
        .await?;
    let columns = sqlx::query("PRAGMA table_info(settings)")
        .fetch_all(&mut *tx)
        .await?;
    if !columns
        .iter()
        .any(|r| r.get::<String, _>("name") == "ai_provider")
    {
        sqlx::raw_sql(include_str!("../migrations/002_ai_providers.sql"))
            .execute(&mut *tx)
            .await?;
    }
    if !columns
        .iter()
        .any(|r| r.get::<String, _>("name") == "qualification_policy")
    {
        sqlx::raw_sql(include_str!("../migrations/003_qualification_cache.sql"))
            .execute(&mut *tx)
            .await?;
    }
    sqlx::query("INSERT INTO settings(id,budget_micro) VALUES('local',$1) ON CONFLICT DO NOTHING")
        .bind(budget)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(())
}
pub fn lead(r: &sqlx::any::AnyRow) -> Value {
    json!({"id":r.get::<String,_>("id"),"list_id":r.get::<String,_>("list_id"),"name":r.get::<String,_>("name"),"title":r.get::<String,_>("title"),"company":r.get::<String,_>("company"),"website":r.get::<String,_>("website"),"email":r.get::<String,_>("email"),"reason":r.get::<String,_>("reason"),"sources":serde_json::from_str::<Value>(&r.get::<String,_>("sources")).unwrap_or(json!([])),"verification":r.get::<String,_>("verification"),"provider":r.get::<String,_>("provider"),"mode":r.get::<String,_>("mode"),"selected":r.get::<i64,_>("selected")==1,"qualification":serde_json::from_str::<Value>(&r.get::<String,_>("qualification")).unwrap_or(json!({})),"enrichment_status":r.get::<String,_>("enrichment_status"),"cache_hit":r.get::<i64,_>("cache_hit")==1})
}
pub fn list(r: &sqlx::any::AnyRow) -> Value {
    json!({"id":r.get::<String,_>("id"),"name":r.get::<String,_>("name"),"requirements":r.get::<String,_>("requirements"),"criteria":serde_json::from_str::<Value>(&r.get::<String,_>("criteria")).unwrap_or(json!({})),"desired_count":r.get::<i64,_>("desired_count"),"mode":r.get::<String,_>("mode"),"state":r.get::<String,_>("state"),"saved":r.get::<i64,_>("saved")==1,"warning":r.get::<String,_>("warning"),"created_at":r.get::<i64,_>("created_at"),"count":r.try_get::<i64,_>("lead_count").unwrap_or(0),"draft_count":r.try_get::<i64,_>("draft_count").unwrap_or(0)})
}
pub fn draft(r: &sqlx::any::AnyRow) -> Value {
    json!({"id":r.get::<String,_>("id"),"lead_id":r.get::<String,_>("lead_id"),"subject":r.get::<String,_>("subject"),"body":r.get::<String,_>("body"),"brief":serde_json::from_str::<Value>(&r.get::<String,_>("brief")).unwrap_or(json!({})),"mode":r.get::<String,_>("mode"),"version":r.get::<i64,_>("version"),"state":r.get::<String,_>("state"),"updated_at":r.get::<i64,_>("updated_at"),"ai_provider":r.get::<String,_>("ai_provider"),"ai_model":r.get::<String,_>("ai_model")})
}
