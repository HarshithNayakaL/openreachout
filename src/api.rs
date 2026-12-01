use crate::{
    AppState,
    domain::{self, Brief, Criteria},
    providers,
    store::{self, id, now},
};
use axum::{
    Json,
    extract::{Path, Query, Request, State},
    http::{StatusCode, header},
    middleware::Next,
    response::{IntoResponse, Response},
};
use serde::Deserialize;
use serde_json::{Value, json};
use sqlx::Row;

pub struct ApiError(pub(crate) StatusCode, pub(crate) String);
impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        (self.0, Json(json!({"error":self.1}))).into_response()
    }
}
impl From<sqlx::Error> for ApiError {
    fn from(e: sqlx::Error) -> Self {
        tracing::error!(error=%e,"Database operation failed");
        Self(
            StatusCode::INTERNAL_SERVER_ERROR,
            "Could not save this change. Try again.".into(),
        )
    }
}
impl From<String> for ApiError {
    fn from(s: String) -> Self {
        bad(&s)
    }
}
pub(crate) fn bad(s: &str) -> ApiError {
    ApiError(StatusCode::BAD_REQUEST, s.into())
}
pub(crate) fn missing() -> ApiError {
    ApiError(StatusCode::NOT_FOUND, "This record was not found.".into())
}
pub(crate) type Result<T> = std::result::Result<T, ApiError>;

pub async fn security(State(s): State<AppState>, req: Request, next: Next) -> Response {
    let origin = url::Url::parse(&s.config.origin).ok();
    let expected_host = origin.as_ref().map(|u| {
        format!(
            "{}{}",
            u.host_str().unwrap_or(""),
            u.port().map(|p| format!(":{p}")).unwrap_or_default()
        )
    });
    let host = req
        .headers()
        .get(header::HOST)
        .and_then(|v| v.to_str().ok());
    if host.is_some() && host != expected_host.as_deref() {
        return ApiError(StatusCode::FORBIDDEN, "Unexpected host.".into()).into_response();
    }
    if !matches!(
        *req.method(),
        axum::http::Method::GET | axum::http::Method::HEAD | axum::http::Method::OPTIONS
    ) && req.uri().path().starts_with("/api/")
    {
        let origin = req
            .headers()
            .get(header::ORIGIN)
            .and_then(|v| v.to_str().ok());
        if req
            .headers()
            .get("x-reachwork-request")
            .and_then(|v| v.to_str().ok())
            != Some("1")
            || origin.is_some_and(|o| o != s.config.origin)
        {
            return ApiError(
                StatusCode::FORBIDDEN,
                "Request origin could not be verified.".into(),
            )
            .into_response();
        }
    }
    let mut response = next.run(req).await;
    for (k, v) in [
        ("x-content-type-options", "nosniff"),
        ("referrer-policy", "no-referrer"),
        ("cache-control", "no-store"),
        (
            "content-security-policy",
            "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
        ),
    ] {
        response.headers_mut().insert(
            axum::http::HeaderName::from_static(k),
            axum::http::HeaderValue::from_static(v),
        );
    }
    response
}
pub async fn health() -> Json<Value> {
    Json(json!({"status":"ok","version":env!("CARGO_PKG_VERSION")}))
}
pub async fn settings(State(s): State<AppState>) -> Result<Json<Value>> {
    let r = sqlx::query("SELECT * FROM settings WHERE id='local'")
        .fetch_one(&s.db)
        .await?;
    let spent:i64=sqlx::query_scalar("SELECT COALESCE(SUM(cost_micro),0) FROM provider_calls WHERE provider='treg' AND state='completed'").fetch_one(&s.db).await?;
    let reserved: i64 =
        sqlx::query_scalar("SELECT COALESCE(SUM(reserved_micro),0) FROM operations")
            .fetch_one(&s.db)
            .await?;
    let tokens=sqlx::query("SELECT COALESCE(SUM(input_tokens),0) AS input_tokens,COALESCE(SUM(output_tokens),0) AS output_tokens FROM provider_calls WHERE provider IN('openai','gemini','claude','compatible','gemini_decisions','antigravity')").fetch_one(&s.db).await?;
    let list_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM lead_lists WHERE saved=1")
        .fetch_one(&s.db)
        .await?;
    let lead_count:i64=sqlx::query_scalar("SELECT COUNT(*) FROM leads WHERE removed=0 AND list_id IN(SELECT id FROM lead_lists WHERE saved=1)").fetch_one(&s.db).await?;
    let draft_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM drafts d JOIN leads l ON l.id=d.lead_id WHERE l.removed=0",
    )
    .fetch_one(&s.db)
    .await?;
    let ai_provider: String = r.get("ai_provider");
    let ai_providers=providers::AI_PROVIDERS.iter().map(|p|json!({"id":p,"name":crate::ai::label(p),"configured":s.config.configured(p),"model":s.config.choice(p).map(|c|c.model).unwrap_or_default()})).collect::<Vec<_>>();
    Ok(Json(
        json!({"qualification_policy":serde_json::from_str::<Value>(&r.get::<String,_>("qualification_policy")).unwrap_or(json!({})),"decisions_configured":!s.config.gemini_key.is_empty(),"agent_configured":!s.config.gemini_key.is_empty(),"agent_id":"antigravity-preview-09-2026","ai_provider":ai_provider,"ai_providers":ai_providers,"mode":r.get::<String,_>("mode"),"treg_configured":!s.config.treg_key.is_empty(),"openai_configured":!s.config.openai_key.is_empty(),"model":s.config.model,"budget_micro":r.get::<i64,_>("budget_micro"),"spent_micro":spent,"reserved_micro":reserved,"input_tokens":tokens.get::<i64,_>("input_tokens"),"output_tokens":tokens.get::<i64,_>("output_tokens"),"saved_lists":list_count,"saved_leads":lead_count,"saved_drafts":draft_count,"brief":{"product":r.get::<String,_>("product"),"value_proposition":r.get::<String,_>("value_proposition"),"tone":r.get::<String,_>("tone"),"cta":r.get::<String,_>("cta"),"sender":r.get::<String,_>("sender")}}),
    ))
}
#[derive(Deserialize)]
pub struct SettingsInput {
    #[serde(default)]
    ai_provider: Option<String>,
    #[serde(default)]
    qualification_policy: Option<crate::decisions::Policy>,
    budget_micro: i64,
    brief: Brief,
}
pub async fn save_settings(
    State(s): State<AppState>,
    Json(input): Json<SettingsInput>,
) -> Result<Json<Value>> {
    if input
        .ai_provider
        .as_deref()
        .is_some_and(|p| !providers::AI_PROVIDERS.contains(&p))
    {
        return Err(bad("Choose a supported AI provider."));
    }
    if let Some(policy) = &input.qualification_policy {
        policy.validate()?;
    }
    if !(0..=1_000_000_000).contains(&input.budget_micro) {
        return Err(bad("Set a research budget between $0 and $1,000."));
    }
    if [
        &input.brief.product,
        &input.brief.value_proposition,
        &input.brief.tone,
        &input.brief.cta,
        &input.brief.sender,
    ]
    .iter()
    .any(|v| !domain::text_valid(v, 3000))
    {
        return Err(bad("A settings field is too long."));
    }
    sqlx::query("UPDATE settings SET budget_micro=$1,product=$2,value_proposition=$3,tone=$4,cta=$5,sender=$6,ai_provider=COALESCE($7,ai_provider),qualification_policy=COALESCE($8,qualification_policy) WHERE id='local'").bind(input.budget_micro).bind(input.brief.product).bind(input.brief.value_proposition).bind(input.brief.tone).bind(input.brief.cta).bind(input.brief.sender).bind(input.ai_provider).bind(input.qualification_policy.map(|p|serde_json::to_string(&p).unwrap())).execute(&s.db).await?;
    Ok(Json(json!({"ok":true})))
}
#[derive(Deserialize)]
pub struct ModeInput {
    mode: String,
}
pub async fn set_mode(
    State(s): State<AppState>,
    Json(input): Json<ModeInput>,
) -> Result<Json<Value>> {
    if !["live", "demo"].contains(&input.mode.as_str()) {
        return Err(bad("Choose live or demo."));
    }
    sqlx::query("UPDATE settings SET mode=$1 WHERE id='local'")
        .bind(input.mode)
        .execute(&s.db)
        .await?;
    Ok(Json(json!({"ok":true})))
}

