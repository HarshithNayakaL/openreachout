use axum::{
    Json, Router,
    body::Body,
    http::{HeaderMap, Request, StatusCode},
    routing::post,
};
use http_body_util::BodyExt;
use reachwork::{
    AppState, domain,
    providers::{Config, parse_openai},
    router, store,
};
use serde_json::{Value, json};
use std::sync::{
    Arc,
    atomic::{AtomicUsize, Ordering},
};
use tower::ServiceExt;

struct Client {
    app: Router,
}
impl Client {
    async fn request(&self, method: &str, path: &str, payload: Value) -> (StatusCode, Value) {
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
                        Body::from(payload.to_string())
                    })
                    .unwrap(),
            )
            .await
            .unwrap();
        let status = r.status();
        let bytes = r.into_body().collect().await.unwrap().to_bytes();
        (
            status,
            serde_json::from_slice(&bytes)
                .unwrap_or_else(|_| json!({"csv":String::from_utf8_lossy(&bytes)})),
        )
    }
    async fn get(&self, path: &str) -> Value {
        let (s, v) = self.request("GET", path, Value::Null).await;
        assert_eq!(s, StatusCode::OK, "{v}");
        v
    }
    async fn send(&self, method: &str, path: &str, payload: Value) -> Value {
        let (s, v) = self.request(method, path, payload).await;
        assert_eq!(s, StatusCode::OK, "{v}");
        v
    }
    async fn post(&self, path: &str, payload: Value) -> Value {
        self.send("POST", path, payload).await
    }
    async fn wait(&self, op: &str) -> Value {
        for _ in 0..500 {
            let v = self.get(&format!("/api/operations/{op}")).await;
            if ["completed", "attention"].contains(&v["state"].as_str().unwrap()) {
                return v;
            }
            tokio::time::sleep(std::time::Duration::from_millis(10)).await;
        }
        panic!("operation did not finish");
    }
}
async fn setup(base: Option<String>) -> (AppState, Client) {
    let db = store::connect("sqlite::memory:").await.unwrap();
    store::migrate(&db, 1_000_000).await.unwrap();
    let config = Config {
        access: reachwork::access::AccessConfig::new("", true, "http://127.0.0.1:3000").unwrap(),
        treg_key: if base.is_some() { "fixture-token" } else { "" }.into(),
        treg_org: String::new(),
        openai_key: if base.is_some() {
            "fixture-openai-key"
        } else {
            ""
        }
        .into(),
        model: "fixture-model".into(),
        origin: "http://127.0.0.1:3000".into(),
        default_budget_micro: 1_000_000,
        treg_base: base.clone().unwrap_or_else(|| "https://treg.to".into()),
        openai_base: base.unwrap_or_else(|| "https://api.openai.com/v1".into()),
        ..Config::defaults()
    };
    let state = AppState {
        db,
        config: Arc::new(config),
        client: reqwest::Client::new(),
        operation_lock: Arc::default(),
    };
    let client = Client {
        app: router(state.clone()),
    };
    (state, client)
}
async fn requirements(c: &Client, count: i64) -> String {
    c.post("/api/requirements",json!({"requirements":"B2B SaaS founders in the United States","desired_count":count,"request_id":store::id()})).await["id"].as_str().unwrap().into()
}
async fn research(c: &Client, lid: &str, count: i64, cap: i64) -> Value {
    c.post(&format!("/api/lists/{lid}/research"),json!({"criteria":{"industry":"B2B SaaS","geography":"United States","roles":"founders","company_type":"startups","additional":"Find B2B SaaS founders in the United States"},"desired_count":count,"max_cost_micro":cap,"confirmed":true})).await
}
fn brief() -> Value {
    json!({"product":"Research workspace","value_proposition":"Organize lead evidence and email drafts in one place.","tone":"Professional","cta":"Would a 15-minute conversation be useful?","sender":"Test Sender"})
}

