# Web and mobile clients: second opinion on the client stack for AREA (as of 23 Nov 2026)

Method note: 19 tool calls. The Firecrawl search quota ran out after two queries, so I switched to WebSearch and WebFetch. Items marked **[unverified]** come from search snippets or a small-model page summary, not from a page I read in full. Items marked **[prior knowledge]** are not sourced in this session, so the writer should treat them as background and not cite them.

## 1. React Flow (xyflow) accessibility, canvas WCAG gaps, and a vertical list-of-steps builder as the alternative

### Takeaway
React Flow has real keyboard and ARIA support: you can Tab to nodes and edges, select with Enter or Space, move nodes with the arrow keys, there is an aria-live region, and the labels can be localised. However, its documentation does not describe any way to create a connection (an edge) with the keyboard. The vendor only says it "can help you meet" WCAG 2.1 AA. It does not claim conformance. For a linear chain with at most one two-branch condition, a vertical list of steps built with native or Radix/React Aria controls reaches WCAG AA much more cheaply, and it matches the data model more closely. On this point the team's main reason for choosing React Flow is contradicted.

### Cited Findings
- "By default, all nodes and edges are keyboard-focusable and operable." The props involved are `nodesFocusable`, `edgesFocusable` and `disableKeyboardA11y`. — [React Flow docs, Accessibility](https://reactflow.dev/learn/advanced-use/accessibility)
- Keyboard model: "Pressing `Tab` moves focus through all focusable nodes and edges". "Press `Enter` or `Space` to select the focused node/edge, and `Escape` to clear the selection". The selected node moves with the arrow keys, and Shift makes it move faster. — [React Flow docs, Accessibility](https://reactflow.dev/learn/advanced-use/accessibility)
- The accessibility page does **not** mention creating edges or connections from the keyboard. The only alternative to dragging it documents is moving nodes with the arrow keys. It does not cover connecting handles. — [React Flow docs, Accessibility](https://reactflow.dev/learn/advanced-use/accessibility) (absence confirmed by fetching the page)
- The connection alternative closest to "no drag" is click-to-connect: you tap two handles in a row (the `connectOnClick` prop). This is a pointer interaction, not a keyboard one. — [React Flow touch-device example](https://reactflow.dev/examples/interaction/touch-device) **[unverified, search snippet]**
- Screen readers: semantic ARIA roles are used by default, `role="group"` is the fallback when no role is set, and ARIA descriptions are added automatically for keyboard guidance. You can set `ariaRole` and `domAttributes` per node. The docs warn: "If a custom node includes interactive elements, avoid setting `ariaRole: 'button'` on the node itself." — [React Flow docs, Accessibility](https://reactflow.dev/learn/advanced-use/accessibility)
- A live region (`aria-live="assertive"`) announces node movements, for example "Moved selected node {direction}. New position, x: {x}, y: {y}". Focused nodes are brought into view automatically (`autoPanOnNodeFocus`). — [React Flow docs, Accessibility](https://reactflow.dev/learn/advanced-use/accessibility); [AriaLabelConfig reference](https://reactflow.dev/api-reference/types/aria-label-config)
- The `ariaLabelConfig` prop, which lets you localise or customise the built-in accessibility text, was added in React Flow 12.7.0 (June 2025). This means i18next strings can reach the canvas announcements. — [React Flow 12.7.0 release notes](https://reactflow.dev/whats-new/2025-06-11)
- The WCAG wording is hedged: "React Flow provides features that can help you meet key WCAG 2.1 AA criteria when properly implemented". It is not a conformance claim, and the page refers to WCAG 2.1, not 2.2. — [React Flow docs, Accessibility](https://reactflow.dev/learn/advanced-use/accessibility)
- WCAG 2.2 SC 2.5.7 Dragging Movements (Level AA): "For any action that involves dragging, provide a simple pointer alternative". It covers interactions where only the start and end points matter, which describes drag-to-connect and drag-to-reposition. — [W3C Understanding 2.5.7](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements)
- A keyboard alternative does **not** satisfy 2.5.7, because the alternative must work with a single pointer. Up/down buttons for reordering are given as an example of a fix. — [UK GDS guide to WCAG 2.5.7](https://alphagov.github.io/guide-to-wcag/sc/2.5.7.html); [HK Digital Policy Office handbook](https://www.digitalpolicy.gov.hk/en/our_work/digital_government/digital_inclusion/accessibility/promulgating_resources/handbook/wcag2aa/9_16_dragging_movements.html) **[secondary sources that agree with W3C]**
- Other node-editor products also lack keyboard connection. KNIME users, for example, ask for keyboard shortcuts to connect nodes in KNIME's modern UI. — [KNIME forum](https://forum.knime.com/t/connecting-two-nodes-via-keyboard-shortcut-in-modern-ui-custom-keyboard-shortcuts/79108) **[anecdotal]**

### Inferences
- A React Flow builder that passes AA would need custom work. Each node would need a "connect to…" or "add step after" button or menu that works without dragging (for 2.5.7 and for keyboard users). Focus order would need to follow the logical chain rather than DOM or insertion order (2.4.3). The team would also have to write meaningful labels, and announcements for structural changes such as a step added or a branch created. Arrow-key node movement in the live region reports x/y coordinates, which is useless to a screen-reader user. It should be disabled or relabelled.
- The workflow model is a linear chain with at most one condition, two branches that never merge, and no nesting. That is a list with at most one fork, not a graph. A vertical list of steps (an ordered `<ol>` of step cards with "Add step" buttons, a "Condition" card that splits into two labelled sub-lists, and selects or comboboxes for the `{{ trigger.subject }}` mapping) gets keyboard order, screen-reader semantics, 2.5.7 conformance (no drag needed) and reflow (1.4.10) almost for free from standard Radix/React Aria primitives. The data model would then also stop letting users draw edges that the backend has to reject (cycles, merges, a second condition).
- The editors of Zapier and Make come in both styles. Zapier's classic editor is a vertical list of steps **[prior knowledge, not sourced in this session]**. This supports using a list as the primary builder, with React Flow optional as a read-only visual preview that could be left out of the audit scope or given a text alternative.
- If the team keeps React Flow, its justification should be restated as "canvas preview plus accessible form-based editing", not "canvas builder".

### Gaps
- I did not find a GitHub issue on xyflow tracking keyboard creation of connections. The searches only returned issue-list pages, and the older issue [#1033 "Support for accessibility"](https://github.com/xyflow/xyflow/issues/1033) was not opened.
- I found no independent audit (for example by Deque or TPGi) of React Flow against WCAG 2.2.
- I did not check whether React Flow 12.x after 12.7 added keyboard connection.

## 2. Vue Flow: existence and maturity

### Takeaway
Vue Flow exists, is mature (v2.x on the site, MIT licence) and has moved under the xyflow organisation, the same maintainers as React Flow. The team's claim that the Vue builder ecosystem is "smaller" holds only in a weak sense. It is not a reason to rule out Vue for the canvas.

### Cited Findings
- vueflow.dev describes Vue Flow as "A customizable Vue component for building node-based editors and interactive diagrams". The site shows version "2.0.0", "1.20M" (downloads, label not explicit) and "MIT". — [vueflow.dev](https://vueflow.dev/) **[snippet; the version shown may be stale]**
- The original repository is archived: "Vue Flow has a new home! We just joined xyflow … development for Vue Flow has moved to xyflow." — [GitHub bcakmakoglu/vue-flow](https://github.com/bcakmakoglu/vue-flow)
- The maintainer's v2.0.0 RFC dates from May 2023, with an update in May 2024. — [Discussion #906](https://github.com/bcakmakoglu/vue-flow/discussions/906)
- A community member states that "VueFlow already supports basically all features that ReactFlow does". Pro examples and a subscription are the main differences. — [Discussion #1771](https://github.com/bcakmakoglu/vue-flow/discussions/1771) **[community opinion]**

### Inferences
- Because Vue Flow is now under xyflow, the two libraries share a team and roadmap. The accessibility gaps in section 1 most likely apply to Vue Flow too.
- The stronger argument for React is shared knowledge with React Native (section 3), not the size of the builder ecosystem. If section 1's advice to build a list rather than a canvas is followed, the React Flow argument mostly goes away.

### Gaps
- I did not verify current npm weekly downloads, GitHub stars, the latest Vue Flow version or the accessibility parity of Vue Flow in Nov 2026.

## 3. Code sharing between a React web SPA and React Native, and the state of React Native and Expo in late 2026

### Takeaway
Only the non-UI layers can be shared: the typed API client (for example generated from OpenAPI), TanStack Query hooks, Zod schemas, i18next catalogues and the logic for key paths and validation. The accessible UI layer cannot be shared. Radix UI and React Aria are DOM-based, and React Flow has no use on mobile. The phrase "same paradigm" is accurate for skills (React, hooks, TypeScript), not for components. Expo is current: SDK 58 (Oct 2026) ships React Native 0.88.

### Cited Findings
- React Aria hooks are "platform specific" and depend on the DOM API. Behaviour hooks for other platforms "don't exist yet", so React Native users are pointed to React Stately (state only) directly. — [React Spectrum architecture](https://react-spectrum.adobe.com/architecture.html) **[unverified, search summary]**
- A third-party project, React Native ARIA (GeekyAnts), maps hooks to React Native accessibility props. Its docs say React Aria props "don't always work with React Native web components". — [react-native-aria docs](https://react-native-aria.geekyants.com/docs/); [challenges page](https://react-native-aria.geekyants.com/docs/challenges)
- Expo SDK 58 was published on 15 Oct 2026: "SDK 58 upgrades React Native from 0.86 to 0.88". Expo tooling needs Node "22.13 or newer on the 22 line, 24.3 or newer on the 24 line, or Node.js 26". "R8 is now enabled by default in release builds". "expo-modules-core now ships precompiled native libraries for Android". It is "compatible with AGP 9". — [Expo SDK 58 changelog](https://expo.dev/changelog/sdk-58.md)
- Earlier releases: SDK 57 (about 30 Jun 2026) shipped React Native 0.86 and React 19.2. SDK 56 (21 May 2026) shipped React Native 0.85 and React 19.2, with a known Hermes V1 memory regression involving reanimated/worklets that was fixed in expo@57.0.9. SDK 55 (25 Feb 2026) shipped React Native 0.83. — [Expo SDK 57](https://expo.dev/changelog/sdk-57); [SDK 56](https://expo.dev/changelog/sdk-56); [SDK 55](https://expo.dev/changelog/sdk-55) **[dates and versions from a search summary of the changelog pages]**
- The SDK 58 changelog did not say whether the legacy architecture is still present. (The New Architecture became the default in SDK 52 and React Native 0.76, and the legacy architecture was frozen or removed in later versions **[prior knowledge]**.)

### Inferences
- A realistic monorepo shape is `packages/api-client` (generated from OpenAPI), `packages/schemas` (Zod), `packages/i18n` (JSON catalogues used by i18next on web and by i18next/react-i18next on React Native) and `packages/queries` (TanStack Query hooks, which run in React Native). The UI for each platform is written separately. The mobile scope is small (list, toggle, history, server URL, login), so the shared code mainly prevents API and type drift. It does not halve the UI work.
- The mobile screens are simple: lists, switches and text fields. Using React Native core components (`Switch`, `Pressable` with `accessibilityRole` and `accessibilityLabel`) is enough for TalkBack. React Native ARIA is not needed.

### Gaps
- I did not confirm the React version bundled with SDK 58, or whether SDK 58 or React Native 0.88 has removed the legacy architecture completely.
- I found no source measuring how much code is actually shared between web and React Native in comparable projects.

## 4. Mobile alternatives for this scope: React Native (Expo), Flutter, Kotlin with Jetpack Compose

### Takeaway
For a TypeScript team building a five-screen companion app, React Native with Expo has the lowest learning cost and a first-party OAuth/PKCE library (`expo-auth-session`). It can share the API, schemas and i18n packages with the web client. Flutter has solid TalkBack support through its Semantics tree, but it adds Dart and a toolchain whose main community Docker image is no longer maintained (see section 5). Native Kotlin and Compose gives the best TalkBack fidelity and the simplest Docker build (plain Gradle and the Android SDK), but nothing is shared and a new language has to be learned. **The stack document must justify the mobile choice explicitly.** It currently does not.

### Cited Findings
- `expo-auth-session`: authorization code with PKCE is the recommended flow. "Most providers now support the authorization code with PKCE extension". `useAuthRequest(config, discovery)` works on Android, iOS and web. `useAutoDiscovery(issuer)` loads the OIDC discovery document. To exchange the code with PKCE, you pass `request.codeVerifier` as `extraParams.code_verifier` to `exchangeCodeAsync`. The library needs `expo-crypto` as a peer dependency. — [Expo AuthSession (v58)](https://docs.expo.dev/versions/v58.0.0/sdk/auth-session.md); [Expo authentication guide](https://docs.expo.dev/guides/authentication/) **[search summary; the option name `usePKCE` is unconfirmed]**
- `react-native-app-auth` (Formidable) is a bridge over the native AppAuth-iOS and AppAuth-Android SDKs. It supports only the authorization code flow, and Android needs `net.openid.appauth.RedirectUriReceiverActivity` in the manifest. Issue #928 reports that on Android the browser stays open after the redirect. — [GitHub FormidableLabs/react-native-app-auth](https://github.com/FormidableLabs/react-native-app-auth); [issue #928](https://github.com/FormidableLabs/react-native-app-auth/issues/928)
- Flutter: standard widgets build an accessibility tree automatically, and it can be customised with the `Semantics` widget. The docs cover TalkBack testing and recommend testing with TalkBack and VoiceOver before release. — [Flutter docs, Accessibility technologies](https://docs.flutter.dev/ui/accessibility/assistive-technologies)
- A common TalkBack pitfall in Flutter is duplicate nodes when a `Semantics` wrapper surrounds an `IconButton`. The fix is `MergeSemantics`. — [DEV Community, Flutter accessibility part 1](https://dev.to/gdg/a-practical-guide-to-flutter-accessibility-part-1-the-basics-4bf1) **[third party]**

### Inferences
- Because the mobile server address is configurable, the OIDC issuer and redirect URI are only known at runtime. `useAutoDiscovery(issuer)` handles this. The redirect needs a custom scheme or app link set in `app.json`, and the OIDC provider must accept that redirect for the mobile client.
- Comparison for this scope:
  - **Expo:** TypeScript, shared packages, `expo-auth-session` for PKCE, i18next reuse, React Native accessibility props mapped to TalkBack. Cost: native build complexity in Docker (Gradle, NDK, memory).
  - **Flutter:** Dart, strong widget accessibility, `flutter_localizations` and ARB files for i18n **[prior knowledge]**, `flutter_appauth` for PKCE **[prior knowledge, not verified]**. Cost: learning a new language, no code shared with the web client, the Docker image problem.
  - **Kotlin and Compose:** best native accessibility, AppAuth-Android directly **[prior knowledge]**, the leanest Docker image. Cost: the steepest learning curve for a TypeScript team, and the iOS bonus is lost.
- Recommendation for the writer: React Native with Expo is the most defensible choice. The stack document should justify it with the shared packages, `expo-auth-session` with OIDC discovery, and the team's TypeScript skills. It should not justify it with shared UI components.

### Gaps
- I did not verify the current versions or maintenance status of `flutter_appauth`, `flutter_localizations` or AppAuth-Android in Nov 2026.
- I found no 2026 head-to-head accessibility comparison of React Native, Flutter and Compose.

## 5. Building a reproducible Android APK inside Docker

### Takeaway
All three options can produce an APK in Docker. For Expo, the route that is reproducible and needs no account is `expo prebuild` followed by Gradle (`./gradlew assembleRelease`) in an image with the JDK and Android SDK. `eas build --local` still needs an Expo login or token and contacts Expo servers, which is a poor fit for "reproducible with Docker Compose only". For Flutter, `ghcr.io/cirruslabs/flutter` **stopped receiving updates on 1 May 2026**, so the team would have to pin an old tag or use a community fork. A release APK installs only if it is signed. The team needs a keystore committed or injected, or it must ship the debug-signed variant.

### Cited Findings
- `eas build --local`: "Run `eas login`, or alternatively, set `EXPO_TOKEN`". Expo servers are contacted to check that the `@account/slug` project exists and to download managed credentials if those are used. Tool versions set in eas.json are ignored. Caching is not supported. "Secret" environment variables are not supported. "You are responsible for making sure that the environment has all the necessary tools installed", including the Android SDK and NDK. Windows is not supported. — [Expo docs, Local builds](https://docs.expo.dev/build-reference/local-builds)
- With Continuous Native Generation, `prebuild` generates `android/` and `ios/`, and the projects can then be built "like any native project". Expo also documents `npx expo run:android --variant release`. — [Expo docs, Local builds](https://docs.expo.dev/build-reference/local-builds); [Local app development](https://docs.expo.dev/guides/local-app-development/)
- Community Docker images exist. One copies EAS's `ubuntu-22.04-jdk-17-ndk-r26b` Android builder image and runs `eas build --platform android --local`. Another runs `npx expo prebuild -p android` and then `eas build --local`. — [erayalakese/eas-like-local-builder](https://github.com/erayalakese/eas-like-local-builder); [kaanguru/expo-android-builder](https://hub.docker.com/r/kaanguru/expo-android-builder)
- SDK 58 enables R8 by default in release builds (`android.enableMinifyInReleaseBuilds`, which can be turned off with expo-build-properties). This makes builds slower and uses more memory. It also ships expo-modules-core as precompiled Android libraries, which makes builds faster. — [Expo SDK 58 changelog](https://expo.dev/changelog/sdk-58.md)
- Flutter: the `cirruslabs/docker-images-flutter` repository says it "will stop updating images starting May 1st 2026" because Cirrus Labs is winding down after an acquisition. Its documented usage is `docker run --rm -v ${PWD}:/build --workdir /build ghcr.io/cirruslabs/flutter:stable …`. — [GitHub cirruslabs/docker-images-flutter](https://github.com/cirruslabs/docker-images-flutter)
- Community continuations exist, such as `ghcr.io/adrianjagielak/flutter`, project516/docker-images-flutter and opsdev-ws/flutter-docker-image. The last runs `flutter build apk --release` with the project mounted and is based on `ghcr.io/cirruslabs/android-sdk`. — [opsdev-ws/flutter-docker-image](https://github.com/opsdev-ws/flutter-docker-image); [instrumentisto/flutter-docker-image](https://github.com/instrumentisto/flutter-docker-image) **[search summary]**

### Inferences
- A suggested Compose service for Expo: a multi-stage image from a pinned JDK 17 base plus Android command-line tools (`sdkmanager "platforms;android-XX" "build-tools;XX" "ndk;…"`, with licences accepted). Then `npm ci`, `npx expo prebuild -p android --no-install`, and `./gradlew assembleRelease`. The APK is copied to a shared volume that the web container serves (for example at `/client.apk`). Every version should be pinned, including the base image digest, the SDK packages and the lockfile.
- Pitfalls to plan for:
  - The Gradle daemon and R8 run out of memory. Set `org.gradle.jvmargs=-Xmx4g`, and disable the daemon in CI.
  - The first build downloads several GB of SDK, NDK and Gradle dependencies. Cache `~/.gradle` and `node_modules` in BuildKit cache mounts.
  - The image runs to several GB **[estimate, not sourced]**, and a cold build can take 10 to 20+ minutes **[estimate, not sourced]**.
  - x86 versus ARM host differences.
  - Signing: `assembleRelease` with no signing config produces an unsigned APK that cannot be installed. Either generate a keystore at build time with `keytool` (simple, but the signature changes every build and blocks upgrade-installs), inject one through a Compose secret, or sign release with the debug keystore. The trade-off should be documented.
- The cirruslabs shutdown counts against Flutter on the Docker requirement. Pinning `ghcr.io/cirruslabs/flutter:<old-version>` still works but leaves the image frozen. Building your own image from `cirruslabs/android-sdk` is also at risk, because that is a cirruslabs image too **[inference; status of android-sdk image not verified]**.
- Kotlin and Compose need only a JDK and the Android SDK plus `./gradlew assembleRelease`, which is the same final step as the Expo route but without Node.

### Gaps
- I did not find a primary source with measured build times or image sizes for Expo or Flutter Docker builds.
- I did not verify whether `ghcr.io/cirruslabs/android-sdk` is also frozen, or which community Flutter image is the de facto successor.
- I did not verify the minimum JDK, compileSdk and targetSdk for SDK 58 or React Native 0.88.

## 6. React web in 2026 (React, router, TanStack Query) and accessibility testing tools for the audit

### Takeaway
React 19.x is current, with 19.2 confirmed (Oct 2025) and a 19.3 post on react.dev dated Sep 2026 **[unverified]**. React Router's site now shows **v8.5.2** as latest **[unverified, needs a check]**. If that is right, the stack document's "React Router v7" is out of date. "SPA mode" (`ssr: false`) is a Framework-mode feature that still renders the root at build time and outputs static `build/client`. The declarative or data modes are the true library-style SPA use, which matches "no full-stack framework" best. For the audit, a combination of automated scans (axe-core in Playwright, Lighthouse) and manual screen-reader checks (NVDA or VoiceOver on web, TalkBack and Accessibility Scanner on Android) is the usual approach **[tools not re-sourced]**.

### Cited Findings
- React 19 went stable on 5 Dec 2024. React 19.2 shipped on 1 Oct 2025. — [React 19 blog](https://react.dev/blog/2024/12/05/react-19); [React 19.2 blog](https://react.dev/blog/2025/10/01/react-19-2)
- A post at react.dev/blog/2026/09/09/react-19-3 appears in search results and mentions View Transitions. Scrimba (June 2026) said 19.2.7 was the latest and no 19.3 had been announced, which predates that post. — [React 19.3 blog (unverified)](https://react.dev/blog/2026/09/09/react-19-3); contradicted (older) by [Scrimba](https://scrimba.com/articles/react-19-whats-new-for-developers/)
- Expo SDK 56 and 57 use React 19.2. — [Expo SDK 57 changelog](https://expo.dev/changelog/sdk-57)
- React Router: the docs version selector shows "latest (8.5.2)". SPA mode: "enable 'SPA Mode' by setting `ssr:false` in your `react-router.config.ts` … generate an `index.html` at build time". "React Router will still server render your root route at build time", so `@react-router/node` is needed and routes must be SSR-safe. Only the root route may have a `loader`, unless routes are pre-rendered. Use `clientLoader` and `clientAction` for data. You "deploy the `build/client` directory to whatever static host" and must rewrite all paths to `index.html`. SPA mode is "Available with Framework", not with Data or Declarative mode. With declarative or data mode, "you can design your own SPA architecture". — [React Router docs, SPA](https://reactrouter.com/how-to/spa) **[from a small-model page summary; check the version number]**

### Inferences
- For a "no full-stack framework" brief, React Router in **data mode** (`createBrowserRouter`) or TanStack Router with Vite is the cleanest fit. Framework-mode SPA still brings the React Router Vite plugin and build-time SSR of the root route, which a reviewer could read as a full-stack framework. The stack document should name the mode explicitly.
- Audit toolchain to propose (each item to be confirmed by the writer):
  - Web: axe-core via `@axe-core/playwright`, run on each main-flow screen in both languages. Lighthouse accessibility score as a secondary check. Pa11y CI optional. Manual keyboard and NVDA or VoiceOver passes, which are needed because automated tools catch only part of WCAG.
  - Android: Google's Accessibility Scanner app, TalkBack manual passes, and Espresso or Compose accessibility checks if native.
  - The committed report should list for each screen: tool, version, WCAG SC, finding, severity and fix.

### Gaps
- I did not verify TanStack Router or TanStack Query versions as of Nov 2026.
- I did not fetch primary pages for axe-core, Lighthouse, Pa11y or Accessibility Scanner in this session. Their capabilities above are **[prior knowledge]**.
- The React Router 8.5.2 and React 19.3 version claims need a direct check of npm or the release notes.
