# Mobile client technology for AREA: Expo / React Native compared with the alternatives (as of 2 Dec 2026)

Method note: about 30 tool calls. The Firecrawl quota ran out after one query, so I used WebSearch, WebFetch, the GitHub API (`gh api`, run on 2 Dec 2026) and `npm view` (2 Dec 2026). Items marked **[from 23 Nov 2026 note]** come from the earlier note `research_notes/Contre expertise stack AREA/clients_web_mobile.md`; I did not re-fetch them. Items marked **[unverified]** come from a search snippet or summary, not a page I read in full. Items marked **[prior knowledge]** have no source from this session. The writer should not cite them as facts.

Project constraints, for reference: Android required; lists, toggles, history, pending reviews; a runtime-configurable server URL; OIDC/OAuth with PKCE in the system browser (RFC 8252); WCAG AA with TalkBack; at least 2 languages; a generated OpenAPI client; `docker compose` must produce an installable APK reproducibly; the team writes TypeScript.

## 1. Maturity and adoption in December 2026 (versions, cadence, surveys, GitHub activity)

### Takeaway
Every candidate is actively maintained: each repository had a push within the last 2 days, except AppAuth-Android. Adoption, however, sharply separates React Native/Expo and Flutter, the two mass-market cross-platform options with yearly-scale ecosystems and survey presence, from the rest. Compose Multiplatform, Capacitor, MAUI, NativeScript, Lynx and Tauri-mobile are either niche or poorly matched to the job. Expo SDK 58 with React Native 0.88 is current. No SDK 59 exists yet. Flutter 3.50 is current and decouples Material from the core framework.

### Cited Findings
**GitHub snapshot (via `gh api`, 2 Dec 2026)**

| Repository | Stars | Last push | Latest release |
|---|---|---|---|
| `react/react-native` (redirect from facebook/react-native) | 127,036 | 2026-12-01 | v0.88.1, 2026-10-27 |
| `expo/expo` | 53,919 | 2026-12-01 | expo-template-tabs@58.0.36, 2026-11-26 |
| `flutter/flutter` | 181,523 | 2026-12-01 | GitHub "releases" are not used for stable versions |
| `JetBrains/compose-multiplatform` | 19,508 | 2026-12-01 | v1.13.0, 2026-12-01 |
| `ionic-team/capacitor` | 17,190 | 2026-11-30 | 9.0.0, 2026-11-30 |
| `dotnet/maui` | 23,319 | 2026-12-01 | 11.0.10, 2026-11-11 |
| `NativeScript/NativeScript` | 25,709 | 2026-12-01 | 9.1.4-core, 2026-11-13 |
| `lynx-family/lynx` | 15,293 | 2026-12-01 | 4.2.0, 2026-10-27 |
| `tauri-apps/tauri` | 113,399 | 2026-12-01 | tauri-v2.13.0, 2026-11-28 |

