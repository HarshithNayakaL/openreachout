use crate::{
    AppState,
    domain::Lead,
    providers::bounded_json,
    store::{id, now},
};
use serde_json::Value;
use sqlx::Row;

pub use crate::domain::rules::{AGENT_ID as AGENT, extract_notes, public_website};
fn valid_id(id: &str) -> bool {
    crate::domain::rules::valid_interaction_id(id)
}
pub async fn research(
    s: &AppState,
    op: &str,
    step: &str,
    lead: &Lead,
    max_tokens: i64,
) -> Result<(String, Vec<String>, String), String> {
    if s.config.gemini_key.is_empty() {
        return Err("Set GEMINI_API_KEY to start Antigravity Agent research.".into());
    }
    if !lead.website.is_empty() && !public_website(&lead.website) {
        return Err("Agent research accepts public company websites only; local, private, metadata, and reserved targets are rejected.".into());
    }
    let key = format!("rw-{op}-{step}");
    let interaction: String;
    let mut value = None;
    if let Some(r) =
        sqlx::query("SELECT state,response,call_id FROM provider_calls WHERE request_key=$1")
            .bind(&key)
            .fetch_optional(&s.db)
            .await
            .map_err(|_| "Could not read saved agent task")?
    {
        interaction = r.get("call_id");
        if r.get::<String, _>("state") == "completed" {
            let v: Value = serde_json::from_str(&r.get::<String, _>("response"))
                .map_err(|_| "Saved agent response is unreadable")?;
            let (text, urls) = extract_notes(&v)?;
            return Ok((text, urls, interaction));
        }
        if !valid_id(&interaction) {
            return Err("A previous agent submission has an uncertain outcome and no recoverable interaction ID. It will not be submitted again automatically.".into());
        }
    } else {
        sqlx::query("INSERT INTO provider_calls(id,operation_id,step,request_key,provider,state,created_at) VALUES($1,$2,$3,$4,'antigravity','running',$5)").bind(id()).bind(op).bind(step).bind(&key).bind(now()).execute(&s.db).await.map_err(|_|"Could not save the agent task")?;
        let response=s.client.post(format!("{}/interactions",s.config.gemini_base)).header("x-goog-api-key",&s.config.gemini_key).header("Api-Revision","2026-05-20").json(&crate::domain::rules::agent_request(lead,max_tokens)).send().await.map_err(|_|"The agent submission outcome is uncertain. No duplicate task will be created automatically.")?;
        if !response.status().is_success() {
            return Err("Antigravity Agent rejected the request. Check your Google API access, quota, and preview availability.".into());
        }
        let v = bounded_json(response).await?;
        interaction = v["id"]
            .as_str()
            .filter(|id| valid_id(id))
            .ok_or("The agent did not return a valid interaction ID")?
            .to_string();
        sqlx::query("UPDATE provider_calls SET call_id=$2,response=$3 WHERE request_key=$1").bind(&key).bind(&interaction).bind(v.to_string()).execute(&s.db).await.map_err(|_|"The agent started, but its ID could not be saved. Review Google usage before retrying.")?;
        value = Some(v);
    }
    for _ in 0..30 {
        if crate::workflows::is_canceled(s, op).await? {
            cancel_remote(s, &interaction).await?;
            return Err("Agent research canceled. Partial notes were not approved.".into());
        }
        let v = if let Some(v) = value.take() {
            v
        } else {
            let response=s.client.get(format!("{}/interactions/{interaction}",s.config.gemini_base)).header("x-goog-api-key",&s.config.gemini_key).header("Api-Revision","2026-05-20").send().await.map_err(|_|"Agent polling failed; resume will poll the saved interaction ID without starting a new task.")?;
            if !response.status().is_success() {
                return Err(
                    "Could not poll the saved Antigravity interaction. Resume polls the same task."
                        .into(),
                );
            }
            bounded_json(response).await?
        };
        match v["status"].as_str() {
            Some("completed") => {
                let (text, urls) = extract_notes(&v)?;
                sqlx::query("UPDATE provider_calls SET state='completed',response=$2,input_tokens=$3,output_tokens=$4,cost_known=0 WHERE request_key=$1").bind(&key).bind(v.to_string()).bind(v.pointer("/usage/total_input_tokens").and_then(Value::as_i64).unwrap_or(0).max(0)).bind(v.pointer("/usage/total_output_tokens").and_then(Value::as_i64).unwrap_or(0).max(0)).execute(&s.db).await.map_err(|_|"Could not persist the agent result")?;
                return Ok((text, urls, interaction));
            }
            Some("in_progress") => {}
            _ => {
                sqlx::query(
                    "UPDATE provider_calls SET state='failed',response=$2 WHERE request_key=$1",
                )
                .bind(&key)
                .bind(v.to_string())
                .execute(&s.db)
                .await
                .map_err(|_| "Could not record agent failure")?;
                return Err("The agent stopped without a completed result, possibly due to its token budget. No context was approved or used for drafts.".into());
            }
        }
        tokio::time::sleep(std::time::Duration::from_secs(2)).await;
    }
    Err("Agent research is still running. Resume polls the saved interaction ID without resubmitting the task. You can also cancel it.".into())
}
pub async fn cancel_remote(s: &AppState, interaction: &str) -> Result<(), String> {
    if !valid_id(interaction) {
        return Err("Invalid agent interaction ID".into());
    }
    let response = s
        .client
        .post(format!(
            "{}/interactions/{interaction}/cancel",
            s.config.gemini_base
        ))
        .header("x-goog-api-key", &s.config.gemini_key)
        .header("Api-Revision", "2026-05-20")
        .send()
        .await
        .map_err(
            |_| "Could not confirm agent cancellation. The original task may still be running.",
        )?;
    if response.status().is_success() {
        Ok(())
    } else {
        Err(
            "Google did not confirm cancellation. Check the original task before starting another."
                .into(),
        )
    }
}
