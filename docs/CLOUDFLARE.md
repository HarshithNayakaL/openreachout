# Deploying OpenReachOut on Cloudflare (free plan)

The `main` branch runs on Cloudflare Workers with no Docker and no server to manage. The `local` branch keeps the original single-process Axum + SQLite app for running on your own machine.

## How it fits together

```
Browser ──► Worker (worker/src, TypeScript)
              ├─ static assets: the built React app (web/ → worker/public)
              ├─ /api/* routes: same paths and JSON as the local server
              ├─ reachwork-core.wasm: shared Rust rules (crates/reachwork-core)
              ├─ D1 database: same schema as the local SQLite file
              └─ JobRunner Durable Object: runs paid work one operation at a time
```

| Concern | Local server (`local` branch) | Cloudflare (`main`) |
| --- | --- | --- |
| Business rules (brief interpreter, validation, Treg request bodies, qualification scoring, AI request/response parsing, compose links, CSV safety, agent checks) | `reachwork-core` (native Rust) | `reachwork-core` compiled to WebAssembly |
| HTTP and routing | Axum | Worker `fetch` handler |
| Database | SQLite file via sqlx | D1 (same migrations, plus `0004_worker.sql`) |
| Background research and drafting | `tokio::spawn` behind one lock | `JobRunner` Durable Object with an alarm queue |
| Sessions | In memory | `sessions` table in D1 (hashed tokens, 8-hour expiry) |
| Password check | Argon2 | Constant-time SHA-256 comparison against a Worker secret |
| Secrets | `.env` | Worker secrets (`wrangler secret put`) |

Budget reservations, idempotency keys, saved provider receipts, no automatic retries of uncertain paid calls, demo/live separation and the owner password all behave as they do locally.

## One-time setup

Requirements: Node 20+, Rust with the `wasm32-unknown-unknown` target, and `wasm-bindgen-cli` 0.2.130.

```bash
rustup target add wasm32-unknown-unknown
cargo install wasm-bindgen-cli --version 0.2.130 --locked
cd worker
npm ci
npx wrangler login
npx wrangler d1 create openreachout
```

Copy the `database_id` printed by `d1 create` into `worker/wrangler.jsonc`, then:

```bash
npm run migrate:remote
```

Set `APP_ORIGIN` in `wrangler.jsonc` to the URL you will deploy to, for example `https://openreachout.<your-subdomain>.workers.dev`. It must match exactly; the Worker rejects writes from any other origin.

Add secrets (only the ones you use):

```bash
npx wrangler secret put ACCESS_PASSWORD      # 12–128 bytes; required to unlock the hosted workspace
npx wrangler secret put TREG_TOKEN
npx wrangler secret put OPENAI_API_KEY
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put GEMINI_MODEL
npx wrangler secret put ANTHROPIC_API_KEY
```

Never set `ALLOW_UNAUTHENTICATED_LOCAL` on a deployed Worker. It only takes effect on a localhost origin.

## Deploy

```bash
cd worker
npm run deploy      # builds the Rust core, the frontend and the assets, then runs wrangler deploy
```

## Local development

```bash
cd worker
cp .dev.vars.example .dev.vars    # local secrets; never commit .dev.vars
npm run migrate:local
npm run dev                       # http://localhost:8787
```

## Launch now, add Treg later

The homepage, audience-criteria preview, and dashboard can be hosted before you
buy Treg credits. Leave `TREG_TOKEN` unset for this first launch. Live people
search and email enrichment stay unavailable; Gemini does not replace the lead
data provider. Adding a Gemini key alone does not create lead lists to draft from.

In **Workers & Pages > openreachout > Settings > Variables and Secrets**, add:

| Name | Type | Value / purpose |
| --- | --- | --- |
| `ACCESS_PASSWORD` | Secret | Your workspace password, 12–128 UTF-8 bytes. |
| `GEMINI_API_KEY` | Secret | Your key from Google AI Studio. |
| `GEMINI_MODEL` | Text variable | The exact Gemini model ID available to your project for drafting. |
| `APP_ORIGIN` | Text variable | Exact deployed HTTPS origin, without a trailing slash or path. |
| `TREG_TOKEN` | Secret, later | Your Treg API token, once you want live searches. |
| `TREG_ORG` | Secret, if needed | Organization ID required by your Treg account. |

Select **Deploy** after saving the runtime settings. These are **runtime** values;
the similarly named build environment section does not configure the running app.
Keep `ALLOW_UNAUTHENTICATED_LOCAL` absent in production. API keys belong only in
Worker secrets, never in `VITE_*` variables or the frontend bundle.