#[tokio::test]
async fn complete_demo_flow_persists_edits_exports_and_never_sends() {
    let (_, c) = setup(None).await;
    c.post("/api/mode", json!({"mode":"demo"})).await;
    let lid = requirements(&c, 10).await;
    let r = research(&c, &lid, 10, 250000).await;
    assert_eq!(
        c.wait(r["operation_id"].as_str().unwrap()).await["state"],
        "completed"
    );
    let mut list = c.get(&format!("/api/lists/{lid}")).await;
    assert_eq!(list["leads"].as_array().unwrap().len(), 6);
    assert!(
        list["list"]["warning"]
            .as_str()
            .unwrap()
            .contains("6 of 10")
    );
    let mut lead = list["leads"][0].clone();
    lead["name"] = json!("=SUM(1,2)");
    c.send(
        "PUT",
        &format!("/api/leads/{}", lead["id"].as_str().unwrap()),
        lead,
    )
    .await;
    c.send(
        "PUT",
        &format!("/api/lists/{lid}"),
        json!({"saved":true,"name":"My actual saved list"}),
    )
    .await;
    let op = c
        .post("/api/drafts", json!({"list_id":lid,"brief":brief()}))
        .await;
    c.wait(op["operation_id"].as_str().unwrap()).await;
    list = c.get(&format!("/api/lists/{lid}")).await;
    assert_eq!(list["drafts"].as_array().unwrap().len(), 6);
    let d = &list["drafts"][0];
    let did = d["id"].as_str().unwrap();
    c.send("PUT",&format!("/api/drafts/{did}"),json!({"subject":"Café & growth? + 20%","body":"Hello,\nThis is an edited email draft.","version":1})).await;
    let links = c.get(&format!("/api/drafts/{did}/compose")).await;
    assert_eq!(links["copy_fallback"], true);
    let after = c.get(&format!("/api/lists/{lid}")).await;
    let edited = after["drafts"]
        .as_array()
        .unwrap()
        .iter()
        .find(|x| x["id"] == did)
        .unwrap();
    assert_eq!(edited["state"], "draft");
    assert_eq!(edited["version"], 2);
    let (status, _) = c
        .request(
            "PUT",
            &format!("/api/drafts/{did}"),
            json!({"subject":"Stale","body":"An old tab","version":1}),
        )
        .await;
    assert_eq!(status, StatusCode::CONFLICT);
    let csv = c.get(&format!("/api/lists/{lid}/export")).await;
    assert!(csv["csv"].as_str().unwrap().contains("'=SUM(1,2)"));
    assert!(csv["csv"].as_str().unwrap().contains("edited email draft"));
    assert_eq!(c.get("/api/settings").await["saved_lists"], 1);
    c.post("/api/mode", json!({"mode":"live"})).await;
    assert_eq!(
        c.get(&format!("/api/lists/{lid}")).await["list"]["mode"],
        "demo"
    );
}

#[tokio::test]
async fn live_without_keys_fails_honestly_and_confirmation_is_required() {
    let (_, c) = setup(None).await;
    assert_eq!(c.get("/api/settings").await["mode"], "live");
    let lid = requirements(&c, 5).await;
    let (status, error) = c
        .request(
            "POST",
            &format!("/api/lists/{lid}/research"),
            json!({"criteria":{},"desired_count":5,"max_cost_micro":100000,"confirmed":true}),
        )
        .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert!(error["error"].as_str().unwrap().contains("not configured"));
    assert!(
        c.get(&format!("/api/lists/{lid}")).await["leads"]
            .as_array()
            .unwrap()
            .is_empty()
    );
    let (status, _) = c
        .request(
            "POST",
            &format!("/api/lists/{lid}/research"),
            json!({"criteria":{},"desired_count":5,"max_cost_micro":100000,"confirmed":false}),
        )
        .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
}

