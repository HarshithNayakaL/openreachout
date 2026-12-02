use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::collections::HashSet;

#[derive(Clone, Debug, Deserialize, Serialize, Default)]
pub struct Criteria {
    #[serde(default)]
    pub industry: String,
    #[serde(default)]
    pub geography: String,
    #[serde(default)]
    pub company_type: String,
    #[serde(default)]
    pub roles: String,
    #[serde(default)]
    pub additional: String,
}
pub fn interpret(text: &str) -> Criteria {
    let lower = text.to_lowercase();
    let find = |words: &[&str]| {
        words
            .iter()
            .filter(|w| lower.contains(&w.to_lowercase()))
            .copied()
            .collect::<Vec<_>>()
            .join(", ")
    };
    Criteria {
        industry: find(&[
            "B2B SaaS",
            "ecommerce",
            "healthcare",
            "fintech",
            "manufacturing",
            "real estate",
            "software",
            "marketing agencies",
        ]),
        geography: find(&[
            "United States",
            "United Kingdom",
            "India",
            "Canada",
            "Australia",
            "Singapore",
            "Germany",
            "London",
            "New York",
            "Bengaluru",
            "San Francisco",
        ]),
        company_type: find(&[
            "startups",
            "small businesses",
            "agencies",
            "enterprise",
            "bootstrapped",
            "Series A",
            "Series B",
        ]),
        roles: find(&[
            "founders",
            "co-founders",
            "CEO",
            "CTO",
            "Head of Sales",
            "VP of Sales",
            "Head of Marketing",
            "operations managers",
            "owners",
        ]),
        additional: text.into(),
    }
}
pub fn text_valid(s: &str, max: usize) -> bool {
    s.len() <= max && !s.contains('\0')
}
pub fn safe_url(raw: &str) -> String {
    let raw = raw.trim();
    if raw.is_empty() {
        return String::new();
    }
    let value = if raw.contains("://") {
        raw.to_string()
    } else {
        format!("https://{raw}")
    };
    url::Url::parse(&value)
        .ok()
        .filter(|u| {
            matches!(u.scheme(), "https" | "http")
                && u.host_str().is_some()
                && u.username().is_empty()
                && u.password().is_none()
        })
        .map(|u| u.to_string())
        .unwrap_or_default()
}
pub fn valid_email(value: &str) -> bool {
    if value.is_empty() {
        return true;
    }
    if value.len() > 254 || value.chars().any(|c| c.is_control() || c.is_whitespace()) {
        return false;
    }
    let Some((local, domain)) = value.rsplit_once('@') else {
        return false;
    };
    !local.is_empty()
        && local
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b".!#$%&'*+-/=?^_`{|}~".contains(&b))
        && domain.contains('.')
        && !domain.starts_with('.')
        && !domain.ends_with('.')
}
pub fn formula_safe(s: &str) -> String {
    if s.trim_start().starts_with(['=', '+', '-', '@']) || s.starts_with(['\t', '\r', '\n']) {
        format!("'{s}")
    } else {
        s.into()
    }
}

pub fn list_name(criteria: &Criteria, raw: &str) -> String {
    if !criteria.roles.is_empty() {
        let role = criteria
            .roles
            .split(',')
            .next()
            .unwrap_or(&criteria.roles)
            .trim();
        let mut name = role
            .chars()
            .next()
            .map(|c| c.to_uppercase().to_string() + &role[c.len_utf8()..])
            .unwrap_or_else(|| "Lead research".into());
        if !criteria.industry.is_empty() {
            name.push_str(" · ");
            name.push_str(
                criteria
                    .industry
                    .split(',')
                    .next()
                    .unwrap_or(&criteria.industry),
            );
        }
        if !criteria.geography.is_empty() {
            name.push_str(" · ");
            name.push_str(&criteria.geography);
        }
        return name.chars().take(100).collect();
    }
    let mut name = String::new();
    for word in raw.split_whitespace() {
        if name.len() + word.len() > 65 {
            break;
        }
        if !name.is_empty() {
            name.push(' ');
        }
        name.push_str(word);
    }
    if name.is_empty() {
        "Lead research".into()
    } else {
        name
    }
}