For the initial drafting model, `gemini-3.8-flash` is listed with free-tier
standard input/output usage in [Google's pricing](https://aistudio.google.com/docs/pricing#gemini-3.8-flash),
subject to project availability and quota. The qualification step separately uses
the hard-coded `gemini-decision-1` model; do not use that as `GEMINI_MODEL`, because
it does not generate email drafts. Google lists Decision 1 input usage on the
free tier too. Managed Antigravity model inference is billed at the selected
model's standard rates; free sandbox compute during preview does not make all
agent usage free.

After unlocking the hosted app, open **Settings > Drafting**, select **Gemini**,
and save. The existing database defaults to OpenAI, so merely adding the Gemini
key does not select it. Qualification and managed agent access have separate
Google availability and quota requirements; a configured key is not a successful
live API test.

The app's research budget is a spending ceiling, not the Treg account balance.
Buying credits at Treg later does not require redeploying the UI; adding/changing
the Worker secret does create a new deployed Worker version.

## Git-connected deployment of the existing build

First create the D1 database, put its actual `database_id` in
`worker/wrangler.jsonc`, and apply the remote migrations as described above.
The checked-in Rust Wasm module and compiled frontend are already in `main`.
For the first launch from those exact artifacts, the Cloudflare Git settings are:

- Repository: `HarshithNayakaL/openreachout`.
- Production branch: `main` (keep the original Rust app on `local`).
- Root directory: `worker`.
- Build command: `npm run assets`.
- Deploy command: `npx wrangler deploy`.
- Do not enable automatic deployments from the other branches for this Worker.

For later UI-source builds, use
`npm ci --prefix ../frontend && npm run frontend && npm run assets` as the build
command. If shared Rust rules change, rebuild and commit `worker/src/core` using
the pinned Rust/Wasm toolchain before deploying; these artifact-based build
commands deliberately do not rebuild Rust.

`APP_ORIGIN` is also declared in Wrangler. Keep that checked-in value aligned
with the production URL before future CLI/Git deployments; a deployment can
replace dashboard-edited text variables with values from Wrangler. Use a local
`.dev.vars` override for `http://localhost:8787` when developing afterward.

Before calling the launch complete, check `/`, `/app`, `/api/health`, the
requirements preview, owner-password login, and saved settings on the deployed
HTTPS URL. Treg searches need not run or spend credits for this launch.

### Review items before enabling paid Treg research

The initial no-Treg launch does not exercise paid operations. Two migration
issues still need hardening before adding the Treg token:

- Research/enrichment budget checks read the balance separately from inserting
  the reservation. Concurrent requests can both pass. Reservation admission must
  be atomic; the execution queue alone does not enforce the workspace ceiling.
- A database job can be saved before Durable Object enqueue fails. A research
  retry currently returns the existing job without enqueueing it again, leaving
  it stuck. Retry/reconciliation must safely recover queued jobs.

These are code-review findings, not verified live-provider behavior. No Gemini
or Treg request was needed for the local launch checks.

Official references: [Workers Builds settings](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/),
[runtime secrets](https://developers.cloudflare.com/workers/configuration/secrets/),
[D1 setup](https://developers.cloudflare.com/d1/get-started/), and
[static asset bindings](https://developers.cloudflare.com/workers/static-assets/binding/).

## Free plan notes (verified against Cloudflare's docs, December 2026)

- **CPU: 10 ms per request.** Route handlers are thin, the Rust rules are fast, and the password check is a single SHA-256 comparison. Waiting on Treg or AI providers is not CPU time.
- **50 subrequests per invocation, counting both `fetch` and D1 queries.** Draft snapshots load in one query, and saving research results is one `db.batch()`, which counts as a single query. Paid jobs run in **slices**: each Durable Object alarm handles at most 5 drafts, 3 email lookups, 1 company-context lead or 12 agent polls, records progress, and schedules the next alarm. Saved provider calls are reused, so a slice boundary never repeats a paid request.
- **Durable Objects on Free are SQLite-backed only.** `JobRunner` is declared with `new_sqlite_classes`. Alarms have a 15-minute wall-clock limit and are retried if they throw, so the runner catches errors and records them on the operation instead.
- **D1 on Free:** 5 million rows read and 100,000 rows written per day, 500 MB per database.
- **Worker size:** only the uncompressed bundle counts (64 MiB limit); the WebAssembly core is about 0.4 MB uncompressed.
- **Static assets** are served without invoking the Worker (only `/api/*` runs Worker code first), so the security headers for pages and files come from `static/_headers`. API responses set the same headers in code.
- **Secrets:** `wrangler secret put` deploys a new version each time. For local development use `worker/.dev.vars` (copy `.dev.vars.example`); never commit it.
- **OpenAI-compatible provider:** a Worker cannot reach a model on your own machine, so the hosted version requires an HTTPS endpoint and a key.

Check Cloudflare's current limits pages before relying on them for heavier use.
