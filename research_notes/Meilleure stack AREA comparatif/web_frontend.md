# Web front-end technology choices for AREA (state as of 2026-12-02)

Method note for the report writer:
- **npm versions/dates** were pulled live from the npm registry (`https://registry.npmjs.org/<pkg>`) and **weekly downloads** from the npm downloads API (`https://api.npmjs.org/downloads/point/last-week/<pkg>`, week ending ~2026-12-01) on 2026-12-02. Where the downloads API rate-limited, the figure is missing (marked "n/a"), not invented.
- **GitHub stars/open issues/last push/archived flag** were pulled live from the GitHub REST API (`gh api repos/<owner>/<repo>`) on 2026-12-02.
- **js-framework-benchmark numbers** below were computed by me from the raw data file `webdriver-ts-results/src/results.ts` in the krausest repo (master, fetched 2026-12-02). I used the **unweighted** geometric mean of median "total" durations of the 9 CPU benchmarks, divided by `vanillajs-keyed`. The official site uses a **weighted** geometric mean (since Chrome 118), so my ratios are close to but not identical to the official table. The official interactive page could not be scraped (JS-rendered).
- Firecrawl's daily limit was hit during the research; WebSearch/WebFetch, the npm registry and the GitHub API were used instead.

---

## 1. UI framework (React 19 vs Vue 3, Svelte 5, SolidJS, Angular, Preact, Qwik, Lit)

### Takeaway
React (19.3.1) is the only option that combines (a) the largest ecosystem by an order of magnitude (252 M weekly downloads vs 25.7 M Vue, 12.4 M Solid, 9.7 M Svelte, 8.2 M Angular), (b) mature headless accessible component libraries (React Aria, Radix, Base UI), (c) the reference node-graph library (React Flow), and (d) a native mobile sibling (React Native/Expo) that can share hooks, state, i18n and the generated API client. Its weakness is raw runtime speed and bundle size: in krausest data it is ~1.8x vanilla vs ~1.1–1.3x for Solid/Svelte/Vue, and ships ~51 kB compressed vs 4.5–23 kB. For a CRUD/workflow-builder SPA these deltas are not the bottleneck.

### Cited Findings

**Versions, activity, popularity (npm + GitHub, 2026-12-02)**

| Framework | Latest version (date) | npm weekly downloads | GitHub stars | Open issues | Last push |
|---|---|---|---|---|---|
| React | `react` 19.3.1 (2026-10-14) | 252,477,519 | 253,022 (react/react) | 1,669 | 2026-12-01 |
| Vue | `vue` 3.5.46 (2026-11-20) | 25,710,381 | 55,221 (vuejs/core) | 998 | 2026-12-01 |
| Svelte | `svelte` 5.59.2 (2026-11-25) | 9,744,145 | 90,106 | 1,079 | 2026-12-01 |
| SolidJS | `solid-js` 2.0.4 (2026-11-25) | 12,376,634 | 37,050 | 76 | 2026-11-30 |
| Angular | `@angular/core` 22.3.2 (2026-12-01) | 8,205,724 | 101,665 | 989 | 2026-12-01 |
| Preact | `preact` 11.2.0 (2026-11-06) | 56,272,536 (inflated by transitive use) | 39,034 | 42 | 2026-12-01 |
| Qwik | `@builder.io/qwik` 1.20.4 (2026-11-09); v2 `@qwik.dev/core` still 2.0.0-rc.5 | 72,467 (v1) / 12,434 (v2) | 22,072 | 178 | 2026-12-01 |
| Lit | `lit` 3.3.3 (2026-05-14) | 9,530,103 | 21,905 | 755 | 2026-11-05 |

