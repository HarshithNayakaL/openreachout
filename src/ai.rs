use crate::{
    AppState,
    domain::rules,
    domain::{Brief, DraftText, Lead},
    providers::{AiChoice, bounded_json},
    store::{id, now},
};
use serde_json::Value;
use sqlx::Row;

pub async fn draft(
    s: &AppState,
    op: &str,
    lead: &Lead,
    brief: &Brief,
    step: &str,
    choice: &AiChoice,
) -> Result<DraftText, String> {
    let key = format!("rw-{op}-{step}");
    if let Some(r) =
        sqlx::query("SELECT state,response,provider FROM provider_calls WHERE request_key=$1")
            .bind(&key)
            .fetch_optional(&s.db)
            .await
            .map_err(|_| "Could not read the saved AI request")?
    {
        if r.get::<String, _>("provider") != choice.provider {
            return Err("This operation belongs to a different provider. It will not be redirected or billed again.".into());
        }
        if r.get::<String, _>("state") == "completed" {
            return parse(
                &choice.provider,
                &serde_json::from_str(&r.get::<String, _>("response"))
                    .map_err(|_| "The saved AI response is unreadable")?,
            );
        }
        return Err("An earlier AI request for this draft has an unresolved outcome. It will not be automatically billed again. Review the original provider's usage before starting an explicit new regeneration.".into());
    }
    if !s.config.configured(&choice.provider) {
        return Err(format!(
            "{} is not configured. Add its server API key and model in .env, restart, and select it in Settings.",
            label(&choice.provider)
        ));
    }
    let input = rules::draft_input(lead, brief);
    let (path, body) = rules::draft_request(&choice.provider, &choice.model, &input)?;
    let request = match choice.provider.as_str() {
        "openai" => s
            .client
            .post(format!("{}{path}", s.config.openai_base))
            .bearer_auth(&s.config.openai_key),
        "gemini" => s
            .client
            .post(format!("{}{path}", s.config.gemini_base))
            .header("x-goog-api-key", &s.config.gemini_key),
        "claude" => s
            .client
            .post(format!("{}{path}", s.config.claude_base))
            .header("x-api-key", &s.config.claude_key)
            .header("anthropic-version", "2023-06-01"),
        "compatible" => {
            let request = s.client.post(format!("{}{path}", s.config.compatible_base));
            if s.config.compatible_key.is_empty() {
                request
            } else {
                request.bearer_auth(&s.config.compatible_key)
            }
        }
        _ => return Err("Choose a supported AI provider.".into()),
    }
    .json(&body);
    sqlx::query("INSERT INTO provider_calls(id,operation_id,step,request_key,provider,state,created_at) VALUES($1,$2,$3,$4,$5,'running',$6)").bind(id()).bind(op).bind(step).bind(&key).bind(&choice.provider).bind(now()).execute(&s.db).await.map_err(|_|"Could not persist the AI request")?;
    let response=request.send().await.map_err(|_|format!("{} did not return a confirmed outcome. This request will not be automatically retried or redirected to another provider.",label(&choice.provider)))?;
    if !response.status().is_success() {
        sqlx::query("UPDATE provider_calls SET state='failed' WHERE request_key=$1")
            .bind(&key)
            .execute(&s.db)
            .await
            .map_err(|_| "Could not record the AI failure")?;
        return Err(rules::ai_error(
            &choice.provider,
            response.status().as_u16(),
        ));
    }
    let value = bounded_json(response).await?;
    let draft = parse(&choice.provider, &value)?;
    let (input_tokens, output_tokens) = usage(&choice.provider, &value);
    sqlx::query("UPDATE provider_calls SET state='completed',response=$2,input_tokens=$3,output_tokens=$4 WHERE request_key=$1").bind(&key).bind(value.to_string()).bind(input_tokens).bind(output_tokens).execute(&s.db).await.map_err(|_|"The AI responded, but its result could not be saved. It will not be silently regenerated.")?;
    Ok(draft)
}
pub fn label(provider: &str) -> &str {
    rules::ai_label(provider)
}
pub fn parse(provider: &str, v: &Value) -> Result<DraftText, String> {
    rules::parse_draft(provider, v)
}
fn usage(provider: &str, v: &Value) -> (i64, i64) {
    rules::ai_usage(provider, v)
}
