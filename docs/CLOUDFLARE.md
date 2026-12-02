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

Build toolchain: Cloudflare's preinstalled, patched Node 24.22.1 and npm 12.2.3
(selected through `packageManager`), Rust with the `wasm32-unknown-unknown`
target, and `wasm-bindgen-cli` 0.2.130. Local Node 26.14.0 is also supported.
There is no Node version override file. Keep a dashboard `NODE_VERSION` build
override absent so CI can use its preinstalled version.

Cloudflare previously failed while installing Node 26 selected through
`.node-version`; removing that override produced a successful Git build on its
preinstalled, patched Node 24.22.1. The requested `.nvmrc` attempt also failed
at Node installation, before application code ran. It was removed to return
to the verified build setup. Cloudflare documents both selector files, but
does not promise they use different installer paths.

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

## Runtime setup and provider keys

The homepage, audience-criteria preview, and dashboard can be hosted before you
buy Treg credits. You may add `TREG_TOKEN` now; adding a key does not buy credits.
Live research remains behind the owner password and spending confirmation, and
can consume any existing Treg balance when you authorize it. Gemini does not
replace the lead-data provider or create a lead list merely by being configured.

In **Workers & Pages > openreachout > Settings > Variables and Secrets**, add:

| Name | Type | Value / purpose |
| --- | --- | --- |
| `ACCESS_PASSWORD` | Secret | Your workspace password, 12–128 UTF-8 bytes. |
| `AI_PROVIDER` | Text variable | `gemini` (or `openai`, `claude`, `compatible`). |
| `AI_MODEL` | Text variable | `gemini-3.8-flash` for this Gemini setup. |
| `AI_FALLBACK_MODEL` | Text variable | `gemini-3.5-flash-lite`. |
| `AI_API_KEY` | Secret | Your key for the selected AI provider; Google AI Studio for Gemini. |
| `APP_ORIGIN` | Text variable | Exact deployed HTTPS origin, without a trailing slash or path. |
| `TREG_TOKEN` | Secret | Your Treg API token. Credits can be added separately later. |
| `TREG_ORG` | Secret, if needed | Organization ID required by your Treg account. |

Select **Deploy** after saving the runtime settings. These are **runtime** values;
the similarly named build environment section does not configure the running app.
Keep `ALLOW_UNAUTHENTICATED_LOCAL` absent in production. API keys belong only in
Worker secrets, never in `VITE_*` variables or the frontend bundle.