#[derive(Clone, Debug, Serialize, Deserialize, Default)]
pub struct Lead {
    pub name: String,
    pub title: String,
    pub company: String,
    pub website: String,
    pub email: String,
    pub reason: String,
    pub sources: Vec<String>,
    pub verification: String,
    pub provider: String,
    #[serde(default)]
    pub qualification: Value,
    #[serde(default)]
    pub enrichment_status: String,
    #[serde(default)]
    pub cache_hit: bool,
}
pub fn string_at(v: &Value, keys: &[&str]) -> String {
    keys.iter()
        .find_map(|k| v.get(*k).and_then(Value::as_str).filter(|x| !x.is_empty()))
        .unwrap_or("")
        .chars()
        .take(5000)
        .collect()
}
pub fn verification(status: &str, verified: bool) -> String {
    match status.to_ascii_lowercase().as_str() {
        "verified" | "valid" | "deliverable" => "provider-reported verified",
        "invalid" | "undeliverable" => "invalid",
        "catch_all" | "catch-all" | "accept_all" | "risky" => "risky",
        _ => {
            if verified {
                "provider-reported verified"
            } else {
                "unknown"
            }
        }
    }
    .into()
}
pub fn normalize_people(value: &Value, limit: usize) -> Result<Vec<Lead>, String> {
    let rows = value
        .pointer("/output/people")
        .and_then(Value::as_array)
        .ok_or("Treg returned an unexpected people-search response. No contacts were invented.")?;
    let provider = value
        .pointer("/_treg/served_by")
        .and_then(Value::as_str)
        .unwrap_or("Treg");
    let mut seen = HashSet::new();
    let mut results = Vec::new();
    for row in rows {
        let mut name = string_at(row, &["full_name", "name"]);
        if name.is_empty() {
            name = format!(
                "{} {}",
                string_at(row, &["first_name"]),
                string_at(row, &["last_name"])
            )
            .trim()
            .into();
        }
        if name.is_empty() {
            continue;
        }
        let company = if row["company"].is_object() {
            string_at(&row["company"], &["name"])
        } else {
            string_at(row, &["company_name", "company", "organization_name"])
        };
        let website = safe_url(&if row["company"].is_object() {
            string_at(&row["company"], &["website", "domain"])
        } else {
            string_at(
                row,
                &["company_website", "company_domain", "website", "domain"],
            )
        });
        let email = string_at(row, &["email", "work_email", "business_email"]);
        let email = if valid_email(&email) {
            email
        } else {
            String::new()
        };
        let key = if email.is_empty() {
            format!("{}|{}", name.to_lowercase(), company.to_lowercase())
        } else {
            email.to_lowercase()
        };
        if !seen.insert(key) {
            continue;
        }
        let mut sources = Vec::new();
        for k in ["linkedin_url", "profile_url", "url", "source_url"] {
            let u = safe_url(&string_at(row, &[k]));
            if !u.is_empty() {
                sources.push(u);
            }
        }
        if let Some(items) = row.get("sources").and_then(Value::as_array) {
            for item in items {
                let url = safe_url(&if let Some(s) = item.as_str() {
                    s.to_string()
                } else {
                    string_at(item, &["url", "uri"])
                });
                if !url.is_empty() {
                    sources.push(url);
                }
            }
        }
        sources.sort();
        sources.dedup();
        let mut status = verification(
            &string_at(row, &["email_status", "verification_status"]),
            row["verified"].as_bool().unwrap_or(false),
        );
        if email.is_empty() {
            status = "unknown".into();
        }
        let reason = string_at(row, &["summary", "description", "headline", "bio"]);
        results.push(Lead{name,title:string_at(row,&["title","job_title","position"]),company,website,email,reason:if reason.is_empty(){"Returned by the provider for this search. Match details were not supplied; review before saving.".into()}else{reason},sources,verification:status,provider:provider.into(),..Default::default()});
        if results.len() >= limit {
            break;
        }
    }
    Ok(results)
}

