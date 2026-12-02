# Third-party source notices

## BoardUI

Source: https://github.com/BoardUI/boardui and https://www.boardui.com/docs/installation

Copyright (c) BoardUI contributors. MIT License.

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## Affect UI free components

Source: https://www.affectui.com/r/spinner.json and https://www.affectui.com/r/integration-beam.json

Copyright (c) Affect UI contributors. Free components distributed under the MIT License. The Agent Cursors Pro implementation is not included.

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## Package dependencies

React, React DOM, React Aria Components, Tailwind CSS, Hugeicons free stroke-rounded icons, Remix Icon, and build dependencies retain the licenses and notices distributed in their npm packages. The lockfile records exact versions. No paid Hugeicons styles or Affect UI Pro source are included.

## 2026 UI overhaul additions

- loading-dev (MIT), https://loading.dev: Radar spinner. Its CSS is extracted by `scripts/extract-loading-styles.mjs` into `src/components/loading/loading-dev.css` because the app CSP blocks injected style tags.
- bot-avatars (MIT, Jakub Antalik), https://libraries.dev/bots: canvas research agent avatar.
- Apache ECharts (Apache-2.0), styled after the EvilCharts static radar chart: example fit profile on the homepage.
- Patterns reimplemented in original code, with no source copied: Spectrum UI Beam Search (`src/ui/beam-field.jsx`) and BoardUI Radio Card (`src/ui/radio-cards.jsx`).
- BoardUI free registry items (https://www.boardui.com/r/*.json): Agent Thinking, Composer Loader, Command Palette, Kbd. Their animation rules were extracted from BoardUI globals.css into `src/components/application/boardui-agent.css`. `template-copy` is replaced by a local no-op shim.
- Spectrum UI free registry items (https://ui.spectrumhq.in/r/*.json): Number Ticker, Text States (its CSS was moved to `text-states.css` for the CSP), Recent Activity. Dependencies: motion, lucide-react.
- thinking-orbs (MIT, Jakub Antalik), https://libraries.dev/orbs: pipeline activity orbs.

## shadcn dashboard kit (2026 redesign)

- shadcndashboard (MIT, https://github.com/shadcndashboard/shadcndashboard): `src/components/ui/*` (shadcn base-nova components on Base UI), `src/hooks/use-mobile.ts`, `src/lib/utils.ts` and the theme tokens in `src/styles/shadcn.css`. App pages follow its free registry blocks: Sidebar 01, Dashboard Header 01, Datatable 01, Mail Application 01, Account Setting 01, Empty states. Block code was adapted, not copied verbatim.
- Base UI (MIT), class-variance-authority (Apache-2.0), clsx (MIT), lucide-react (ISC), recharts (MIT), @tanstack/react-table (MIT), react-resizable-panels (MIT), tw-animate-css (MIT).
- Geist and Geist Mono fonts (SIL OFL 1.1), served from `web/landing/fonts`.
