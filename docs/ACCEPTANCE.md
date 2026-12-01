# Acceptance report

## 1 December 2026: approved qualified-research backend

Implemented the approved architecture in `docs/QUALIFIED_RESEARCH.md`: Treg discovery, optional dedicated Gemini Decision 1 qualification, an explicit shortlist enrichment action, time-limited local lookup caching, managed Antigravity Agent background company research, context review before drafting, operation receipts, and cancellation. No voice, mail sending, public gateway, or frontend redesign was added.

Final verification:

- `cargo test --release --locked --offline`: **20 passed, 0 failed**.
- `cargo clippy --all-targets --locked --offline -- -D warnings`: passed (Windows incremental-cache hard-link fallback notices remain environmental).
- `cargo fmt --all --check`, `node --check web/app.js`, and `git diff --check`: passed.
- Optimized executable rebuilt and the local database migration applied successfully, preserving saved lists and drafts.
- Browser verified the plain qualification fields, cache counts/control, independent provider-settings save, and requirement review in live mode. Saved Gemini as drafting provider and enabled Decision 1 by default for this local workspace. The browser correctly displayed setup requirements and disabled research with missing credentials.

The seven new pipeline tests exercise real HTTP client paths against local fixtures: qualification plus explicit enrichment; low/unknown fit blocking; cache reuse and expiration; quotas and edited-identity invalidation; Agent background polling; unapproved-context exclusion and explicit review; queued cancellation without a provider request; uncertain submission without duplicate POST; public-target restrictions and incomplete-output rejection. The existing thirteen tests also pass. CSV now includes qualification, enrichment/cache provenance, reviewed context, and drafting provider/model.

**No paid cloud calls were made for this build.** Live operation requires `TREG_TOKEN`, `GEMINI_API_KEY`, eligible model/preview access, and a generative `GEMINI_MODEL` for Gemini drafting. Free tier and account billing are not inferred from the API key. Antigravity token limits are not exact dollar caps. Browser and fixture testing do not establish live provider authentication or data quality.

## 1 December 2026: multiple AI providers

Added native Gemini and Claude adapters alongside OpenAI, plus an OpenAI-compatible Chat Completions adapter for other hosted or local services supporting JSON-schema output. The selected provider is saved in Settings, and provider/model snapshots are persisted with operations and drafts. Keys remain server-side; there is no automatic paid fallback between providers.

`cargo test --locked --offline`: **13 passed, 0 failed**. New local HTTP fixtures verify Gemini, Claude, and compatible authentication headers, structured-output request shapes, response parsing, token usage, and cached responses without duplicate requests. Additional checks cover blocked/incomplete responses and HTTPS/loopback endpoint configuration. Existing workflow tests continue to pass. Formatting, JavaScript syntax, and Clippy checks passed. No paid model calls were made for this change.

Verified on 30 November 2026 against the user's revised three-feature specification. The earlier sending/inbox prototype was replaced; its database was preserved separately.

## Commands and results

| Command | Result |
| --- | --- |
| `cargo check --offline` | Passed. |
| `cargo fmt --all --check` | Passed. |
| `cargo clippy --all-targets --locked --offline -- -D warnings` | Passed; Windows emitted incremental-cache hard-link fallback notices, with no Clippy code findings. |
| `node --check web/app.js` | Passed. |
| `cargo build --release --locked --offline` | Passed, optimized executable produced. |
| `cargo test --release --locked --offline` | **10 passed, 0 failed.** |

Migrations run automatically at startup and were exercised on the actual local database and fresh in-memory databases in tests.

## Automated verification

1. Full explicitly labeled demo flow: requirements, fewer-than-requested results, curation, list save, draft generation/editing, persistence, CSV export, and unchanged `draft` status after compose-link retrieval.
2. Missing live keys fail without returning fictional records; confirmation is required before research.
3. Both real HTTP adapter paths exercised through local fixture servers: Treg authentication/metadata/strict filters/cost ceiling/idempotency headers, saved cost receipts, and OpenAI authorization/strict schema/`store:false`/token recording.
4. Research budget exhaustion makes no provider call.
5. Origin protection and server-key non-disclosure.
6. CSV formula escaping, provider-result deduplication, unknown verification despite high confidence, and provider-reported verification only when explicitly supplied.
7. Gmail query encoding, `mailto:` CRLF encoding, UTF-8 and reserved characters, excessive link length, and missing-recipient copy fallback.
8. OpenAI refusals, incomplete output, and invalid subject headers fail validation.
9. A pending provider result holds the budget and repeated research submissions reuse the existing operation without another call.
10. Individual regeneration is idempotent; removed leads and their drafts disappear from result exports.

## Browser verification

Used the actual application at `http://127.0.0.1:3000`:

- Inspected the redesigned public landing page and research dashboard.
- Checked disconnected provider settings, then explicitly enabled labeled demo mode for acceptance testing.
- Entered a SaaS-founder brief, requested 10 leads, reviewed editable interpreted requirements, and confirmed the research ceiling.
- Observed six fictional results and a visible explanation that no further contacts were invented.
- Renamed/saved the list, deselected a lead, and edited a job title. Selection and counts persisted.
- Generated five template demo drafts from a supplied product/value/CTA brief.
- Edited an individual subject and body, saved them, and confirmed they survived a browser reload.
- Used **Copy body** and observed its success state.
- Triggered CSV export; export contents and formula escaping were also validated through HTTP tests.
- Inspected generated Gmail, Outlook, and mailto destinations with the saved recipient, subject, and body; special characters and line endings were encoded.
- Exercised individual regeneration and retained an independently edited draft.
- Inspected the interface at a 390 × 844 mobile viewport, then restored the viewport.
- Returned the workspace to live mode. The saved walkthrough list remains labeled **Demo**.

## Implemented versus live-tested

| Integration | Implementation | Verification |
| --- | --- | --- |
| Treg hosted API | Real people search, bounded email finding, strict filters, caps, idempotency and cost receipts. | Official documentation/catalog read; HTTP fixture-tested. **No paid account call made.** |
| OpenAI | Real Responses API, per-lead structured drafts, refusal/incomplete handling, edits and explicit regeneration. | HTTP fixture-tested. **No live model call made.** |
| Email compose handoff | Encoded Gmail/Outlook/mailto links, copy and selectable-text fallback, length guards. | URLs and encoding verified; copy succeeded. Signed-in Gmail/Outlook compose windows were **not verified**. A Gmail-link click did not expose a new compose tab to the browser tool. |

## Limits

- This is a local single-owner application with loopback binding, not a deployed public multi-tenant service.
- API credentials and provider credits are required for live research/drafting. Settings identifies configuration presence, not a successful authentication test.
- Requirement interpretation is a transparent editable heuristic, not a claim of complete natural-language understanding. Full requirements are retained for research.
- Treg provider filters, data availability, licenses, and retention terms may differ. Results require human review.
- A Treg pending/uncertain operation requires explicit review/resume. Its spending reservation remains held; the app does not silently start another paid operation.
- An uncertain OpenAI call is not automatically retried. Review account usage before starting an explicit fresh regeneration.
- Gmail/Outlook web compose behavior depends on browser and sign-in state. The copy fallback is always available. No mailbox is connected and **no email was sent**.
- Demo templates are deterministic and are never described as live OpenAI output. Demo contacts are fictional and never relabeled as real.
