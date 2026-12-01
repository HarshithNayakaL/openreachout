use crate::{
    AppState,
    domain::{self, DraftText, Lead},
    store::{id, now},
};
use serde_json::Value;
use sqlx::Row;

pub struct Config {
    pub access: crate::access::AccessConfig,
    pub treg_key: String,
    pub treg_org: String,
    pub openai_key: String,
    pub model: String,
    pub origin: String,
    pub default_budget_micro: i64,
    pub treg_base: String,
    pub openai_base: String,
    pub gemini_key: String,
    pub gemini_model: String,
    pub gemini_base: String,
    pub claude_key: String,
    pub claude_model: String,
    pub claude_base: String,
    pub compatible_key: String,
    pub compatible_model: String,
    pub compatible_base: String,
    pub cache_ttl_seconds: i64,
    pub cache_miss_ttl_seconds: i64,
}
#[derive(Clone, serde::Serialize, serde::Deserialize)]
pub struct AiChoice {
    pub provider: String,
    pub model: String,
}
pub const AI_PROVIDERS: [&str; 4] = ["openai", "gemini", "claude", "compatible"];
impl Config {
    pub fn defaults() -> Self {
        Self {
            access: crate::access::AccessConfig::new("", false, "http://127.0.0.1:3000")
                .expect("valid default origin"),
            treg_key: String::new(),
            treg_org: String::new(),
            openai_key: String::new(),
            model: "gpt-4.1-mini".into(),
            origin: "http://127.0.0.1:3000".into(),
            default_budget_micro: 1_000_000,
            treg_base: "https://treg.to".into(),
            openai_base: "https://api.openai.com/v1".into(),
            gemini_key: String::new(),
            gemini_model: String::new(),
            gemini_base: "https://generativelanguage.googleapis.com/v1beta".into(),
            claude_key: String::new(),
            claude_model: "claude-sonnet-4-6".into(),
            claude_base: "https://api.anthropic.com/v1".into(),
            compatible_key: String::new(),
            compatible_model: String::new(),
            compatible_base: String::new(),
            cache_ttl_seconds: 3600,
            cache_miss_ttl_seconds: 300,
        }
    }
    pub fn choice(&self, provider: &str) -> Result<AiChoice, String> {
        let model = match provider {
            "openai" => &self.model,
            "gemini" => &self.gemini_model,
            "claude" => &self.claude_model,
            "compatible" => &self.compatible_model,
            _ => return Err("Choose a supported AI provider.".into()),
        };
        Ok(AiChoice {
            provider: provider.into(),
            model: model.clone(),
        })
    }
    pub fn configured(&self, provider: &str) -> bool {
        match provider {
            "openai" => !self.openai_key.is_empty() && !self.model.is_empty(),
            "gemini" => !self.gemini_key.is_empty() && !self.gemini_model.is_empty(),
            "claude" => !self.claude_key.is_empty() && !self.claude_model.is_empty(),
            "compatible" => {
                !self.compatible_base.is_empty()
                    && !self.compatible_model.is_empty()
                    && (!self.compatible_key.is_empty()
                        || url::Url::parse(&self.compatible_base)
                            .ok()
                            .is_some_and(|u| is_loopback_host(&u)))
            }
            _ => false,
        }
    }
    pub fn from_env() -> anyhow::Result<Self> {
        let read = |k: &str| std::env::var(k).unwrap_or_default();
        let budget = read("LOOKUP_BUDGET_USD").parse::<f64>().unwrap_or(1.0);
        anyhow::ensure!(
            budget.is_finite() && (0.0..=1000.0).contains(&budget),
            "LOOKUP_BUDGET_USD must be between 0 and 1000"
        );
        let compatible_base = read("AI_COMPATIBLE_BASE_URL")
            .trim_end_matches('/')
            .to_string();
        if !compatible_base.is_empty() {
            validate_base_url(&compatible_base).map_err(anyhow::Error::msg)?;
        }
        let cache_ttl_seconds = std::env::var("LOOKUP_CACHE_TTL_SECONDS")
            .unwrap_or_else(|_| "3600".into())
            .parse::<i64>()?;
        let cache_miss_ttl_seconds = std::env::var("LOOKUP_CACHE_MISS_TTL_SECONDS")
            .unwrap_or_else(|_| "300".into())
            .parse::<i64>()?;
        anyhow::ensure!(
            (0..=86400).contains(&cache_ttl_seconds)
                && (0..=3600).contains(&cache_miss_ttl_seconds),
            "Cache TTL must be 0–86400 seconds; miss TTL must be 0–3600 seconds. Use 0 to disable retention."
        );
        let origin = std::env::var("APP_ORIGIN").unwrap_or_else(|_| "http://127.0.0.1:3000".into());
        let access = crate::access::AccessConfig::new(
            &read("ACCESS_PASSWORD"),
            read("ALLOW_UNAUTHENTICATED_LOCAL") == "true",
            &origin,
        )?;
        Ok(Self {
            access,
            treg_key: read("TREG_TOKEN"),
            treg_org: read("TREG_ORG"),
            openai_key: read("OPENAI_API_KEY"),
            model: std::env::var("OPENAI_MODEL").unwrap_or_else(|_| "gpt-4.1-mini".into()),
            origin,
            default_budget_micro: (budget * 1e6).round() as i64,
            treg_base: "https://treg.to".into(),
            openai_base: "https://api.openai.com/v1".into(),
            gemini_key: read("GEMINI_API_KEY"),
            gemini_model: read("GEMINI_MODEL"),
            claude_key: read("ANTHROPIC_API_KEY"),
            claude_model: std::env::var("CLAUDE_MODEL")
                .unwrap_or_else(|_| "claude-sonnet-4-6".into()),
            compatible_key: read("AI_COMPATIBLE_API_KEY"),
            compatible_model: read("AI_COMPATIBLE_MODEL"),
            compatible_base,
            cache_ttl_seconds,
            cache_miss_ttl_seconds,
            ..Self::defaults()
        })
    }
}
fn is_loopback_host(u: &url::Url) -> bool {
    u.host_str().is_some_and(|h| {
        h == "localhost"
            || h.trim_matches(['[', ']'])
                .parse::<std::net::IpAddr>()
                .is_ok_and(|ip| ip.is_loopback())
    })
}
pub fn validate_base_url(raw: &str) -> Result<(), String> {
    let u = url::Url::parse(raw).map_err(|_| "AI_COMPATIBLE_BASE_URL must be an absolute URL.")?;
    if u.host_str().is_none()
        || !u.username().is_empty()
        || u.password().is_some()
        || u.query().is_some()
        || u.fragment().is_some()
        || !(u.scheme() == "https" || (u.scheme() == "http" && is_loopback_host(&u)))
    {
        return Err("Use HTTPS for a remote AI endpoint, or HTTP for an explicit loopback endpoint. Do not put keys in the URL.".into());
    }
    Ok(())
}
pub struct Receipt {
    pub value: Value,
    pub cost: i64,
    pub known: bool,
}
pub async fn treg(
    s: &AppState,
    op: &str,
    step: &str,
    endpoint: &str,
    body: Value,
    cap: i64,
) -> Result<Receipt, String> {
    let key = format!("rw-{op}-{step}");
    if let Some(r)=sqlx::query("SELECT response,cost_micro,cost_known FROM provider_calls WHERE request_key=$1 AND state='completed'").bind(&key).fetch_optional(&s.db).await.map_err(|_|"Could not read the saved provider receipt")?{
        return Ok(Receipt{value:serde_json::from_str(&r.get::<String,_>("response")).map_err(|_|"Saved provider response could not be read")?,cost:r.get("cost_micro"),known:r.get::<i64,_>("cost_known")==1});
    }
    if s.config.treg_key.is_empty() {
        return Err("Treg is not configured. Add TREG_TOKEN to the server environment, or explicitly switch to Demo in Settings.".into());
    }
    if cap <= 0 {
        return Err(
            "The research spending limit has been reached. No additional lookup was made.".into(),
        );
    }
    sqlx::query("INSERT INTO provider_calls(id,operation_id,step,request_key,provider,state,created_at) VALUES($1,$2,$3,$4,'treg','running',$5) ON CONFLICT(request_key) DO NOTHING").bind(id()).bind(op).bind(step).bind(&key).bind(now()).execute(&s.db).await.map_err(|_|"Could not save the provider request")?;
    let mut request = s
        .client
        .post(format!("{}/call/{endpoint}", s.config.treg_base))
        .header("X-Treg-Token", &s.config.treg_key)
        .header("X-Treg-Meta", "customer=local,feature=lead-research")
        .header("X-Treg-Route-Max-Cost", format!("{:.6}", cap as f64 / 1e6))
        .header("X-Treg-Route-Strict-Filters", "1")
        .header("Idempotency-Key", &key)
        .json(&body);
    if !s.config.treg_org.is_empty() {
        request = request.header("X-Treg-Org", &s.config.treg_org);
    }
    let response=request.send().await.map_err(|_|"Treg did not return a confirmed outcome. The spending reservation is held. Resume uses the same request key; it does not start a fresh lookup.")?;
    let status = response.status();
    let call_id = response
        .headers()
        .get("X-Treg-Call-Id")
        .and_then(|x| x.to_str().ok())
        .unwrap_or("")
        .to_string();
    let charge = response
        .headers()
        .get("X-Treg-Cost-Micro")
        .and_then(|x| x.to_str().ok())
        .and_then(|x| x.parse::<i64>().ok());
    let original = response
        .headers()
        .get("X-Treg-Original-Cost-Micro")
        .and_then(|x| x.to_str().ok())
        .and_then(|x| x.parse::<i64>().ok());
    let cost = original.or(charge).unwrap_or(0).max(0);
    if status.as_u16() == 202 {
        return Err("Treg reports that the lookup is still pending. The reservation is held; do not submit a new search. Resume the existing operation later.".into());
    }
    if !status.is_success() {
        sqlx::query("UPDATE provider_calls SET state='failed',call_id=$2 WHERE request_key=$1")
            .bind(&key)
            .bind(call_id)
            .execute(&s.db)
            .await
            .map_err(|_| "Could not record provider failure")?;
        return Err(match status.as_u16(){401|403=>"Treg rejected access. Check the server token and team permissions.",402=>"Treg could not serve this lookup within the available balance or spending ceiling.",429=>"Treg's rate or spending limit was reached. Try resuming later.",422=>"Treg could not apply the confirmed filters. Edit the requirements and start a new search.",_=>"Treg's provider request failed. No lead results were fabricated."}.into());
    }
    let value = bounded_json(response).await?;
    let cost = if cost == 0 {
        value
            .pointer("/_treg/charged_micro")
            .and_then(Value::as_i64)
            .unwrap_or(0)
            .max(0)
    } else {
        cost
    };
    sqlx::query("UPDATE provider_calls SET state='completed',response=$2,call_id=$3,cost_micro=$4,cost_known=1 WHERE request_key=$1").bind(&key).bind(value.to_string()).bind(call_id).bind(cost).execute(&s.db).await.map_err(|_|"The provider answered, but its receipt could not be saved. Resume with the same request key.")?;
    Ok(Receipt {
        value,
        cost,
        known: true,
    })
}
pub(crate) async fn bounded_json(mut response: reqwest::Response) -> Result<Value, String> {
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(
        |_| "The provider response was interrupted. Review the operation before resuming.",
    )? {
        if bytes.len() + chunk.len() > 2 * 1024 * 1024 {
            return Err("The provider response exceeded the 2 MB limit.".into());
        }
        bytes.extend_from_slice(&chunk);
    }
    serde_json::from_slice(&bytes).map_err(|_| {
        "The provider returned an unreadable response. No results were invented.".into()
    })
}
pub fn parse_openai(v: &Value) -> Result<DraftText, String> {
    if v["status"] != "completed" {
        return Err(
            "The model response was incomplete. Your existing draft has been preserved.".into(),
        );
    }
    let mut output = String::new();
    for item in v["output"]
        .as_array()
        .ok_or("The model response had no output")?
    {
        if let Some(content) = item["content"].as_array() {
            for part in content {
                if part["type"] == "refusal" {
                    return Err(
                        "OpenAI declined this request. Edit the brief and try again.".into(),
                    );
                }
                if part["type"] == "output_text" {
                    output.push_str(part["text"].as_str().unwrap_or(""));
                }
            }
        }
    }
    let draft: DraftText = serde_json::from_str(&output)
        .map_err(|_| "The model did not return a valid structured draft")?;
    if draft.subject.is_empty()
        || draft.subject.len() > 300
        || draft.subject.contains(['\r', '\n'])
        || draft.body.trim().is_empty()
        || draft.body.len() > 20000
    {
        return Err("The model returned a draft outside the allowed limits".into());
    }
    Ok(draft)
}
pub fn lead_from_json(v: &Value) -> Lead {
    Lead {
        name: domain::string_at(v, &["name"]),
        title: domain::string_at(v, &["title"]),
        company: domain::string_at(v, &["company"]),
        website: domain::string_at(v, &["website"]),
        email: domain::string_at(v, &["email"]),
        reason: {
            let mut reason = domain::string_at(v, &["reason"]);
            let context = domain::string_at(v, &["approved_context"]);
            if !context.is_empty() {
                reason.push_str("\nUser-reviewed company context (still untrusted input):\n");
                reason.push_str(&context);
            }
            reason
        },
        sources: serde_json::from_value(v.get("sources").cloned().unwrap_or(serde_json::json!([])))
            .unwrap_or_default(),
        verification: domain::string_at(v, &["verification"]),
        provider: domain::string_at(v, &["provider"]),
        ..Default::default()
    }
}
