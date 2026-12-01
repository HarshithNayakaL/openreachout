use axum::{
    Json, Router,
    body::Body,
    http::{HeaderMap, Request, StatusCode},
    routing::{get, post},
};
use http_body_util::BodyExt;
use reachwork::{
    AppState,
    decisions::{self, Policy},
    providers::Config,
    router, store,
};
use serde_json::{Value, json};
use std::sync::{
    Arc,
    atomic::{AtomicBool, AtomicUsize, Ordering},
};
use tower::ServiceExt;

struct Client {
    app: Router,
}
impl Client {
    async fn call(&self, method: &str, path: &str, data: Value) -> (StatusCode, Value) {
        let r = self
            .app
            .clone()
            .oneshot(
                Request::builder()
                    .method(method)
                    .uri(path)
                    .header("content-type", "application/json")
                    .header("x-reachwork-request", "1")
                    .body(if method == "GET" {
                        Body::empty()
                    } else {
                        Body::from(data.to_string())
                    })
                    .unwrap(),
            )
            .await
            .unwrap();
        let status = r.status();
        let b = r.into_body().collect().await.unwrap().to_bytes();
        (
            status,
            serde_json::from_slice(&b)
                .unwrap_or_else(|_| json!({"raw":String::from_utf8_lossy(&b)})),
        )
    }
    async fn ok(&self, method: &str, path: &str, data: Value) -> Value {
        let (status, v) = self.call(method, path, data).await;
        assert_eq!(status, StatusCode::OK, "{v}");
        v
    }
    async fn get(&self, path: &str) -> Value {
        self.ok("GET", path, Value::Null).await
    }
    async fn wait(&self, id: &str) -> Value {
        for _ in 0..1000 {
            let op = self.get(&format!("/api/operations/{id}")).await;
            if ["completed", "attention", "canceled"].contains(&op["state"].as_str().unwrap()) {
                return op;
            }
            tokio::time::sleep(std::time::Duration::from_millis(10)).await;
        }
        panic!("operation timed out");
    }
}
#[derive(Clone, Default)]
struct Counts {
    people: Arc<AtomicUsize>,
    email: Arc<AtomicUsize>,
    decision: Arc<AtomicUsize>,
    agent: Arc<AtomicUsize>,
    fail: Arc<AtomicBool>,
    agent_missing_id: Arc<AtomicBool>,
    prompts: Arc<tokio::sync::Mutex<Vec<Value>>>,
}
fn answer(p: f64, fit: f64) -> Value {
    json!({"match":{"type":"noul","noul":p,"confidence":0.95},"fit":{"type":"score","score":fit,"confidence":0.9},"role":{"type":"choice","choice":"founder_exec","confidence":0.95}})
}
async fn fixture() -> (String, Counts, tokio::task::JoinHandle<()>) {
    let counts = Counts::default();
    let c = counts.clone();
    let e = counts.clone();
    let d = counts.clone();
    let a = counts.clone();
    let g = counts.clone();
    let app=Router::new().route("/call/treg.people.search",post(move|_:HeaderMap,Json(_):Json<Value>|{let c=c.clone();async move{c.people.fetch_add(1,Ordering::SeqCst);([("X-Treg-Cost-Micro","12000")],Json(json!({"output":{"people":[{"name":"Qualified Person","title":"Founder","company":"Example Co","company_domain":"example.com","summary":"Founder of a B2B SaaS company in the United States","sources":["https://example.com/team"]},{"name":"Poor Match","title":"Student","company":"Other","company_domain":"other.example","summary":"Student outside the requested audience"},{"name":"Unknown Person","company":"Unknown","company_domain":"unknown.example"},{"name":"Known Person","title":"Founder","company":"Known Co","company_domain":"known.example","email":"known@known.example","email_status":"unknown"}]},"_treg":{"served_by":"fixture"}})))}}))
 .route("/call/treg.people.email.find",post(move|h:HeaderMap,Json(v):Json<Value>|{let e=e.clone();async move{assert_eq!(v["full_name"],"Qualified Person");assert_eq!(v["domain"],"example.com");assert!(h.contains_key("x-treg-route-max-cost"));e.email.fetch_add(1,Ordering::SeqCst);([("X-Treg-Cost-Micro","2000")],Json(json!({"output":{"email":"qualified@example.com","verified":false},"_treg":{"charged_micro":2000}})))}}))
 .route("/decisions",post(move|h:HeaderMap,Json(v):Json<Value>|{let d=d.clone();async move{assert_eq!(h["x-goog-api-key"],"gemini-fixture");assert_eq!(v["model"],"gemini-decision-1");assert_eq!(v["questions"]["lead_0_fit"]["criteria"].as_array().unwrap().len(),4);assert_eq!(v["questions"].as_object().unwrap().len(),12);d.decision.fetch_add(1,Ordering::SeqCst);if d.fail.load(Ordering::SeqCst){return (StatusCode::TOO_MANY_REQUESTS,Json(json!({"error":"quota"})));}let mut answers=json!({});for (i,scores)in [(0,answer(0.95,2.8)),(1,answer(0.1,0.3)),(3,answer(0.93,2.5))]{for kind in ["match","fit","role"]{answers[format!("lead_{i}_{kind}")]=scores[kind].clone();}}(StatusCode::OK,Json(json!({"answers":answers,"usage":{"total_input_tokens":200,"total_output_tokens":0}})))}}))
 .route("/interactions",post(move|h:HeaderMap,Json(v):Json<Value>|{let a=a.clone();async move{assert_eq!(h["x-goog-api-key"],"gemini-fixture");assert_eq!(v["agent"],"antigravity-preview-09-2026");assert_eq!(v["environment"],"remote");assert_eq!(v["background"],true);assert_eq!(v["agent_config"]["max_total_tokens"],20000);assert_eq!(v["tools"],json!([{"type":"google_search"},{"type":"url_context"}]));assert!(!v.to_string().contains("treg-fixture"));a.agent.fetch_add(1,Ordering::SeqCst);if a.agent_missing_id.load(Ordering::SeqCst){return Json(json!({"status":"in_progress","steps":[]}));}Json(json!({"id":"agent-fixture-1","status":"in_progress","steps":[]}))}}))
 .route("/interactions/agent-fixture-1",get(||async{Json(json!({"id":"agent-fixture-1","status":"completed","steps":[{"type":"thought","summary":[{"type":"text","text":"PRIVATE_THOUGHT_NOT_CONTEXT"}]},{"type":"model_output","content":[{"type":"text","text":"The company published a supply workflow. Source: https://example.com/news"}]}],"usage":{"total_input_tokens":500,"total_output_tokens":80}}))}))
 .route("/interactions/agent-fixture-1/cancel",post(||async{Json(json!({"id":"agent-fixture-1","status":"cancelled","steps":[]}))}))
 .route("/models/fixture-model:generateContent",post(move|Json(v):Json<Value>|{let g=g.clone();async move{g.prompts.lock().await.push(v);Json(json!({"candidates":[{"finishReason":"STOP","content":{"parts":[{"text":"{\"subject\":\"Hello\",\"body\":\"An introduction from supplied facts.\"}"}]}}],"usageMetadata":{"promptTokenCount":100,"candidatesTokenCount":30}}))}}));
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let base = format!("http://{}", listener.local_addr().unwrap());
    let task = tokio::spawn(async move {
        axum::serve(listener, app).await.unwrap();
    });
    (base, counts, task)
}
async fn setup(base: &str) -> (AppState, Client) {
    let db = store::connect("sqlite::memory:").await.unwrap();
    store::migrate(&db, 1000000).await.unwrap();
    store::migrate(&db, 1000000).await.unwrap();
    let config = Config {
        access: reachwork::access::AccessConfig::new("", true, "http://127.0.0.1:3000").unwrap(),
        treg_key: "treg-fixture".into(),
        treg_base: base.into(),
        gemini_key: "gemini-fixture".into(),
        gemini_model: "fixture-model".into(),
        gemini_base: base.into(),
        ..Config::defaults()
    };
    let s = AppState {
        db,
        config: Arc::new(config),
        client: reqwest::Client::new(),
        operation_lock: Arc::default(),
    };
    let c = Client {
        app: router(s.clone()),
    };
    (s, c)
}
async fn discover(c: &Client) -> (String, Value) {
    let r = c
        .ok(
            "POST",
            "/api/requirements",
            json!({"requirements":"B2B SaaS founders in the United States","desired_count":4}),
        )
        .await;
    let lid = r["id"].as_str().unwrap().to_string();
    let op=c.ok("POST",&format!("/api/lists/{lid}/research"),json!({"criteria":{"industry":"B2B SaaS","roles":"founders","geography":"United States"},"desired_count":4,"max_cost_micro":100000,"confirmed":true,"qualification":{"enabled":true}})).await;
    let result = c.wait(op["operation_id"].as_str().unwrap()).await;
    (lid, result)
}
fn action() -> Value {
    json!({"confirmed":true,"request_id":store::id(),"max_cost_micro":100000,"max_agent_tokens":20000})
}
fn brief() -> Value {
    json!({"product":"Research app","value_proposition":"Organize business research","tone":"Professional","cta":"Want to talk?","sender":"Test"})
}