const LIST_SELECT: &str = "SELECT x.*,(SELECT COUNT(*) FROM leads l WHERE l.list_id=x.id AND l.removed=0) AS lead_count,(SELECT COUNT(*) FROM drafts d JOIN leads l ON l.id=d.lead_id WHERE l.list_id=x.id AND l.removed=0) AS draft_count FROM lead_lists x";
pub async fn lists(State(s): State<AppState>) -> Result<Json<Value>> {
    let rows = sqlx::query(&format!("{LIST_SELECT} ORDER BY x.created_at DESC,x.id"))
        .fetch_all(&s.db)
        .await?;
    Ok(Json(
        json!({"lists":rows.iter().map(store::list).collect::<Vec<_>>()}),
    ))
}
#[derive(Deserialize)]
pub struct RequirementsInput {
    requirements: String,
    desired_count: i64,
    #[serde(default)]
    request_id: String,
}
/// Public, stateless preparation: no database writes or outbound provider requests.
pub async fn preview_requirements(Json(input): Json<RequirementsInput>) -> Result<Json<Value>> {
    if input.requirements.trim().len() < 10
        || !domain::text_valid(&input.requirements, 4000)
        || !(1..=50).contains(&input.desired_count)
    {
        return Err(bad(
            "Describe your audience in 10–4,000 characters and choose 1–50 leads.",
        ));
    }
    Ok(Json(
        json!({"list":{"id":null,"requirements":input.requirements.trim(),
        "criteria":domain::interpret(input.requirements.trim()),"desired_count":input.desired_count,
        "mode":"live","state":"review"},"quote":null}),
    ))
}
pub async fn interpret(
    State(s): State<AppState>,
    Json(input): Json<RequirementsInput>,
) -> Result<Json<Value>> {
    if input.requirements.trim().len() < 10
        || !domain::text_valid(&input.requirements, 4000)
        || !(1..=50).contains(&input.desired_count)
    {
        return Err(bad(
            "Describe your audience in 10–4,000 characters and choose 1–50 leads.",
        ));
    }
    let mode: String = sqlx::query_scalar("SELECT mode FROM settings WHERE id='local'")
        .fetch_one(&s.db)
        .await?;
    let cid = if uuid::Uuid::parse_str(&input.request_id).is_ok() {
        input.request_id
    } else {
        id()
    };
    let criteria = domain::interpret(input.requirements.trim());
    sqlx::query("INSERT INTO lead_lists(id,name,requirements,criteria,desired_count,mode,created_at) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(id) DO NOTHING").bind(&cid).bind(domain::list_name(&criteria,input.requirements.trim())).bind(input.requirements.trim()).bind(serde_json::to_string(&criteria).unwrap()).bind(input.desired_count).bind(mode).bind(now()).execute(&s.db).await?;
    let config = quote(&s).await;
    Ok(Json(
        json!({"id":cid,"criteria":criteria,"quote":config,"interpretation":"Suggested fields from your wording. Review and correct them; the complete brief is always retained."}),
    ))
}
async fn quote(s: &AppState) -> Value {
    if s.config.treg_key.is_empty() {
        return json!({"estimated_micro":null,"note":"Treg requires a server token. No live lookup has been made."});
    }
    // Public metadata only; this never makes a billable lookup.
    if let Ok(response) = s
        .client
        .get(format!(
            "{}/catalog/endpoints/treg.people.search",
            s.config.treg_base
        ))
        .timeout(std::time::Duration::from_secs(8))
        .send()
        .await
        && let Ok(v) = response.json::<Value>().await
    {
        let cost = &v["endpoint"]["cost"];
        return json!({"estimated_micro":if cost["varies"].as_bool().unwrap_or(true){Value::Null}else{cost["usd"].as_f64().map(|x|json!((x*1e6).ceil() as i64)).unwrap_or(Value::Null)},"note":"Treg's routed price varies with provider, requested rows, and enrichment. The confirmed per-search ceiling is enforced; the receipt reports actual charges."});
    }
    json!({"estimated_micro":null,"note":"A fixed quote is unavailable. The per-search spending ceiling is still sent to Treg."})
}
pub async fn list_detail(
    State(s): State<AppState>,
    Path(cid): Path<String>,
) -> Result<Json<Value>> {
    let row = sqlx::query(&format!("{LIST_SELECT} WHERE x.id=$1"))
        .bind(&cid)
        .fetch_optional(&s.db)
        .await?
        .ok_or_else(missing)?;
    let leads =
        sqlx::query("SELECT * FROM leads WHERE list_id=$1 AND removed=0 ORDER BY created_at,id")
            .bind(&cid)
            .fetch_all(&s.db)
            .await?;
    let drafts=sqlx::query("SELECT d.* FROM drafts d JOIN leads l ON l.id=d.lead_id WHERE l.list_id=$1 AND l.removed=0").bind(&cid).fetch_all(&s.db).await?;
    let operation = sqlx::query(
        "SELECT id FROM operations WHERE list_id=$1 ORDER BY created_at DESC,rowid DESC LIMIT 1",
    )
    .bind(&cid)
    .fetch_optional(&s.db)
    .await?;
    let quote = if row.get::<String, _>("state") == "review" {
        quote(&s).await
    } else {
        Value::Null
    };
    Ok(Json(
        json!({"list":store::list(&row),"leads":leads.iter().map(store::lead).collect::<Vec<_>>(),"drafts":drafts.iter().map(store::draft).collect::<Vec<_>>(),"operation_id":operation.map(|r|r.get::<String,_>("id")),"quote":quote}),
    ))
}
#[derive(Deserialize)]
pub struct ListUpdate {
    name: Option<String>,
    saved: Option<bool>,
}
pub async fn save_list(
    State(s): State<AppState>,
    Path(cid): Path<String>,
    Json(input): Json<ListUpdate>,
) -> Result<Json<Value>> {
    if input
        .name
        .as_ref()
        .is_some_and(|v| v.trim().is_empty() || !domain::text_valid(v, 200))
    {
        return Err(bad("Use a list name of 1–200 characters."));
    }
    let n = sqlx::query(
        "UPDATE lead_lists SET name=COALESCE($2,name),saved=COALESCE($3,saved) WHERE id=$1",
    )
    .bind(cid)
    .bind(input.name)
    .bind(input.saved.map(i64::from))
    .execute(&s.db)
    .await?
    .rows_affected();
    if n == 0 {
        return Err(missing());
    }
    Ok(Json(json!({"ok":true})))
}
#[derive(Deserialize)]
pub struct ResearchInput {
    criteria: Criteria,
    desired_count: i64,
    max_cost_micro: i64,
    confirmed: bool,
    #[serde(default)]
    qualification: Option<crate::decisions::Policy>,
}
pub async fn research(
    State(s): State<AppState>,
    Path(cid): Path<String>,
    Json(input): Json<ResearchInput>,
) -> Result<Json<Value>> {
    if !input.confirmed
        || !(1..=50).contains(&input.desired_count)
        || !(1..=10_000_000).contains(&input.max_cost_micro)
        || [
            &input.criteria.industry,
            &input.criteria.geography,
            &input.criteria.company_type,
            &input.criteria.roles,
            &input.criteria.additional,
        ]
        .iter()
        .any(|v| !domain::text_valid(v, 4000))
    {
        return Err(bad(
            "Confirm the requirements, 1–50 leads, and a spending ceiling of at most $10.",
        ));
    }
    let mut tx = s.db.begin().await?;
    let list = sqlx::query("SELECT mode,state FROM lead_lists WHERE id=$1")
        .bind(&cid)
        .fetch_optional(&mut *tx)
        .await?
        .ok_or_else(missing)?;
    let mode: String = list.get("mode");
    let fingerprint = format!("research:{cid}");
    if let Some(r) = sqlx::query("SELECT id FROM operations WHERE fingerprint=$1")
        .bind(&fingerprint)
        .fetch_optional(&mut *tx)
        .await?
    {
        return Ok(Json(
            json!({"operation_id":r.get::<String,_>("id"),"reused":true}),
        ));
    }
    if mode == "live" && s.config.treg_key.is_empty() {
        return Err(bad(
            "Treg is not configured. Add TREG_TOKEN on the server or create a new search in Demo mode.",
        ));
    }
    let policy = match input.qualification {
        Some(p) => p,
        None => {
            let text: String =
                sqlx::query_scalar("SELECT qualification_policy FROM settings WHERE id='local'")
                    .fetch_one(&mut *tx)
                    .await?;
            serde_json::from_str(&text)
                .map_err(|_| bad("Saved qualification settings are invalid."))?
        }
    };
    policy.validate()?;
    if mode == "live" && policy.enabled && s.config.gemini_key.is_empty() {
        return Err(bad(
            "Set GEMINI_API_KEY before enabling the Gemini Decision 1 gate. No Treg search was started.",
        ));
    }
    let budget: i64 = sqlx::query_scalar("SELECT budget_micro FROM settings WHERE id='local'")
        .fetch_one(&mut *tx)
        .await?;
    let used:i64=sqlx::query_scalar("SELECT COALESCE(SUM(cost_micro),0) FROM provider_calls WHERE provider='treg' AND state='completed'").fetch_one(&mut *tx).await?;
    let held: i64 = sqlx::query_scalar("SELECT COALESCE(SUM(reserved_micro),0) FROM operations")
        .fetch_one(&mut *tx)
        .await?;
    if mode == "live" && used + held + input.max_cost_micro > budget {
        return Err(bad(
            "This search would exceed the remaining research budget. Lower its ceiling or adjust Settings.",
        ));
    }
    let payload = json!({"criteria":input.criteria,"desired_count":input.desired_count,"max_cost_micro":input.max_cost_micro,"qualification":policy});
    let op = id();
    sqlx::query(
        "UPDATE lead_lists SET criteria=$2,desired_count=$3,state='researching',research_policy=$4 WHERE id=$1",
    )
    .bind(&cid)
    .bind(payload["criteria"].to_string())
    .bind(input.desired_count)
    .bind(payload["qualification"].to_string())
    .execute(&mut *tx)
    .await?;
    sqlx::query("INSERT INTO operations(id,kind,list_id,fingerprint,payload,mode,state,reserved_micro,created_at,updated_at) VALUES($1,'research',$2,$3,$4,$5,'queued',$6,$7,$7)").bind(&op).bind(&cid).bind(fingerprint).bind(payload.to_string()).bind(&mode).bind(if mode=="live"{input.max_cost_micro}else{0}).bind(now()).execute(&mut *tx).await?;
    tx.commit().await?;
    spawn(s, op.clone());
    Ok(Json(json!({"operation_id":op,"reused":false})))
}
pub async fn operation(State(s): State<AppState>, Path(op): Path<String>) -> Result<Json<Value>> {
    let r = sqlx::query("SELECT * FROM operations WHERE id=$1")
        .bind(&op)
        .fetch_optional(&s.db)
        .await?
        .ok_or_else(missing)?;
    let rows=sqlx::query("SELECT provider,state,call_id,cost_micro,cost_known,input_tokens,output_tokens,created_at FROM provider_calls WHERE operation_id=$1 ORDER BY created_at,id").bind(&op).fetch_all(&s.db).await?;
    let receipts=rows.iter().map(|r|json!({"provider":r.get::<String,_>("provider"),"state":r.get::<String,_>("state"),"call_id":r.get::<String,_>("call_id"),"cost_micro":r.get::<i64,_>("cost_micro"),"cost_known":r.get::<i64,_>("cost_known")==1,"input_tokens":r.get::<i64,_>("input_tokens"),"output_tokens":r.get::<i64,_>("output_tokens"),"created_at":r.get::<i64,_>("created_at")})).collect::<Vec<_>>();
    Ok(Json(
        json!({"receipts":receipts,"id":r.get::<String,_>("id"),"kind":r.get::<String,_>("kind"),"list_id":r.get::<String,_>("list_id"),"state":r.get::<String,_>("state"),"progress":r.get::<i64,_>("progress"),"total":r.get::<i64,_>("total"),"error":r.get::<String,_>("error"),"mode":r.get::<String,_>("mode"),"cost_micro":r.get::<i64,_>("cost_micro"),"cost_known":r.get::<i64,_>("cost_known")==1,"reserved_micro":r.get::<i64,_>("reserved_micro")}),
    ))
}
pub async fn resume_operation(
    State(s): State<AppState>,
    Path(op): Path<String>,
) -> Result<Json<Value>> {
    let n=sqlx::query("UPDATE operations SET state='queued',error='' WHERE id=$1 AND state IN('attention','interrupted')").bind(&op).execute(&s.db).await?.rows_affected();
    if n == 0 {
        return Err(bad("Only an interrupted operation can be resumed."));
    }
    spawn(s, op.clone());
    Ok(Json(json!({"operation_id":op})))
}
pub(crate) fn spawn(s: AppState, op: String) {
    tokio::spawn(async move {
        let _guard = s.operation_lock.lock().await;
        let n = sqlx::query(
            "UPDATE operations SET state='running',updated_at=$2 WHERE id=$1 AND state='queued'",
        )
        .bind(&op)
        .bind(now())
        .execute(&s.db)
        .await;
        if !n.is_ok_and(|r| r.rows_affected() == 1) {
            return;
        }
        if let Err(error) = run_operation(&s, &op).await {
            if crate::workflows::is_canceled(&s, &op)
                .await
                .unwrap_or(false)
            {
                let _ = crate::workflows::finish_cancellation(&s, &op).await;
                return;
            }

            let _ = sqlx::query(
                "UPDATE operations SET state='attention',error=$2,updated_at=$3 WHERE id=$1",
            )
            .bind(&op)
            .bind(error)
            .bind(now())
            .execute(&s.db)
            .await;
        }
    });
}
pub async fn run_operation(s: &AppState, op: &str) -> std::result::Result<(), String> {
    let r = sqlx::query("SELECT * FROM operations WHERE id=$1")
        .bind(op)
        .fetch_one(&s.db)
        .await
        .map_err(|_| "Could not load the operation")?;
    let payload: Value = serde_json::from_str(&r.get::<String, _>("payload"))
        .map_err(|_| "The saved request is unreadable")?;
    let mode: String = r.get("mode");
    let list: String = r.get("list_id");
    match r.get::<String, _>("kind").as_str() {
        "research" => run_research(s, op, &list, &mode, &payload).await?,
        "enrich" => crate::workflows::run_enrich(s, op, &list, &payload).await?,
        "context" => crate::workflows::run_context(s, op, &list, &payload).await?,
        "drafts" => run_drafts(s, op, &list, &mode, &payload).await?,
        _ => return Err("Unknown operation kind".into()),
    }
    if crate::workflows::is_canceled(s, op).await? {
        crate::workflows::finish_cancellation(s, op).await?;
        return Ok(());
    }
    sqlx::query("UPDATE operations SET state='completed',progress=total,reserved_micro=0,updated_at=$2 WHERE id=$1 AND state<>'canceled'").bind(op).bind(now()).execute(&s.db).await.map_err(|_|"Could not complete the operation")?;
    Ok(())
}
async fn run_research(
    s: &AppState,
    op: &str,
    list: &str,
    mode: &str,
    payload: &Value,
) -> std::result::Result<(), String> {
    let count = payload["desired_count"].as_i64().unwrap_or(10) as usize;
    let cap = payload["max_cost_micro"].as_i64().unwrap_or(0);
    let mut cost = 0;
    let mut warnings = Vec::new();
    let mut leads = if mode == "demo" {
        warnings.push("Demo fixtures are fictional and are not matches researched for your requirements. No provider was called.".into());
        domain::demo_leads(count)
    } else {
        let criteria: Criteria = serde_json::from_value(payload["criteria"].clone())
            .map_err(|_| "Invalid confirmed criteria")?;
        let q = format!(
            "{}\nIndustry: {}\nCompany type: {}\nTarget roles: {}",
            criteria.additional, criteria.industry, criteria.company_type, criteria.roles
        );
        let mut body = json!({"q":q,"limit":count});
        if !criteria.geography.trim().is_empty() {
            body["location"] = json!(criteria.geography);
        }
        let receipt = providers::treg(s, op, "people", "treg.people.search", body, cap).await?;
        cost += receipt.cost;
        if receipt
            .value
            .pointer("/_treg/incomplete")
            .and_then(Value::as_bool)
            == Some(true)
        {
            warnings.push("Treg returned incomplete research. Review the available results; no extra lookup was started.".into());
        }
        let ignored = &receipt.value["_treg"]["ignored_filters"];
        if ignored.as_array().is_some_and(|a| !a.is_empty()) {
            warnings.push(format!(
                "The provider reported unsupported filters: {ignored}. Check every match."
            ));
        }
        domain::normalize_people(&receipt.value, count)?
    };
    for lead in &mut leads {
        lead.enrichment_status = if lead.email.is_empty() {
            "awaiting_approval"
        } else {
            "provider_supplied"
        }
        .into();
    }
    if crate::workflows::is_canceled(s, op).await? {
        save_researched(
            s,
            list,
            &leads,
            mode,
            "Research canceled; confirmed discovery records remain available.",
        )
        .await?;
        return Ok(());
    }
    let policy: crate::decisions::Policy = payload
        .get("qualification")
        .map(|p| serde_json::from_value(p.clone()))
        .transpose()
        .map_err(|_| "Invalid qualification policy")?
        .unwrap_or_default();
    if policy.enabled && mode == "live" {
        let criteria: Criteria = serde_json::from_value(payload["criteria"].clone())
            .map_err(|_| "Invalid research criteria")?;
        match crate::decisions::qualify(s, op, &criteria, &leads, &policy).await {
            Ok(reports) => {
                for (lead, report) in leads.iter_mut().zip(reports) {
                    if report["approved"] != true && lead.email.is_empty() {
                        lead.enrichment_status = "blocked_qualification".into();
                    }
                    lead.qualification = report;
                }
            }
            Err(error) => {
                for lead in &mut leads {
                    lead.qualification =
                        json!({"state":"unknown","required":true,"approved":false,"reason":error});
                    if lead.email.is_empty() {
                        lead.enrichment_status = "blocked_qualification".into();
                    }
                }
                save_researched(s, list, &leads, mode, &error).await?;
                return Err(error);
            }
        }
    } else if policy.enabled {
        for lead in &mut leads {
            lead.qualification = json!({"state":"not_evaluated","required":true,"approved":false,"reason":"Demo mode does not call or simulate Gemini Decision 1."});
        }
    }
    if leads.len() < count {
        warnings.push(format!(
            "Returned {} of {count} requested leads. No additional contacts were invented.",
            leads.len()
        ));
    }
    save_researched(s, list, &leads, mode, &warnings.join(" ")).await?;
    sqlx::query("UPDATE operations SET cost_micro=$2 WHERE id=$1")
        .bind(op)
        .bind(cost)
        .execute(&s.db)
        .await
        .map_err(|_| "Could not save research cost")?;
    Ok(())
}
pub(crate) async fn save_researched(
    s: &AppState,
    list: &str,
    leads: &[domain::Lead],
    mode: &str,
    warning: &str,
) -> std::result::Result<(), String> {
    let mut tx =
        s.db.begin()
            .await
            .map_err(|_| "Could not save the results")?;
    for (index, l) in leads.iter().enumerate() {
        let lid = format!("{list}-{index}");
        sqlx::query("INSERT INTO leads(id,list_id,name,title,company,website,email,reason,sources,verification,provider,mode,provider_verification,provider_email,created_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$10,$7,$13) ON CONFLICT(id) DO UPDATE SET email=CASE WHEN leads.email=leads.provider_email THEN excluded.email ELSE leads.email END,verification=CASE WHEN leads.email=leads.provider_email THEN excluded.verification ELSE leads.verification END,provider_email=excluded.provider_email,provider_verification=excluded.provider_verification").bind(lid).bind(list).bind(&l.name).bind(&l.title).bind(&l.company).bind(&l.website).bind(&l.email).bind(&l.reason).bind(serde_json::to_string(&l.sources).unwrap()).bind(&l.verification).bind(&l.provider).bind(mode).bind(now()).execute(&mut *tx).await.map_err(|_|"Could not persist a lead")?;
        sqlx::query(
            "UPDATE leads SET qualification=$2,enrichment_status=$3,cache_hit=$4 WHERE id=$1 AND name=$5 AND title=$6 AND company=$7 AND website=$8 AND reason=$9",
        )
        .bind(format!("{list}-{index}"))
        .bind(l.qualification.to_string())
        .bind(&l.enrichment_status)
        .bind(i64::from(l.cache_hit))
        .bind(&l.name).bind(&l.title).bind(&l.company).bind(&l.website).bind(&l.reason)
        .execute(&mut *tx)
        .await
        .map_err(|_| "Could not save lead outcomes")?;
    }
    sqlx::query("UPDATE lead_lists SET state='ready',warning=$2 WHERE id=$1")
        .bind(list)
        .bind(warning)
        .execute(&mut *tx)
        .await
        .map_err(|_| "Could not save list status")?;
    tx.commit().await.map_err(|_| "Could not commit results")?;
    Ok(())
}
#[derive(Deserialize)]
pub struct LeadUpdate {
    pub name: String,
    pub title: String,
    pub company: String,
    pub website: String,
    pub email: String,
    pub reason: String,
    pub selected: bool,
}
pub async fn edit_lead(
    State(s): State<AppState>,
    Path(lid): Path<String>,
    Json(input): Json<LeadUpdate>,
) -> Result<Json<Value>> {
    if input.name.trim().is_empty()
        || [&input.name, &input.title, &input.company]
            .iter()
            .any(|v| !domain::text_valid(v, 300))
        || !domain::text_valid(&input.reason, 5000)
        || !domain::valid_email(&input.email)
    {
        return Err(bad("Check the name, field lengths, and email address."));
    }
    let website = domain::safe_url(&input.website);
    if !input.website.is_empty() && website.is_empty() {
        return Err(bad("Enter a valid HTTP or HTTPS company website."));
    }
    let n=sqlx::query("UPDATE leads SET name=$2,title=$3,company=$4,website=$5,email=$6,reason=$7,selected=$8,qualification=CASE WHEN name=$2 AND title=$3 AND company=$4 AND website=$5 AND reason=$7 THEN qualification ELSE '{}' END,cache_hit=CASE WHEN email=$6 THEN cache_hit ELSE 0 END,verification=CASE WHEN provider_email=$6 THEN provider_verification ELSE 'unknown' END WHERE id=$1 AND removed=0").bind(lid).bind(input.name.trim()).bind(input.title).bind(input.company).bind(website).bind(input.email.trim()).bind(input.reason).bind(i64::from(input.selected)).execute(&s.db).await?.rows_affected();
    if n == 0 {
        return Err(missing());
    }
    Ok(Json(json!({"ok":true})))
}
pub async fn remove_lead(
    State(s): State<AppState>,
    Path(lid): Path<String>,
) -> Result<Json<Value>> {
    let n = sqlx::query("UPDATE leads SET removed=1,selected=0 WHERE id=$1")
        .bind(lid)
        .execute(&s.db)
        .await?
        .rows_affected();
    if n == 0 {
        return Err(missing());
    }
    Ok(Json(json!({"ok":true})))
}

