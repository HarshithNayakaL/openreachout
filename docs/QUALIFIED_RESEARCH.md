# Approved research architecture

```text
Plain controls → Rust/Axum → SQLite operations and receipts
                       |
Treg people discovery (company details included when supplied)
                       |
Optional Gemini Decision 1 qualification (typed noul / score / choice)
                       |
Results and shortlist review
                /                      \
Antigravity company research       Confirmed email enrichment
Google remote environment          fresh local cache → capped Treg lookup
                |                      |
Unreviewed notes and sources       provider status, cost and cache provenance
                |
Explicit approval of context
                |
Selected generative model → editable draft → export or email-app compose link
```

## Live setup

Set `TREG_TOKEN` and `GEMINI_API_KEY` in the server `.env`, then restart. The same Gemini key authenticates three separate capabilities:

- **Gemini Decision 1:** `POST /v1beta/decisions`, fixed `gemini-decision-1` model. `GEMINI_MODEL` is not used here.
- **Antigravity Agent:** `POST /v1beta/interactions`, `antigravity-preview-09-2026`, remote environment, background execution, tools restricted to Google Search and URL Context. No Treg keys, app files, mailbox access, or custom spend-authorizing tools are supplied to the agent.
- **Gemini drafting:** the selected generative model in `GEMINI_MODEL`; choose Gemini under Settings. Other previously implemented drafting providers remain available.

Configuration presence does not establish that a particular key has model or preview access. Provider refusals and quota failures stay visible. There is no simulated production fallback.

## Plain workflow

1. Describe the audience, review criteria/count, and optionally enable **Gemini Decision 1 qualification**. Defaults can be saved in Settings. The gate requires a Gemini key before Treg discovery is started.
2. Run research. This performs discovery and, if enabled, qualification. It **does not automatically buy email enrichment**.
3. Review the per-row match probability, fit score (0–3), confidence, role, and enrichment status. Select the shortlist.
4. Click **Research company context** for at most five selected leads. Confirm Google's separate usage and a per-lead token limit (1,000–50,000). Background task IDs are saved and polled; resume never blindly reposts an uncertain submission.
5. Open a lead's company-context review control. Inspect and edit notes and source URLs; check approval only after review. These are agent-returned suggestions, not independently verified facts. Unapproved notes never enter drafting requests.
6. Click **Enrich selected emails**, confirm the shortlist and Treg ceiling, and inspect per-row outcomes. Missing emails are looked up only when the list's enabled qualification policy approves the lead. Existing addresses remain unchanged. Enter a $0 ceiling to try cached data only.
7. Generate/edit drafts, copy/export, or open the user's mail app. Nothing sends in the background.

## Qualification semantics

One Decisions request contains three typed questions for each candidate, with the confirmed audience as shared input. The app, not the model, applies the thresholds: by default match probability >= 0.80, fit score >= 2.0/3, and confidence >= 0.70. Set thresholds from your own labeled examples; they are user policy, not measured guarantees for this app.

Missing, malformed, out-of-range, or low-confidence answers cannot approve paid enrichment. A quota/error response blocks enrichment for that enabled-gate list. Editing identity or match evidence invalidates the saved qualification. Email verification is kept entirely separate: an ICP score never proves ownership, employment, or deliverability.

The dedicated model generates no explanatory prose. Displayed explanations describe the recorded measurements and policy; they are not fabricated model rationales. Demo mode does not simulate Decision 1 scores or Agent research.

## Cache and accounting

The email cache key contains the exact normalized name, company domain, optional supplied LinkedIn profile URL, endpoint/version, and Treg provider scope. It is local to this single-owner database. Successful calls and confirmed misses can be reused until their configured expiration. Failed, pending, incomplete, and uncertain results are not cached. Positive results default to one hour; misses default to five minutes. Set either TTL to zero to disable that retention. Provider-specific retention terms still apply.

`GET /api/cache` reports actual fresh entries and recorded cache hits; `DELETE /api/cache` clears lookup data without deleting leads, drafts, or provider receipts. No hypothetical dollar savings are shown. Original evidence, provider status, and timestamps remain in the receipts/cache. High model confidence never upgrades an email's verification status.

`GET /api/operations/{id}` includes provider-level receipts, recorded Treg charges, known/unknown costs, and reported token usage. The Treg reservation covers Treg calls only. Google decides whether your project is eligible for free usage; paid projects may incur charges. Agent token caps are checked between model steps and exclude cached tokens, and are **not exact dollar caps**. Request at most five contexts per explicit task and use Google project billing controls where needed.

Cancellation stops future app work. Already in-flight provider requests may finish and charge. For managed agents with a saved ID, cancellation is forwarded to Google. Unknown paid outcomes retain their reservation. Confirmed results remain saved. Restarted work requires explicit resume; model submissions with uncertain outcomes are not blindly repeated.

## New endpoints

- `POST /api/lists/{id}/research`: optional `qualification` policy snapshot.
- `POST /api/lists/{id}/enrich`: `{confirmed, request_id, max_cost_micro}`.
- `POST /api/lists/{id}/context`: `{confirmed, request_id, max_agent_tokens}`.
- `GET /api/leads/{id}/context`, `PUT /api/leads/{id}/context`: review notes and approval.
- `POST /api/operations/{id}/cancel`.
- `GET /api/cache`, `DELETE /api/cache`.

All mutations retain the local Host/Origin and custom request-header protections. The server continues to bind only to loopback. No public gateway, MCP service, voice integration, CRM, mailbox connection, or sending engine is added.

## Official references

- [Gemini Decisions API](https://aistudio.google.com/docs/decisions-api): `criteria` is an ordered array for score questions, not the `levels` field shown in the supplied conversation notes.
- [Gemini pricing](https://aistudio.google.com/docs/pricing#gemini-decision): free and paid tiers are distinct; output-token count zero is not a universal zero-dollar guarantee.
- [Antigravity Agent](https://aistudio.google.com/docs/antigravity-agent): remote managed runtime, restricted tool set, background execution and token controls; structured output and computer-use tools are not supported by this preview.
- [Interactions reference](https://aistudio.google.com/api-reference/interactions-api): model output is read from `model_output` steps only; thought steps are excluded from context.
- [Treg routing](https://treg.to/skill.md): some misses may be billed. Prices and provider restrictions vary.
