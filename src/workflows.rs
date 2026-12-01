use crate::{
    AppState,
    api::{self, ApiError},
    decisions::Policy,
    domain::{self},
    providers,
    store::{self, id, now},
};
use axum::{
    Json,
    extract::{Path, State},
    http::StatusCode,
};
use serde::Deserialize;
use serde_json::{Value, json};
use sqlx::Row;

#[derive(Deserialize)]
pub struct Action {
    pub confirmed: bool,
    pub request_id: String,
    #[serde(default = "cap")]
    pub max_cost_micro: i64,
    #[serde(default = "tokens")]
    pub max_agent_tokens: i64,
}
fn cap() -> i64 {
    250000
}
fn tokens() -> i64 {
    20000
}
pub async fn enrich(
    State(s): State<AppState>,
    Path(list): Path<String>,
    Json(a): Json<Action>,
) -> api::Result<Json<Value>> {
    start(s, list, a, "enrich").await
}
pub async fn context(
    State(s): State<AppState>,
    Path(list): Path<String>,
    Json(a): Json<Action>,
) -> api::Result<Json<Value>> {
    start(s, list, a, "context").await
}
async fn start(s: AppState, list: String, a: Action, kind: &str) -> api::Result<Json<Value>> {
    if !a.confirmed
        || uuid::Uuid::parse_str(&a.request_id).is_err()
        || !(0..=10000000).contains(&a.max_cost_micro)
        || !(1000..=50000).contains(&a.max_agent_tokens)
    {
        return Err(api::bad(
            "Confirm the action with a valid request ID, a research ceiling of $0–$10, and an agent token limit of 1,000–50,000.",
        ));
    }
    let fingerprint = format!("{kind}:{list}:{}", a.request_id);
    let mut tx = s.db.begin().await?;
    if let Some(row) = sqlx::query("SELECT id FROM operations WHERE fingerprint=$1")
        .bind(&fingerprint)
        .fetch_optional(&mut *tx)
        .await?
    {
        return Ok(Json(
            json!({"operation_id":row.get::<String,_>("id"),"reused":true}),
        ));
    }
    let r = sqlx::query("SELECT mode,research_policy FROM lead_lists WHERE id=$1")
        .bind(&list)
        .fetch_optional(&mut *tx)
        .await?
        .ok_or_else(api::missing)?;
    if r.get::<String, _>("mode") != "live" {
        return Err(api::bad(
            "External enrichment and Agent research require a live list. No demo result is substituted.",
        ));
    }
    if kind == "context" && s.config.gemini_key.is_empty() {
        return Err(api::bad(
            "Set GEMINI_API_KEY to use Antigravity Agent research.",
        ));
    }
    let policy: Policy = serde_json::from_str(&r.get::<String, _>("research_policy"))
        .map_err(|_| api::bad("Invalid saved qualification policy"))?;
    let rows = sqlx::query(
        "SELECT * FROM leads WHERE list_id=$1 AND selected=1 AND removed=0 ORDER BY id",
    )
    .bind(&list)
    .fetch_all(&mut *tx)
    .await?;
    let leads = rows
        .iter()
        .map(store::lead)
        .filter(|l| {
            kind == "context"
                || (l["email"] == "" && (!policy.enabled || l["qualification"]["approved"] == true))
        })
        .collect::<Vec<_>>();
    if leads.is_empty() {
        return Err(api::bad(
            "No selected leads are eligible. Enrichment needs a missing email and, when enabled, an approved qualification result.",
        ));
    }
    if kind == "context" && leads.len() > 5 {
        return Err(api::bad(
            "Select at most five leads for a bounded Agent research task.",
        ));
    }
    let busy:i64=sqlx::query_scalar("SELECT COUNT(*) FROM operations WHERE list_id=$1 AND state IN('queued','running','cancel_requested')").bind(&list).fetch_one(&mut *tx).await?;
    if busy > 0 {
        return Err(api::bad(
            "Wait for or cancel this list's existing operation before starting another.",
        ));
    }
    let reserve = if kind == "enrich" {
        a.max_cost_micro
    } else {
        0
    };
    let budget: i64 = sqlx::query_scalar("SELECT budget_micro FROM settings WHERE id='local'")
        .fetch_one(&mut *tx)
        .await?;
    let spent:i64=sqlx::query_scalar("SELECT COALESCE(SUM(cost_micro),0) FROM provider_calls WHERE provider='treg' AND state='completed'").fetch_one(&mut *tx).await?;
    let held: i64 = sqlx::query_scalar("SELECT COALESCE(SUM(reserved_micro),0) FROM operations")
        .fetch_one(&mut *tx)
        .await?;
    if reserve > 0 && spent + held + reserve > budget {
        return Err(api::bad("This action exceeds the remaining Treg budget."));
    }
    let payload = json!({"leads":leads,"qualification":policy,"max_cost_micro":a.max_cost_micro,"max_agent_tokens":a.max_agent_tokens});
    let op = id();
    sqlx::query("INSERT INTO operations(id,kind,list_id,fingerprint,payload,mode,state,total,reserved_micro,created_at,updated_at) VALUES($1,$2,$3,$4,$5,'live','queued',$6,$7,$8,$8)").bind(&op).bind(kind).bind(list).bind(fingerprint).bind(payload.to_string()).bind(leads.len() as i64).bind(reserve).bind(now()).execute(&mut *tx).await?;
    tx.commit().await?;
    api::spawn(s, op.clone());
    Ok(Json(json!({"operation_id":op})))
}
pub async fn is_canceled(s: &AppState, op: &str) -> Result<bool, String> {
    let state: String = sqlx::query_scalar("SELECT state FROM operations WHERE id=$1")
        .bind(op)
        .fetch_one(&s.db)
        .await
        .map_err(|_| "Could not check operation state")?;
    Ok(matches!(state.as_str(), "cancel_requested" | "canceled"))
}
async fn set_outcome(s: &AppState, lid: &str, status: &str) -> Result<(), String> {
    sqlx::query("UPDATE leads SET enrichment_status=$2 WHERE id=$1")
        .bind(lid)
        .bind(status)
        .execute(&s.db)
        .await
        .map_err(|_| "Could not save enrichment outcome")?;
    Ok(())
}
pub async fn run_enrich(
    s: &AppState,
    op: &str,
    _list: &str,
    payload: &Value,
) -> Result<(), String> {
    let policy: Policy = serde_json::from_value(payload["qualification"].clone())
        .map_err(|_| "Invalid qualification policy")?;
    let cap = payload["max_cost_micro"].as_i64().unwrap_or(0);
    let mut cost = 0;
    for (index, snapshot) in payload["leads"]
        .as_array()
        .ok_or("Missing selected lead snapshots")?
        .iter()
        .enumerate()
    {
        if is_canceled(s, op).await? {
            return Ok(());
        }
        let lid = snapshot["id"].as_str().ok_or("Lead id missing")?;
        let row = sqlx::query("SELECT * FROM leads WHERE id=$1 AND selected=1 AND removed=0")
            .bind(lid)
            .fetch_optional(&s.db)
            .await
            .map_err(|_| "Could not read the lead")?;
        let Some(row) = row else {
            continue;
        };
        let current = store::lead(&row);
        if !current["email"].as_str().unwrap_or("").is_empty() {
            continue;
        }
        if policy.enabled && current["qualification"]["approved"] != true {
            set_outcome(s, lid, "blocked_qualification").await?;
            continue;
        }
        let lead = providers::lead_from_json(&current);
        let Some(domain) = url::Url::parse(&lead.website)
            .ok()
            .and_then(|u| u.host_str().map(String::from))
        else {
            set_outcome(s, lid, "missing_company_domain").await?;
            continue;
        };
        let result = crate::lookup_cache::find(
            s,
            op,
            &format!("email-{index}"),
            &lead,
            &domain,
            (cap - cost).max(0),
        )
        .await;
        match result {
            Ok(hit) => {
                cost += hit.receipt.cost;
                let output = &hit.receipt.value["output"];
                let email = domain::string_at(output, &["email"]);
                let email = if domain::valid_email(&email) {
                    email
                } else {
                    String::new()
                };
                let verifier = &hit.receipt.value["_treg"]["verification"];
                let verification = if email.is_empty() {
                    "unknown".into()
                } else if verifier["checked"] == true {
                    domain::verification(verifier["verdict"].as_str().unwrap_or("unknown"), false)
                } else {
                    domain::verification(
                        &domain::string_at(output, &["email_status", "status"]),
                        output["verified"].as_bool().unwrap_or(false),
                    )
                };
                let status = match (email.is_empty(), hit.cache_hit) {
                    (true, true) => "not_found_cached",
                    (true, false) => "not_found",
                    (false, true) => "cache_hit",
                    (false, false) => "provider_returned",
                };
                sqlx::query("UPDATE leads SET email=$2,provider_email=$2,verification=$3,provider_verification=$3,enrichment_status=$4,cache_hit=$5 WHERE id=$1 AND email='' AND removed=0").bind(lid).bind(email).bind(verification).bind(status).bind(i64::from(hit.cache_hit)).execute(&s.db).await.map_err(|_|"Could not save enriched contact")?;
            }
            Err(error) => {
                set_outcome(s, lid, "lookup_needs_review").await?;
                return Err(error);
            }
        }
        sqlx::query("UPDATE operations SET progress=$2,cost_micro=(SELECT COALESCE(SUM(cost_micro),0) FROM provider_calls WHERE operation_id=$1 AND provider='treg' AND state='completed') WHERE id=$1").bind(op).bind((index+1) as i64).execute(&s.db).await.map_err(|_|"Could not save operation progress")?;
    }
    Ok(())
}
pub async fn run_context(
    s: &AppState,
    op: &str,
    _list: &str,
    payload: &Value,
) -> Result<(), String> {
    for (index, v) in payload["leads"]
        .as_array()
        .ok_or("Missing context targets")?
        .iter()
        .enumerate()
    {
        if is_canceled(s, op).await? {
            return Ok(());
        }
        let lid = v["id"].as_str().ok_or("Missing lead id")?;
        let lead = providers::lead_from_json(v);
        let (notes, sources, interaction) = crate::agent::research(
            s,
            op,
            &format!("context-{index}"),
            &lead,
            payload["max_agent_tokens"].as_i64().unwrap_or(20000),
        )
        .await?;
        sqlx::query("INSERT INTO research_context(lead_id,operation_id,interaction_id,notes,sources,created_at) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(lead_id) DO UPDATE SET operation_id=excluded.operation_id,interaction_id=excluded.interaction_id,notes=excluded.notes,sources=excluded.sources,approved=0,created_at=excluded.created_at WHERE research_context.operation_id<>excluded.operation_id").bind(lid).bind(op).bind(interaction).bind(notes).bind(json!(sources).to_string()).bind(now()).execute(&s.db).await.map_err(|_|"Could not save unreviewed agent context")?;
        sqlx::query("UPDATE operations SET progress=$2 WHERE id=$1")
            .bind(op)
            .bind((index + 1) as i64)
            .execute(&s.db)
            .await
            .map_err(|_| "Could not save agent progress")?;
    }
    Ok(())
}
pub async fn get_context(
    State(s): State<AppState>,
    Path(lid): Path<String>,
) -> api::Result<Json<Value>> {
    let r = sqlx::query("SELECT * FROM research_context WHERE lead_id=$1")
        .bind(lid)
        .fetch_optional(&s.db)
        .await?;
    Ok(Json(if let Some(r) = r {
        json!({"notes":r.get::<String,_>("notes"),"sources":serde_json::from_str::<Value>(&r.get::<String,_>("sources")).unwrap_or(json!([])),"approved":r.get::<i64,_>("approved")==1,"interaction_id":r.get::<String,_>("interaction_id")})
    } else {
        json!({"notes":"","sources":[],"approved":false})
    }))
}
#[derive(Deserialize)]
pub struct ContextApproval {
    notes: String,
    approved: bool,
}
pub async fn approve_context(
    State(s): State<AppState>,
    Path(lid): Path<String>,
    Json(a): Json<ContextApproval>,
) -> api::Result<Json<Value>> {
    if a.notes.len() > 30000 || a.notes.contains('\0') || (a.approved && a.notes.trim().is_empty())
    {
        return Err(api::bad(
            "Review context text before approving it; maximum 30,000 characters.",
        ));
    }
    let n = sqlx::query("UPDATE research_context SET notes=$2,approved=$3 WHERE lead_id=$1")
        .bind(lid)
        .bind(a.notes)
        .bind(i64::from(a.approved))
        .execute(&s.db)
        .await?
        .rows_affected();
    if n == 0 {
        return Err(api::missing());
    }
    Ok(Json(json!({"ok":true})))
}
pub async fn cancel(State(s): State<AppState>, Path(op): Path<String>) -> api::Result<Json<Value>> {
    let row = sqlx::query("SELECT state FROM operations WHERE id=$1")
        .bind(&op)
        .fetch_optional(&s.db)
        .await?
        .ok_or_else(api::missing)?;
    let state: String = row.get("state");
    if state == "completed" || state == "canceled" {
        return Ok(Json(json!({"state":state})));
    }
    sqlx::query("UPDATE operations SET state='cancel_requested',error='Cancellation requested. In-flight provider work may still complete.' WHERE id=$1").bind(&op).execute(&s.db).await?;
    let tasks=sqlx::query("SELECT request_key,call_id FROM provider_calls WHERE operation_id=$1 AND provider='antigravity' AND state='running' AND call_id<>''").bind(&op).fetch_all(&s.db).await?;
    for task in tasks {
        crate::agent::cancel_remote(&s, &task.get::<String, _>("call_id"))
            .await
            .map_err(|e| ApiError(StatusCode::BAD_GATEWAY, e))?;
        sqlx::query("UPDATE provider_calls SET state='canceled' WHERE request_key=$1")
            .bind(task.get::<String, _>("request_key"))
            .execute(&s.db)
            .await?;
    }
    if state != "running" {
        finish_cancellation(&s, &op)
            .await
            .map_err(|e| api::bad(&e))?;
    }
    Ok(Json(json!({"state":"cancel_requested"})))
}
pub async fn finish_cancellation(s: &AppState, op: &str) -> Result<(), String> {
    let unresolved: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM provider_calls WHERE operation_id=$1 AND state='running'",
    )
    .bind(op)
    .fetch_one(&s.db)
    .await
    .map_err(|_| "Could not inspect provider outcomes")?;
    sqlx::query("UPDATE operations SET state='canceled',reserved_micro=CASE WHEN $2=0 THEN 0 ELSE reserved_micro END,error='Canceled. Confirmed results remain saved; any uncertain paid outcome keeps its reservation.' WHERE id=$1 AND state='cancel_requested'").bind(op).bind(unresolved).execute(&s.db).await.map_err(|_|"Could not record cancellation")?;
    Ok(())
}