For the initial drafting model, `gemini-3.8-flash` is listed with free-tier
standard input/output usage in [Google's pricing](https://aistudio.google.com/docs/pricing#gemini-3.8-flash),
subject to project availability and quota. The qualification step separately uses
the hard-coded `gemini-decision-1` model; do not use that as `AI_MODEL`, because
it does not generate email drafts. Google lists Decision 1 input usage on the
free tier too. Managed Antigravity model inference is billed at the selected
model's standard rates; free sandbox compute during preview does not make all
agent usage free.

`AI_PROVIDER` selects the active drafting provider and overrides the old saved
provider choice; Settings shows it as managed in Cloudflare. For Gemini, the
same `AI_API_KEY` also supplies qualification and agent authentication. Existing
provider-specific key/model names remain supported for older installations.
Qualification and managed agent access have separate
Google availability and quota requirements; a configured key is not a successful
live API test.

Drafting tries 3.8 Flash first and switches to Flash-Lite only after an explicit
HTTP 429 or 503 rejection. It does not switch after a network timeout, an unknown
outcome, a refusal, malformed output, or authentication/configuration errors.
The operation snapshots its authorized model pair. Each attempt has a separate
persisted receipt, so resuming does not repeat an unresolved request or regenerate
a completed fallback draft. The saved draft records the model that produced it.
Fallback-enabled jobs process at most three drafts per alarm slice to allow for
the extra provider/D1 calls within the Free plan's subrequest limit.

Decision 1 qualification keeps its dedicated model/endpoint and does not silently
substitute a text-generation model. The drafting fallback does not change Treg
lookups or the owner-password gate.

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
- Build command: `npm run check:security && npm run assets`.
- Deploy command: `npx wrangler deploy`.
- Do not enable automatic deployments from the other branches for this Worker.

For later UI-source builds, use
`npm ci --prefix ../frontend && npm run check:security && npm run frontend && npm run assets` as the build
command. If shared Rust rules change, rebuild and commit `worker/src/core` using
the pinned Rust/Wasm toolchain before deploying; these artifact-based build
commands deliberately do not rebuild Rust.

`keep_vars` preserves dashboard-managed text variables such as `AI_MODEL`
across deployments. `APP_ORIGIN` is also declared in Wrangler; keep that
checked-in value aligned with the production URL. Use a local `.dev.vars`
override for `http://localhost:8787` when developing afterward.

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

## Dependency maintenance — 2 December 2026

The three high npm audit entries were one `ws` advisory propagated through
Miniflare and Wrangler: [CVE-2026-140009](https://github.com/advisories/GHSA-37g9-w4hg-h9qr).
Wrangler 4.170.0 was the current stable release at verification time. The Worker
pins `ws` 8.23.1 through an override rather than accepting npm audit's suggested
Wrangler 3 downgrade. Direct npm dependencies are pinned to the registry's latest
stable releases; transitive versions are recorded in the lockfiles.

The frontend uses TanStack Table 9's native `useTable` API. The unused Geist npm
package was removed because the licensed font files are already self-hosted;
the site does not need Geist's Next.js dependency chain. The React version is
19.3.1 and the deployed app uses a browser-side React bundle, not React Server
Components. Both npm projects support patched Node 24.22.1 and 26.14.0 with npm
12.2.3. Workers Builds uses its preinstalled patched Node 24.22.1 after both
Node 26 selector attempts failed. Application and tool dependency patch levels
are unchanged by the build-runtime selection.

## Environment-file and asset boundary

Real `.env`/`.dev.vars` files are untracked and ignored, including nested and
environment-specific variants. Blank `.example` templates remain tracked as
documentation; they contain no API credentials. They are never public assets.
The asset copier excludes all environment files, including examples, and the
generated assets directory also carries `.assetsignore` exclusions. Public-looking
symlinks and junctions are excluded so they cannot upload a private target.

The original `OPENAI_MODEL` and `CLAUDE_MODEL` Cloudflare rows came from old
Wrangler defaults, not from reading `.env.example`. They are no longer declared
by this project. Existing rows may remain because `keep_vars` preserves dashboard
settings; remove those unused rows in the dashboard. Use the provider/model/key
bindings in the table above for the active AI connection.

Checks for this configuration change: Worker typecheck, production frontend
build, offline provider-routing/fallback tests, and an asset-copy regression
test with dummy credential files and a private-target junction. Live provider
availability still needs verification with the owner's configured API key.

Rust dependencies and the Cargo lockfile were refreshed, including Reqwest 0.13.5,
SQLx 0.9.1, Tower HTTP 0.7.1, Tokio 1.54.1, and serde_json 1.0.154. SQLx query
composition uses its safe query builder. The checked-in Wasm was rebuilt with
this lockfile and wasm-bindgen 0.2.130.

Validation: 0 known vulnerabilities in both npm audits and RustSec; 28 Rust
tests passed; production frontend build passed; Table 9 server-render check
passed for descending sorting, 10-row pagination and the 5-row compact view;
Worker typecheck and deployment dry run passed. These are point-in-time checks,
not a guarantee that future advisories cannot affect a dependency.

Before deployment, run `npm run check:security` from `worker`. It audits both
lockfiles and fails for high/critical advisories. Review upstream patches instead
of running `npm audit fix --force`, which can downgrade or break the toolchain.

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
