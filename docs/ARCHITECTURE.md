# Architecture

The approved qualified-research extension is specified in [QUALIFIED_RESEARCH.md](QUALIFIED_RESEARCH.md). `src/decisions.rs` calls the dedicated Decisions API; `src/agent.rs` submits/polls/cancels managed Agent research; `src/lookup_cache.rs` reuses fresh email lookups; and `src/workflows.rs` enforces separate confirmation for shortlist enrichment and Agent tasks. Context is excluded from model drafting snapshots until reviewed and approved. Migration 003 adds policy snapshots, qualification outcomes, the cache, and unreviewed company context while preserving existing data.

```text
Browser: landing / research / results / drafts / settings
                  |
             Axum server
             /         \
        SQLite        HTTP adapters
                     /             \
            Treg hosted API     OpenAI Responses

Saved drafts → encoded compose links or CSV → user's email app
```

- `src/api.rs`: validation, local-origin/host protections, CRUD, budget reservations, operation lifecycle, safe exports.
- `src/providers.rs`: the only external paid-call sites, server-side keys, stable Treg request keys and metadata, response bounds, redacted errors, strict OpenAI output.
- `src/domain.rs`: provider-row normalization, honest verification, conservative URLs/email syntax, draft/link encoding, spreadsheet-safe values, separate demo fixtures.
- `src/store.rs` and `migrations/001_initial.sql`: SQLite connection and schema; saved lists, leads, drafts, settings, operations, and provider receipts.
- `web/`: local CSS, ES module interface, local Lucide subset. No CDN, analytics, remote fonts, or JavaScript build service.
- `tests/workflow.rs`: HTTP route tests and actual local HTTP fixtures for both external adapter paths.

An operation is persisted before it is started in the same server's Tokio runtime. Results and provider receipts persist independently from the browser. Repeated research requests for the same confirmed list return the same operation. Successful Treg response bodies and cost receipts are reused. A confirmed new search creates a new list and is a new billable request.

Draft generation processes each selected lead individually and only sends that lead's necessary facts plus the user's offer brief to OpenAI. A strict schema constrains the result to `subject` and `body`. Refusals, incomplete output, invalid subjects, and provider failures are not converted into fabricated drafts. Existing edits remain stored if generation fails. Draft edits use an optimistic version check; regeneration records the last applied operation to make reapplication idempotent.

SQLite uses foreign keys, uniqueness constraints, transactions for result persistence and reservations, and one pooled connection. One process owns the local workspace. A process-wide async mutex serializes external work. This is intentionally not a multi-instance distributed worker system.

The server is local-only: loopback binding, strict Host validation, an exact configured Origin and custom header for API mutations, no CORS opt-in, same-origin CSP, escaped rendered content, and server-only keys. User/provider text cannot select a provider URL, reveal keys, authorize sending, or enlarge a budget. Outbound integration base URLs are fixed in environment configuration code; tests substitute loopback fixture servers in Rust state only.

No mail sending or mailbox synchronization code is present.

## Selectable AI drafting

`src/ai.rs` implements a common drafting boundary over OpenAI Responses, Gemini generateContent, Claude Messages, and OpenAI-compatible Chat Completions. All adapters share draft validation, no automatic retries after uncertain writes, per-operation response caching, and provider-labeled token usage. Provider/model choices are stored in operation snapshots and draft provenance. Keys never enter those snapshots.

The settings selector stores a provider ID only; models, endpoints, and keys remain server configuration. Migration 002 adds that setting and provider/model provenance without replacing saved lists or drafts. The local fixtures exercise the real HTTP authentication, payload, response parsing, and cache paths for each protocol.
