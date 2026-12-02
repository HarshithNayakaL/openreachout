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
