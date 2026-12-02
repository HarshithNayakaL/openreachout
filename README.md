# OpenReachOut

**Lead research → curated lists → personal email drafts → export or open in your own email app.**

Describe who you want to reach, review real leads with their evidence, and draft introductions with the AI model you choose. Every paid step needs your confirmation and a spending ceiling. Nothing is sent for you: there is no mailbox connection and no sending engine.

## Two ways to run it

| | **Cloudflare Workers** (`main` branch) | **Local app** (`local` branch) |
| --- | --- | --- |
| Where it runs | Cloudflare's network, free plan | Your own machine |
| Backend | TypeScript Worker + Rust rules compiled to WebAssembly | One Rust process (Axum) |
| Database | Cloudflare D1 | SQLite file in `data/` |
| Background jobs | A Durable Object that runs paid work in bounded slices | Tokio tasks behind one lock |
| Secrets | `wrangler secret put` | `.env` |
| Setup | [Deploy on Cloudflare](#deploy-on-cloudflare-free-plan) | [Run locally](#run-locally) |

Both use the same React frontend and the same Rust business rules, so behaviour, safety checks and API responses match.

## Architecture

```
Browser (React app, frontend/ → web/client)
   │  same-origin /api/* calls
   ▼
┌──────────────── Cloudflare (main) ────────────────┐   ┌──────── Local (local branch) ────────┐
│ Worker (worker/src)                                │   │ Axum server (src/)                    │
│  ├─ static assets: the built frontend              │   │  ├─ serves web/                       │
│  ├─ /api routes: auth, lists, drafts, settings     │   │  ├─ /api routes                       │
│  ├─ reachwork-core.wasm (shared Rust rules)        │   │  ├─ reachwork-core (native)           │
│  ├─ D1: lists, leads, drafts, receipts, sessions   │   │  ├─ SQLite: same schema               │
│  └─ JobRunner Durable Object: research, enrichment,│   │  └─ Tokio jobs                        │
│     company context, drafting                      │   │                                       │
└────────────────────────────────────────────────────┘   └───────────────────────────────────────┘
                 │ outbound HTTPS, server-side keys only
                 ▼
   Treg (people search, email finding) · Gemini Decision 1 (fit scoring)
   Gemini research agent (company context) · OpenAI / Gemini / Claude / compatible (drafts)
```

### What lives where

| Path | Purpose |
| --- | --- |
| `crates/reachwork-core/` | **Shared Rust rules**: brief interpreter, validation, Treg request bodies, qualification policy and scoring, AI request bodies and response parsing, compose links, CSV safety, agent safety checks, lookup cache keys. Compiled natively for the local app and to WebAssembly for the Worker (`build-wasm.sh`). |
| `worker/` | **Cloudflare Worker** (TypeScript): routes (`routes.ts`), access and sessions (`auth.ts`), paid jobs and the `JobRunner` Durable Object (`jobs.ts`), D1 migrations, `wrangler.jsonc`. |
| `src/` | **Local Axum server**: same routes on SQLite, used by the `local` branch and for tests. |
| `frontend/` | **React app** (Vite, Tailwind v4, shadcn components on Base UI). Builds into `web/client`. |
| `web/` | Built frontend plus fonts and landing assets, served by both backends. |
| `migrations/` | SQLite schema for the local server (copied into `worker/migrations` for D1). |
| `tests/` | Rust integration tests for workflows, access, providers and research. |
| `docs/` | Architecture, acceptance notes and the [Cloudflare deployment guide](docs/CLOUDFLARE.md). |

### How a search flows

1. You type a brief. `POST /api/requirements/preview` runs the Rust interpreter for free and returns editable criteria.
2. You review the criteria and confirm a spending ceiling (and the owner password, if set).
3. `POST /api/lists/{id}/research` reserves budget and queues an operation. The job runner calls Treg `treg.people.search` with the ceiling header and an idempotency key, then optionally Gemini Decision 1.
4. The page polls `GET /api/operations/{id}` until the job completes; leads and receipts are saved.
5. Email enrichment and company context are separate confirmed jobs for your shortlist.
6. Drafting calls the provider you selected. You edit drafts, then copy, export CSV, or open Gmail, Outlook or your mail app.

## Deploy on Cloudflare (free plan)

Requirements: a Cloudflare account, Node 20+, and Rust with the WebAssembly target.

```bash
rustup target add wasm32-unknown-unknown
cargo install wasm-bindgen-cli --version 0.2.130 --locked

cd worker
npm ci
npx wrangler login
npx wrangler d1 create openreachout        # copy the printed database_id into wrangler.jsonc
```

In `worker/wrangler.jsonc`, set:

- `d1_databases[0].database_id` to the id printed above;
- `vars.APP_ORIGIN` to the exact URL you will use, for example `https://openreachout.<your-subdomain>.workers.dev`. Writes from any other origin are rejected.

Then create the tables, add secrets and deploy:

```bash
npm run migrate:remote
npx wrangler secret put ACCESS_PASSWORD     # 12–128 bytes; required to unlock the hosted workspace
npx wrangler secret put TREG_TOKEN          # add only the providers you use
npx wrangler secret put OPENAI_API_KEY
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put GEMINI_MODEL
# Optional: override the spam checker's models (defaults: gemini-3.8-flash, then gemini-3.5-flash-lite)
# npx wrangler secret put SPAM_CHECK_MODEL
# npx wrangler secret put SPAM_CHECK_FALLBACK_MODEL
npx wrangler secret put ANTHROPIC_API_KEY
npm run deploy                               # builds Rust → wasm, the frontend and assets, then deploys
```

`wrangler secret put` creates and deploys a new version of the Worker each time. Never set `ALLOW_UNAUTHENTICATED_LOCAL` on a deployed Worker; it only works on a localhost origin.

**Develop the Worker locally:**

```bash
cd worker
cp .dev.vars.example .dev.vars              # local-only secrets; never commit
npm run migrate:local
npm run dev                                  # http://localhost:8787
```

### Free plan limits this design respects

From Cloudflare's documentation (check the current pages before relying on them):

| Limit (Free) | Value | How OpenReachOut stays inside it |
| --- | --- | --- |
| Worker CPU per request | 10 ms | Route handlers are thin; Rust rules are fast; the password check is one SHA-256 comparison. Waiting on providers is not CPU time. |
| Subrequests per invocation (fetch **and** D1 queries) | 50 | Lead snapshots load in one query; saving research results is one D1 batch (a batch counts as one query). Paid jobs run in slices: each Durable Object alarm handles at most 5 drafts, 3 email lookups, or 12 agent polls, then schedules the next slice. |
| Requests | 100,000 / day | Ample for a single owner. |
| D1 | 5M rows read and 100k rows written per day, 500 MB per database | Small, indexed tables; expired cache rows are pruned. |
| Durable Objects | SQLite-backed classes only; 15 min wall time per alarm | `JobRunner` is declared with `new_sqlite_classes`; slices are short. |

If a slice is cut off, the next status check marks the operation `interrupted`; **Resume** reuses the same idempotency keys, so nothing is charged twice. A Worker cannot reach a model on your own machine, so the OpenAI-compatible provider needs an HTTPS endpoint and a key when hosted.

See [docs/CLOUDFLARE.md](docs/CLOUDFLARE.md) for details.

## Run locally

The `local` branch is the single-process app (no Node or Cloudflare needed at runtime). `main` still contains the same server in `src/`, so `cargo run` works there too. Requires Rust 1.97 or newer; run from the repository root so the web assets and database paths resolve.

```bash
git switch local        # optional: main runs the same server
cp .env.example .env
# Edit .env to add your own keys. Leaving them empty is supported.
# Set ACCESS_PASSWORD (12–128 bytes), or ALLOW_UNAUTHENTICATED_LOCAL=true for loopback-only development.
cargo run --locked
```

Open http://127.0.0.1:3000. For an optimized build: `cargo build --release --locked`, then run `target/release/reachwork`.

The local app binds only to loopback and uses a single owner workspace. A shared-password dialog protects paid actions, saved data, exports and settings; the requirements form and its free review stay open.

## Workspace password

On Cloudflare, `ACCESS_PASSWORD` is a Worker secret and sessions are stored hashed in D1; the rules below otherwise apply to both versions.

Set `ACCESS_PASSWORD` in the server environment to a password of 12–128 bytes. **A shorter or longer value is treated as not set**: the unlock dialog then answers "Set ACCESS_PASSWORD on the server to unlock this workspace." even when you type the right password. A wrong password of a valid length shows "Incorrect workspace password." instead. Leave it empty until hosting setup if preferred: provider operations and saved-data APIs stay locked. The workspace form stays public. Reviewing requirements uses a stateless local interpreter; no database write or provider call happens at this stage. Clicking **Research leads** asks for the password in a small dialog, then creates the list and starts the authorized research. Cancel keeps the reviewed fields. There is no full-page password screen. The password is hashed at startup and never returned to the browser or saved in SQLite. Do not add it to frontend configuration or commit `.env` / `.dev.vars`.

For local testing before setting a password, explicitly set `ALLOW_UNAUTHENTICATED_LOCAL=true`. This only works with a loopback `APP_ORIGIN`; the interface shows a local-preview label. A configured password takes precedence. The existing local `.env` has this preview option enabled; the committed example defaults to false.

Sessions use a random opaque HttpOnly, SameSite=Strict cookie, Secure when `APP_ORIGIN` uses HTTPS. They expire eight hours after login. **Lock paid actions** revokes the session, including copied cookies. Logging in rotates its ID. Ten login attempts per minute are allowed across the single server, without trusting client-supplied IP headers. Login also enforces the existing Host, Origin, custom-header, and request-size checks.

Restart after changing the password. Sessions are held in memory and every restart requires reauthorization for paid actions and saved work. Run one process; logout or password changes do not cancel provider work already authorized and started. For a future Workers deployment, enter the password and provider keys as server secrets, keep local preview disabled, and use a shared persistent session store with expiry cleanup and platform rate limiting. Workers/Wasm, D1, and task polling still need a separate implementation before deployment. This native SQLite server cannot be uploaded to Workers as-is.

## Credentials

Locally these go in `.env`; on Cloudflare set each one with `npx wrangler secret put NAME` (and in `worker/.dev.vars` for `wrangler dev`).

| Setting | Purpose |
| --- | --- |
| `TREG_TOKEN` | Organization-scoped Treg token for hosted people search and business-email finding. |
| `TREG_ORG` | Optional organization slug if an identity token requires it. |
| `OPENAI_API_KEY` | OpenAI Responses API drafting. |
| `OPENAI_MODEL` | Structured-output-capable model; defaults to `gpt-4.1-mini`. Your account must have access. |
| `LOOKUP_BUDGET_USD` | Initial total Treg budget for a new database. Subsequent edits are stored in Settings. |

Keys are read on server startup, never accepted from the browser, never returned by APIs, and never added to prompts. Restart after changing `.env`. The Settings screen reports **configured**, which is not a claim that authentication has been tested.

No Gmail, Outlook, SMTP, IMAP, or OAuth credentials are requested. Compose links use the user's own existing email application and sign-in state.

## Main workflow

1. Describe your audience and choose 1–50 leads.
2. Review the suggested industry, geography, roles, company type, full brief, and spending ceiling. Requirement interpretation is a transparent local heuristic; unspecified fields stay editable and the entire brief is retained. Confirm before any research call.
3. Discover with Treg, optionally qualify with Gemini Decision 1, and review results. Paid email enrichment is a separate confirmed shortlist action. The provider may return fewer leads than requested.
4. Select the leads you want, edit their details, remove irrelevant records, and save/rename the list.
5. Enter your offer, value proposition, tone, CTA, and sign-off. Generate drafts for selected leads. Existing drafts are preserved; regenerate individual drafts explicitly.
6. Edit and save each subject/body. Export selected records and saved drafts as CSV, copy subject/body, or open a compose link. **Nothing is marked as sent.**

Saving a changed address resets verification to unknown. A confidence score alone is never treated as verification. User-edited context is user-supplied data, not independently checked evidence.

## Spam checker

**Spam checker** in the app sidebar (`/app/spam-check`) reviews any email or template before you send it.

1. Paste the email, subject included (20–8,000 characters), and choose **Check for spam**.
2. The Worker sends it to Gemini with a deliverability prompt. Gemini checks spam trigger words, ALL CAPS and repeated punctuation, misleading subjects, shortened or excessive links, unverifiable claims, false urgency, leftover `{{placeholders}}`, length, competing calls to action, and grammar.
3. Gemini returns structured JSON: a spam-risk score (0–100), a verdict, ranked issues, up to 8 exact find-and-replace edits, and an improved version. The server keeps only edits that match the original text word for word and do not overlap.
4. Three agent cursors (Deliverability, Tone and Clarity) apply the edits on the page. Then you can switch to the clean copy and copy the improved email.

| Setting | Default | Notes |
| --- | --- | --- |
| `GEMINI_API_KEY` | required | The same key used for drafting and Decision 1. |
| `SPAM_CHECK_MODEL` | `gemini-3.8-flash` | Primary model. |
| `SPAM_CHECK_FALLBACK_MODEL` | `gemini-3.5-flash-lite` | Used only when the primary model returns 404, 429 or 503. |

The route is `POST /api/spam-check` on the Cloudflare Worker (`worker/src/spam-check.ts`) and requires the workspace password like other provider calls. Emails are not stored. The local Axum server (`local` branch) does not include this route.

## Demo without keys

Live mode is the default. Choose **Settings → Labeled demo**, or **Try the demo** on the landing page. Then run the same workflow. The demo returns at most six fictional people at reserved `.example` domains, does not pretend they match arbitrary criteria, and produces deterministic template drafts. It makes no provider calls. Every list/draft retains its original mode even after switching back to live.

Demo and live are never silently substituted for each other. Missing keys in live mode produce an actionable setup message.

The saved “SaaS founders — walkthrough” list, if present, is the labeled demo list created during browser acceptance testing.

## Spending and duplicate requests

- Confirm a **per-search maximum**; the server also enforces a configurable total Treg research budget for this database.
- Public catalog metadata is consulted for an estimate when available. The routed people-search price varies, so an exact quote is often unavailable. The UI distinguishes a spending ceiling from an estimate.
- Every Treg call receives `X-Treg-Route-Max-Cost`, backend customer attribution, strict-filter settings, and a stable `Idempotency-Key`.
- Discovery and shortlist enrichment use separate confirmed reservations. Available remaining budget is sent to each subsequent lookup within an enrichment action.
- Provider cost receipts and call IDs are saved. Interrupted/uncertain operations retain their reservation; refresh does not restart them. Resume uses the existing Treg request keys.
- AI calls use structured output with provider-specific formats and `store:false`. Their responses and token usage are saved. Uncertain model calls are **not automatically retried**, since duplicate billing protection is not assumed for that API.
- AI provider billing is separate from the Treg ceiling; token counts are not presented as dollar invoices. Configure account-level OpenAI project budgets if desired.

The app serializes its provider work and records durable operations. Run **one server process per database**. A restart marks interrupted work for review. There is no automatic recurring research or sending.

## Compose links and copy fallback

- Gmail: web compose URL with encoded `to`, `su`, and `body`.
- Outlook: Outlook on the web compose deeplink with encoded `to`, `subject`, and `body`.
- Default email app: RFC 6068 `mailto:` URI, UTF-8 encoding, CRLF body line endings.

Web compose links depend on the provider's current behavior, browser popup policy, and sign-in state; they are not mailbox API integrations. URLs longer than a conservative 1,800 characters are disabled. Missing recipients also disable compose links. Subject/body copy always remains available; denied clipboard access opens a selectable-text fallback. Unsaved draft edits disable compose links until saved.

## Provider restrictions

The integration uses Treg's hosted HTTP API. No Treg source code is copied. Current contracts are documented in [Treg's product integration guide](https://treg.to/integrate.md), [public catalog](https://treg.to/catalog/endpoints/treg.people.search), and [OpenAI structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=responses).

Treg supplies routed upstream results and may be unable to apply some filters; the app requests strict filters and surfaces incomplete results and missing fields. Email finding is optional within the research budget and does not automatically verify a mailbox. Source links and match evidence are shown only when returned. Review Treg's and the serving provider's customer-facing use, retention, redistribution, and outreach terms for your intended use; paid API access does not itself establish permission to contact someone. No conversion or deliverability guarantees are made.

## Storage and checks

Locally, data is saved in `data/reachwork-v2.db`; on Cloudflare it lives in the D1 database. Stop the application before copying this file for backup or restoring it. The earlier prototype's `data/reachwork.db`, if present, is left untouched and is not opened. Removing a lead is a soft removal from lists and exports. Provider receipts, snapshots, and saved model responses remain in the local database for request recovery.

```bash
cargo fmt --all --check
cargo clippy --all-targets --locked -- -D warnings
cargo test --locked
cargo build --release --locked
npm run build --prefix frontend
npm run typecheck --prefix worker
```

JavaScript syntax checking uses Node only as an optional development check. It is not a runtime requirement.

See [acceptance results](docs/ACCEPTANCE.md) and [architecture](docs/ARCHITECTURE.md).

## Choose your AI provider

In **Settings → Your defaults → AI provider for email drafts**, select OpenAI, Gemini, Claude, or an OpenAI-compatible service, then save. Only the selected provider receives a drafting request; the app does not fall back to another paid provider automatically.

| Provider | Server environment |
| --- | --- |
| OpenAI | `OPENAI_API_KEY`, `OPENAI_MODEL` (Responses API) |
| Gemini | `GEMINI_API_KEY`, `GEMINI_MODEL` (set a model available to your account) |
| Claude | `ANTHROPIC_API_KEY`, `CLAUDE_MODEL` (default `claude-sonnet-4-6`) |
| Other / local | `AI_COMPATIBLE_BASE_URL`, `AI_COMPATIBLE_MODEL`, `AI_COMPATIBLE_API_KEY` |

The compatible endpoint must implement **Chat Completions with JSON-schema response_format**. This can cover other hosted services and local runtimes that support that contract; it is not a promise of support for every proprietary AI API. Include the API base path, typically `/v1`, in the URL. Remote endpoints require HTTPS and a separate key. A loopback local endpoint may use HTTP and omit the key. Base URLs and keys are configured server-side only. Do not point an endpoint at a service you do not trust with the selected lead facts and your brief.

Settings shows configuration presence, not a live authentication result. Configure the credentials/model, restart the app, select the provider, and save. API errors remain visible if a model is unavailable or does not support structured output. Unsupported output is not silently accepted or retried in a cheaper JSON mode.

New operations save their provider/model selection. Settings changes do not redirect an already queued request. Drafts record which provider/model produced them; existing drafts and their edits stay intact. SQLite migration `002_ai_providers.sql` upgrades the previous database in place. Legacy operations default to their original OpenAI route. Reported token counts aggregate across AI providers; providers may tokenize differently and these counts are not invoices.

Official contracts consulted: [Gemini content generation](https://ai.google.dev/api/generate-content), [Claude structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs), and [Chat Completions structured output](https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=chat). All provider adapters have local HTTP fixture coverage; no paid provider was live-tested for this change.

## Qualified research and managed Agent context

The approved extension is implemented in [Qualified research architecture and setup](docs/QUALIFIED_RESEARCH.md). It adds the actual Gemini Decisions API, explicit shortlist enrichment, a local time-limited email-lookup cache, Antigravity Agent background research, context review before drafting, provider receipts, and cancellation controls.

Use `TREG_TOKEN` for discovery/enrichment and `GEMINI_API_KEY` for Decision 1 and managed Agent access. `GEMINI_MODEL` selects the separate generative drafting model. In Settings or the requirements review form, enable Decision 1 and choose its thresholds. Run discovery first; then confirm **Enrich selected emails** or **Research company context**. Context requires explicit review/approval before it can enter a draft.

This adds no fake Decision scores or Agent replies to the demo. Live cloud tests require your own eligible provider accounts. Free-tier eligibility, rate limits, billing, and data handling are controlled by Google and Treg; neither a model score nor an Agent suggestion verifies an email address.