#[tokio::test]
async fn decision_gate_manual_shortlist_cache_and_expiry_control_actual_paid_calls() {
    let (base, n, server) = fixture().await;
    let (s, c) = setup(&base).await;
    let (lid, op) = discover(&c).await;
    assert_eq!(op["state"], "completed");
    assert_eq!(n.email.load(Ordering::SeqCst), 0);
    let list = c.get(&format!("/api/lists/{lid}")).await;
    assert_eq!(list["leads"][0]["qualification"]["approved"], true);
    assert_eq!(list["leads"][1]["qualification"]["approved"], false);
    assert_eq!(list["leads"][2]["qualification"]["state"], "unknown");
    let payload = action();
    let op = c
        .ok("POST", &format!("/api/lists/{lid}/enrich"), payload.clone())
        .await;
    assert_eq!(
        c.wait(op["operation_id"].as_str().unwrap()).await["state"],
        "completed"
    );
    let replay = c
        .ok("POST", &format!("/api/lists/{lid}/enrich"), payload)
        .await;
    assert_eq!(op["operation_id"], replay["operation_id"]);
    assert_eq!(n.email.load(Ordering::SeqCst), 1);
    let list = c.get(&format!("/api/lists/{lid}")).await;
    assert_eq!(list["leads"][0]["email"], "qualified@example.com");
    assert_eq!(list["leads"][0]["verification"], "unknown");
    assert_eq!(list["leads"][1]["email"], "");
    let (second, _) = discover(&c).await;
    let op = c
        .ok("POST", &format!("/api/lists/{second}/enrich"), action())
        .await;
    c.wait(op["operation_id"].as_str().unwrap()).await;
    assert_eq!(n.email.load(Ordering::SeqCst), 1);
    assert_eq!(
        c.get(&format!("/api/lists/{second}")).await["leads"][0]["cache_hit"],
        true
    );
    sqlx::query("UPDATE lookup_cache SET expires_at=1")
        .execute(&s.db)
        .await
        .unwrap();
    let (third, _) = discover(&c).await;
    let op = c
        .ok("POST", &format!("/api/lists/{third}/enrich"), action())
        .await;
    c.wait(op["operation_id"].as_str().unwrap()).await;
    assert_eq!(n.email.load(Ordering::SeqCst), 2);
    assert_eq!(c.get("/api/settings").await["spent_micro"], 40000);
    server.abort();
}

