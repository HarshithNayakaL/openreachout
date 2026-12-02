use crate::{
    AppState,
    domain::{Criteria, Lead},
    providers::bounded_json,
    store::{id, now},
};
use serde_json::Value;
use sqlx::Row;

pub use crate::domain::rules::Policy;
pub fn request(criteria: &Criteria, leads: &[Lead]) -> Value {
    crate::domain::rules::decisions_request(criteria, leads)
}
pub fn parse(value: &Value, count: usize, policy: &Policy) -> Result<Vec<Value>, String> {
    crate::domain::rules::decisions_parse(value, count, policy, now())
}
pub async fn qualify(
    s: &AppState,
    op: &str,
    criteria: &Criteria,
    leads: &[Lead],
    policy: &Policy,
) -> Result<Vec<Value>, String> {
    if leads.is_empty() {
        return Ok(vec![]);
    }
    policy.validate()?;
    if s.config.gemini_key.is_empty() {
        return Err("Set GEMINI_API_KEY to use Gemini Decision 1. No scoring or paid email enrichment was performed.".into());
    }
    let key = format!("rw-{op}-qualification");
    if let Some(r) = sqlx::query("SELECT state,response FROM provider_calls WHERE request_key=$1")
        .bind(&key)
        .fetch_optional(&s.db)
        .await
        .map_err(|_| "Could not read the qualification request")?
    {
        let state: String = r.get("state");
        if state == "completed" {
            return parse(
                &serde_json::from_str::<Value>(&r.get::<String, _>("response"))
                    .map_err(|_| "The saved qualification result is unreadable")?,
                leads.len(),
                policy,
            );
        }
        if state != "failed" {
            return Err("An earlier Decisions request has an uncertain outcome. It will not be automatically billed again. Review your Google usage before starting fresh research.".into());
        }
    }
    sqlx::query("INSERT INTO provider_calls(id,operation_id,step,request_key,provider,state,created_at) VALUES($1,$2,'qualification',$3,'gemini_decisions','running',$4) ON CONFLICT(request_key) DO UPDATE SET state='running'").bind(id()).bind(op).bind(&key).bind(now()).execute(&s.db).await.map_err(|_|"Could not persist qualification request")?;
    let response=s.client.post(format!("{}/decisions",s.config.gemini_base)).header("x-goog-api-key",&s.config.gemini_key).json(&request(criteria,leads)).send().await.map_err(|_|"Gemini Decision 1 did not return a confirmed result. No paid email enrichment was approved.")?;
    if !response.status().is_success() {
        let status = response.status();
        sqlx::query("UPDATE provider_calls SET state='failed' WHERE request_key=$1")
            .bind(&key)
            .execute(&s.db)
            .await
            .map_err(|_| "Could not record the qualification failure")?;
        return Err(match status.as_u16(){401|403=>"Gemini Decisions rejected access. Check model availability and your server API key.",429=>"Gemini Decisions quota or rate limit was reached. No other model or paid email lookup was substituted.",_=>"Gemini Decisions failed. No lead was automatically approved for paid enrichment."}.into());
    }
    let value = bounded_json(response).await?;
    let reports = parse(&value, leads.len(), policy)?;
    sqlx::query("UPDATE provider_calls SET state='completed',response=$2,input_tokens=$3,output_tokens=0,cost_known=0 WHERE request_key=$1").bind(key).bind(value.to_string()).bind(value.pointer("/usage/total_input_tokens").and_then(Value::as_i64).unwrap_or(0).max(0)).execute(&s.db).await.map_err(|_|"Could not save the qualification result")?;
    Ok(reports)
}
