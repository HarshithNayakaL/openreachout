//! JavaScript bindings for the Cloudflare Worker. Values cross the boundary as plain JS objects.
use crate::{Brief, Criteria, Lead};
use serde::Serialize;
use serde_json::Value;
use wasm_bindgen::prelude::*;

fn to_js<T: Serialize>(value: &T) -> Result<JsValue, JsError> {
    value
        .serialize(&serde_wasm_bindgen::Serializer::json_compatible())
        .map_err(|error| JsError::new(&error.to_string()))
}
fn from_js<T: serde::de::DeserializeOwned>(value: JsValue) -> Result<T, JsError> {
    serde_wasm_bindgen::from_value(value).map_err(|error| JsError::new(&error.to_string()))
}

#[wasm_bindgen(js_name = interpret)]
pub fn interpret(text: &str) -> Result<JsValue, JsError> {
    to_js(&crate::interpret(text))
}

#[wasm_bindgen(js_name = listName)]
pub fn list_name(criteria: JsValue, raw: &str) -> Result<String, JsError> {
    let criteria: Criteria = from_js(criteria)?;
    Ok(crate::list_name(&criteria, raw))
}

#[wasm_bindgen(js_name = textValid)]
pub fn text_valid(text: &str, max: usize) -> bool {
    crate::text_valid(text, max)
}

#[wasm_bindgen(js_name = validEmail)]
pub fn valid_email(value: &str) -> bool {
    crate::valid_email(value)
}

#[wasm_bindgen(js_name = safeUrl)]
pub fn safe_url(raw: &str) -> String {
    crate::safe_url(raw)
}

#[wasm_bindgen(js_name = formulaSafe)]
pub fn formula_safe(text: &str) -> String {
    crate::formula_safe(text)
}

#[wasm_bindgen(js_name = verification)]
pub fn verification(status: &str, verified: bool) -> String {
    crate::verification(status, verified)
}

/// Returns null when the brief is valid, otherwise the user-facing error message.
#[wasm_bindgen(js_name = validateBrief)]
pub fn validate_brief(brief: JsValue) -> Result<Option<String>, JsError> {
    let brief: Brief = from_js(brief)?;
    Ok(brief.validate().err())
}

#[wasm_bindgen(js_name = normalizePeople)]
pub fn normalize_people(value: JsValue, limit: usize) -> Result<JsValue, JsError> {
    let value: Value = from_js(value)?;
    let leads = crate::normalize_people(&value, limit).map_err(|error| JsError::new(&error))?;
    to_js(&leads)
}

#[wasm_bindgen(js_name = demoLeads)]
pub fn demo_leads(limit: usize) -> Result<JsValue, JsError> {
    to_js(&crate::demo_leads(limit))
}

#[wasm_bindgen(js_name = demoDraft)]
pub fn demo_draft(lead: JsValue, brief: JsValue) -> Result<JsValue, JsError> {
    let lead: Lead = from_js(lead)?;
    let brief: Brief = from_js(brief)?;
    to_js(&crate::demo_draft(&lead, &brief))
}

#[wasm_bindgen(js_name = composeLinks)]
pub fn compose_links(email: &str, subject: &str, body: &str) -> Result<JsValue, JsError> {
    to_js(&crate::compose_links(email, subject, body))
}

#[wasm_bindgen(js_name = peopleSearchBody)]
pub fn people_search_body(criteria: JsValue, desired_count: usize) -> Result<JsValue, JsError> {
    let criteria: Criteria = from_js(criteria)?;
    to_js(&crate::people_search_body(&criteria, desired_count))
}

#[wasm_bindgen(js_name = emailFindBody)]
pub fn email_find_body(full_name: &str, domain: &str) -> Result<JsValue, JsError> {
    to_js(&crate::email_find_body(full_name, domain))
}

// ---------- provider rules ----------
use crate::rules;

/// Returns null when the qualification policy is valid, otherwise the message.
#[wasm_bindgen(js_name = validatePolicy)]
pub fn validate_policy(policy: JsValue) -> Result<Option<String>, JsError> {
    let policy: rules::Policy = from_js(policy)?;
    Ok(policy.validate().err())
}

#[wasm_bindgen(js_name = defaultPolicy)]
pub fn default_policy() -> Result<JsValue, JsError> {
    to_js(&rules::Policy::default())
}