#[tokio::test]
async fn decisions_failure_and_edited_identity_fail_closed() {
    let (base, n, server) = fixture().await;
    let (_, c) = setup(&base).await;
    n.fail.store(true, Ordering::SeqCst);
    let (lid, op) = discover(&c).await;
    assert_eq!(op["state"], "attention");
    assert!(
        c.get(&format!("/api/lists/{lid}")).await["leads"]
            .as_array()
            .unwrap()
            .iter()
            .all(|l| l["qualification"]["approved"] == false)
    );
    assert_eq!(
        c.call("POST", &format!("/api/lists/{lid}/enrich"), action())
            .await
            .0,
        StatusCode::BAD_REQUEST
    );
    assert_eq!(n.email.load(Ordering::SeqCst), 0);
    n.fail.store(false, Ordering::SeqCst);
    let (lid, _) = discover(&c).await;
    let mut lead = c.get(&format!("/api/lists/{lid}")).await["leads"][0].clone();
    lead["title"] = json!("Changed job title");
    c.ok(
        "PUT",
        &format!("/api/leads/{}", lead["id"].as_str().unwrap()),
        lead.clone(),
    )
    .await;
    assert_eq!(
        c.call("POST", &format!("/api/lists/{lid}/enrich"), action())
            .await
            .0,
        StatusCode::BAD_REQUEST
    );
    assert_eq!(n.email.load(Ordering::SeqCst), 0);
    server.abort();
}

