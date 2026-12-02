use crate::{
    AppState,
    domain::Lead,
    providers::{self, Receipt},
    store::now,
};
use serde_json::{Value, json};
use sqlx::Row;

pub fn key(lead: &Lead, domain: &str) -> String {
    let name = lead
        .name
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .to_lowercase();
    let profile = lead
        .sources
        .iter()
        .find(|s| s.contains("linkedin.com/in/"))
        .cloned()
        .unwrap_or_default();
    json!([
        "email-find-v1",
        "treg",
        name,
        domain.to_lowercase().trim_end_matches('.'),
        profile
    ])
    .to_string()
}
pub struct CachedLookup {
    pub receipt: Receipt,
    pub cache_hit: bool,
    pub observed_at: i64,
}
pub async fn find(
    s: &AppState,
    op: &str,
    step: &str,
    lead: &Lead,
    domain: &str,
    cap: i64,
) -> Result<CachedLookup, String> {
    let cache_key = key(lead, domain);
    let stamp = now();
    sqlx::query("DELETE FROM lookup_cache WHERE expires_at<=$1")
        .bind(stamp)
        .execute(&s.db)
        .await
        .map_err(|_| "Could not expire lookup cache")?;
    if s.config.cache_ttl_seconds > 0
        && let Some(r) =
            sqlx::query("SELECT * FROM lookup_cache WHERE cache_key=$1 AND expires_at>$2")
                .bind(&cache_key)
                .bind(stamp)
                .fetch_optional(&s.db)
                .await
                .map_err(|_| "Could not read lookup cache")?
    {
        let same_operation = r.get::<String, _>("source_operation") == op;
        return Ok(CachedLookup {
            receipt: Receipt {
                value: serde_json::from_str(&r.get::<String, _>("response"))
                    .map_err(|_| "Cached response is unreadable")?,
                cost: if same_operation {
                    r.get("original_cost_micro")
                } else {
                    0
                },
                known: true,
            },
            cache_hit: !same_operation,
            observed_at: r.get("observed_at"),
        });
    }
    let receipt = providers::treg(
        s,
        op,
        step,
        "treg.people.email.find",
        crate::domain::email_find_body(&lead.name, &domain),
        cap,
    )
    .await?;
    let email = receipt
        .value
        .pointer("/output/email")
        .and_then(Value::as_str)
        .unwrap_or("");
    let has_email = !email.is_empty();
    let ttl = if has_email {
        s.config.cache_ttl_seconds
    } else {
        s.config
            .cache_miss_ttl_seconds
            .min(s.config.cache_ttl_seconds)
    };
    if ttl > 0
        && receipt
            .value
            .pointer("/_treg/incomplete")
            .and_then(Value::as_bool)
            != Some(true)
    {
        sqlx::query("INSERT INTO lookup_cache(cache_key,endpoint,response,observed_at,expires_at,source_operation,original_cost_micro,has_email) VALUES($1,'treg.people.email.find',$2,$3,$4,$5,$6,$7) ON CONFLICT(cache_key) DO UPDATE SET response=excluded.response,observed_at=excluded.observed_at,expires_at=excluded.expires_at,source_operation=excluded.source_operation,original_cost_micro=excluded.original_cost_micro,has_email=excluded.has_email").bind(cache_key).bind(receipt.value.to_string()).bind(stamp).bind(stamp+ttl).bind(op).bind(receipt.cost).bind(i64::from(has_email)).execute(&s.db).await.map_err(|_|"Could not save lookup cache")?;
    }
    Ok(CachedLookup {
        receipt,
        cache_hit: false,
        observed_at: stamp,
    })
}