#[derive(Deserialize)]
pub struct DraftRequest {
    list_id: String,
    brief: Brief,
}
pub async fn generate_drafts(
    State(s): State<AppState>,
    Json(input): Json<DraftRequest>,
) -> Result<Json<Value>> {
    input.brief.validate()?;
    if let Some(r)=sqlx::query("SELECT id FROM operations WHERE list_id=$1 AND kind='drafts' AND state IN('queued','running','attention','interrupted') ORDER BY created_at DESC LIMIT 1").bind(&input.list_id).fetch_optional(&s.db).await? {
        return Ok(Json(json!({"operation_id":r.get::<String,_>("id"),"reused":true})));
    }
    let list = sqlx::query("SELECT mode FROM lead_lists WHERE id=$1")
        .bind(&input.list_id)
        .fetch_optional(&s.db)
        .await?
        .ok_or_else(missing)?;
    let mode: String = list.get("mode");
    ensure_ai(&s, &mode).await?;
    let rows=sqlx::query("SELECT * FROM leads l WHERE list_id=$1 AND selected=1 AND removed=0 AND NOT EXISTS(SELECT 1 FROM drafts d WHERE d.lead_id=l.id) ORDER BY id").bind(&input.list_id).fetch_all(&s.db).await?;
    if rows.is_empty() {
        return Err(bad(
            "Select leads without drafts. Existing drafts are preserved; regenerate them individually.",
        ));
    }
    let ids = rows
        .iter()
        .map(|r| r.get::<String, _>("id"))
        .collect::<Vec<_>>();
    let fingerprint = format!(
        "drafts:{}:{}:{}",
        input.list_id,
        ids.join(","),
        serde_json::to_string(&input.brief).unwrap()
    );
    create_draft_operation(
        s,
        &input.list_id,
        &mode,
        ids,
        input.brief,
        fingerprint,
        None,
    )
    .await
}
async fn create_draft_operation(
    s: AppState,
    list: &str,
    mode: &str,
    ids: Vec<String>,
    brief: Brief,
    fingerprint: String,
    target: Option<String>,
) -> Result<Json<Value>> {
    let selected: String = sqlx::query_scalar("SELECT ai_provider FROM settings WHERE id='local'")
        .fetch_one(&s.db)
        .await?;
    let choice = s.config.choice(&selected)?;
    let fingerprint = format!("{fingerprint}:{}:{}", choice.provider, choice.model);
    if let Some(row) = sqlx::query("SELECT id FROM operations WHERE fingerprint=$1")
        .bind(&fingerprint)
        .fetch_optional(&s.db)
        .await?
    {
        return Ok(Json(
            json!({"operation_id":row.get::<String,_>("id"),"reused":true}),
        ));
    }
    let mut snapshots = Vec::new();
    for lid in &ids {
        let r = sqlx::query("SELECT * FROM leads WHERE id=$1 AND removed=0")
            .bind(lid)
            .fetch_one(&s.db)
            .await?;
        let mut snapshot = store::lead(&r);
        if let Some(notes) = sqlx::query_scalar::<_, String>(
            "SELECT notes FROM research_context WHERE lead_id=$1 AND approved=1",
        )
        .bind(lid)
        .fetch_optional(&s.db)
        .await?
        {
            snapshot["approved_context"] = json!(notes);
        }
        snapshots.push(snapshot);
    }
    let payload = json!({"leads":snapshots,"brief":brief,"target":target,"ai":choice});
    let op = id();
    sqlx::query("INSERT INTO operations(id,kind,list_id,fingerprint,payload,mode,state,total,created_at,updated_at) VALUES($1,'drafts',$2,$3,$4,$5,'queued',$6,$7,$7) ON CONFLICT(fingerprint) DO NOTHING").bind(&op).bind(list).bind(&fingerprint).bind(payload.to_string()).bind(mode).bind(ids.len() as i64).bind(now()).execute(&s.db).await?;
    let actual: String = sqlx::query_scalar("SELECT id FROM operations WHERE fingerprint=$1")
        .bind(fingerprint)
        .fetch_one(&s.db)
        .await?;
    spawn(s, actual.clone());
    Ok(Json(json!({"operation_id":actual})))
}
async fn run_drafts(
    s: &AppState,
    op: &str,
    _list: &str,
    mode: &str,
    payload: &Value,
) -> std::result::Result<(), String> {
    let brief: Brief = serde_json::from_value(payload["brief"].clone())
        .map_err(|_| "Invalid saved draft brief")?;
    let choice = payload
        .get("ai")
        .map(|v| serde_json::from_value::<providers::AiChoice>(v.clone()))
        .transpose()
        .map_err(|_| "Invalid saved AI selection")?
        .unwrap_or(providers::AiChoice {
            provider: "openai".into(),
            model: s.config.model.clone(),
        });
    let recorded_provider = if mode == "demo" {
        "demo"
    } else {
        &choice.provider
    };
    let recorded_model = if mode == "demo" {
        "template"
    } else {
        &choice.model
    };
    for (index, value) in payload["leads"]
        .as_array()
        .ok_or("No saved leads for drafting")?
        .iter()
        .enumerate()
    {
        if crate::workflows::is_canceled(s, op).await? {
            return Ok(());
        }
        let lead = providers::lead_from_json(value);
        let lid = value["id"].as_str().ok_or("Lead id missing")?;
        let draft = if mode == "demo" {
            domain::demo_draft(&lead, &brief)
        } else {
            crate::ai::draft(s, op, &lead, &brief, &format!("draft-{index}"), &choice).await?
        };
        let target = payload["target"].as_str();
        if let Some(target) = target {
            sqlx::query("UPDATE drafts SET subject=$2,body=$3,brief=$4,version=version+1,updated_at=$5,last_operation=$6,ai_provider=$7,ai_model=$8 WHERE id=$1 AND last_operation<>$6").bind(target).bind(draft.subject).bind(draft.body).bind(serde_json::to_string(&brief).unwrap()).bind(now()).bind(op).bind(recorded_provider).bind(recorded_model).execute(&s.db).await.map_err(|_|"Could not save the regenerated draft")?;
        } else {
            sqlx::query("INSERT INTO drafts(id,lead_id,subject,body,brief,mode,created_at,updated_at,ai_provider,ai_model) VALUES($1,$2,$3,$4,$5,$6,$7,$7,$8,$9) ON CONFLICT(lead_id) DO NOTHING").bind(id()).bind(lid).bind(draft.subject).bind(draft.body).bind(serde_json::to_string(&brief).unwrap()).bind(mode).bind(now()).bind(recorded_provider).bind(recorded_model).execute(&s.db).await.map_err(|_|"Could not save the draft")?;
        }
        sqlx::query("UPDATE operations SET progress=$2 WHERE id=$1")
            .bind(op)
            .bind((index + 1) as i64)
            .execute(&s.db)
            .await
            .map_err(|_| "Could not save draft progress")?;
    }
    Ok(())
}
pub async fn drafts(State(s): State<AppState>) -> Result<Json<Value>> {
    let rows=sqlx::query("SELECT d.*,l.name,l.company,l.email,l.list_id FROM drafts d JOIN leads l ON l.id=d.lead_id WHERE l.removed=0 ORDER BY d.updated_at DESC").fetch_all(&s.db).await?;
    Ok(Json(
        json!({"drafts":rows.iter().map(|r|{let mut d=store::draft(r);for k in ["name","company","email","list_id"]{d[k]=json!(r.get::<String,_>(k));}d}).collect::<Vec<_>>()}),
    ))
}
#[derive(Deserialize)]
pub struct DraftEdit {
    subject: String,
    body: String,
    version: i64,
}
pub async fn edit_draft(
    State(s): State<AppState>,
    Path(did): Path<String>,
    Json(input): Json<DraftEdit>,
) -> Result<Json<Value>> {
    if input.subject.trim().is_empty()
        || !domain::text_valid(&input.subject, 300)
        || input.subject.contains(['\r', '\n'])
        || input.body.trim().is_empty()
        || !domain::text_valid(&input.body, 20000)
    {
        return Err(bad(
            "Enter a subject (up to 300 characters) and body (up to 20,000 characters).",
        ));
    }
    let n=sqlx::query("UPDATE drafts SET subject=$2,body=$3,version=version+1,updated_at=$4 WHERE id=$1 AND version=$5").bind(did).bind(input.subject.trim()).bind(input.body).bind(now()).bind(input.version).execute(&s.db).await?.rows_affected();
    if n == 0 {
        return Err(ApiError(
            StatusCode::CONFLICT,
            "This draft changed in another tab. Reload it before saving.".into(),
        ));
    }
    Ok(Json(json!({"ok":true,"version":input.version+1})))
}
#[derive(Deserialize)]
pub struct RegenerateRequest {
    request_id: String,
    brief: Brief,
}
pub async fn regenerate(
    State(s): State<AppState>,
    Path(did): Path<String>,
    Json(input): Json<RegenerateRequest>,
) -> Result<Json<Value>> {
    input.brief.validate()?;
    if uuid::Uuid::parse_str(&input.request_id).is_err() {
        return Err(bad("A valid request id is required."));
    }
    let r=sqlx::query("SELECT d.lead_id,l.list_id,l.mode FROM drafts d JOIN leads l ON l.id=d.lead_id WHERE d.id=$1 AND l.removed=0").bind(&did).fetch_optional(&s.db).await?.ok_or_else(missing)?;
    let mode: String = r.get("mode");
    ensure_ai(&s, &mode).await?;
    create_draft_operation(
        s,
        &r.get::<String, _>("list_id"),
        &mode,
        vec![r.get("lead_id")],
        input.brief,
        format!("regenerate:{did}:{}", input.request_id),
        Some(did),
    )
    .await
}
pub async fn compose(State(s): State<AppState>, Path(did): Path<String>) -> Result<Json<Value>> {
    let r=sqlx::query("SELECT d.*,l.email,l.removed FROM drafts d JOIN leads l ON l.id=d.lead_id WHERE d.id=$1 AND l.removed=0").bind(did).fetch_optional(&s.db).await?.ok_or_else(missing)?;
    Ok(Json(domain::compose_links(
        &r.get::<String, _>("email"),
        &r.get::<String, _>("subject"),
        &r.get::<String, _>("body"),
    )))
}
#[derive(Deserialize)]
pub struct ExportQuery {
    #[serde(default)]
    all: bool,
}
pub async fn export(
    State(s): State<AppState>,
    Path(cid): Path<String>,
    Query(q): Query<ExportQuery>,
) -> Result<Response> {
    let exists: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM lead_lists WHERE id=$1")
        .bind(&cid)
        .fetch_one(&s.db)
        .await?;
    if exists == 0 {
        return Err(missing());
    }
    let rows=sqlx::query("SELECT l.*,COALESCE(d.subject,'') AS subject,COALESCE(d.body,'') AS body,COALESCE(d.ai_provider,'') AS ai_provider,COALESCE(d.ai_model,'') AS ai_model,CASE WHEN l.cache_hit=1 THEN 'true' ELSE 'false' END AS cache_reused,COALESCE((SELECT notes FROM research_context rc WHERE rc.lead_id=l.id AND rc.approved=1),'') AS approved_context FROM leads l LEFT JOIN drafts d ON d.lead_id=l.id WHERE l.list_id=$1 AND l.removed=0 AND ($2=1 OR l.selected=1) ORDER BY l.id").bind(cid).bind(i64::from(q.all)).fetch_all(&s.db).await?;
    let keys = [
        "name",
        "title",
        "company",
        "website",
        "email",
        "reason",
        "sources",
        "verification",
        "provider",
        "mode",
        "subject",
        "body",
        "qualification",
        "enrichment_status",
        "cache_reused",
        "approved_context",
        "ai_provider",
        "ai_model",
    ];
    let mut csv = csv::Writer::from_writer(Vec::new());
    csv.write_record(keys).map_err(|_| bad("Export failed."))?;
    for r in rows {
        csv.write_record(
            keys.iter()
                .map(|k| domain::formula_safe(&r.get::<String, _>(*k))),
        )
        .map_err(|_| bad("Export failed."))?;
    }
    let bytes = csv.into_inner().map_err(|_| bad("Export failed."))?;
    Ok((
        [
            (header::CONTENT_TYPE, "text/csv; charset=utf-8"),
            (
                header::CONTENT_DISPOSITION,
                "attachment; filename=reachwork-leads-and-drafts.csv",
            ),
        ],
        bytes,
    )
        .into_response())
}