Sources: [npm react](https://www.npmjs.com/package/react), [npm vue](https://www.npmjs.com/package/vue), [npm svelte](https://www.npmjs.com/package/svelte), [npm solid-js](https://www.npmjs.com/package/solid-js), [npm @angular/core](https://www.npmjs.com/package/@angular/core), [npm preact](https://www.npmjs.com/package/preact), [npm @builder.io/qwik](https://www.npmjs.com/package/@builder.io/qwik), [npm @qwik.dev/core](https://www.npmjs.com/package/@qwik.dev/core), [npm lit](https://www.npmjs.com/package/lit), [npm downloads API](https://api.npmjs.org/downloads/point/last-week/react), GitHub: [react](https://github.com/facebook/react), [vuejs/core](https://github.com/vuejs/core), [svelte](https://github.com/sveltejs/svelte), [solid](https://github.com/solidjs/solid), [angular](https://github.com/angular/angular), [preact](https://github.com/preactjs/preact), [qwik](https://github.com/QwikDev/qwik), [lit](https://github.com/lit/lit)

- Note: `gh api repos/facebook/react` resolves to `react/react` (the repo has moved org) — [GitHub API](https://github.com/react/react).
- Qwik v2 is still a release candidate (2.0.0-rc.5, 2026-11-09) more than a year into its cycle; v1 has 72k weekly downloads — [npm @qwik.dev/core](https://www.npmjs.com/package/@qwik.dev/core).
- Lit's last release is 3.3.3 from 2026-05-14 (~6.5 months before cut-off) — [npm lit](https://www.npmjs.com/package/lit).

**js-framework-benchmark (krausest), latest official round Chrome 158, published 2026-11-22**
- Chrome 158 results published 2026-11-22; 213 keyed implementations (vs 201 for Chrome 156); non-keyed retired — [krausest release chrome158](https://github.com/krausest/js-framework-benchmark/releases/tag/chrome158); official page [chrome158.html](https://krausest.github.io/js-framework-benchmark/2026/chrome158.html).
- Overall score officially = weighted geometric mean since Chrome 118 — [krausest README](https://cdn.jsdelivr.net/gh/krausest/js-framework-benchmark@master/README.md).
- My computation from the repo's raw results (unweighted geomean of 9 CPU benchmarks vs vanilla; memory in MB; size in kB; first paint in ms) — [results.ts](https://github.com/krausest/js-framework-benchmark/blob/master/webdriver-ts-results/src/results.ts):

| Implementation (exact label) | CPU geomean vs vanilla | Ready mem (MB) | Run 1k mem (MB) | Size compressed (kB) | First paint (ms) |
|---|---|---|---|---|---|
| vanillajs-keyed | 1.00 | 0.58 | 1.87 | 2.5 | 52.5 |
| vue-vapor-v3.6.0-rc.5 | 1.07 | 0.76 | 3.09 | 18.7 | 85.1 |
| inferno-v10.0.0 | 1.08 | 0.63 | 2.57 | 9.3 | 67.7 |
| solid-v1.9.3 | 1.11 | 0.60 | 2.67 | 4.5 | 47.5 |
| solid-next-v2.0.0-rc.18 | 1.12 | 0.74 | 2.87 | 20.3 | 86.6 |
| svelte-v5.42.1 | 1.19 | 0.67 | 2.86 | 9.7 | 61.8 |
| vue-v3.5.39 | 1.26 | 0.87 | 3.91 | 23.3 | 94.8 |
| lit-v3.2.0 | 1.29 | 0.72 | 2.76 | 7.3 | 58.6 |
| preact-signals-v11.0.0 + 2.3.1 | 1.34 | 0.70 | 4.81 | 8.3 | 52.0 |
| angular-cf-v22.2.2 | 1.50 | 1.63 | 4.54 | 44.7 | 159.4 |
| angular-cf-signals-nozone-v22.2.2 | 1.62 | 1.14 | 3.62 | 33.8 | 127.6 |
| preact-hooks-v11.0.0 | 1.75 | 0.63 | 3.26 | 5.9 | 60.3 |
| react-hooks-v19.2.0 | 1.79 | 1.18 | 4.39 | 51.4 | 228.9 |
| react-compiler-hooks-v19.0.0 | 1.88 | 1.16 | 4.52 | 50.0 | 219.3 |
| react-zustand-v19.0.0 + 5.0.2 | 1.89 | 1.18 | 6.07 | 49.8 | 213.0 |
| qwik-v1.20.2 | 3.01 | 0.86 | 9.90 | 30.5 | 104.0 |

- Caveat: Nolan Lawson argues the benchmark measures a narrow table-rendering workload and is not representative of app-level performance — [Nolan Lawson, "The greatness and limitations of the js-framework-benchmark" (2024-10-13)](https://nolanlawson.com/2024/10/13/the-greatness-and-limitations-of-the-js-framework-benchmark/).
- A third-party article (Sep 2026) quotes ~1.1x Solid, ~1.8x React, ~1.2x Svelte vs vanilla — consistent with my computation but not traceable to the official page — [tech-insider.org](https://tech-insider.org/solidjs-vs-react-vs-svelte-2026/).

**State of JS 2025 (survey 2025-09-24 → 2025-11-10, 13,002 responses; results published 2026-02-03)**
- Usage rankings unchanged except Alpine.js and HTMX switching places; React tops the list of front-end pain points — [State of JS 2025 front-end frameworks](https://2025.stateofjs.com/en-US/libraries/front-end-frameworks/).
- Solid "may only be used by 10% of respondents" but has "the highest satisfaction for five years running"; Qwik "continues to lose ranks"; Preact and Solid gained in Interest — [State of JS 2025 front-end frameworks](https://2025.stateofjs.com/en-US/libraries/front-end-frameworks/).
- Front-end framework happiness average 3.7/5 (11,952 respondents); average 2.6 frameworks used per respondent (median 2) — [State of JS 2025](https://2025.stateofjs.com/en-US/libraries/front-end-frameworks/).
- Survey dates and count (13,002) from the official About page; a blog claiming 25,000+ responses conflicts with it — [State of JS 2025 About](https://2025.stateofjs.com/en-US/about/); secondary coverage [InfoQ March 2026](https://www.infoq.com/news/2026/03/state-of-js-survey-2025).
- Per-framework retention/satisfaction percentages could not be extracted (charts are JS-rendered) — see Gaps.

**Accessible component libraries per framework (npm, 2026-12-02)**

| Framework | Library | Latest (date) | Weekly downloads |
|---|---|---|---|
| React | `react-aria-components` (Adobe) | 1.22.1 (2026-10-09) | 7,675,224 |
| React | `@radix-ui/react-dialog` (Radix Primitives) | 1.3.1 (2026-10-12) | n/a |
| React | `@base-ui/react` (Base UI, stable 1.x) | 1.9.0 (2026-10-09) | n/a |
| React | `@ark-ui/react` | 5.40.1 (2026-11-23) | n/a |
| Vue | `reka-ui` (ex-Radix Vue) | 2.12.0 (2026-11-27) | n/a |
| Vue | `@headlessui/vue` | 1.7.23 (**2024-09-09**, no release in 2+ years) | 3,235,613 |
| Svelte | `bits-ui` | 2.22.0 (2026-11-21) | 1,673,769 |
| Svelte | `melt` (Melt UI next) | 0.44.0 (2026-01-04, pre-1.0) | n/a |
| Solid | `@kobalte/core` | 2.0.0 (2026-11-28, days old) | n/a |
| Angular | `@angular/cdk` / `@angular/material` | 22.3.0 (2026-11-18) | n/a / 3,160,997 |

Sources: [npm react-aria-components](https://www.npmjs.com/package/react-aria-components), [npm @radix-ui/react-dialog](https://www.npmjs.com/package/@radix-ui/react-dialog), [npm @base-ui/react](https://www.npmjs.com/package/@base-ui/react), [npm @ark-ui/react](https://www.npmjs.com/package/@ark-ui/react), [npm reka-ui](https://www.npmjs.com/package/reka-ui), [npm @headlessui/vue](https://www.npmjs.com/package/@headlessui/vue), [npm bits-ui](https://www.npmjs.com/package/bits-ui), [npm melt](https://www.npmjs.com/package/melt), [npm @kobalte/core](https://www.npmjs.com/package/@kobalte/core), [npm @angular/cdk](https://www.npmjs.com/package/@angular/cdk), [npm @angular/material](https://www.npmjs.com/package/@angular/material)
- Note: the old package name `@base-ui-components/react` stopped at 1.0.0-rc.0 (2025-12-04); Base UI now publishes as `@base-ui/react` — [npm @base-ui-components/react](https://www.npmjs.com/package/@base-ui-components/react).

**Mobile siblings (npm, 2026-12-02)**
- `react-native` 0.88.1 (2026-10-27); `expo` 58.1.0 (2026-11-26), 16,440,244 weekly downloads — [npm react-native](https://www.npmjs.com/package/react-native), [npm expo](https://www.npmjs.com/package/expo).
- `nativescript-vue` 3.1.3 (2026-10-26) — [npm nativescript-vue](https://www.npmjs.com/package/nativescript-vue).
- `@capacitor/core` 9.0.0 (2026-11-30); `@ionic/react` 9.0.14 (2026-11-25) — [npm @capacitor/core](https://www.npmjs.com/package/@capacitor/core), [npm @ionic/react](https://www.npmjs.com/package/@ionic/react).
- Framework-agnostic sharing layers exist for every option: `@tanstack/react-query` 5.108.4, `@tanstack/vue-query` 5.108.4, `@tanstack/svelte-query` 6.4.7 (457,468/wk) — [npm @tanstack/vue-query](https://www.npmjs.com/package/@tanstack/vue-query), [npm @tanstack/svelte-query](https://www.npmjs.com/package/@tanstack/svelte-query).

**OpenAPI client generators (shared web + mobile)**
- `@hey-api/openapi-ts` 0.99.0 (2026-06-22, still 0.x), 7,343,188/wk; `orval` 8.51.0 (2026-11-30), 4,124,749/wk; `openapi-typescript` 7.13.0 (2026-02-11) — [npm @hey-api/openapi-ts](https://www.npmjs.com/package/@hey-api/openapi-ts), [npm orval](https://www.npmjs.com/package/orval), [npm openapi-typescript](https://www.npmjs.com/package/openapi-typescript).

### Inferences
- **Why React over Vue 3**: Vue is the strongest runner-up (faster in krausest, 1.26x vs 1.79x; 23 kB vs 51 kB; Vapor mode 1.07x), and Vue Flow now lives under xyflow (see §4). But Vue's mobile path is weaker: NativeScript-Vue is a niche runtime and Capacitor/Ionic is a WebView, not a native Android client; Headless UI for Vue has had no release since 2024-09. React lets the Android client (React Native/Expo) reuse hooks, Zustand stores, TanStack Query hooks, i18next resources and the generated OpenAPI client verbatim.
- **Why not Svelte 5**: good perf (1.19x, 9.7 kB) and Bits UI is active, but no first-party native mobile target (Svelte Native is NativeScript-based and small — not verified this session), Svelte Flow has ~370k weekly downloads vs 21 M for React Flow, and runes-based code cannot be reused in a React Native client.
- **Why not SolidJS**: top satisfaction and near-vanilla perf, but Solid 2.0 is weeks old (2.0.4, 2026-11-25), Kobalte 2.0.0 was released 2026-11-28, no maintained node-graph library comparable to xyflow, and no native mobile sibling. High churn risk for a 2026–2027 student project.
- **Why not Angular 22**: full framework with CDK a11y primitives, but heaviest bundle in this set after React (44.7 kB compressed, first paint 159 ms), no native Android sibling (Ionic/Capacitor = WebView, NativeScript-Angular niche), and no xyflow port.
- **Why not Preact**: tiny (5.9 kB) but hooks variant benchmarks at 1.75x — no faster than React in practice — and React-ecosystem libs need `preact/compat`; React Native cannot use Preact.
- **Why not Qwik**: designed for SSR/resumability (irrelevant for a separate SPA client), worst krausest score in this set (3.01x), v2 stuck in RC, falling satisfaction per State of JS.
- **Why not Lit**: Web Components are good for design systems but lack accessible-primitive libraries of React Aria's depth; Shadow DOM complicates ARIA cross-root references (`aria-labelledby` across shadow roots) — general knowledge, not verified this session.
- Hiring/longevity: React's download share (~10x Vue, ~30x Angular on npm) is the best available proxy for job-market demand; no 2026 job-board data was gathered.

### Gaps
- Exact State of JS 2025 retention/satisfaction percentages per framework (charts JS-rendered; not in text extraction). Raw data may be in the Devographics GitHub repo — not fetched.
- Official weighted krausest scores for Chrome 158 (page is JS-rendered); my unweighted ratios are a proxy. The `results.ts` on master may mix runs (some labels show older versions, e.g. react-compiler 19.0.0, lit 3.2.0).
- Weekly downloads for `react-native`, `@radix-ui/*`, `reka-ui`, `@kobalte/core`, `@base-ui/react`, `@angular/cdk` (npm API rate-limited).
- Svelte Native status and React Native "react-strict-dom"/shared-UI maturity not checked.
- No hiring data (Indeed/LinkedIn/Stack Overflow 2026) collected.

---

## 2. Build tool (Vite vs Rsbuild/Rspack, Webpack, Parcel, Turbopack)

### Takeaway
Vite 8 (8.4.0, Rolldown-based) is the de facto default: 270 M weekly downloads, Rolldown itself at 174 M/wk, official claims of 10–30x faster production builds than the Rollup era. Rsbuild/Rspack is the credible alternative (mainly for webpack migrations), Webpack is legacy-but-used, Parcel is slowing (last release Feb 2026), and Turbopack is only usable inside Next.js (a full-stack framework the brief discourages).

### Cited Findings

| Tool | Latest (date) | npm weekly downloads | Notes |
|---|---|---|---|
| Vite | `vite` 8.4.0 (2026-11-26) | 269,979,103 | 84,270 GitHub stars, 848 open issues |
| Rolldown | `rolldown` 1.3.4 (2026-11-26) | 173,719,133 | Vite 8's bundler |
| Rspack | `@rspack/core` 2.3.5 (2026-12-01) | 11,510,494 | |
| Rsbuild | `@rsbuild/core` 2.3.7 (2026-12-01) | 2,596,099 | 3,426 stars (web-infra-dev/rsbuild) |
| Webpack | `webpack` 5.113.0 (2026-11-19) | 70,166,541 | |
| Parcel | `parcel` 2.16.4 (**2026-02-02**) | 387,342 | no release for ~10 months |
| Turbopack | ships inside `next` 16.4.6 (2026-11-09) | (next: 81,903,486) | no standalone SPA package |

Sources: [npm vite](https://www.npmjs.com/package/vite), [npm rolldown](https://www.npmjs.com/package/rolldown), [npm @rspack/core](https://www.npmjs.com/package/@rspack/core), [npm @rsbuild/core](https://www.npmjs.com/package/@rsbuild/core), [npm webpack](https://www.npmjs.com/package/webpack), [npm parcel](https://www.npmjs.com/package/parcel), [npm next](https://www.npmjs.com/package/next), [GitHub vitejs/vite](https://github.com/vitejs/vite), [GitHub rsbuild](https://github.com/web-infra-dev/rsbuild)

- Vite 8 (stable announced March 2026) replaces esbuild+Rollup with Rolldown; Vite team says Rolldown is 10–30x faster than Rollup; Linear's production build went 46 s → 6 s, Ramp −57%; Rolldown binary ~5 MB larger than esbuild+Rollup — [Vite 8 announcement](https://vite.dev/blog/announcing-vite8.html); [Vite 8 beta post](https://vite.dev/blog/announcing-vite8-beta); press: [The Register 2026-03-16](https://theregister.com/2026/03/16/vite_8_rolldown), [InfoQ May 2026](https://infoq.com/news/2026/05/vite-v8-rust/).
- Independent real-world gains are smaller: a Vue app CI build ~34 s → ~7 s (~5x), with a warning that small apps won't see the headline multiplier — [certificates.dev](https://certificates.dev/blog/migrating-to-vite-8-rolldown); a single unverified report found Vite 8 dev-server start slower (954 ms vs 710 ms) on a small app — [DEV](https://dev.to/curioustore_48788631d0e2e/vite-8s-rolldown-makes-builds-13x-faster-not-the-dev-server-2l3a).
- State of JS 2025 coverage: "webpack is unpopular – but most used" — [heise](https://heise.de/-11171168).
- Vitest (shares Vite config/pipeline) has 177,992,283 weekly downloads — [npm vitest](https://www.npmjs.com/package/vitest).

### Inferences
- For a ~50-component SPA, build time differences between Vite 8 and Rsbuild are seconds; the decisive arguments are ecosystem (Vitest, React plugin, Storybook, PWA plugins all Vite-first) and zero-config.
- Rsbuild is the best "why not": comparable Rust speed, but ~100x fewer downloads than Vite and value is mostly for webpack-config compatibility, which a greenfield project doesn't need.

### Gaps
- No neutral, current (Dec 2026) head-to-head benchmark of Vite 8 vs Rsbuild 2 was fetched (the Rspack team's own benchmark repo was not consulted).
- Turbopack standalone status outside Next.js not verified beyond absence of a standalone npm package.

---

## 3. Routing, server-state and client-state

### Takeaway
React Router 8 (8.5.3) and TanStack Router (1.170.x) are both healthy; TanStack Query 5 dominates server-state (84 M/wk) and pairs with Orval/Hey API generated clients and works identically in React Native. Zustand 5 (88.5 M/wk) is the lightest mainstream client-state store. Apollo is GraphQL-only and irrelevant for an OpenAPI REST API.

### Cited Findings

| Category | Package | Latest (date) | Weekly downloads |
|---|---|---|---|
| Router | `react-router` | 8.5.3 (2026-11-24) | 75,538,679 |
| Router | `@tanstack/react-router` | 1.170.46 (2026-10-22) | 28,447,304 |
| Router | `wouter` | 3.13.0 (2026-09-30) | 2,624,402 |
| Server state | `@tanstack/react-query` | 5.108.4 (2026-11-23) | 84,027,322 |
| Server state | `swr` | 2.5.1 (2026-08-12) | 24,250,183 |
| Server state | `@reduxjs/toolkit` (RTK Query) | 2.16.0 (2026-11-29) | 47,805,549 |
| Server state | `@apollo/client` | 4.3.8 (2026-11-09) | 8,004,086 |
| Client state | `zustand` | 5.1.0 (2026-11-06) | 88,509,114 |
| Client state | `jotai` | 3.1.0 (2026-12-01) | 10,053,966 |

Sources: [npm react-router](https://www.npmjs.com/package/react-router), [npm @tanstack/react-router](https://www.npmjs.com/package/@tanstack/react-router), [npm wouter](https://www.npmjs.com/package/wouter), [npm @tanstack/react-query](https://www.npmjs.com/package/@tanstack/react-query), [npm swr](https://www.npmjs.com/package/swr), [npm @reduxjs/toolkit](https://www.npmjs.com/package/@reduxjs/toolkit), [npm @apollo/client](https://www.npmjs.com/package/@apollo/client), [npm zustand](https://www.npmjs.com/package/zustand), [npm jotai](https://www.npmjs.com/package/jotai)

- krausest: `react-zustand` 1.89x vs `react-hooks` 1.79x — Zustand adds negligible CPU overhead over plain hooks — [results.ts](https://github.com/krausest/js-framework-benchmark/blob/master/webdriver-ts-results/src/results.ts) (my computation, see method note).

### Inferences
- TanStack Query + an OpenAPI generator (Orval can emit TanStack Query hooks; Hey API has a TanStack Query plugin — general knowledge, not re-verified this session) gives typed hooks reusable in React Native unchanged — the largest code-sharing win.
- SWR: fewer features (mutations/devtools/infinite+optimistic patterns) and slower release cadence (last release Aug 2026). RTK Query: pulls in Redux; fine but heavier conceptual load. Apollo: GraphQL only.
- Router choice is a close call: React Router 8 (data mode) has 2.7x the downloads of TanStack Router. Neither router is shared with mobile (React Native uses React Navigation/Expo Router), so router choice is web-only. TanStack Router's advantage is fully typed search params; React Router's is ubiquity.
- Signals: React has no first-party signals; Preact signals/Solid signals are not options inside React without adapters.

### Gaps
- React Router v8 "data mode" feature set and changelog were not fetched this session (only version confirmed).
- No bundle-size measurements (bundlephobia/pkg-size) collected for these libraries.

---

## 4. Node-graph / workflow-builder libraries and accessibility

### Takeaway
xyflow is the only actively-maintained, multi-framework, MIT node-graph library with documented accessibility (keyboard focus/selection/arrow-key moving, ARIA live region, localisable aria labels, tap/click-to-connect). As of 2026-11-16 it ships React (13.x), Svelte (2.x) **and Vue (2.x, Vue Flow merged into xyflow; old repo archived)**. However, no library makes a free-form canvas WCAG-compliant on its own, and keyboard *creation* of connections is not documented. Given AREA's constrained topology (linear chain + one 2-branch condition), a **vertical step list (Zapier/IFTTT style) built with standard form controls is the most defensible WCAG 2.2 AA choice**, with React Flow optional as a read-only/secondary visualisation.

### Cited Findings

**Maintenance data (npm + GitHub, 2026-12-02)**

| Library | Package / version (date) | Weekly downloads | GitHub stars / open issues / last push | Licence notes |
|---|---|---|---|---|
| React Flow | `@xyflow/react` 13.0.3 (2026-11-23); 13.0.0 released 2026-11-16 | 20,969,199 | xyflow/xyflow 39,218 / 133 / 2026-11-23 | MIT |
| Svelte Flow | `@xyflow/svelte` 2.0.3 (2026-11-23) | 369,736 | (same monorepo) | MIT |
| Vue Flow | now `@xyflow/vue` 2.0.0 (2026-11-16) → 2.0.3; legacy `@vue-flow/core` 1.48.2 (2026-01-28) | legacy: 1,122,459 | bcakmakoglu/vue-flow **archived**: "Vue Flow has a new home! We just joined xyflow" | MIT |
| Rete.js | `rete` 2.0.6 (**2025-06-30**) | 117,714 | 12,326 / 10 / 2026-12-01 | MIT |
| JointJS | `@joint/core` 4.3.4 (2026-10-27) | 81,793 | 5,403 / 74 / 2026-12-01 | core MPL/open; JointJS+ commercial (not re-verified) |
| GoJS | `gojs` 4.0.6 (2026-11-27) | 203,633 | — | commercial licence (not re-verified) |
| Drawflow | `drawflow` 0.0.60 (**2024-09-03**) | 25,173 | 6,178 / **274** / **2024-10-19** | MIT, effectively unmaintained |
| Reaflow | `reaflow` 5.4.1 (**2025-04-08**) | 30,678 | 2,493 / 89 / 2025-06-04 | stale |

Sources: [npm @xyflow/react](https://www.npmjs.com/package/@xyflow/react), [npm @xyflow/svelte](https://www.npmjs.com/package/@xyflow/svelte), [npm @vue-flow/core](https://www.npmjs.com/package/@vue-flow/core), [GitHub bcakmakoglu/vue-flow (archived)](https://github.com/bcakmakoglu/vue-flow), [xyflow releases](https://github.com/xyflow/xyflow/releases), [npm rete](https://www.npmjs.com/package/rete), [npm @joint/core](https://www.npmjs.com/package/@joint/core), [npm gojs](https://www.npmjs.com/package/gojs), [npm drawflow](https://www.npmjs.com/package/drawflow), [npm reaflow](https://www.npmjs.com/package/reaflow), GitHub: [xyflow](https://github.com/xyflow/xyflow), [rete](https://github.com/retejs/rete), [joint](https://github.com/clientIO/joint), [Drawflow](https://github.com/jerosoler/Drawflow), [reaflow](https://github.com/reaviz/reaflow)
- Note: a web search found no archive notice for Vue Flow (search index was stale); the GitHub API (archived=true, description above) and the `@xyflow/vue@2.0.0` release on 2026-11-16 are the primary evidence — [xyflow release @xyflow/vue@2.0.0](https://github.com/xyflow/xyflow/releases/tag/%40xyflow%2Fvue%402.0.0).
- React Flow 13 major changes are API/perf-focused (split stores: `useNodesStore`, `useEdgesStore`, …; `getNodeConnections` aligned across frameworks); no new accessibility features are listed in the 13.0.0 changelog — [xyflow react CHANGELOG](https://github.com/xyflow/xyflow/blob/main/packages/react/CHANGELOG.md).
- Earlier fix: "Update an ongoing connection when user moves node with keyboard" (PR #5635) — [CHANGELOG](https://github.com/xyflow/xyflow/blob/main/packages/react/CHANGELOG.md).

**React Flow accessibility (official docs)**
- "By default, all nodes and edges are keyboard-focusable and operable"; Tab to nodes/edges, Enter/Space select, Escape clears, arrow keys move selected node (Shift = faster); `disableKeyboardA11y` disables arrow movement; focusing a node auto-pans it into view — [React Flow Accessibility](https://reactflow.dev/learn/advanced-use/accessibility).
- `A11yDescriptions` includes an `aria-live="assertive"` region announcing node movements; `ariaLabelConfig` lets you localise all a11y strings (node/edge descriptions, controls, minimap, handle) — useful for the 2-language requirement — [React Flow Accessibility](https://reactflow.dev/learn/advanced-use/accessibility).
- The docs claim React Flow "can help you meet key WCAG 2.1 AA criteria when properly implemented" — help, not a conformance claim — [React Flow Accessibility](https://reactflow.dev/learn/advanced-use/accessibility).
- Click/tap-to-connect: "connect nodes on a touch device by tapping two handles in a row", toggled by the `connectOnClick` prop (supported since v10) — [React Flow Touch Device example](https://reactflow.dev/examples/interaction/touch-device); [React Flow 11.5 blog](https://reactflow.dev/blog/react-flow-v-11-5).
- Keyboard-only connection creation is not documented in the accessibility page; a long-standing issue proposes a "press c for connect mode" design — [xyflow issue #1033](https://github.com/xyflow/xyflow/issues/1033).

**WCAG 2.2 SC 2.5.7 Dragging Movements (Level AA)**
- "All functionality that uses a dragging movement for operation can be achieved by a single pointer without dragging, unless dragging is essential or the functionality is determined by the user agent and not modified by the author." — [W3C Understanding 2.5.7](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html).
- W3C's own examples match workflow-builder needs: connect items by clicking one in each column (line drawn automatically); reorder a list via adjacent up/down controls; Kanban move via select + arrow button. Sufficient technique G219 — [W3C Understanding 2.5.7](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html).

**How commercial editors fare**
- n8n (canvas editor built on Vue Flow — not re-verified this session): a blind user reports n8n is "currently impossible to create, configure, manage, and edit workflows" with a screen reader because the UI is "visual and primarily drag and drop" — [n8n community forum](https://community.n8n.io/t/accessibility-compliance-issues-for-blind-people-using-screen-reader/248003).
- n8n: a one-handed user reports a version change removed pan-by-left-drag, breaking their access (v1.122.4 context) — [n8n community forum](https://community.n8n.io/t/accessibility-request-please-bring-back-pan-by-default-mode-for-users-with-one-hand-important-accessibility-need/209138).
- Figma had to add synthetic DOM elements mirroring the canvas plus keyboard insert/move to make a canvas usable with screen readers — illustrates the cost of canvas a11y — [Figma blog](https://www.figma.com/blog/building-accessibility-into-a-canvas-based-product/); [Figma keyboard features](https://www.figma.com/blog/introducing-keyboard-accessibility-features/).
- Zapier: no product accessibility statement/VPAT for the Zap editor was found by search; the only Zapier hit was a docs-writing a11y guideline — [Zapier docs a11y guideline](https://docs.zapier.com/.cursor/skills/accessibility-inclusivity/SKILL).

### Inferences
- AREA's graph is a constrained shape (trigger → actions, ≤1 condition with 2 branches). A vertical ordered list of step "cards" (each a `<section>`/`<li>` with headings, native `<select>`/combobox for service/action, "Add step"/"Move up/down" buttons, a branch rendered as two nested lists) satisfies SC 2.1.1 Keyboard and 2.5.7 by construction (no dragging at all), uses React Aria/Radix primitives already audited, and is what Zapier's and IFTTT's main editors look like (Zapier/IFTTT layout: prior knowledge, not re-verified this session). A canvas is only "needed" for arbitrary DAGs (n8n/Make/Node-RED), which AREA does not have.
- If a canvas is still wanted (for "graph" bonus visuals), React Flow is the only candidate with: MIT licence, 21 M weekly downloads, active releases (13.0.3 on 2026-11-23), keyboard node focus/move, localisable a11y strings and `connectOnClick` (single-pointer alternative for 2.5.7). Keyboard connection creation and SR-meaningful edge descriptions must be built by the team.
- Why not the others: Vue Flow/Svelte Flow = same engine but tie you to Vue/Svelte (and Vue Flow just went through a breaking 2.0 migration); Rete.js = last npm release 2025-06, no documented a11y; JointJS/GoJS = commercial tiers, SVG/canvas diagram focus; Drawflow = no release since 2024-09, 274 open issues; Reaflow = no release since 2025-04.
- Key-path mapping (`{{ trigger.subject }}`) is better served by an accessible combobox/autocomplete (React Aria `ComboBox` or a "insert variable" menu button) than by drag-and-drop pills — again avoiding 2.5.7 issues.

### Gaps
- No official accessibility statement found for Zapier, Make, Pipedream or IFTTT; n8n has no official one found either (only community reports).
- Confirmation that n8n's canvas uses Vue Flow, and Make/Pipedream editor architecture, not verified this session.
- Svelte Flow / `@xyflow/vue` accessibility docs parity with React Flow not checked (likely shared via `@xyflow/system` 1.0.1, released 2026-11-23 — [xyflow releases](https://github.com/xyflow/xyflow/releases) — but unverified).
- JointJS / GoJS licence terms and a11y features not re-verified.

---

## 5. Internationalisation

### Takeaway
i18next + react-i18next is the safe default (35.6 M / 26.3 M weekly downloads) and the only one whose same JSON resources and API run unchanged in React Native. Paraglide JS 3 is the size champion (compiled, tree-shakable) but its advantage only appears with many locales/messages; with 2 languages it overtakes i18next only beyond ~1,250 messages per its own docs. FormatJS (react-intl) and Lingui are full-ICU alternatives.

### Cited Findings

| Library | Latest (date) | Weekly downloads |
|---|---|---|
| `i18next` | 27.2.10 (2026-11-27) | 35,554,926 |
| `react-i18next` | 18.0.3 (2026-11-19) | 26,266,970 |
| `react-intl` (FormatJS) | 12.2.3 (2026-12-01) | 4,538,005 |
| `@lingui/core` | 6.12.0 (2026-11-03) | 2,638,901 |
| `@inlang/paraglide-js` | 3.2.2 (2026-11-10) | 1,304,437 |
| `vue-i18n` | 11.4.24 (2026-11-26) | n/a |
| `svelte-i18n` | 4.0.1 (**2024-10-21**) | n/a |
| `@solid-primitives/i18n` | 3.0.1 (2026-11-24) | 481,559 |

Sources: [npm i18next](https://www.npmjs.com/package/i18next), [npm react-i18next](https://www.npmjs.com/package/react-i18next), [npm react-intl](https://www.npmjs.com/package/react-intl), [npm @lingui/core](https://www.npmjs.com/package/@lingui/core), [npm @inlang/paraglide-js](https://www.npmjs.com/package/@inlang/paraglide-js), [npm vue-i18n](https://www.npmjs.com/package/vue-i18n), [npm svelte-i18n](https://www.npmjs.com/package/svelte-i18n), [npm @solid-primitives/i18n](https://www.npmjs.com/package/@solid-primitives/i18n)

- Paraglide claims "up to 70% smaller i18n bundle sizes than runtime libraries" (47 KB vs 205 KB for 5 locales/200 messages) — [Paraglide README (v2.21.0)](https://unpkg.com/@inlang/paraglide-js@2.21.0/README.md) (vendor claim, v2-era).
- Paraglide's own scaling page: never overtakes i18next with 1 language; with 2 languages overtakes at ~1,250 messages; with 5 languages at ~400 — [inlang Paraglide scaling](https://inlang.com/m/gerre34r/library-inlang-paraglideJs/scaling).
- Mechanism: i18next ships all loaded translations; Paraglide compiles each key to a function so unused messages are tree-shaken — [DEV: Why I replaced i18next with Paraglide](https://dev.to/cordlesswool/why-i-replaced-i18next-with-paraglidejs-22d2).
- A competitor (Intlayer) benchmark reports Paraglide/Intlayer "6–10 times lighter" than i18next/next-intl in some setups — treat as biased — [Intlayer Svelte benchmark](https://intlayer.org/doc/benchmark/svelte).

### Inferences
- With 2 languages and a few hundred strings (AREA scale), Paraglide's bundle win is near zero by its own numbers; i18next's advantages (RN-identical API, lazy namespaces, ICU via `i18next-icu`, pluralisation, huge community) dominate.
- `lang` attribute switching (`<html lang>`) and localising React Flow/React Aria a11y strings are WCAG 3.1.1/3.1.2 items regardless of library.

### Gaps
- No neutral 2026 bundle-size measurement of i18next vs react-intl vs Lingui vs Paraglide v3 was found.
- RN compatibility of Paraglide 3 / Lingui 6 not verified this session (i18next RN use is general knowledge).

---

## 6. Accessibility testing tools for the committed audit

### Takeaway
axe-core is the engine to standardise on (110 M weekly downloads; also used by Lighthouse), run in CI via `@axe-core/playwright` (26 M/wk). Automated tools catch roughly a third to a half of issues; Deque's own (vendor) figure is 57.38% of issues by volume across ~2,000 audits — so the audit must add manual keyboard + screen-reader passes.

### Cited Findings

| Tool | Latest (date) | Weekly downloads |
|---|---|---|
| `axe-core` | 4.14.1 (2026-11-16) | 110,203,993 |
| `@axe-core/playwright` | 4.14.1 (2026-11-24) | 26,038,464 |
| `lighthouse` | 13.6.0 (2026-10-27) | n/a |
| `pa11y` | 10.0.0 (2026-08-28) | 313,090 |
| `accessibility-checker` (IBM Equal Access) | 4.0.35 (2026-11-13) | n/a |

Sources: [npm axe-core](https://www.npmjs.com/package/axe-core), [npm @axe-core/playwright](https://www.npmjs.com/package/@axe-core/playwright), [npm lighthouse](https://www.npmjs.com/package/lighthouse), [npm pa11y](https://www.npmjs.com/package/pa11y), [npm accessibility-checker](https://www.npmjs.com/package/accessibility-checker)

- Deque study (2021-03-10): 57.38% of issues found by automated axe tests, over 2,000+ audits, 13,000+ pages, ~300,000 issues; Deque says this beats the "widely-accepted belief that automated accessibility testing only provides 20-30 percent of coverage"; measured by issue volume, not by % of WCAG SCs testable — [Deque blog](https://www.deque.com/blog/automated-testing-study-identifies-57-percent-of-digital-accessibility-issues); [Deque coverage report PDF](https://accessibility.deque.com/hubfs/Accessibility-Coverage-Report.pdf).
- Deque follow-up: with Intelligent Guided Tests (semi-automated), coverage rises to 80.39% — [Deque coverage report](https://www.deque.com/automated-accessibility-coverage-report/).
- The figure is vendor-published, from Deque's own audit data — [Deque blog](https://www.deque.com/blog/automated-testing-study-identifies-57-percent-of-digital-accessibility-issues).

### Inferences
- Recommended audit stack: `@axe-core/playwright` in e2e CI (fail on serious/critical), `eslint-plugin-jsx-a11y` at lint time (not verified this session), Lighthouse CI score as a headline number, plus a manual protocol (keyboard-only, NVDA/Firefox and TalkBack on Android, 200%/400% zoom, reflow 320 px, contrast) recorded in the committed audit. Pa11y/IBM checker are optional second opinions (different rule engines reduce single-engine blind spots). WAVE and Accessibility Insights (FastPass + Assessment) are browser extensions useful for the manual pass.
- Things automation cannot judge for AREA: meaningful step/branch announcements, focus management after "Add step", SC 2.5.7 alternatives, SC 2.4.11 Focus Not Obscured, quality of alt/labels.

### Gaps
- No independent (non-vendor) 2025–2026 study of automated coverage was found; the oft-quoted "~30%" (GDS 2017) figure was not re-fetched.
- WAVE and Accessibility Insights current versions/capabilities not checked; Lighthouse's use of axe-core is general knowledge, not re-verified.

---

## 7. Testing: Vitest vs Jest vs Playwright vs Cypress

### Takeaway
Vitest 5 (178 M/wk) has overtaken Jest 30 (57.5 M/wk) by ~3x and shares the Vite pipeline; Playwright (1.65.2) is the e2e default and the host for axe accessibility scans; Cypress 16.5 (7.0 M/wk) remains active but is the less common choice.

### Cited Findings
- `vitest` 5.1.2 (2026-11-25), 177,992,283 weekly downloads — [npm vitest](https://www.npmjs.com/package/vitest).
- `jest` 30.5.2 (2026-09-18), 57,544,702 weekly downloads — [npm jest](https://www.npmjs.com/package/jest).
- `@playwright/test` 1.65.2 (2026-12-01) — [npm @playwright/test](https://www.npmjs.com/package/@playwright/test) (weekly downloads not retrieved, rate-limited).
- `cypress` 16.5.0 (2026-12-01), 6,991,304 weekly downloads — [npm cypress](https://www.npmjs.com/package/cypress).
- `@axe-core/playwright` 26 M/wk vs Cypress ecosystem — [npm @axe-core/playwright](https://www.npmjs.com/package/@axe-core/playwright).

### Inferences
- Vitest (unit + component, jsdom or browser mode) + Playwright (e2e + axe) gives one config pipeline with Vite; Jest needs separate transform config (babel/ts-jest/swc) for an ESM Vite app. Jest stays relevant for React Native (RN's default test runner — general knowledge), so the shared package's pure-TS tests should be runner-agnostic or run with Vitest.
- Playwright over Cypress: multi-browser incl. WebKit, free parallelism, first-class axe integration; Cypress component testing is fine but adds a second runner.

### Gaps
- Vitest 5 browser-mode stability notes and Playwright component-testing status (still experimental?) not verified this session.
- Playwright weekly downloads not retrieved.