#[derive(Clone, Debug, Serialize, Deserialize, Default)]
pub struct Brief {
    pub product: String,
    pub value_proposition: String,
    pub tone: String,
    pub cta: String,
    pub sender: String,
}
impl Brief {
    pub fn validate(&self) -> Result<(), String> {
        if self.product.trim().is_empty()
            || self.value_proposition.trim().is_empty()
            || self.cta.trim().is_empty()
            || [&self.product, &self.value_proposition, &self.cta]
                .iter()
                .any(|s| !text_valid(s, 3000))
            || !text_valid(&self.tone, 80)
            || !text_valid(&self.sender, 150)
        {
            Err(
                "Add your product, value proposition, and call to action within the field limits."
                    .into(),
            )
        } else {
            Ok(())
        }
    }
}
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct DraftText {
    pub subject: String,
    pub body: String,
}
pub fn demo_leads(limit: usize) -> Vec<Lead> {
    [
        (
            "Alex Morgan",
            "Founder",
            "Northstar Labs",
            "northstar.example",
            "alex@northstar.example",
            "Fictional founder at a fictional B2B software company in the United States.",
        ),
        (
            "Priya Shah",
            "Head of Sales",
            "Forma Software",
            "forma.example",
            "priya@forma.example",
            "Fictional sales leader at a fictional software startup in the United States.",
        ),
        (
            "Jamie Park",
            "Co-founder",
            "Fieldwork",
            "fieldwork.example",
            "jamie@fieldwork.example",
            "Fictional co-founder at a fictional B2B SaaS company in the United States.",
        ),
        (
            "Sam Rivera",
            "CEO",
            "Outline Systems",
            "outline.example",
            "",
            "Fictional CEO at a fictional software company. No email supplied in this sample.",
        ),
        (
            "Jordan Lee",
            "Head of Marketing",
            "Common Ground",
            "common.example",
            "jordan@common.example",
            "Fictional marketing leader at a fictional software company in Canada.",
        ),
        (
            "Taylor Brooks",
            "Founder",
            "Arc Software",
            "arc.example",
            "taylor@arc.example",
            "Fictional founder at a fictional software company in the United Kingdom.",
        ),
    ]
    .into_iter()
    .take(limit)
    .map(|(n, t, c, w, email, r)| Lead {
        name: n.into(),
        title: t.into(),
        company: c.into(),
        website: format!("https://{w}"),
        email: email.into(),
        reason: format!("DEMO ONLY — {r} Not a live match to your requirements."),
        sources: vec![],
        verification: "unknown".into(),
        provider: "Demo fixture".into(),
        ..Default::default()
    })
    .collect()
}
pub fn demo_draft(lead: &Lead, brief: &Brief) -> DraftText {
    let first = lead.name.split_whitespace().next().unwrap_or("there");
    DraftText {
        subject: format!("A quick introduction — {}", brief.product),
        body: format!(
            "Hi {first},\n\nI’m reaching out to introduce {}. {}\n\n{}\n\nBest,\n{}",
            brief.product,
            brief.value_proposition,
            brief.cta,
            if brief.sender.is_empty() {
                "[Your name]"
            } else {
                &brief.sender
            }
        ),
    }
}
pub fn compose_links(email: &str, subject: &str, body: &str) -> Value {
    let query = |pairs: &[(&str, &str)]| {
        url::form_urlencoded::Serializer::new(String::new())
            .extend_pairs(pairs.iter().copied())
            .finish()
    };
    let mut gmail = url::Url::parse("https://mail.google.com/mail/u/0/").unwrap();
    gmail.set_query(Some(&query(&[
        ("view", "cm"),
        ("fs", "1"),
        ("to", email),
        ("su", subject),
        ("body", body),
    ])));
    let mut outlook = url::Url::parse("https://outlook.office.com/mail/deeplink/compose").unwrap();
    outlook.set_query(Some(&query(&[
        ("to", email),
        ("subject", subject),
        ("body", body),
    ])));
    let enc = |s: &str| {
        url::form_urlencoded::byte_serialize(s.as_bytes())
            .collect::<String>()
            .replace('+', "%20")
    };
    let body_crlf = body.replace("\r\n", "\n").replace('\n', "\r\n");
    let mailto = format!(
        "mailto:{}?subject={}&body={}",
        enc(email).replace("%40", "@"),
        enc(subject),
        enc(&body_crlf)
    );
    let link = |s: String| {
        if email.is_empty() || s.len() > 1800 {
            Value::Null
        } else {
            Value::String(s)
        }
    };
    json!({"gmail":link(gmail.into()),"outlook":link(outlook.into()),"mailto":link(mailto),"copy_fallback":true,"reason":if email.is_empty(){"This lead has no email address. Copy the draft or add an address."}else{"If a compose link needs sign-in or is too long, copy the subject and body instead."}})
}

/// Request body for Treg `treg.people.search`, built from confirmed criteria.
/// The full brief is always sent in `q`; structured fields add precision when present.
pub fn people_search_body(criteria: &Criteria, desired_count: usize) -> Value {
    let q = format!(
        "{}\nIndustry: {}\nCompany type: {}\nTarget roles: {}",
        criteria.additional, criteria.industry, criteria.company_type, criteria.roles
    );
    let mut body = json!({"q": q, "limit": desired_count});
    if !criteria.geography.trim().is_empty() {
        body["location"] = json!(criteria.geography);
    }
    body
}

/// Request body for Treg `treg.people.email.find`.
pub fn email_find_body(full_name: &str, domain: &str) -> Value {
    json!({"full_name": full_name, "domain": domain})
}

pub mod rules;
pub use rules::{Policy, lead_from_json, parse_openai};

#[cfg(feature = "wasm")]
pub mod wasm;