async fn fixture_server() -> (
    String,
    Arc<AtomicUsize>,
    Arc<AtomicUsize>,
    tokio::task::JoinHandle<()>,
) {
    let treg = Arc::new(AtomicUsize::new(0));
    let ai = Arc::new(AtomicUsize::new(0));
    let t = treg.clone();
    let a = ai.clone();
    let app=Router::new().route("/call/treg.people.search",post(move|headers:HeaderMap,Json(v):Json<Value>|{let t=t.clone();async move{assert_eq!(headers["X-Treg-Token"],"fixture-token");assert!(headers["Idempotency-Key"].to_str().unwrap().starts_with("rw-"));assert_eq!(headers["X-Treg-Route-Strict-Filters"],"1");assert_eq!(v["location"],"United States");assert!(headers.contains_key("X-Treg-Route-Max-Cost"));t.fetch_add(1,Ordering::SeqCst);([( "X-Treg-Cost-Micro","12000"),("X-Treg-Call-Id","fixture-call")],Json(json!({"output":{"people":[{"name":"Fixture Person","title":"Founder","company":"Fixture Co","company_domain":"fixture.example","email":"fixture@fixture.example","summary":"Provider supplied founder evidence","sources":["https://fixture.example/team"],"email_status":"unknown"}]},"_treg":{"served_by":"fixture-provider"}})))}}))
 .route("/responses",post(move|headers:HeaderMap,Json(v):Json<Value>|{let a=a.clone();async move{assert_eq!(headers["authorization"],"Bearer fixture-openai-key");assert_eq!(v["store"],false);assert_eq!(v["text"]["format"]["strict"],true);a.fetch_add(1,Ordering::SeqCst);Json(json!({"status":"completed","output":[{"type":"message","content":[{"type":"output_text","text":json!({"subject":"Hello Fixture Person","body":"Hi Fixture Person,\nAn introduction using only supplied facts."}).to_string()}]}],"usage":{"input_tokens":123,"output_tokens":45}}))}}));
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    let task = tokio::spawn(async move {
        axum::serve(listener, app).await.unwrap();
    });
    (format!("http://{addr}"), treg, ai, task)
}
#[tokio::test]
async fn actual_http_adapters_with_fixtures_and_duplicate_request_protection() {
    let (base, treg, ai, task) = fixture_server().await;
    let (_, c) = setup(Some(base)).await;
    let lid = requirements(&c, 10).await;
    let a = research(&c, &lid, 10, 250000).await;
    let b = research(&c, &lid, 10, 250000).await;
    assert_eq!(a["operation_id"], b["operation_id"]);
    assert_eq!(
        c.wait(a["operation_id"].as_str().unwrap()).await["state"],
        "completed"
    );
    assert_eq!(treg.load(Ordering::SeqCst), 1);
    let list = c.get(&format!("/api/lists/{lid}")).await;
    assert_eq!(list["leads"].as_array().unwrap().len(), 1);
    assert_eq!(list["leads"][0]["verification"], "unknown");
    assert_eq!(list["leads"][0]["mode"], "live");
    assert_eq!(c.get("/api/settings").await["spent_micro"], 12000);
    let a = c
        .post("/api/drafts", json!({"list_id":lid,"brief":brief()}))
        .await;
    let b = c
        .post("/api/drafts", json!({"list_id":lid,"brief":brief()}))
        .await;
    assert_eq!(a["operation_id"], b["operation_id"]);
    assert_eq!(
        c.wait(a["operation_id"].as_str().unwrap()).await["state"],
        "completed"
    );
    assert_eq!(ai.load(Ordering::SeqCst), 1);
    assert_eq!(c.get("/api/settings").await["input_tokens"], 123);
    task.abort();
}

#[tokio::test]
async fn budget_exhaustion_prevents_provider_call() {
    let (base, treg, _, task) = fixture_server().await;
    let (_, c) = setup(Some(base)).await;
    c.send(
        "PUT",
        "/api/settings",
        json!({"budget_micro":10000,"brief":brief()}),
    )
    .await;
    let lid = requirements(&c, 5).await;
    let (status, error) = c
        .request(
            "POST",
            &format!("/api/lists/{lid}/research"),
            json!({"criteria":{},"desired_count":5,"max_cost_micro":20000,"confirmed":true}),
        )
        .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert!(error["error"].as_str().unwrap().contains("budget"));
    assert_eq!(treg.load(Ordering::SeqCst), 0);
    task.abort();
}

#[tokio::test]
async fn denied_origins_and_keys_not_returned() {
    let (_, c) = setup(Some("http://127.0.0.1:1".into())).await;
    let settings = c.get("/api/settings").await;
    assert!(!settings.to_string().contains("fixture-token"));
    assert!(!settings.to_string().contains("fixture-openai-key"));
    let req = Request::builder()
        .method("POST")
        .uri("/api/mode")
        .header("content-type", "application/json")
        .header("origin", "https://evil.example")
        .header("x-reachwork-request", "1")
        .body(Body::from("{\"mode\":\"demo\"}"))
        .unwrap();
    assert_eq!(
        c.app.oneshot(req).await.unwrap().status(),
        StatusCode::FORBIDDEN
    );
}

