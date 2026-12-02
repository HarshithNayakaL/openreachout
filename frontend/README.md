# OpenReachOut frontend

React and React Aria components, served as static assets by the existing Rust application.

- Install: `npm ci --prefix frontend`
- Build: `npm run build --prefix frontend`
- Run Rust: `cargo run` and open http://127.0.0.1:3000/
- Watch frontend changes: `npm run dev --prefix frontend`

The Vite build writes `web/client` and updates `web/index.html`. Commit both source and generated assets. Production serving does not require Node.

## UI and data boundaries

The homepage uses a real, stateless requirements interpreter. Example introduction copy and guided cursors are explicitly illustrations. They do not claim agents are running or provider results exist.

The research screen loads saved lists from the Rust API. Requirements preview does not spend credits. The existing owner-password dialog protects paid research and saved work. Existing lead review, context, drafts, exports, spending ceilings, and provider settings continue through the scoped controller bridge in `src/legacy`.

`src/ui/agent-document.jsx` is an original implementation inspired by the public Affect UI Agent Cursors preview. No Pro component source is included.

## Component sources

BoardUI free components were obtained from its documented registry at https://www.boardui.com/r/{name}.json. The exact source inventory is in `boardui-source.json`. Local adaptations raise small type to readable sizes, use the existing violet/citron/plum palette, and keep application behavior in the Rust API. `scripts/vendor-boardui.py` records the registry sources.

Affect UI free Spinner and Integration Beam came from https://www.affectui.com/r/spinner.json and https://www.affectui.com/r/integration-beam.json. Styles were extracted into external CSS for the existing Content Security Policy. Beam labels remain visible, and the graphic describes an illustration rather than live integrations.

Icons use the free stroke-rounded Hugeicons package. BoardUI retains its internal Remix icons. See THIRD_PARTY_LICENSES.md and dependency package notices.

The legacy extraction script preserves the existing workflow handlers while replacing only the page chrome. Run it only when deliberately refreshing the bridge from the old controller source.