async fn ensure_ai(s: &AppState, mode: &str) -> Result<()> {
    if mode == "demo" {
        return Ok(());
    }
    let selected: String = sqlx::query_scalar("SELECT ai_provider FROM settings WHERE id='local'")
        .fetch_one(&s.db)
        .await?;
    if !s.config.configured(&selected) {
        return Err(bad(&format!(
            "{} is not configured. Add its API key and model to the server environment, restart, and choose it in Settings.",
            crate::ai::label(&selected)
        )));
    }
    Ok(())
}

pub async fn cache_stats(State(s): State<AppState>) -> Result<Json<Value>> {
    let r=sqlx::query("SELECT COUNT(*) AS entries,COALESCE(SUM(has_email),0) AS with_email FROM lookup_cache WHERE expires_at>$1").bind(now()).fetch_one(&s.db).await?;
    let hits: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM leads WHERE cache_hit=1 AND removed=0")
            .fetch_one(&s.db)
            .await?;
    Ok(Json(
        json!({"entries":r.get::<i64,_>("entries"),"with_email":r.get::<i64,_>("with_email"),"cache_hits":hits,"ttl_seconds":s.config.cache_ttl_seconds,"miss_ttl_seconds":s.config.cache_miss_ttl_seconds}),
    ))
}
pub async fn clear_cache(State(s): State<AppState>) -> Result<Json<Value>> {
    let n = sqlx::query("DELETE FROM lookup_cache")
        .execute(&s.db)
        .await?
        .rows_affected();
    Ok(Json(json!({"cleared":n})))
}
