# UI/UX learnings: B2B websites and dashboards

Lessons from rebuilding openreachout's marketing homepage and app dashboard. They are written to work for any product, so they can be folded into a general UI/UX skill. The rules below are what the owner asked for and approved during review. Where a rule came from a correction, the mistake it fixes is noted.

## 1. Where to find inspiration

### Component libraries and blocks (explore the whole site, not just the linked page)
- shadcn dashboard kit (MIT): https://shadcndashboard.dev/ · demos https://demos.shadcndashboard.dev/ · source https://github.com/shadcndashboard/shadcndashboard
  - Dashboards: `/dashboards/saas-ai`, `/modern`, `/ecommerce`, `/logistics`, `/health`, `/school`, `/restaurant` (try `?layout=horizontal`, `?layout=mini-sidebar`, `?mode=dark`)
  - Apps: `/apps/email`, `/kanban`, `/chats`, `/calendar`, `/contacts`, `/invoice/list`, `/notes`, `/tickets`, `/user-profile/profile`
  - Auth: `/auth/auth1/login`, `/register`, `/forgot-password`
- Intent UI design blocks: https://design.intentui.com (app shell: `/blocks/applications/app-shell`)
- BoardUI: https://www.boardui.com/components (for example `/components/radio`)
- Spectrum UI: https://ui.spectrumhq.in/docs (beam search: `/docs/beam-search`, charts: `/blocks/charts`; registry JSON at `/r/<name>.json`)
- Evil Charts: https://evilcharts.com/docs (radar: `/docs/echarts/radar-chart/static`; registry at `/r/`)
- loading.dev, loaders and spinners: https://loading.dev
- libraries.dev, avatar bots and other libraries: https://libraries.dev/bots · https://github.com/Jakubantalik/Libraries.dev
- Affect UI, agentic components: https://www.affectui.com/components/agent-cursors
  - The site has about 165 components. A few dozen are free and can be installed via `https://www.affectui.com/r/<name>.json`.
  - Most agent components are Pro (that endpoint returns 401). Study how those move and build original versions; never copy Pro source.
- ogimagecn blocks, Open Graph image templates (link not recorded)

### Visual inspiration
- Inspora: https://www.inspora.design/?category=Web (also Product, Branding, Motion, 3D, Illustration, Print)
- MCP tools, when available: `inspos` (real production sites, with `recommend`, `search_screens` and `get_screen`), `21st_dev` (components, plus `search_logo` for brand SVGs), `hugeicons` (icons).
- Reference product for a B2B lead tool: Lusha's homepage (link not recorded).

### Twitter / X: the best source for current design taste
The owner collected the strongest references (footers, heroes, dashboards, cards) from X/Twitter.
- Ask the user to share or log into their X account in the browser. Never ask for the password in chat.
- Search terms that work: "footer design", "homepage design", "landing page hero", "SaaS dashboard", "bento grid", "pricing section", "empty state", "agent UI".
- Scroll the results and screenshot the designs worth keeping. Take the layout, spacing and mood; don't copy brands, art or text.
- References the owner sent, by name: Makefolk, Keyline, goop, Ailix, FlowPilot, stickysocialproof, Carrow, Tessera dashboard, C17 lab, Ironclad Labs footer (pixel mountains), Sōra footer (dark, blurred colour glow).

### Brand logos ("Connects with" rows)
- Official logos are fine for a "works with" section. Keep the original colours and proportions, and don't imply a partnership.
- Sources, in order:
  1. svgl.app (`https://api.svgl.app?search=<name>`), which has current coloured marks.
  2. The brand's own site (favicon or `/media/brand`). This is how the Treg mark was found, at treg.to.
  3. simple-icons, which is monochrome and lacks OpenAI and Outlook.
- Web-search each brand's latest logo. Logos change; for example Gemini (rounded four-colour, 2025) and Microsoft 365 icons (October 2025).
- Check every downloaded SVG for `<script>`, `on*=` handlers and external `href`s before committing it.

## 2. Workflow that worked
1. Screenshot everything first, at desktop 1440, laptop 1024/1280, tablet 768 and phone 390. Review at 2× zoom.
2. Run an automated audit per page and width: horizontal overflow, elements past the right edge, clipped text and JS errors. Fix, then rerun until clean. Screenshots alone miss these.
3. Review each section close-up after every change, not just the full page.
4. Build components from data props, with labelled example data on marketing pages and only real data in the app.
5. Commit to `main` only after the build passes, the tests pass and the audit is clean.

## 3. Rules learned