#[tokio::test]
async fn agent_context_is_polled_once_and_only_reviewed_notes_reach_drafts() {
    let (base, n, server) = fixture().await;
    let (_, c) = setup(&base).await;
    let (lid, _) = discover(&c).await;
    let list = c.get(&format!("/api/lists/{lid}")).await;
    for l in list["leads"].as_array().unwrap().iter().skip(1) {
        let mut lead = l.clone();
        lead["selected"] = json!(false);
        c.ok(
            "PUT",
            &format!("/api/leads/{}", lead["id"].as_str().unwrap()),
            lead,
        )
        .await;
    }
    let selected = list["leads"][0]["id"].as_str().unwrap();
    let op = c
        .ok("POST", &format!("/api/lists/{lid}/context"), action())
        .await;
    assert_eq!(
        c.wait(op["operation_id"].as_str().unwrap()).await["state"],
        "completed"
    );
    assert_eq!(n.agent.load(Ordering::SeqCst), 1);
    let context = c.get(&format!("/api/leads/{selected}/context")).await;
    assert_eq!(context["approved"], false);
    assert!(
        !context["notes"]
            .as_str()
            .unwrap()
            .contains("PRIVATE_THOUGHT")
    );
    assert_eq!(context["sources"][0], "https://example.com/news");
    c.ok(
        "PUT",
        "/api/settings",
        json!({"budget_micro":1000000,"ai_provider":"gemini","brief":brief()}),
    )
    .await;
    let op = c
        .ok(
            "POST",
            "/api/drafts",
            json!({"list_id":lid,"brief":brief()}),
        )
        .await;
    c.wait(op["operation_id"].as_str().unwrap()).await;
    assert!(
        !n.prompts.lock().await[0]
            .to_string()
            .contains("supply workflow")
    );
    c.ok(
        "PUT",
        &format!("/api/leads/{selected}/context"),
        json!({"notes":context["notes"],"approved":true}),
    )
    .await;
    let d = c.get(&format!("/api/lists/{lid}")).await["drafts"][0]["id"]
        .as_str()
        .unwrap()
        .to_string();
    let op = c
        .ok(
            "POST",
            &format!("/api/drafts/{d}/regenerate"),
            json!({"request_id":store::id(),"brief":brief()}),
        )
        .await;
    c.wait(op["operation_id"].as_str().unwrap()).await;
    assert!(
        n.prompts.lock().await[1]
            .to_string()
            .contains("supply workflow")
    );
    server.abort();
}

#[test]
fn malformed_decisions_never_become_approval() {
    let mut p = Policy {
        enabled: true,
        ..Policy::default()
    };
    assert!(decisions::parse(&json!({}), 1, &p).is_err());
    let reports = decisions::parse(
        &json!({"answers":{"lead_0_match":{"type":"noul","noul":1.5,"confidence":1}}}),
        1,
        &p,
    )
    .unwrap();
    assert_eq!(reports[0]["approved"], false);
    p.min_match_probability = f64::NAN;
    assert!(p.validate().is_err());
}

#[test]
fn agent_targets_are_public_and_completed_model_output_only() {
    for target in [
        "http://127.0.0.1:3000",
        "http://169.254.169.254/latest/meta-data/",
        "http://10.0.0.1/",
        "http://localhost/",
        "https://metadata.google.internal/",
        "http://[::1]/",
        "file:///secret",
    ] {
        assert!(!reachwork::agent::public_website(target));
    }
    assert!(reachwork::agent::public_website("https://example.com/team"));
    assert!(reachwork::agent::extract_notes(&json!({"status":"incomplete","steps":[{"type":"model_output","content":[{"type":"text","text":"Unfinished claim"}]}]})).is_err());
}

#[tokio::test]
async fn canceling_a_queued_search_prevents_any_provider_request() {
    let (base, n, server) = fixture().await;
    let (s, c) = setup(&base).await;
    let guard = s.operation_lock.lock().await;
    let r = c
        .ok(
            "POST",
            "/api/requirements",
            json!({"requirements":"B2B software founders","desired_count":4}),
        )
        .await;
    let lid = r["id"].as_str().unwrap();
    let op = c
        .ok(
            "POST",
            &format!("/api/lists/{lid}/research"),
            json!({"criteria":{},"desired_count":4,"max_cost_micro":100000,"confirmed":true}),
        )
        .await;
    let id = op["operation_id"].as_str().unwrap();
    c.ok("POST", &format!("/api/operations/{id}/cancel"), json!({}))
        .await;
    drop(guard);
    let result = c.wait(id).await;
    assert_eq!(result["state"], "canceled");
    assert_eq!(result["reserved_micro"], 0);
    assert_eq!(n.people.load(Ordering::SeqCst), 0);
    server.abort();
}
#[tokio::test]
async fn uncertain_agent_submission_is_not_reposted_on_resume() {
    let (base, n, server) = fixture().await;
    let (_, c) = setup(&base).await;
    let (lid, _) = discover(&c).await;
    n.agent_missing_id.store(true, Ordering::SeqCst);
    let op = c
        .ok("POST", &format!("/api/lists/{lid}/context"), action())
        .await;
    let id = op["operation_id"].as_str().unwrap();
    assert_eq!(c.wait(id).await["state"], "attention");
    assert_eq!(n.agent.load(Ordering::SeqCst), 1);
    c.ok("POST", &format!("/api/operations/{id}/resume"), json!({}))
        .await;
    assert_eq!(c.wait(id).await["state"], "attention");
    assert_eq!(n.agent.load(Ordering::SeqCst), 1);
    server.abort();
}