#[test]
fn csv_and_provider_verification_are_conservative() {
    for text in ["=SUM(1)", " +CMD()", "-2", "@command", "\tpayload"] {
        assert!(domain::formula_safe(text).starts_with('\''));
    }
    let people=domain::normalize_people(&json!({"output":{"people":[{"name":"Alex","company":"X","email":"a@x.example","confidence":0.99},{"name":"Alex","company":"X","email":"a@x.example"},{"name":"Known","email":"b@x.example","email_status":"verified"}]}}),10).unwrap();
    assert_eq!(people.len(), 2);
    assert_eq!(people[0].verification, "unknown");
    assert_eq!(people[1].verification, "provider-reported verified");
    assert!(domain::safe_url("javascript:alert(1)").is_empty());
}
#[test]
fn compose_encoding_long_links_and_missing_email() {
    let subject = "Café & question? + 25%";
    let body = "Hello + &\nSecond line";
    let links = domain::compose_links("alex+team@company.example", subject, body);
    let gmail = url::Url::parse(links["gmail"].as_str().unwrap()).unwrap();
    let params = gmail
        .query_pairs()
        .collect::<std::collections::HashMap<_, _>>();
    assert_eq!(params["su"], subject);
    assert_eq!(params["body"], body);
    assert_eq!(params["to"], "alex+team@company.example");
    assert!(links["mailto"].as_str().unwrap().contains("%0D%0A"));
    let long = domain::compose_links("a@b.example", "Subject", &"Long body".repeat(1000));
    assert!(long["gmail"].is_null());
    assert!(domain::compose_links("", "subject", "body")["gmail"].is_null());
}
#[test]
fn structured_output_rejects_refusal_incomplete_and_bad_headers() {
    assert!(parse_openai(&json!({"status":"incomplete"})).is_err());
    assert!(
        parse_openai(&json!({"status":"completed","output":[{"content":[{"type":"refusal"}]}]}))
            .is_err()
    );
    let response = json!({"status":"completed","output":[{"content":[{"type":"output_text","text":"{\"subject\":\"bad\\r\\nBcc: injected\",\"body\":\"test\"}"}]}]});
    assert!(parse_openai(&response).is_err());
}

#[tokio::test]
async fn pending_provider_outcome_holds_budget_and_refresh_never_repeats_call() {
    let count = Arc::new(AtomicUsize::new(0));
    let calls = count.clone();
    let app = Router::new().route(
        "/call/treg.people.search",
        post(move || {
            let calls = calls.clone();
            async move {
                calls.fetch_add(1, Ordering::SeqCst);
                (
                    StatusCode::ACCEPTED,
                    Json(json!({"_treg":{"outcome":"pending","reserved_micro":250000}})),
                )
            }
        }),
    );
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    let task = tokio::spawn(async move {
        axum::serve(listener, app).await.unwrap();
    });
    let (_, c) = setup(Some(format!("http://{addr}"))).await;
    let lid = requirements(&c, 5).await;
    let request = research(&c, &lid, 5, 250000).await;
    let op = c.wait(request["operation_id"].as_str().unwrap()).await;
    assert_eq!(op["state"], "attention");
    assert_eq!(op["reserved_micro"], 250000);
    let repeated = research(&c, &lid, 5, 250000).await;
    assert_eq!(request["operation_id"], repeated["operation_id"]);
    assert_eq!(count.load(Ordering::SeqCst), 1);
    assert!(
        c.get(&format!("/api/lists/{lid}")).await["leads"]
            .as_array()
            .unwrap()
            .is_empty()
    );
    task.abort();
}

#[tokio::test]
async fn individual_regeneration_is_idempotent_and_removed_leads_leave_exports() {
    let (_, c) = setup(None).await;
    c.post("/api/mode", json!({"mode":"demo"})).await;
    let lid = requirements(&c, 2).await;
    let r = research(&c, &lid, 2, 250000).await;
    c.wait(r["operation_id"].as_str().unwrap()).await;
    let r = c
        .post("/api/drafts", json!({"list_id":lid,"brief":brief()}))
        .await;
    c.wait(r["operation_id"].as_str().unwrap()).await;
    let list = c.get(&format!("/api/lists/{lid}")).await;
    let draft = &list["drafts"][0];
    let did = draft["id"].as_str().unwrap();
    let payload = json!({"request_id":store::id(),"brief":brief()});
    let r = c
        .post(&format!("/api/drafts/{did}/regenerate"), payload.clone())
        .await;
    c.wait(r["operation_id"].as_str().unwrap()).await;
    let second = c
        .post(&format!("/api/drafts/{did}/regenerate"), payload)
        .await;
    assert_eq!(r["operation_id"], second["operation_id"]);
    let list = c.get(&format!("/api/lists/{lid}")).await;
    assert_eq!(
        list["drafts"]
            .as_array()
            .unwrap()
            .iter()
            .find(|x| x["id"] == did)
            .unwrap()["version"],
        2
    );
    let lead = &list["leads"][0];
    let name = lead["name"].as_str().unwrap();
    c.send(
        "DELETE",
        &format!("/api/leads/{}", lead["id"].as_str().unwrap()),
        json!({}),
    )
    .await;
    assert_eq!(
        c.get(&format!("/api/lists/{lid}")).await["leads"]
            .as_array()
            .unwrap()
            .len(),
        1
    );
    assert!(
        !c.get(&format!("/api/lists/{lid}/export")).await["csv"]
            .as_str()
            .unwrap()
            .contains(name)
    );
}
