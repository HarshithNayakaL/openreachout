# OpenReachOut landing page

The public `/` route now uses a scoped charcoal/coral design with Bricolage Grotesque and DM Sans, alternating feature compositions, and free Hugeicons. Fonts and icons are served locally. No frontend framework, CDN, tracking script, or Rust dependency was added.

`web/landing/landing.js` renders the hero and handles audience examples, mobile navigation, and the brief handoff. `sections.js` supplies the feature grid, provider explorer, handoff explanation, and native FAQ disclosures. Landing CSS and token names preserve workspace styling.

The hero passes the entered brief through browser history state into the existing workspace textarea, then clears that state. It does not put the brief in a URL or make a provider request. The feature's **See the criteria** button calls the real, stateless `/api/requirements/preview` endpoint. It shows the interpreter's returned fields, with retryable errors. No list or operation is created by this preview.

The drafting-provider radio group explains the supported choices; it does not silently change workspace settings. Its settings link opens the actual configuration screen. The example introduction is labelled as an example, and nothing is sent. Paid research and saved work continue to use the existing backend access checks.

## Design references

These were explored for composition and interaction; their component source was not copied into the app.

- [Openbot](https://openbot.run/): product emphasis, large typography, restrained navigation.
- [Lusha](https://www.lusha.com/) and [Cognism](https://www.cognism.com/): clear research workflows and feature communication.
- [Inspo](https://inspomcp.dev/): Clay and Featurebase references for product-led visual hierarchy.
- [Spectrum beam search](https://ui.spectrumhq.in/docs/beam-search): focus-only motion on a useful input.
- [Loading](https://loading.dev/) and its scan example: small activity motion beside an actual request.
- [Libraries](https://libraries.dev/bots) and border-beam examples: state-driven motion; no mascot or unrelated decorative effect was added.
- [Evil Charts](https://evilcharts.com/docs/echarts/radar-chart/static): legible diagram styling. Qualification is shown as a labelled system diagram, without fabricated scores.
- [ogimagecn](https://www.ogimagecn.com/docs/blocks): varied visual composition and spacing.
- [BoardUI](https://www.boardui.com/components/radio): accessible single-selection behavior for the provider explorer.
- [Intent UI](https://design.intentui.com/blocks/applications/app-shell): hierarchy and control density.
- [21st.dev](https://21st.dev/community/components): browser WebMCP search, grid catalog, and feature-card reference metadata.

## Verification

Browser checks covered the audience examples, exact brief handoff to the existing form, stateless criteria preview (`software`, `India`, `founders`), provider selection, FAQ disclosures, mobile navigation, Escape, and corrected heading whitespace. Responsive controls were checked at 320, 390, 768, 1280, and 1920 CSS pixels, with no horizontal overflow.

Muted captions on feature surfaces have contrast ratios from 5.03:1 to 5.68:1. Motion uses transforms/opacity, a bounded focus beam, and a once-only feature reveal with a reduced-motion fallback. Native controls retain focus indicators. A no-script message explains the JavaScript requirement.

JavaScript syntax and `git diff --check` pass. Hallmark static inspection of the generated markup and landing styles reports zero open Floor failures, Reflex findings, or warnings. Its optional headless-render tier was unavailable because `puppeteer-core` was absent; rendering was inspected through the connected browser instead. Independent hero and finish reviews produced actionable fixes, all addressed and visually checked. Existing Rust/provider behavior was not changed by this frontend work.

To repeat the static design check:

```powershell
node .hallmark/audit.mjs
node C:/Users/Harsh/.agents/skills/hallmark/scripts/sloplint.mjs .hallmark/audit.html web/landing --genre modern-minimal
```

Font and icon notices are in `THIRD_PARTY_LICENSES.md` and the font asset directory.

## Feature-scene refinement, December 2

Revisited Lusha's enrichment, prospecting, and scoring scenes in the browser, then Spectrum's focused search interaction. Feature visuals now show a specific input, rule, and outcome. Upright foreground surfaces and offset sheet edges provide depth; floating, rocking, and rotating loops were removed following review.

Criteria fade in after the real preview response. Qualification outlines advance through the checks in order. Selecting or excluding the illustrative lead updates lookup eligibility and highlights the changed field. Draft highlights follow the source-context composition. These are short state transitions, with no billable evaluation simulated or triggered.

The motion control defaults to the device preference and remembers an explicit user choice locally. Replay controls follow that choice. Verified replay, motion pause/play, real criteria output, selection consequences, fixed panel transforms, contrast on the dark scene, and responsive overflow at 320, 390, 768, and 1280 pixels. JavaScript syntax, diff checks, and static design inspection pass; the existing headless-render limitation remains unchanged.