Sources: [react-native](https://github.com/facebook/react-native), [expo](https://github.com/expo/expo), [flutter](https://github.com/flutter/flutter), [compose-multiplatform](https://github.com/JetBrains/compose-multiplatform), [capacitor](https://github.com/ionic-team/capacitor), [maui](https://github.com/dotnet/maui), [NativeScript](https://github.com/NativeScript/NativeScript), [lynx](https://github.com/lynx-family/lynx), [tauri](https://github.com/tauri-apps/tauri).

**React Native**
- npm dist-tags on 2 Dec 2026: `latest` is 0.88.1, `next` is 0.89.0-rc.4, `nightly` is 0.90.0-nightly-20261201. — [npm react-native](https://www.npmjs.com/package/react-native)

**Expo**
- SDK 58 was "published: October 15, 2026" and "upgrades React Native from 0.86 to 0.88". "expo-modules-core now ships precompiled native libraries for Android". R8 "is now enabled by default in release builds". The changelog does not state the React version, the JDK, the min/target SDK or the legacy-architecture status. — [Expo SDK 58 changelog](https://expo.dev/changelog/sdk-58.md)
- The upgrade guide says SDK 58 makes the Strict TypeScript API the default. — [How to upgrade to SDK 58](https://expo.dev/blog/how-to-upgrade-to-sdk-58) **[unverified, search snippet]**
- The `expo` npm package's latest version is 58.1.0, modified 2026-11-27. A search found no SDK 59 changelog. — [npm expo](https://www.npmjs.com/package/expo); [Expo changelog](https://expo.dev/changelog)
- Cadence in 2026:
  - SDK 55: 25 Feb, React Native 0.83.
  - SDK 56: 21 May, React Native 0.85.
  - SDK 57: about 30 Jun, React Native 0.86. It was a small release, and Expo discussed a faster cadence.
  - SDK 58: 15 Oct, React Native 0.88.

  So roughly 3 to 4 SDKs a year. — [SDK 57](https://expo.dev/changelog/sdk-57); [SDK 56](https://expo.dev/changelog/sdk-56); [SDK 55](https://expo.dev/changelog/sdk-55) **[from 23 Nov 2026 note]**

**Flutter**
- Stable releases in 2026: 3.41 (11 Feb 2026), 3.44 (18 May 2026, Google I/O, Dart 3.12), 3.47 (12 Aug 2026) and 3.50 (11 Nov 2026, Dart 3.14). That is a quarterly cadence. — [Flutter release notes](https://docs.flutter.dev/release/release-notes); [What's new in the docs](https://docs.flutter.dev/release/whats-new); [Flutter 3.50 blog](https://flutter.dev/blog/whats-new-in-flutter-3-50)
- Flutter 3.50 changes:
  - `package:flutter/material.dart`, `cupertino.dart` and their `flutter_localizations` delegates are formally deprecated. `flutter create` now imports `package:material_ui`, and the migration is `dart fix --apply --code=migrate_design_widgets`.
  - New projects default to AGP 9.3.1, Gradle 9.5.0, compileSdk/targetSdk 36 and minSdk 24.
  - Over one million Flutter apps are on Google Play.
  - 188 contributors landed over 1,200 commits in the cycle.

  — [Flutter 3.50 blog](https://flutter.dev/blog/whats-new-in-flutter-3-50)
- Flutter 3.44 claims Flutter is "the second most popular development SDK for mobile on both major app stores with over 1.5 million monthly developers, a 50% increase in just one year". It also reports 1.3 billion pub.dev package downloads in 30 days. — [Flutter 3.44 blog](https://flutter.dev/blog/whats-new-in-flutter-3-44) (vendor claim)

**Kotlin and Compose Multiplatform**
- Compose Multiplatform for iOS became Stable in 1.8.0 (May 2025). 1.10.0 (Jan 2026) added a unified `@Preview`, Navigation 3 and stable Hot Reload. 1.11.0 (May 2026) followed, and v1.13.0 was released on 2026-12-01. — [CMP 1.8.0 blog](https://blog.jetbrains.com/kotlin/2025/05/compose-multiplatform-1-8-0-released-compose-multiplatform-for-ios-is-stable-and-production-ready/); [CMP 1.10.0 blog](https://blog.jetbrains.com/kotlin/2026/01/compose-multiplatform-1-10-0/); [CMP 1.11.0 blog](https://blog.jetbrains.com/kotlin/2026/05/compose-multiplatform-1-11-0); [GitHub releases](https://github.com/JetBrains/compose-multiplatform/releases)
- Kotlin: the latest GitHub release of JetBrains/kotlin is v2.4.21 (2026-10-08). — [JetBrains/kotlin releases](https://github.com/JetBrains/kotlin/releases)

**Capacitor**
- Capacitor 8 was announced on 8 Dec 2025 and requires Android Studio Otter 2025.2.1 or newer. — [Ionic blog, Capacitor 8](https://ionic.io/blog/announcing-capacitor-8); [Capacitor 8 upgrade guide](https://capacitorjs.com/docs/updating/8-0)
- Capacitor 9.0.0 was published on 2026-11-30. Its GitHub release page lists only two bug fixes and no breaking changes. — [Capacitor 9.0.0 release](https://github.com/ionic-team/capacitor/releases/tag/9.0.0)

**.NET MAUI**
- MAUI follows .NET's yearly cadence. Microsoft's policy page (updated 23 Jul 2026) lists MAUI 10 as supported, with patch 10.0.90 on 22 Jul 2026 and end of support on 11 May 2027. MAUI 9 lost support on 12 May 2026. A major version gets at least 6 months of support after its successor ships. — [.NET MAUI support policy](https://dotnet.microsoft.com/en-us/platform/support/policy/maui)
- MAUI 11.0.10 is on GitHub, dated 2026-11-11. — [dotnet/maui releases](https://github.com/dotnet/maui/releases)

**Lynx**
- Lynx moved to a monthly cadence from mid-2026. Lynx 3.8 (31 May 2026) added WebAssembly on Android. 4.0 is listed for 30 Sep 2026. — [Lynx Roadmap 2026](https://lynxjs.org/blog/lynx-open-source-roadmap-2026); [Lynx 3.8](https://lynxjs.org/blog/lynx-3-8); [Lynx blog index](https://lynxjs.org/blog/) **[4.0 date unverified]**

**Surveys**
- Stack Overflow Developer Survey 2025, languages, all respondents (n = 31,771 for that question): TypeScript 43.6%, Kotlin 10.8%, Dart 5.9%. Professional developers: TypeScript 48.8%, Kotlin 11.5%, Dart 6.1%. — [SO Survey 2025, Technology](https://survey.stackoverflow.co/2025/technology/)
- The React Native and Flutter framework percentages from the SO 2025 "other frameworks" table could not be extracted. A secondary blog quotes 14.51% for React Native and 13.55% for Flutter. — [tms-outsource Flutter statistics](https://tms-outsource.com/blog/posts/flutter-statistics/) **[unverified, secondary]**
- State of React Native 2024 (fielded Dec 2024 to Jan 2025, published 2025): about 3,500 responses, Expo used by 60%, EAS Build by 50%, and 88% feel React Native is progressing positively. The New Architecture was a pain point. — [devclass](https://devclass.com/2025/03/04/react-native-survey-shows-rocky-path-for-new-architecture/); [Software Mansion takeaways](https://swmansion.com/blog/wstate-of-react-native-2024-our-key-takeaways-19a7c0039d36) **[secondary coverage]**

### Inferences
- **Expo/React Native and Flutter** are the only candidates with both large ecosystems and survey visibility.
- **Compose Multiplatform** is mature on Android, where it is simply Jetpack Compose, but it lives in Kotlin.
- **MAUI** has a yearly cadence, and each major is supported for only about 18 months, which forces annual upgrades.
- **NativeScript** is alive but niche.
- **Lynx** is young: open-sourced March 2025, with v4 in late 2026 and a monthly churn.
- **Tauri's** 113k stars are overwhelmingly desktop. They say little about its Android maturity (see section 4).
- **Expo** has the strongest single signal for a TypeScript team: 60% of React Native developers use it, per the State of React Native survey.

### Gaps
- I could not get the official SO 2025 percentages for React Native, Flutter, MAUI, Ionic or Tauri. The page fetch only exposed the languages tables.
- I found no State of React Native 2025 edition (one fielded late 2025) or Flutter user-survey results for 2026.
- I did not confirm whether React Native 0.88 has removed the legacy architecture code entirely. (The New Architecture has been the default since React Native 0.76 / SDK 52, which is **[prior knowledge]**.)
- I did not confirm that .NET 11/MAUI 11 GA happened in Nov 2026. Only the GitHub tag 11.0.10 was seen.
- I found no notable-app list verified for 2026. The well-known references (Meta and Microsoft apps for React Native; Google Pay and BMW for Flutter; TikTok for Lynx) are **[prior knowledge]**.

## 2. Performance evidence (startup, APK size, frame rate, memory)

### Takeaway
For a five-screen CRUD app, published benchmarks show no user-visible gap: all three main options hold about 115 to 120 fps on a 120 Hz device in a list-scroll test. The measurable differences are binary size and memory. Native Kotlin/Compose is about 3 to 4 times smaller than Flutter or Expo, and uses the least memory. The only benchmark with a stated method, SynergyBoat (Aug 2025), is vendor-authored, small-sample, and uses older versions. Treat it as indicative, not authoritative.

### Cited Findings
- SynergyBoat, published 31 Aug 2025 with `dateModified` 28 Jul 2026. Method:
  - The same "Flashcard Generator AI" app was built in Flutter, React Native (Expo) and native, plus a 100-item auto-scroll list benchmark.
  - Android device: Galaxy Z Fold 6 (120 Hz, 12 GB). Three runs per framework.
  - Frame timing came from `Choreographer`. Memory was PSS via `Debug.getMemoryInfo()`. Flutter used `addTimingsCallback`.
  - Framework versions and build mode are **not stated**.

  — [SynergyBoat benchmark](https://www.synergyboat.com/blog/flutter-vs-react-native-vs-native-performance-benchmark-2025)
- Android results from the same benchmark:

  | Metric | Flutter | React Native (Expo) | Native (Kotlin/Compose) |
  |---|---|---|---|
  | Time to first frame | 10.33 ms | 15.31 ms | 16 ms |
  | Average fps | 117.75 (98.1%) | 115 (95.8%) | 119.84 (99.9%) |
  | Dropped/janky frames | 0% / 0% | 0% / 0% | 0.038% / 0% |
  | Memory delta (peak minus baseline) | 14.00 MB | 32.98 MB (SD 14.13) | 6.33 MB |
  | Binary size | 41.6 MB | 52.1 MB | 13.3 MB |

  The article does not say whether binary size refers to an APK or an AAB. — [SynergyBoat benchmark](https://www.synergyboat.com/blog/flutter-vs-react-native-vs-native-performance-benchmark-2025)
- The authors' own caveats:
  - Flutter's `FrameTiming` is not v-sync-capped, so frame times are "not strictly like-for-like".
  - Three runs is a small sample.
  - The React Native app used direct SQLite while the others used an ORM.
  - React Native was profiled through `NativeModules` on the "classic bridge", and the article does not confirm Fabric/Hermes.
  - SynergyBoat sells consulting services.

  — [SynergyBoat benchmark](https://www.synergyboat.com/blog/flutter-vs-react-native-vs-native-performance-benchmark-2025)
- Other published figures conflict and lack a method:
  - Idle memory: Flutter 253 MB, React Native 130 MB, native 85 MB.
  - Cold start: native 380 ms, Flutter 420 ms, React Native 510 ms.
  - Release APK: about 6.2 MB native and about 18.7 MB Flutter.
  - AAB: KMP 9.2 MB and React Native 14.8 MB.

  — search summary across [Java Code Geeks 2026](https://www.javacodegeeks.com/2026/02/kotlin-multiplatform-vs-flutter-vs-react-native-the-2026-cross-platform-reality.html), [codazz 2026](https://codazz.com/blog/flutter-vs-react-native-2026), [mvpappforge](https://www.mvpappforge.com/blog/kotlin-multiplatform-vs-flutter-vs-react-native) **[unverified; numbers not attributable to a specific page]**
- Expo SDK 58: R8 is on by default in release builds and "reduces app size and improves startup time" (no numbers given). "A clean Android debug build for all four ABIs took about 80 seconds on an Apple M3 Pro" thanks to the precompiled expo-modules-core. — [Expo SDK 58 changelog](https://expo.dev/changelog/sdk-58.md)
- Flutter 3.50 moved OpenGL shader setup to a background thread "so apps show their first frame sooner". It also added a Vulkan-to-OpenGL fallback on B-series PowerVR GPUs and fixed Mali texture crashes. — [Flutter 3.50 blog](https://flutter.dev/blog/whats-new-in-flutter-3-50)

### Inferences
- **Performance is not a deciding criterion for AREA's mobile scope.** Every option clears 60 fps comfortably in the only methodical benchmark. The stack document should say this, and not claim "native performance" as a reason.
- **APK size is the most defensible numeric differentiator.** Native is about 13 MB, Flutter about 42 MB and Expo about 52 MB in SynergyBoat's test. Restricting the build to a single ABI (`arm64-v8a`) and using R8 (default in SDK 58) would shrink the Expo APK. The team could measure its own APK (`ls -l app-release.apk`, plus `bundletool` or `apkanalyzer`) and quote that instead of third-party numbers.
- **Capacitor, Tauri and MAUI** appear in no methodical 2025–2026 benchmark that I found.

### Gaps
- I found no 2026 benchmark with stated framework versions comparing React Native 0.8x (New Architecture, Hermes V1) with Flutter 3.4x/3.50 (Impeller) and Compose on a mid-range Android device.
- I found no published numbers for Capacitor, MAUI, NativeScript, Lynx or Tauri on Android startup or memory.

## 3. Accessibility (TalkBack) and i18n per framework

### Takeaway
**Accessibility:**
- React Native maps its accessibility props directly onto native Android views, so TalkBack sees real Android widgets. It has explicit Android support for live regions, `importantForAccessibility`, and the expand/collapse and longpress actions.
- Flutter draws its own pixels and exposes a parallel Semantics tree. It works with TalkBack, but needs care with `MergeSemantics` and duplicate nodes.
- Capacitor/Ionic has documented TalkBack problems inside the WebView: an announced "web view" container, focus behaviour on route changes, and unannounced `ion-input` labels.
- Native Compose has the best fidelity **[prior knowledge]**.

**i18n:** the decisive point is not capability, since every option supports two or more languages. It is reuse. Only JavaScript or TypeScript stacks (Expo/React Native, Capacitor, NativeScript, Lynx) can reuse the web client's i18next JSON catalogues as they are.

### Cited Findings
**React Native**
- `accessible` maps to the native `focusable`. `accessibilityLabel` is spoken by TalkBack. Hints "cannot be turned off on Android". `role` takes precedence over `accessibilityRole`. `accessibilityState` covers disabled, selected, checked, busy and expanded. — [React Native docs, Accessibility](https://reactnative.dev/docs/accessibility)
- Android-specific props:
  - `accessibilityLiveRegion` / `aria-live` (`polite`, `assertive`), described as "When components dynamically change, we want TalkBack to alert the end user". This is useful for toggle feedback and run status.
  - `importantForAccessibility="no-hide-descendants"`.
  - `accessibilityLabelledBy` / `aria-labelledby` (Android).
  - Accessibility actions `longpress`, `expand` and `collapse` (Android only).
  - `UIManager.sendAccessibilityEvent`.

  — [React Native docs, Accessibility](https://reactnative.dev/docs/accessibility)
- The documentation itself warns: "Android emulators don't have TalkBack installed by default". — [React Native docs, Accessibility](https://reactnative.dev/docs/accessibility)

**Flutter**
- Standard widgets build the accessibility tree automatically, and `Semantics` customises it. Flutter recommends testing with TalkBack and VoiceOver. — [Flutter docs, Accessibility technologies](https://docs.flutter.dev/ui/accessibility/assistive-technologies)
- Flutter 3.50 added `SemanticsRole.slider`, `MediaQueryData.reduceMotion` and Escape-to-dismiss for tooltips. — [Flutter 3.50 blog](https://flutter.dev/blog/whats-new-in-flutter-3-50)
- Common TalkBack pitfalls:
  - A `Semantics` wrapper around an `IconButton` produces duplicate nodes. The fix is `MergeSemantics`.
  - `BlockSemantics` can hide sibling content.

  — [DEV/GDG Flutter a11y part 1](https://dev.to/gdg/a-practical-guide-to-flutter-accessibility-part-1-the-basics-4bf1); [part 2](https://dev.to/gdg/a-practical-guide-to-flutter-accessibility-part-2-hiding-noise-exposing-actions-2f7i) **[third party]**
- Flutter's framework accessibility team opened issue #176237 about debugging tools, citing a rise in customer-reported accessibility issues tied to the EAA and WCAG. — [flutter/flutter#176237](https://github.com/flutter/flutter/issues/176237) **[unverified; status and date not read]**

**Capacitor / Ionic**
- TalkBack announces the WebView container, and Ionic's docs say that text cannot be changed. On route changes, TalkBack focus lands on the page before it moves to an element. — [Ionic accessibility workarounds](https://ionic.io/docs/accessibility/workarounds); [Ionic forum #234119](https://forum.ionicframework.com/t/manipulating-talkback-description-webview-in-capacitor-android/234119) **[from search summary]**
- An `ion-input` `label` is read by VoiceOver but not by TalkBack. The thread reports no resolution. — [Ionic forum thread](https://forum.ionicframework.com/t/ion-input-accessible-label-not-announced-by-android-talkback-despite-correct-accessibility-tree/251768) **[forum report]**

**i18n**
- Flutter 3.50 formally deprecates the `flutter_localizations` delegates that were coupled to `material.dart` and `cupertino.dart`, as part of the Material decoupling. A Flutter app started in December 2026 would therefore build on a localisation API that is in migration. — [Flutter 3.50 blog](https://flutter.dev/blog/whats-new-in-flutter-3-50)
- i18next is at 27.2.10 on npm as of 2 Dec 2026. — [npm i18next](https://www.npmjs.com/package/i18next)

### Inferences
- **For TalkBack and WCAG AA,** React Native core components (`Switch`, `Pressable` with `role` and `aria-label`, `FlatList`, and `aria-live` for "workflow enabled" feedback) cover the AREA screens. No third-party accessibility library is needed.
- **Flutter** reaches the same result, but every custom widget needs a deliberate Semantics design.
- **Capacitor** gives the worst TalkBack evidence of the shortlist, because of WebView quirks and Ionic component bugs. That argues against "wrap the web SPA", even though it maximises code reuse.
- **i18n per stack** (not individually sourced in this session, **[prior knowledge]**):

  | Stack | i18n approach |
  |---|---|
  | Expo/React Native | `i18next` + `react-i18next` + `expo-localization`. Shares the web JSON catalogues. |
  | Flutter | `gen-l10n` with ARB files. |
  | Kotlin/Compose | Android `strings.xml`. Compose Multiplatform uses `composeResources`. |
  | MAUI | `.resx` files. |
  | Capacitor | Reuses the web i18n directly. |

  The writer should cite the official docs before using this table.
- **Bilingual audit with TalkBack:** `accessibilityLabel` strings must go through i18n too. This is the same requirement on every stack.

### Gaps
- I found no 2026 independent audit (Deque, TPGi or similar) comparing TalkBack quality across React Native, Flutter and Compose.
- I did not fetch Jetpack Compose or MAUI accessibility documentation (`Modifier.semantics`, `SemanticProperties`). Those are **[prior knowledge]**.
- I did not verify Lynx's or Tauri's accessibility support on Android. I found no evidence either way.

## 4. OAuth/OIDC with PKCE (system browser, RFC 8252): libraries and maintenance

### Takeaway
- **Expo:** `expo-auth-session`, maintained by Expo and versioned with the SDK (58.0.20), supports the authorization code flow with PKCE, `useAutoDiscovery(issuer)` and the system browser. Because discovery happens at runtime, it fits a server address that is only known at runtime.
- **Bare React Native:** `react-native-app-auth` 9.1.0 (25 Nov 2026) is active.
- **Flutter:** `flutter_appauth` 13.1.0 (26 Nov 2026) is active.
- **AppAuth-Android itself:** the native library under both of them looks slow-moving. Its last tag is 0.11.1 and its last commit was 22 Mar 2026.
- **Capacitor:** the community OAuth2 plugin is a major version behind core.
- **Tauri:** has no official mobile OAuth plugin.

### Cited Findings
- `expo-auth-session`:
  - Authorization code with PKCE is the recommended flow.
  - `useAutoDiscovery(issuer)` loads the OIDC discovery document.
  - `exchangeCodeAsync` takes `code_verifier`.
  - It needs `expo-crypto` as a peer dependency.

  — [Expo AuthSession (v58)](https://docs.expo.dev/versions/v58.0.0/sdk/auth-session.md); [Expo authentication guide](https://docs.expo.dev/guides/authentication/) **[from 23 Nov 2026 note]**
- npm `expo-auth-session` is at 58.0.20. — [npm](https://www.npmjs.com/package/expo-auth-session)
- `react-native-app-auth` (FormidableLabs):
  - It bridges the native AppAuth-iOS and AppAuth-Android libraries and supports only the authorization code flow.
  - Latest release `react-native-app-auth@9.1.0` (2026-11-25), 2,249 stars, last push 2026-12-01.
  - Issue #928 reports that the browser stays open after the redirect on Android.

  — [GitHub](https://github.com/FormidableLabs/react-native-app-auth); [issue #928](https://github.com/FormidableLabs/react-native-app-auth/issues/928)
- `flutter_appauth` (MaikuB): release `flutter_appauth-v13.1.0` on 2026-11-26, 309 stars. Its description is "A Flutter bridge for AppAuth". — [GitHub MaikuB/flutter_appauth](https://github.com/MaikuB/flutter_appauth); [pub.dev docs 13.0.0](https://pub.dev/documentation/flutter_appauth/13.0.0/)
- `openid/AppAuth-Android`: 3,242 stars. The latest tags are 0.11.1, 0.11.0 and 0.10.0, and the last commit was 2026-03-22 (merging PR #1139 and #841). No GitHub "release" object exists. — [GitHub openid/AppAuth-Android](https://github.com/openid/AppAuth-Android)
- `capacitor-community/generic-oauth2`: latest release 7.1.0 (2026-04-22), last push 2026-11-05, 280 stars. Capacitor core is at 9.0.0. — [GitHub generic-oauth2](https://github.com/capacitor-community/generic-oauth2)
- Tauri 2 has no official mobile OAuth plugin. Localhost callback servers don't work on Android or iOS. Community `tauri-plugin-auth-session` 0.2.x opens a Chrome Custom Tab. The official deep-link plugin supports Android app links but needs a hosted `assetlinks.json`. — [tauri-plugin-auth-session](https://docs.rs/crate/tauri-plugin-auth-session/0.2.2); [tauri-plugin-deep-link](https://docs.rs/crate/tauri-plugin-deep-link/2.4.8/source/README.md) **[search summary]**

### Inferences
- **Expo:** `expo-auth-session` ships with the SDK, so it does not depend on a third-party maintainer, and it is pure TypeScript on top of `expo-web-browser`, which uses Custom Tabs. Both properties lower the risk for the team. Its PKCE support plus runtime discovery covers the configurable-server requirement.
- **Bare React Native or Flutter:** both rely on AppAuth-Android. Its last tag predates 2026 (exact date unverified), so that low-level risk should be acknowledged.
- **Kotlin/Compose:** would use AppAuth-Android directly, or hand-roll Custom Tabs, a PKCE verifier and app links. That is feasible but adds code.
- **Capacitor:** with a community plugin a major version behind core, compatibility with Capacitor 9 is unconfirmed. This is a concrete rejection argument.
- **RFC 8252 requirements apply to every option:** a claimed-https or private-use URI scheme redirect, and no embedded WebView. RFC 8252 is **[prior knowledge]**; the writer should cite the RFC itself.

### Gaps
- I did not verify the date of AppAuth-Android 0.11.1. I believe it is from 2022 **[prior knowledge, unverified]**.
- I did not confirm whether `generic-oauth2` 7.1.0 declares a peer dependency compatible with Capacitor 8 or 9.
- I did not check MAUI's `WebAuthenticator` (Essentials) or NativeScript's OAuth plugins.

## 5. Reproducible APK build in Docker without online accounts, plus signing and Android distribution rules

### Takeaway
- **Expo:** the route that needs no account is `npx expo prebuild -p android` followed by `./gradlew assembleRelease` in an image with a JDK and the Android SDK. `eas build --local` still requires `eas login` or `EXPO_TOKEN`, and it contacts Expo servers (docs updated 2 Nov 2026). The React Native community keeps an active Android image, `reactnativecommunity/react-native-android` v22.0 (Oct 2026).
- **Flutter:** the reference image `ghcr.io/cirruslabs/flutter` stopped updating (last commit 20 May 2026). The surviving forks depend on a single maintainer, so a custom Dockerfile is the realistic route.
- **Kotlin/Compose:** has the simplest image (JDK, SDK, Gradle).
- **Every option:** a release APK must be signed, so the Compose setup must provide a keystore.
- **New since 2026:** Google's developer verification blocks sideloading of apps from unverified developers. It applies in 4 countries from 30 Sep 2026 and worldwide in 2027. ADB installs remain allowed.

### Cited Findings
**Expo**
- On `eas build --local`:
  - "Run `eas login`, or alternatively, set `EXPO_TOKEN`".
  - Expo servers are contacted "to confirm that the project `@account/slug` exists, and to download managed credentials if you use them".
  - Caching is not supported, and the `node`, `ndk` and `image` fields in eas.json are ignored.
  - You must install the Android SDK and NDK yourself.
  - Windows is not supported.
  - Without EAS, the page points to `npx expo run:android` or to prebuild, then building the generated projects "like native projects".
  - The page was last updated on 2 Nov 2026.

  — [Expo docs, Local builds](https://docs.expo.dev/build-reference/local-builds/)

**React Native community image**
- `react-native-community/docker-android` publishes `reactnativecommunity/react-native-android`. The latest release is v22.0 (2026-10-08), with 542 stars. The image preloads the Gradle wrapper into `GRADLE_USER_HOME=/opt/gradle-home`, so `./gradlew` "can start without downloading Gradle in ephemeral CI containers". It implements the proposal for an official React Native Docker image. — [GitHub react-native-community/docker-android](https://github.com/react-native-community/docker-android); [Docker Hub](https://hub.docker.com/r/reactnativecommunity/react-native-android)

**Flutter images**
- The `cirruslabs/docker-images-flutter` README says: "This repository will stop updating images starting May 1st 2026 due to Cirrus Labs winding down operations after an acquisition." Its last commits are "chore: Update Flutter version" on 2026-05-20, 2026-04-30 and 2026-04-29. — [GitHub cirruslabs/docker-images-flutter](https://github.com/cirruslabs/docker-images-flutter)
- `cirruslabs/docker-images-android` (the `ghcr.io/cirruslabs/android-sdk` image) was last pushed on 2025-12-24. Its README shows no deprecation banner. — [GitHub cirruslabs/docker-images-android](https://github.com/cirruslabs/docker-images-android)
- A blog post dated 22 May 2026 says Cirrus Labs was acquired by OpenAI and will no longer maintain the `ghcr.io/cirruslabs/flutter` or android-sdk images. The author rejected the closest fork, `ghcr.io/gmeligio/flutter-android`, because "it depends mainly on one maintainer". Instead he built a 3-stage custom image (ubuntu → flutter → android-base, using the per-release `packages.txt`) with the Flutter version taken from `.tool-versions`. — [jdve blog](https://jdve.pages.dev/blog/2026/05/flutter-docker-image/) **[personal blog; the OpenAI acquisition is not confirmed by a primary source]**
- `gmeligio/flutter-docker-image`: release 3.50.1 (2026-11-21), 44 stars, last push 2026-12-01. — [GitHub](https://github.com/gmeligio/flutter-docker-image)

**Generic Android SDK images**
- `mingchen/docker-android-build-box` (Docker Hub `mingc/android-build-box`): last push 2026-12-01, last GitHub release 1.29.0 (2025-04-16), 626 stars. It bundles the Android SDK and Flutter.
- `thyrlian/AndroidSDK`: last push 2026-10-20, 1,393 stars.
- CircleCI `cimg/android` is "designed to supersede" CircleCI's older Android image.

— [mingchen/docker-android-build-box](https://github.com/mingchen/docker-android-build-box); [thyrlian/AndroidSDK](https://github.com/thyrlian/AndroidSDK); [cimg/android](https://hub.docker.com/r/cimg/android)

**Signing**
- "Android requires that all APKs be digitally signed with a certificate before they are installed on a device or updated." Debug builds are signed automatically with `$HOME/.android/debug.keystore`, which is "insecure by design". Updates install only if certificates match. A signing configuration can live in a `keystore.properties` file kept out of version control. — [Android docs, Sign your app](https://developer.android.com/studio/publish/app-signing)

**Developer verification**
- From 30 Sep 2026, apps from unverified developers can no longer be newly installed on certified devices in Brazil, Indonesia, Singapore and Thailand. The rollout goes worldwide in 2027.
- An "advanced flow" (reportedly with a 24-hour wait) and ADB remain available.
- Limited-distribution accounts for students and hobbyists skip identity verification.

— [Google, Understanding Android developer verification](https://support.google.com/android-developer-console/answer/16561738); [Android Developers Blog, Mar 2026](https://android-developers.googleblog.com/2026/03/android-developer-verification-rolling-out-to-all-developers.html); [Android Authority timeline](https://www.androidauthority.com/android-sideloading-changes-timeline-3679204/)

**Build defaults that affect the image contents**
- Flutter 3.50 new-project defaults: AGP 9.3.1, Gradle 9.5.0, compileSdk 36. Expo SDK 58 is "compatible with AGP 9". — [Flutter 3.50 blog](https://flutter.dev/blog/whats-new-in-flutter-3-50); [Expo SDK 58 changelog](https://expo.dev/changelog/sdk-58.md)

### Inferences
- **Recommended Expo Compose service:** base it on a pinned `reactnativecommunity/react-native-android:<tag>@sha256:…` image, or a custom JDK 17 plus `sdkmanager` image. Then run `npm ci`, `npx expo prebuild -p android --no-install --clean` and `./gradlew assembleRelease`, with signing from a keystore mounted as a Compose secret. Finally copy the APK to the shared volume that the web container serves. No Expo account or `EXPO_TOKEN` is involved.
- **Signing options for the defence:**
  - Commit a dedicated, non-production demo keystore. This is reproducible, and upgrade-installs work.
  - Sign with the debug keystore. Simplest, but each machine produces a different signature.
  - Generate a keystore at build time with `keytool`. Upgrades break between builds.
- **Developer verification:** it does not yet apply in France as of Dec 2026, but will in 2027. Evaluators who install the APK on a certified phone may then hit the advanced flow. ADB installs (`adb install app.apk`) stay allowed. This is worth one line in the "risks" section.
- **Rejection argument against Flutter on the Docker criterion:** the de facto image is frozen and the remaining forks depend on one maintainer. The team would own a custom Dockerfile. That is feasible (the jdve recipe) but adds maintenance.
- **Kotlin/Compose:** has the leanest image (no Node). **Capacitor** needs Node plus Android SDK, like Expo. **MAUI** needs the .NET SDK, the `maui-android` workload and the Android SDK **[prior knowledge]**.

### Gaps
- I found no primary measurements of Docker image size or cold build time for Expo, Flutter or native builds. Expo's "about 80 s" is a debug build on an M3 Pro, not Docker on x86. The team should measure its own build.
- I did not verify the JDK version required by React Native 0.88 or Expo SDK 58 (JDK 17 is **[prior knowledge]**), or Expo SDK 58's compileSdk and targetSdk.
- I found no official Cirrus Labs or OpenAI statement about the acquisition. Only the README notice ("an acquisition") is primary.

## 6. Code sharing with the React/TypeScript web client and server; learning cost and hiring

### Takeaway
Only JavaScript and TypeScript stacks can share the non-UI layers: the OpenAPI-generated client, Zod schemas, i18next catalogues and TanStack Query hooks. Of these, Expo/React Native is the only one that also shares the React mental model (components, hooks) without a WebView's accessibility penalty. Flutter (Dart), Compose (Kotlin) and MAUI (C#) share nothing but the OpenAPI spec: you would regenerate a client in the other language and duplicate validation and i18n. For a TypeScript team, TypeScript is by far the most widely used of the four languages (43.6% of SO 2025 respondents, against 10.8% for Kotlin and 5.9% for Dart).

### Cited Findings
- React Aria hooks are DOM-specific, and React Native users are pointed to React Stately (state only). The UI layer is therefore not shared between web and React Native. — [React Spectrum architecture](https://react-spectrum.adobe.com/architecture.html) **[from 23 Nov 2026 note, unverified]**
- Language usage, SO Survey 2025 (all respondents / professional developers): TypeScript 43.6% / 48.8%, Kotlin 10.8% / 11.5%, Dart 5.9% / 6.1%. — [SO Survey 2025](https://survey.stackoverflow.co/2025/technology/)
- Current versions of the shared libraries (npm, 2 Dec 2026): `@tanstack/react-query` 5.108.4 and `i18next` 27.2.10. Both run in React Native. — [npm @tanstack/react-query](https://www.npmjs.com/package/@tanstack/react-query); [npm i18next](https://www.npmjs.com/package/i18next)
- Expo SDK 58 makes the Strict TypeScript API the default. — [How to upgrade to SDK 58](https://expo.dev/blog/how-to-upgrade-to-sdk-58) **[unverified snippet]**
- Lynx uses ReactLynx (React syntax) and targets Android, iOS and the web. — [Lynx blog](https://lynxjs.org/blog/); [InfoQ, Mar 2025](https://www.infoq.com/news/2025/03/tiktok-lynx-cross-platform-apps)

### Inferences
**Code sharing, per candidate**

| Candidate | Shared with web | What it costs | Verdict |
|---|---|---|---|
| Expo / React Native | `packages/api-client` (OpenAPI → TypeScript), `packages/schemas` (Zod), `packages/i18n` (JSON), `packages/queries` (TanStack Query) | UI per platform | Best ratio of reuse to TalkBack quality |
| Bare React Native CLI | Same as Expo | Loses `expo-auth-session`, config plugins and CNG (prebuild), which are what make the APK build reproducible | Rejected for a team with no native experience: more native boilerplate for no gain |
| Capacitor | The most, even the UI | Weakest accessibility evidence, OAuth plugin lags core | Rejected despite maximum reuse |
| NativeScript / Lynx | TypeScript layers | Small or young ecosystems; Lynx changes monthly, with v4 in 2026 | Rejected |
| Flutter | Only the OpenAPI spec (Dart client via `openapi-generator`) | New language (Dart), Material and l10n in migration (3.50), Docker image orphaned | Strong a11y and perf; rejected on learning cost, zero reuse and Docker |
| Kotlin + Jetpack Compose | Only the OpenAPI spec | New language; iOS bonus lost unless Compose Multiplatform | Best fidelity and leanest Docker; rejected on learning cost and zero reuse |
| Compose Multiplatform | Only the OpenAPI spec | Kotlin; iOS bonus kept (stable since 1.8.0) | Same rejection as Kotlin + Compose |
| .NET MAUI | Only the OpenAPI spec | C#; yearly major upgrades with about 18 months of support | Rejected |
| Tauri mobile | Web UI and TypeScript | Rust core; no official mobile OAuth | Rejected |

**Learning cost**
- Expo/React Native: low for React developers. The new parts are React Native primitives, navigation and the native build.
- Flutter, Compose and MAUI: each means learning a new language, a new UI paradigm and a new toolchain within a student-project timeframe.

### Gaps
- I found no 2026 job-market data, such as France or Lyon job-board counts for React Native, Flutter or Kotlin Android. The SO language shares are only a proxy for this.
- I found no study measuring the share of code reused between web and React Native in comparable projects.
- I did not verify a Dart OpenAPI generator's support for OpenAPI 3.1 (for example `openapi-generator`'s `dart-dio`).
