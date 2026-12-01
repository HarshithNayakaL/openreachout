use axum::{Json, Router, http::HeaderMap, routing::post};
use reachwork::{
    AppState, ai,
    domain::{self, Brief},
    providers::{AiChoice, Config, validate_base_url},
    store,
};
use serde_json::{Value, json};
use sqlx::Row;
use std::sync::{
    Arc,
    atomic::{AtomicUsize, Ordering},
};

#[tokio::test]
async fn native_and_compatible_http_adapters_cache_results_without_duplicate_requests() {
    let calls = Arc::new(AtomicUsize::new(0));
    let g = calls.clone();
    let c = calls.clone();
    let o = calls.clone();
    let text=json!({"subject":"A personal introduction","body":"Hello, an email based on supplied facts."}).to_string();
    let gt = text.clone();
    let ct = text.clone();
    let app=Router::new()
      .route("/models/fixture-model:generateContent",post(move|h:HeaderMap,Json(v):Json<Value>|{let g=g.clone();let text=gt.clone();async move{assert_eq!(h["x-goog-api-key"],"gemini-fixture");assert!(!h.contains_key("authorization"));assert_eq!(v["generationConfig"]["responseMimeType"],"application/json");assert_eq!(v["generationConfig"]["responseJsonSchema"]["required"],json!(["subject","body"]));g.fetch_add(1,Ordering::SeqCst);Json(json!({"candidates":[{"finishReason":"STOP","content":{"parts":[{"text":text}]}}],"usageMetadata":{"promptTokenCount":20,"candidatesTokenCount":10}}))}}))
      .route("/messages",post(move|h:HeaderMap,Json(v):Json<Value>|{let c=c.clone();let text=ct.clone();async move{assert_eq!(h["x-api-key"],"claude-fixture");assert_eq!(h["anthropic-version"],"2023-06-01");assert!(!h.contains_key("authorization"));assert_eq!(v["output_config"]["format"]["type"],"json_schema");c.fetch_add(1,Ordering::SeqCst);Json(json!({"stop_reason":"end_turn","content":[{"type":"text","text":text}],"usage":{"input_tokens":30,"output_tokens":15}}))}}))
      .route("/chat/completions",post(move|h:HeaderMap,Json(v):Json<Value>|{let o=o.clone();let text=text.clone();async move{assert_eq!(h["authorization"],"Bearer compatible-fixture");assert_eq!(v["response_format"]["json_schema"]["strict"],true);o.fetch_add(1,Ordering::SeqCst);Json(json!({"choices":[{"finish_reason":"stop","message":{"content":text}}],"usage":{"prompt_tokens":40,"completion_tokens":20}}))}}));
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let base = format!("http://{}", listener.local_addr().unwrap());
    let server = tokio::spawn(async move {
        axum::serve(listener, app).await.unwrap();
    });
    let db = store::connect("sqlite::memory:").await.unwrap();
    store::migrate(&db, 1000000).await.unwrap();
    store::migrate(&db, 1000000).await.unwrap();
    sqlx::query("INSERT INTO lead_lists(id,name,requirements,criteria,desired_count,mode,created_at) VALUES('list','Test','Fixture','{}',1,'live',0)").execute(&db).await.unwrap();
    let config = Config {
        gemini_key: "gemini-fixture".into(),
        gemini_model: "fixture-model".into(),
        gemini_base: base.clone(),
        claude_key: "claude-fixture".into(),
        claude_model: "fixture-model".into(),
        claude_base: base.clone(),
        compatible_key: "compatible-fixture".into(),
        compatible_model: "fixture-model".into(),
        compatible_base: base,
        ..Config::defaults()
    };
    let s = AppState {
        db,
        config: Arc::new(config),
        client: reqwest::Client::new(),
        operation_lock: Arc::default(),
    };
    let lead = domain::demo_leads(1).remove(0);
    let brief = Brief {
        product: "Test product".into(),
        value_proposition: "A supplied benefit".into(),
        tone: "Professional".into(),
        cta: "Want to talk?".into(),
        sender: "Test".into(),
    };
    for provider in ["gemini", "claude", "compatible"] {
        sqlx::query("INSERT INTO operations(id,kind,list_id,fingerprint,payload,mode,state,created_at,updated_at) VALUES($1,'drafts','list',$1,'{}','live','running',0,0)").bind(provider).execute(&s.db).await.unwrap();
        let choice = AiChoice {
            provider: provider.into(),
            model: "fixture-model".into(),
        };
        let first = ai::draft(&s, provider, &lead, &brief, "draft-0", &choice)
            .await
            .unwrap();
        let cached = ai::draft(&s, provider, &lead, &brief, "draft-0", &choice)
            .await
            .unwrap();
        assert_eq!(first.body, cached.body);
        let row =
            sqlx::query("SELECT provider,input_tokens FROM provider_calls WHERE operation_id=$1")
                .bind(provider)
                .fetch_one(&s.db)
                .await
                .unwrap();
        assert_eq!(row.get::<String, _>("provider"), provider);
        assert!(row.get::<i64, _>("input_tokens") > 0);
    }
    assert_eq!(calls.load(Ordering::SeqCst), 3);
    server.abort();
}

#[test]
fn refusals_incomplete_and_invalid_structures_are_rejected() {
    for (provider, v) in [
        (
            "gemini",
            json!({"candidates":[{"finishReason":"MAX_TOKENS"}]}),
        ),
        ("claude", json!({"stop_reason":"refusal"})),
        (
            "compatible",
            json!({"choices":[{"finish_reason":"length"}]}),
        ),
        (
            "compatible",
            json!({"choices":[{"finish_reason":"stop","message":{"refusal":"No"}}]}),
        ),
        (
            "gemini",
            json!({"candidates":[{"finishReason":"STOP","content":{"parts":[{"text":"not JSON"}]}}]}),
        ),
    ] {
        assert!(ai::parse(provider, &v).is_err());
    }
}

#[test]
fn compatible_endpoint_and_configuration_boundaries() {
    for url in [
        "https://api.example/v1",
        "http://127.0.0.1:11434/v1",
        "http://[::1]:11434/v1",
    ] {
        assert!(validate_base_url(url).is_ok());
    }
    for url in [
        "http://remote.example/v1",
        "https://key:secret@api.example/v1",
        "https://api.example/v1?key=secret",
        "file:///etc/passwd",
    ] {
        assert!(validate_base_url(url).is_err());
    }
    let cfg = Config {
        compatible_base: "http://127.0.0.1:11434/v1".into(),
        compatible_model: "local-model".into(),
        ..Config::defaults()
    };
    assert!(cfg.configured("compatible"));
    assert!(!cfg.configured("gemini"));
    assert!(!cfg.configured("claude"));
    assert!(cfg.choice("arbitrary").is_err());
}