#[wasm_bindgen(js_name = decisionsRequest)]
pub fn decisions_request(criteria: JsValue, leads: JsValue) -> Result<JsValue, JsError> {
    let criteria: Criteria = from_js(criteria)?;
    let leads: Vec<Lead> = from_js(leads)?;
    to_js(&rules::decisions_request(&criteria, &leads))
}

#[wasm_bindgen(js_name = decisionsParse)]
pub fn decisions_parse(
    value: JsValue,
    count: usize,
    policy: JsValue,
    evaluated_at: f64,
) -> Result<JsValue, JsError> {
    let value: Value = from_js(value)?;
    let policy: rules::Policy = from_js(policy)?;
    let reports = rules::decisions_parse(&value, count, &policy, evaluated_at as i64)
        .map_err(|error| JsError::new(&error))?;
    to_js(&reports)
}

#[wasm_bindgen(js_name = aiLabel)]
pub fn ai_label(provider: &str) -> String {
    rules::ai_label(provider).into()
}

#[wasm_bindgen(js_name = aiError)]
pub fn ai_error(provider: &str, status: u16) -> String {
    rules::ai_error(provider, status)
}

#[wasm_bindgen(js_name = tregError)]
pub fn treg_error(status: u16) -> String {
    rules::treg_error(status).into()
}

/// Returns `{ path, body }` for a structured draft request.
#[wasm_bindgen(js_name = draftRequest)]
pub fn draft_request(
    provider: &str,
    model: &str,
    lead: JsValue,
    brief: JsValue,
) -> Result<JsValue, JsError> {
    let lead: Lead = from_js(lead)?;
    let brief: Brief = from_js(brief)?;
    let input = rules::draft_input(&lead, &brief);
    let (path, body) =
        rules::draft_request(provider, model, &input).map_err(|error| JsError::new(&error))?;
    to_js(&serde_json::json!({"path": path, "body": body}))
}

#[wasm_bindgen(js_name = parseDraft)]
pub fn parse_draft(provider: &str, value: JsValue) -> Result<JsValue, JsError> {
    let value: Value = from_js(value)?;
    let draft = rules::parse_draft(provider, &value).map_err(|error| JsError::new(&error))?;
    to_js(&draft)
}

/// Returns `[inputTokens, outputTokens]`.
#[wasm_bindgen(js_name = aiUsage)]
pub fn ai_usage(provider: &str, value: JsValue) -> Result<Vec<f64>, JsError> {
    let value: Value = from_js(value)?;
    let (input, output) = rules::ai_usage(provider, &value);
    Ok(vec![input as f64, output as f64])
}

#[wasm_bindgen(js_name = leadFromJson)]
pub fn lead_from_json(value: JsValue) -> Result<JsValue, JsError> {
    let value: Value = from_js(value)?;
    to_js(&rules::lead_from_json(&value))
}

#[wasm_bindgen(js_name = lookupCacheKey)]
pub fn lookup_cache_key(lead: JsValue, domain: &str) -> Result<String, JsError> {
    let lead: Lead = from_js(lead)?;
    Ok(rules::lookup_cache_key(&lead, domain))
}

#[wasm_bindgen(js_name = websiteDomain)]
pub fn website_domain(website: &str) -> Option<String> {
    rules::website_domain(website)
}

#[wasm_bindgen(js_name = publicWebsite)]
pub fn public_website(raw: &str) -> bool {
    rules::public_website(raw)
}

#[wasm_bindgen(js_name = validInteractionId)]
pub fn valid_interaction_id(id: &str) -> bool {
    rules::valid_interaction_id(id)
}

#[wasm_bindgen(js_name = agentRequest)]
pub fn agent_request(lead: JsValue, max_tokens: f64) -> Result<JsValue, JsError> {
    let lead: Lead = from_js(lead)?;
    to_js(&rules::agent_request(&lead, max_tokens as i64))
}

/// Returns `{ notes, sources }`.
#[wasm_bindgen(js_name = extractNotes)]
pub fn extract_notes(value: JsValue) -> Result<JsValue, JsError> {
    let value: Value = from_js(value)?;
    let (notes, sources) = rules::extract_notes(&value).map_err(|error| JsError::new(&error))?;
    to_js(&serde_json::json!({"notes": notes, "sources": sources}))
}
