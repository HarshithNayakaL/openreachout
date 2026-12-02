# Frontend redesign, December 2

The landing and workspace now share vivid violet, citron, plum, and light product surfaces. The layout changed alongside the palette: a working split hero, keyboard-operated product-tour tabs, a new workspace sidebar, compact mobile summaries, audience composer, provider-status panel, and list rows backed by existing data. Tables, review forms, draft editing, settings, and dialogs use the same system.

## Files and behavior

- `web/redesign.css`: shared tokens and responsive landing/workspace treatment, loaded after the existing base styles.
- `web/workspace.js`: workspace markup and accessible mobile navigation. The drawer isolates the background, traps focus, closes with Escape or its close control, and restores focus.
- `web/app.js`: connects the new workspace templates to existing handlers. Input IDs, request payloads, saved-data routes, drafting actions, and access checks remain connected.
- `web/landing/landing.js`: working audience composer and history-state handoff into the workspace.
- `web/landing/sections.js`: interactive Discover/Qualify/Enrich/Draft walkthrough, provider explanations, real stateless criteria preview, and meaningful state transitions.
- `web/icons.js`: locally served Hugeicons stroke-rounded subset. The extraction helper is `.hallmark/build-workspace-icons.mjs`; the matching package version and license are recorded in the third-party notices.

Workspace summaries use the settings/list responses: saved-list and draft totals, remaining Treg budget, and provider setup state. Before authentication, saved totals stay private and budget availability is deferred to confirmation. No invented activity, charts, growth metrics, or provider results were added.

The backend remains Rust/Axum with SQLite. This change adds no frontend framework or production Node dependency. Provider calls still require the existing authorization and spending controls; email sending remains in the user's email application.

## References used

Inspo's product-page recommendations informed hierarchy and contrasting surfaces. The 21st.dev dashboard catalog and its browser WebMCP metadata informed the shell, sidebar, and component density. Intent UI's app-shell examples, BoardUI selection controls, Spectrum's focus-driven input feedback, and Loading's state-oriented motion were studied alongside Lusha's enrichment and prospecting scenes. Hugeicons supplied the actual local icon artwork. Component source behind account or license gates was not copied.

The user's correction against random off-axis movement is retained: product panels stay upright; motion belongs to tab changes, field results, qualification focus, selection consequences, and reviewed-context highlights. A local, explicit preference controls card motion.

## Verification

- JavaScript syntax checks pass for the application, workspace templates, landing templates, feature controls, and icon module. `git diff --check` passes.
- Browser checks covered the hero-to-workspace brief handoff, example selection, real criteria output, product tabs and arrow-key navigation, provider exploration, saved lists, a stored lead table, existing draft editing, unsaved-edit protection, settings, and console errors.
- An isolated in-memory server verified anonymous brief preparation, the review screen, the password dialog appearing at Research leads, and cancellation preserving the reviewed criteria. No paid provider action was authorized during this test.
- Mobile landing, overview, settings, and draft-editor pages were checked at 390px without document overflow. Desktop composition was checked at 1280px.
- Independent review found and prompted fixes for oversized mobile summaries and the navigation drawer. The revised 390px dashboard keeps its research action in the first screen; the drawer exposes its own dialog, makes the background inert, traps Tab, and restores focus on Escape.

Saved research, settings, and drafts were preserved. The temporary subject edit used to test unsaved-state protection was discarded.