### Layout and alignment
- Edge to edge: no rounded "page card" framed by a grey margin. The page and the app content run full-bleed, and the sidebar sits flush.
- Section rhythm: keep most sections white, but give some a subtle tint (violet-50, slate-50 with dots, sky-50, stone-50) to break up the page.
- Everything sits on one container width (`max-w-6xl` plus a fixed side gutter). Nav, sections and footer edges must line up.
- In table checkbox columns, the header checkbox and row checkboxes sit in an identical fixed-width cell and are vertically centred.
- Icons beside multi-line text are centred against the text (for example FAQ chevrons), not aligned to the top.
- Use container queries for app chrome. The sidebar takes width, so viewport breakpoints lie: base the header and fleet layouts on the content width (`@container`).
- Every multi-column grid needs `grid-cols-1` on mobile. A bare `grid` with only `md:grid-cols-*` overflows phones.
- On mobile, interleaved two-column flows must keep their reading order (steps 1 to 5); use `order-*` and `display: contents`.
- A wrapped pill must not leave stray dividers; hide the dividers below `sm`.
- Connectors (lines, ropes, strings) must actually meet their nodes. Measure the geometry, don't eyeball it.

### Spacing
- Busy demos are not packed into a grid. Lay steps out as a vertical timeline: number dot on a line, heading and one sentence, then the demo, alternating sides on desktop, with 64–80px between steps.
- Uniform heights for sibling cards (`h-14` rows, `mt-auto` footers), with no ragged bottoms.

### Typography and contrast
- Grey "AI slop" text is the most common complaint. Secondary text stays at or above about oklch(0.41) / #52525b. Never use `text-white/70` on busy backgrounds.
- Text over dithered or animated backgrounds is solid white and medium weight, with a soft text shadow.
- Eyebrows: avoid tiny grey "[ Label ]" text and also the dot + uppercase + letter-spaced violet pill (the owner calls that AI slop). Use an editorial marker instead: a mono section number in the accent colour, a short hairline, then the label in normal-case dark text ("02 ── Agent run"), numbered automatically with a CSS counter.
- Footer column titles are dark and semibold; the links are dark grey and turn violet on hover.
- Numbers use the body font with tabular figures. Animated counters must render in the same font and on the same baseline as static numbers.

### Controls
- Never ship the native `<select>` or checkbox. Always use the design system's Select and Checkbox (one shared `Dropdown` wrapper).
- Hover and active states must differ clearly: hover gets a faint tint, active gets a white tile with a shadow.
- Preset pickers (5/10/25/50) get a Custom option that reveals a − / input / + stepper, clamped to the backend limit.
- Row actions (edit, delete) on hover must also be reachable on touch, for example inside the expandable row details.

### Depth and motion
- App cards: a soft resting shadow, with a slightly deeper shadow and a 1px lift on hover.
- Micro-animations: staggered rise-in on load, progress rings drawing in, bars growing, counters counting up, buttons pressing in slightly on click. All are disabled under `prefers-reduced-motion`.
- Dialogs fade and pop in. Their inputs and buttons use the same sizes as the rest of the app.

### Footer
- Plain link-list footers look unfinished. Combine the final call to action and the footer in one full-width block: soft blurred colour glows, a faint dot texture, a large headline with two buttons, then link columns and a bottom bar, closed by a pixel or dither band.
- Match the site's theme. On a light site the footer is light; a dark footer on a light site was rejected.

### Agentic UI patterns (original builds, inspired by Affect UI)
- Agent cursors: several agents move at the same time, drifting while "reading", selecting text, then typing with the caret following. A label shows each agent's status and cost.
- Agent graph: agents and tools as a network, with a dot travelling along each link per call and an amber glow when a human is needed.
- Flame graph of a run: zoom by time or by cost, with a "where the money went" breakdown.
- Fleet: run cards with sub-agent trees.
- Plan before run (reorder, rename, remove), an approval card with a countdown that pauses on hover, research progress showing sources and the results forming, a fan-out grid of parallel lookups, and inline diffs accepted one by one with Y/N.
- In the app, show only real data: a header status pill ("3 need you"), a "Since you last looked" card, a call timeline per run and a cost breakdown per provider.

## 4. Gotchas
- A strict CSP (`style-src 'self'`) blocks components that inject `<style>`. Extract their CSS to files.
- Old global CSS overrides Tailwind; wrap it in `@layer base`.
- Base UI uses `data-orientation`. Add Tailwind custom variants for it.
- React roots mounted from a click handler crash (`removeChild`). Defer the swap with `setTimeout`, and give each view its own host element.
- Merge any remote commits on `main` before pushing (never force-push), and rebuild the generated assets after the merge.
