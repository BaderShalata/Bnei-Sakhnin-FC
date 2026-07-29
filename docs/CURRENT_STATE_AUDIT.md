# Current State Audit — Sakhnin FC Official App

**Audit date:** 2026-07-26
**Branch audited:** `tarek_matches` (HEAD `4629af5`)
**Auditor:** Platform engineering team (Phase 0 — Discovery)
**Status:** Complete. No source files were modified during this audit.

---

## 0. Executive summary

> **The single most important finding: the existing repository is a native SwiftUI iOS
> application, not a Flutter application.** The project brief assumes a Flutter codebase and
> asks which existing components can be retained. The honest answer is that **no application
> code can be retained** — the languages, UI frameworks, and platform targets do not overlap.
> What _can_ be retained are the club's brand assets, the localisation string content, the
> Firebase project (as an auth/messaging provider only), and the product knowledge encoded in
> the current screens.

The current codebase is best characterised as a **working single-developer prototype**. It is
roughly 6,000 lines of Swift across 35 files, iOS-only, with:

- No backend of its own — it talks directly to Firebase and to a third-party football data API.
- No relational database, no server-side business logic, no admin web dashboard.
- No automated tests of any kind (zero test targets in the Xcode project).
- No CI/CD, no environments (dev/staging/prod), no release automation.
- Security defects severe enough that the app must not be published in its current form.

The target platform described in the brief — Flutter mobile, NestJS API, PostgreSQL, Redis,
Next.js admin, ticketing with payments and stadium scanning — shares essentially zero
implementation surface with what exists. The recommended path is therefore a **greenfield
monorepo build with the current app retained as a live product reference**, not an in-place
migration. Section 13 sets out the reasoning and the alternatives considered.

### Immediate blockers (must be resolved before any further work)

| #   | Blocker                                                                   | Severity                    | Owner                 |
| --- | ------------------------------------------------------------------------- | --------------------------- | --------------------- |
| B1  | Live API-Sports key committed in source **and in git history**            | **Critical**                | Dev team — rotate now |
| B2  | Client-side privilege escalation: any user can grant themselves admin     | **Critical**                | Dev team              |
| B3  | No Firestore security rules committed to the repository                   | **Critical**                | Dev team              |
| B4  | Platform decision (Flutter rewrite vs. continue native Swift) unconfirmed | **Blocking**                | Club + dev team       |
| B5  | ~30 unknown business requirements (see §12)                               | **Blocking for Phases 4–7** | Club management       |

---

## 1. Repository structure

```
SakhninApp/
├── .gitignore
├── .gitattributes                       # untracked; sets *.pbxproj merge=ours
├── Config/                              # untracked (see §9.4)
│   ├── Base.xcconfig
│   ├── Local.user.xcconfig              # untracked, NOT git-ignored — risk
│   └── Local.user.xcconfig.sample
├── SakhninGallery/                      # club crest at 7 sizes + misc art
│   ├── Sakhnin{16,32,64,128,256,512,1024}.png
│   ├── SakhninArabicOldVersion.png
│   ├── SakhninEnglish.png / SakhninEnglishOldVersion.png
│   └── ball.png, horse.png, horse.svg   # untracked
└── BneiSakhninApp/
    ├── BneiSakhninApp.xcodeproj/
    │   ├── project.pbxproj
    │   └── xcshareddata/xcschemes/
    │       ├── BneiSakhninApp.xcscheme
    │       └── Run (Device).xcscheme    # untracked
    ├── text                             # untracked, unexplained file
    └── BneiSakhninApp/
        ├── BneiSakhninApp.swift         # @main, AppDelegate, RootView
        ├── MainView.swift               # 55 loc
        ├── MainView1.swift              # 143 loc — duplicate of MainView
        ├── SignInView.swift             # 341 loc
        ├── SignUpView.swift             # 78 loc
        ├── InputView.swift              # 41 loc
        ├── ProfileSetupView.swift       # 92 loc
        ├── ProfileDetails.swift         # 745 loc — god object
        ├── AdminManager.swift           # 37 loc
        ├── AdminDashboardView.swift     # 863 loc — god object
        ├── NotificationManager.swift    # 158 loc
        ├── MatchDetailView.swift        # 1005 loc — god object
        ├── FixtureRow.swift             # 114 loc
        ├── StandingsView.swift          # 115 loc
        ├── CountdownView.swift          # 58 loc
        ├── NewsListView.swift           # 52 loc
        ├── BagView.swift / BagItem.swift / BagItemRow.swift
        ├── Bundle+Extension.swift
        ├── api/
        │   ├── FixturesAPI.swift        # 200 loc
        │   ├── StandingAPI.swift        # 81 loc
        │   ├── MatchEventsAPI.swift     # 86 loc
        │   └── MatchStatsAPI.swift      # 112 loc
        ├── FiveMainPages/
        │   ├── Home.swift, Fixtures.swift, Videos.swift, Shop.swift, More.swift
        │   ├── NewsViews.swift, FeaturedNewsCardView.swift
        │   ├── VideoCardView.swift, VideoPlayerView.swift
        │   ├── ItemDetailView.swift, ShopItemDetailView.swift
        │   └── MoreMenuView.swift
        ├── {ar,he,en}.lproj/Localizable.strings
        ├── Assets.xcassets/
        ├── GoogleService-Info.plist     # committed — see §9.2
        ├── Info.plist                   # contains Facebook client token — see §9.2
        └── *.entitlements               # 3 files, one unused
```

**Totals:** 35 Swift files, 5,994 lines of Swift. 1 build target. 0 test targets.

### 1.1 Branch topology

14 branches exist (7 local, 14 remote). The default branch is `main`; the working branch is
`tarek_matches`. Remote branches include `AdminShop`, `AdminWork`, `Restructure-frontend`,
`countdownHome`, `userProfile-branch`, `videoFixUpload`, `yazan_signup_fix`, `yazan_test`,
`stam`, and others.

This indicates **long-lived feature branches merged infrequently** and no branch hygiene
policy. `Restructure-frontend` and `stam` in particular suggest abandoned or exploratory work.
A branch audit and cleanup should precede any restructuring, so that no unmerged work is lost.

### 1.2 `.gitattributes` risk

The untracked `.gitattributes` sets:

```
*.pbxproj merge=ours
*.pbxproj -diff
```

`merge=ours` means that on any merge conflict in the Xcode project file, **the incoming
branch's changes are silently discarded**. Combined with 14 branches, this is a mechanism for
quietly losing file registrations — a new Swift file added on one branch can vanish from the
build on merge with no conflict shown. This is a likely source of "it builds on my machine"
defects and should be removed in favour of a proper merge driver or, better, a project format
that does not conflict (which the Flutter/monorepo target architecture provides).

---

## 2. Technologies and versions in use

### 2.1 Platform

| Item                  | Value                             | Assessment                                            |
| --------------------- | --------------------------------- | ----------------------------------------------------- |
| Language              | Swift 5.0 language mode           | Behind; Swift 6 available with strict concurrency     |
| UI framework          | SwiftUI                           | Modern, but iOS-only                                  |
| Min deployment target | iOS 16.4                          | Reasonable; excludes ~5% of devices                   |
| Supported platforms   | `iphoneos iphonesimulator macosx` | macOS listed but not a real target — misconfiguration |
| Android               | **None**                          | Brief requires Android                                |
| Web admin             | **None**                          | Brief requires Next.js admin                          |
| Backend               | **None**                          | Brief requires NestJS API                             |
| Database              | Firestore (NoSQL)                 | Brief requires PostgreSQL                             |
| Strict concurrency    | Not enabled                       | `@MainActor` used ad hoc                              |

### 2.2 Dependencies (Swift Package Manager)

Resolved from `Package.resolved`:

| Package                         | Version        | Notes                                                         |
| ------------------------------- | -------------- | ------------------------------------------------------------- |
| firebase-ios-sdk                | 11.14.0        | Current-ish. 30 Firebase products linked (see §2.3)           |
| GoogleSignIn-iOS                | 8.0.0          | Current                                                       |
| facebook-ios-sdk                | 14.1.0         | Behind; also a privacy/ATT liability (see §9.6)               |
| AppAuth-iOS                     | 1.7.6          | Transitive                                                    |
| GTMAppAuth                      | 4.1.1          | Transitive                                                    |
| gtm-session-fetcher             | 3.5.0          | Transitive                                                    |
| GoogleUtilities                 | 8.1.0          | Transitive                                                    |
| swift-protobuf                  | 1.30.0         | Transitive                                                    |
| grpc-binary                     | 1.69.0         | Transitive                                                    |
| abseil-cpp-binary               | 1.2024072200.0 | Transitive                                                    |
| leveldb                         | 1.22.5         | Transitive                                                    |
| nanopb                          | 2.30910.0      | Transitive                                                    |
| promises                        | 2.4.0          | Transitive                                                    |
| GoogleDataTransport             | 10.1.0         | Transitive                                                    |
| GoogleAppMeasurement            | 11.14.0        | Transitive                                                    |
| google-ads-on-device-conversion | 2.0.0          | **Ad-tracking SDK — see §9.6**                                |
| app-check                       | 11.2.0         | Linked but **not initialised in code**                        |
| interop-ios-for-google-sdks     | 101.0.0        | Transitive                                                    |
| **Inject**                      | 1.5.2          | **Hot-reload dev tool linked into the app target — see §9.7** |

### 2.3 Firebase product over-linking

The Xcode project links **30 Firebase product targets**, including `FirebaseVertexAI`,
`FirebaseAI`, `FirebaseMLModelDownloader`, `FirebaseInAppMessaging-Beta`,
`FirebaseAppDistribution-Beta`, `FirebaseDynamicLinks`, `FirebasePerformance`,
`FirebaseDatabase`, `FirebaseFunctions`, and five `*Combine-Community` packages — **none of
which are imported by any Swift file.**

Consequences:

- Significant unnecessary binary size and launch-time cost.
- `FirebaseDynamicLinks` is **deprecated and shut down by Google** — it must not be a
  dependency of a new build.
- Linking ML/AI SDKs that are never used still triggers App Store privacy-manifest
  obligations and invites review questions.
- `google-ads-on-device-conversion` implies advertising attribution, which changes the
  required App Privacy disclosures whether or not the club intends to advertise.

### 2.4 Third-party data provider

`https://v3.football.api-sports.io` (API-Sports / API-Football), called directly from the
mobile client. Hardcoded parameters: `league=383`, `season=2025`, `team=4481`.

- `league=383` is the Israeli Ligat ha'Al.
- `team=4481` is Bnei Sakhnin.
- `season=2025` is **hardcoded in two files** and will silently return empty results when the
  season rolls over. This is a guaranteed future outage with no error surfaced to the user.

**Licensing is unverified.** API-Sports' free tier does not generally permit redistribution in
a published commercial application. Before launch someone must confirm the club holds an
appropriate commercial licence, or the data must be sourced differently. See §12, Q14.

---

## 3. Existing features

### 3.1 Feature inventory

| Feature                          | Implementation                           | State                  |
| -------------------------------- | ---------------------------------------- | ---------------------- |
| Email/password sign-up & sign-in | Firebase Auth                            | Working                |
| Google Sign-In                   | GoogleSignIn 8.0                         | Working                |
| Sign in with Apple               | AuthenticationServices + nonce           | Working                |
| Facebook Login                   | facebook-ios-sdk 14.1                    | Working                |
| Profile setup & editing          | Firestore `users` + Storage avatar       | Working                |
| Admin mode toggle                | Firestore `adminEmails` + hardcoded list | **Insecure**           |
| Admin dashboard (in-app)         | `AdminDashboardView` (863 loc)           | Partially working      |
| News list & detail               | Firestore `news`                         | Working (basic)        |
| Videos                           | Firestore `videos` + AVKit               | Working (basic)        |
| Shop item browse                 | Firestore `shopItems`                    | Working (browse only)  |
| Bag / cart                       | Firestore `users/{uid}/bag`              | Working (no checkout)  |
| Fixtures list                    | API-Sports                               | Working                |
| Match detail (events, stats)     | API-Sports                               | Working                |
| League standings                 | API-Sports                               | Working                |
| Match countdown                  | `CountdownView`                          | Working                |
| Local match reminders            | `UNUserNotificationCenter`               | Working (local only)   |
| Language switching (ar/he/en)    | `Localizable.strings` + `@AppStorage`    | **Partial — see §3.3** |
| RTL layout                       | `environment(\.layoutDirection)`         | Partial                |

### 3.2 What is _not_ present at all

Push notifications (remote/FCM), ticketing, payments, wallet passes, QR/scanning, memberships,
loyalty/gamification, polls, predictions, fantasy, community feed, chat, search, feature flags,
remote config, analytics abstraction, crash reporting integration, offline database, deep
links, universal links, staff/player profiles, media centre, moderation, RBAC, audit logging,
consent management, account deletion, data export, web admin dashboard, backend API,
PostgreSQL, Redis, CI/CD, tests, monitoring.

Against the brief's scope, **the current app covers roughly 10–12% of the required surface**,
and covers it in a way that cannot be securely extended (see §9).

### 3.3 Localisation is largely non-functional

The three `Localizable.strings` files contain **21, 22, and 19 lines respectively** — about 18
distinct keys covering only bottom-navigation labels and a settings menu.

The remaining user-facing copy across ~6,000 lines is **hardcoded English or emoji-laden
English** in Swift source. Examples from `FixturesAPI.swift`:

```swift
("🔥 It's almost time!", "⚡️ \(home) ⚔️ \(away)\nTwo hours to kickoff — let's shake the stands! 🥁❤️🖤")
```

Notification copy is not only untranslated but hardcoded to English with a random-choice
"vibe pool". For an Arabic-first club application serving an Arabic-speaking supporter base,
this is a fundamental product defect, not a polish item.

The `en.lproj` file also contains **duplicate keys** (`"More"`, `"Tickets"`, `"Sakhnin Junior"`
each appear twice), and `he.lproj` is missing keys present in the other two. There is no
lint step that would catch either.

---

## 4. Working features

Genuinely functional and demonstrating real product understanding:

1. **Multi-provider authentication.** Four providers wired correctly, including a correct
   Apple Sign-In nonce implementation (`CryptoKit` SHA256). This is the strongest code in the
   repository.
2. **Match data presentation.** `MatchDetailView` renders fixtures, events (goals, cards,
   substitutions), and statistics competently.
3. **Standings table.** Correct parsing and display of the league table.
4. **Countdown to next fixture.** Works and is a genuinely good supporter-facing feature.
5. **Language switching with view-tree invalidation.** The `.id(appLanguage)` trick to force a
   full re-render on locale change is a legitimate, pragmatic SwiftUI solution.
6. **Basic offline caching for fixtures.** `UserDefaults`-backed cache in `FixturesViewModel`
   means fixtures render on cold start without a network round-trip.

**These six behaviours constitute the validated product core and should be treated as the
functional specification for Phase 2 of the rebuild.**

---

## 5. Broken, unfinished, or duplicated code

### 5.1 Duplication

- **`MainView.swift` (55 loc) vs. `MainView1.swift` (143 loc).** Both define a root tab
  container. `RootView` uses `MainView`; `SignInView` navigates to `MainView1(isAdmin:)`. The
  app therefore has **two different root shells depending on entry path**, only one of which
  receives the `isAdmin` flag. This is a live bug: a user who is already signed in on cold
  start reaches `MainView` and never sees admin UI, while the same user signing in fresh
  reaches `MainView1` and does.
- **Admin checks implemented three separate times** with three different mechanisms:
  `AdminManager.adminEmails` (hardcoded array), `SignInView.adminEmails` (a second hardcoded
  array), and Firestore `adminEmails` lookups in `SignInView` and `ProfileDetails`. These can
  and do disagree.
- **Duplicate deep-link handling.** `onOpenURL` is implemented in both `BneiSakhninApp.body`
  and `RootView.body`, so the handler runs twice per incoming URL.
- **`ISO8601DateFormatter()` instantiated inside sort comparators** in
  `FixturesAPI.updateNextFixture()` — allocated O(n log n) times per sort. Also uses
  force-unwrap `!` on the parsed date inside the comparator, which will **crash** on any
  fixture whose date string does not parse.

### 5.2 God objects

| File                       | Lines | Concern                                                   |
| -------------------------- | ----- | --------------------------------------------------------- |
| `MatchDetailView.swift`    | 1,005 | View + networking + parsing + formatting                  |
| `AdminDashboardView.swift` | 863   | Every admin CRUD operation, Storage uploads, admin grants |
| `ProfileDetails.swift`     | 745   | Profile UI + Storage + Firestore + admin state + sign-out |

Roughly **44% of all Swift in the project lives in three files.** None is unit-testable in its
current form.

### 5.3 Error handling

Errors are handled by `print()` to the console throughout. Representative:

```swift
} catch {
    print("Error fetching fixtures:", error)
}
```

There is **no user-visible error state anywhere in the application**. A network failure, an
expired API key, or a quota exhaustion produces a silently empty screen. The brief requires
loading, empty, error, offline, and retry states for every feature; the current app has
effectively one state — "whatever data happened to arrive".

### 5.4 Hardcoded placeholder left in production path

`FiveMainPages/ItemDetailView.swift:38`:

```swift
if let deepLink = URL(string: "https://yourapp.com/news/\(item.id)") {
```

`yourapp.com` is a placeholder domain that was never replaced.

### 5.5 Unused / stale artefacts

- `BneiSakhninDB.entitlements` — declares macOS app-sandbox entitlements for a target named
  `BneiSakhninDB` that does not exist. Dead file.
- `LogInDB` appears as a product name in `project.pbxproj` — vestige of a renamed target.
- `BneiSakhninApp/text` — untracked file of unknown purpose.
- Duplicate/renamed icon assets in `AppIcon.appiconset`
  (`2810f2d2-3e35-47cf-b573-6c088447977a-2 1.png`, `Sakhnin - 33.png`, `Sakhnin - 257.png`) —
  off-by-one sizes suggest manual resizing errors.

---

## 6. Missing features (against the brief)

Grouped by the brief's own sections. This is the gap the rebuild must close.

**Foundation:** monorepo, backend API, PostgreSQL, Redis, BullMQ, OpenAPI, admin dashboard,
RBAC, environments, secret management, feature flags, structured logging, CI/CD, testing.

**Content:** CMS with draft/scheduled/published/archived workflow, revision history, categories,
tags, authors, per-language content, SEO metadata, media centre, object storage, CDN,
moderation, search.

**Football domain:** own database of seasons, competitions, teams, players, staff, venues,
referees, lineups, events, statistics, standings; live match centre; match operator tooling.

**Engagement:** polls, Man of the Match, predictions with versioned rule snapshots, loyalty
ledger, badges, challenges, leaderboards, saved content, personalised notifications.

**Ticketing:** stadium topology (stands/sections/rows/seats), inventory, holds with expiry,
checkout, payment provider adapter, tickets, signed QR, scanner app, Apple Wallet, Google
Wallet, refunds, transfers, reporting.

**Commerce:** products, variants, inventory movements, carts, orders, coupons, shipping,
returns, refunds.

**Community:** posts, comments, reactions, reports, moderation queue, blocking/muting, chat.

**Compliance:** privacy policy, terms, consent records, account deletion, data export,
retention schedules, audit logs, threat model, store-policy documentation.

---

## 7. Architecture concerns

### 7.1 No backend — the client _is_ the backend

The most consequential architectural fact: **all business logic runs on the user's device.**
The app writes directly to Firestore and calls the football API directly. There is no server
that can be trusted to enforce anything.

This is workable for a read-mostly news app. It is **categorically unsuitable** for the target
platform, because every high-value requirement in the brief depends on server-side enforcement
that a Firestore-direct architecture cannot provide:

| Requirement                        | Why client-direct fails                                          |
| ---------------------------------- | ---------------------------------------------------------------- |
| Seat inventory / no double-selling | Needs transactional locking in a relational DB                   |
| Payment integrity                  | Needs server-side price calculation + signed webhooks            |
| QR ticket validity                 | Needs server-held signing keys and replay tracking               |
| Loyalty points                     | Needs a server-authoritative ledger; client writes are forgeable |
| RBAC                               | Needs enforcement at the API layer, not the UI layer             |
| Audit logs                         | Needs a tamper-evident server-side record                        |
| Prediction rule snapshots          | Needs server-side versioning                                     |

### 7.2 No layering

Views perform networking, JSON decoding, Firestore access, and formatting inline. There is no
repository layer, no domain layer, no dependency injection, and therefore no seam at which to
substitute a test double. This is the direct cause of the zero test coverage — the code is not
merely untested, it is **untestable without restructuring**.

### 7.3 State management is ad hoc

A mix of `@State`, `@AppStorage`, `@Published` on `ObservableObject`, and Firestore listeners,
with no single source of truth. `isAdmin` alone is tracked in `AdminManager.isAdmin`,
`SignInView.isAdmin`, `ProfileDetails.isAdminAccount`, and the `@AppStorage("isAdminMode")`
persisted flag. These four values are not kept in sync.

### 7.4 Data model is schemaless and unversioned

Six Firestore collections (`users`, `adminEmails`, `bag`, `news`, `videos`, `shopItems`) with
shapes defined implicitly by scattered write sites. No migrations, no validation, no
referential integrity, no translation model. Prices are stored as bare numbers with no currency
and no indication of minor units — the brief mandates integer agorot.

### 7.5 Third-party coupling

The football API is called from four separate files with the key and host duplicated in each.
Swapping providers, adding caching, adding retry, or adding rate-limit handling requires
touching every call site. There is no `ContentSource` abstraction of the kind the brief
requires.

### 7.6 Firebase as an implicit architecture

Firebase was adopted as a database, not just as an auth/messaging provider. Migrating away from
Firestore later means rewriting every data access path. The target architecture keeps Firebase
for **FCM and Crashlytics only**, with PostgreSQL as the system of record — a deliberate
narrowing that must be decided now rather than discovered later.

---

## 8. Technical debt register

| ID    | Item                                          | Severity | Effort | Notes                            |
| ----- | --------------------------------------------- | -------- | ------ | -------------------------------- |
| TD-01 | Zero tests, zero test targets                 | Critical | XL     | Requires restructuring first     |
| TD-02 | No CI/CD                                      | Critical | M      |                                  |
| TD-03 | God objects (3 files, 2,613 loc)              | High     | L      |                                  |
| TD-04 | Dual root views (`MainView` / `MainView1`)    | High     | S      | Live bug                         |
| TD-05 | Localisation ~18 keys; rest hardcoded English | High     | L      | Product-blocking                 |
| TD-06 | `print()`-only error handling                 | High     | M      |                                  |
| TD-07 | 30 Firebase products linked, ~6 used          | Medium   | S      | Includes deprecated DynamicLinks |
| TD-08 | Hardcoded `season=2025`                       | Medium   | S      | Guaranteed future outage         |
| TD-09 | `.gitattributes` `merge=ours` on pbxproj      | Medium   | S      | Silent work loss                 |
| TD-10 | Force-unwrap in date sort comparator          | Medium   | S      | Crash risk                       |
| TD-11 | Dead entitlements / stale targets             | Low      | S      |                                  |
| TD-12 | Duplicate + missing localisation keys         | Low      | S      |                                  |
| TD-13 | `yourapp.com` placeholder deep link           | Low      | S      |                                  |
| TD-14 | 14 branches, no hygiene policy                | Medium   | M      | Audit before restructure         |
| TD-15 | `Inject` hot-reload lib in app target         | Medium   | S      | See §9.7                         |
| TD-16 | Swift 5 mode, no strict concurrency           | Low      | M      |                                  |

---

## 9. Security concerns

Assessed against OWASP Mobile Top 10 and OWASP API Security Top 10. A full STRIDE threat model
for the target platform is in `docs/SECURITY_THREAT_MODEL.md`.

### 9.1 CRITICAL — Live API key committed to source and git history

`api/FixturesAPI.swift:70`, `api/StandingAPI.swift`, `api/MatchEventsAPI.swift:59`,
`api/MatchStatsAPI.swift:60` all contain:

```
7ed365ad…2e44   (redacted — 32 hex characters)
```

> The full value is deliberately **not** reproduced here. It is recoverable from the commits
> named below by anyone who needs it for rotation, and reprinting it in a document that is read
> far more often than the code would only widen the exposure. Enough is shown to confirm which
> key is meant.

Confirmed present in git history in at least three commits (`4629af5`, `9e2c9ef`, `c6df956`).
In `MatchEventsAPI` and `MatchStatsAPI` it is a **default function-parameter value**, so it is
embedded in the API surface itself.

**Impact:** anyone with repository access — or anyone who unpacks a shipped `.ipa` — can
extract the key and exhaust the club's quota or incur charges. Because it is in history,
deleting the line is not sufficient.

**Required actions, in order:**

1. **Rotate the key at API-Sports immediately.** Treat the current key as compromised.
2. Move all football-data calls behind the new backend; the mobile app must never hold the key.
3. Purge the value from history (`git filter-repo`) or, preferably, accept the rotation and
   leave history alone if the repository is private and access is controlled — rotation is the
   control that matters.
4. Add secret scanning to CI (gitleaks / GitHub push protection) so this cannot recur.

### 9.2 HIGH — Other credentials in the repository

- **`Info.plist`** (tracked) contains `FacebookClientToken` (value redacted here; read it from
  the file) and `FacebookAppID = 786815757568993`. The Facebook client token is a shipped-app identifier
  rather than a server secret, but it enables client-token-authenticated Graph calls and should
  be treated as sensitive and rotated alongside the Facebook app review.
- **`GoogleService-Info.plist`** (tracked) contains the Firebase API key, project number
  `692084603667`, and bundle configuration. This file is designed to ship inside the app and is
  not a secret _in itself_ — **but it is only safe when Firestore/Storage security rules and App
  Check are correctly configured, and neither is true here** (§9.3, §9.5). The `.gitignore`
  contains a commented-out line for it, indicating the team was aware and undecided.

### 9.3 ~~CRITICAL~~ → **MEDIUM** — Client-side admin bootstrap

> **CORRECTED 2026-07-27.** This finding was originally rated Critical on the assumption
> that `adminEmails` was client-writable. **The live production rules were obtained on
> 2026-07-27 and that assumption was wrong.** Production gates the collection on a custom
> auth claim:
>
> ```
> match /adminEmails/{docId} {
>   allow read, write: if request.auth != null && request.auth.token.admin == true;
> }
> ```
>
> Custom claims can only be set with the Firebase Admin SDK; a client cannot mint or
> modify one. **The unauthenticated bootstrap write was always denied, and the escalation
> described below was never exploitable in production.** The `⚠️ Failed to check
adminEmails` console message in the shipped code is the symptom of it failing on every
> launch.
>
> The production rules are genuinely well-constructed — deny-by-default, world-readable
> content, owner-scoped user documents, and a claim-based admin boundary. Severity is
> reduced to **Medium**: attempting a privileged write from an untrusted context on every
> cold start is still wrong, and it still had to be removed, but it was not a live
> vulnerability. The remaining real gap is §9.10 S-04 — authorisation decisions being made
> client-side — which the Phase 1 backend addresses.
>
> The original analysis is retained below for the record.

#### Original finding (superseded)

`BneiSakhninApp.swift:43–68` runs on **every cold start, before any authentication**:

```swift
private func ensureDefaultAdmin() {
    let db = Firestore.firestore()
    db.collection("adminEmails").getDocuments { snapshot, error in
        if let snapshot, snapshot.documents.isEmpty {
            db.collection("adminEmails").document("bnei.sakhnin.91@gmail.com").setData([...])
        }
    }
}
```

This proves the client possesses **read and write access to the `adminEmails` collection while
unauthenticated**. Combined with `SignInView.swift:173`, where admin status is decided by:

```swift
db.collection("adminEmails").document(email).getDocument { doc, error in
    if let doc, doc.exists { isAdmin = true }
}
```

…the complete attack is: install the app, obtain the Firebase config from the bundle, write
your own email address into `adminEmails` using the Firestore REST API, sign in, receive full
admin privileges. **No exploit tooling beyond `curl` is required.**

Admin capability in `AdminDashboardView` includes creating and deleting news, videos, and shop
items, uploading to Storage, and **granting admin to other accounts** (`AdminDashboardView.swift:127`).

~~**This alone disqualifies the current build from publication.**~~ — retracted; see the
correction above. Production rules blocked this path.

### 9.4 HIGH — `Config/Local.user.xcconfig` is untracked but _not_ git-ignored

`.gitignore` has no rule covering `Config/`. The file exists locally and holds
`DEVELOPMENT_TEAM`. It is one `git add .` away from being committed. The `.sample` convention
was set up correctly; the ignore rule was never added. Add `Config/Local.user.xcconfig` to
`.gitignore`.

### 9.5 ~~HIGH~~ → **LOW (deferred, decision recorded)** — App Check linked but never initialised

> **Decision 2026-07-27.** Leave as-is; **do not** add App Check code to the legacy app.
>
> Reasoning: (1) the original High rating assumed permissive Firestore rules — with the
> verified claim-gated, deny-by-default rules now in place, App Check's marginal value here is
> small; (2) enabling it properly requires console configuration (app registration, DeviceCheck
> / App Attest) that must precede the client code — shipping client code first, or enabling
> enforcement against a client that does not attest, would **break the installed app**;
> (3) the legacy app is being retired under ADR-001, so the investment has a short life.
>
> Removing the unused `app-check` SPM product was also considered and rejected: it requires
> hand-editing `project.pbxproj` to unpick one of 30 linked Firebase products, which is a real
> risk of breaking the build for no security benefit — the dependency is inert.
>
> **Carried forward:** the new platform performs attestation at the API layer rather than
> relying on Firebase App Check. Tracked as an architectural requirement, not a legacy fix.
>
> The original finding is retained below.

#### Original finding (superseded)

`app-check` 11.2.0 is a resolved dependency, but no Swift file imports or configures
`FirebaseAppCheck`. The Firebase backend is therefore reachable by any client presenting the
config values — there is no attestation that requests originate from the genuine app. Given
§9.3, this removes the last barrier.

### 9.6 MEDIUM — Undisclosed tracking surface

`google-ads-on-device-conversion-ios-sdk`, `GoogleAppMeasurement`, and the Facebook SDK are all
linked. The Facebook SDK in particular collects and transmits data on initialisation. There is:

- No App Tracking Transparency (ATT) prompt.
- No privacy manifest (`PrivacyInfo.xcprivacy`) in the repository.
- No consent capture of any kind.
- No privacy policy.

This is an App Store rejection risk under Apple's App Privacy rules and a GDPR/Israeli Privacy
Protection Law exposure. Since 2024 Apple requires privacy manifests and signatures for these
specific SDKs.

### 9.7 MEDIUM — `Inject` hot-reload library linked into the app target

`krzysztofzablocki/Inject` is a development-time hot-reload tool. It is imported in
`AdminManager.swift` and linked into the shipping target. In release builds it should be
compiled out entirely; linking it into a production binary adds unnecessary code and dynamic
behaviour to the app. It must be confined to Debug configuration or removed.

### 9.8 MEDIUM — Client-controlled pricing

`ShopItemDetailView.swift:115–124` writes the item price from the client into the user's cart:

```swift
let data: [String: Any] = [
    "itemId": item.id, "title": item.title,
    "price": item.price ?? 0,          // client-supplied
    ...
]
```

No checkout exists yet, so this is not currently exploitable for financial gain. But the
pattern — client determines price, server stores it — is exactly what the brief prohibits, and
it would become a live vulnerability the moment payments are added. All pricing must be
computed server-side from a server-held catalogue.

### 9.9 MEDIUM — No transport or storage hardening

- No certificate pinning (acceptable, but should be a conscious decision).
- No ATS exceptions audited.
- Auth state persisted by the Firebase SDK; no supplementary Keychain usage for app secrets.
- `NSFileProtectionComplete` is set in `.device.entitlements`, which is good, but is the only
  data-protection control present.

### 9.11 NEW — Admin features may be silently non-functional in production

Discovered 2026-07-27 while reconciling the production rules against the client code.

Production requires `request.auth.token.admin == true` to **read** `adminEmails`. The shipped
client decides admin status by reading a document from that collection
(`SignInView.swift:173`, `ProfileDetails.swift:326`). A grep confirms the app **never reads
custom claims** — there is no `getIDTokenResult` call anywhere in the codebase.

So the control flow is:

1. User signs in.
2. App reads `adminEmails/{their-email}`.
3. Rules allow that read **only if they already hold the `admin` claim**.
4. Without the claim the read fails, the document appears absent, and `isAdmin` is set `false`.

This fails closed, which is the right direction. But it means **admin capability depends
entirely on the custom claim, and nothing in this repository sets one.** No Cloud Functions, no
Admin SDK code, no deployment script.

Two possibilities, and they need distinguishing:

- **Claims were set out-of-band** (a local Admin SDK script, or a since-deleted function). Admin
  features work for those specific accounts. Fine, but undocumented and unreproducible — if
  those accounts are lost there is no way to grant admin again.
- **No claims were ever set.** Admin features have been silently unreachable in production for
  every user, and any admin work has been happening through the Firebase console directly.

**This is checkable in about a minute** and should be confirmed before Phase 1 — see §12, Q3a.

There is also a design inconsistency worth recording: `AdminDashboardView.swift:127` lets an
admin add an email to `adminEmails`, but **writing that document does not grant the custom
claim**. The "add admin" feature therefore cannot actually promote anyone. Phase 1's
backend-enforced RBAC replaces this whole mechanism.

### 9.12 NEW — Football data plan cannot support a published app

Confirmed 2026-07-27 by querying the provider's `/status` endpoint with the rotated key:

```
account : bnei.sakhnin.91@gmail.com
plan    : Free   (active)
requests: 0 / 100 per day
```

**The account is on the Free tier with a 100 requests/day ceiling.** The current architecture
calls the provider directly from every device, and the app fetches fixtures and standings on
launch. That is roughly two requests per cold start, so the daily quota is exhausted after
**about fifty app launches** — a single match day would break it, and every user after that
sees empty screens with no error (§5.3).

This is not a scaling nicety; it is a hard blocker for any real user base, and it independently
confirms the Phase 2 design: **all football data must move behind the backend with server-side
caching**, so one scheduled fetch serves every user. It also sharpens §12 Q14 — the Free tier is
additionally unlikely to permit commercial redistribution in a published app.

### 9.10 Summary table

| ID   | Finding                                                                                  | Severity                                                                                               | OWASP Mobile |
| ---- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------ |
| S-01 | API-Sports key in source + history                                                       | ~~Critical~~ → **Resolved 2026-07-27** — key rotated, old key confirmed revoked                        | M1 / M10     |
| S-02 | Unauthenticated admin bootstrap                                                          | ~~Critical~~ → **Medium** — production claim-gate blocked it; see §9.3 correction                      | M3 / M6      |
| S-03 | No Firestore security rules in repo                                                      | ~~Critical~~ → **Resolved 2026-07-27** — production rules obtained, versioned, and covered by 33 tests | M6           |
| S-04 | Client-side-only authorisation                                                           | High                                                                                                   | M6           |
| S-05 | Facebook client token committed                                                          | High                                                                                                   | M1           |
| S-06 | App Check unconfigured                                                                   | High                                                                                                   | M4           |
| S-07 | `Config/Local.user.xcconfig` not ignored                                                 | High                                                                                                   | M1           |
| S-08 | Tracking SDKs without consent/ATT/manifest                                               | Medium                                                                                                 | M2           |
| S-09 | `Inject` in production target                                                            | Medium                                                                                                 | M8           |
| S-10 | Client-controlled pricing                                                                | Medium                                                                                                 | M4           |
| S-11 | No error handling / silent failure                                                       | Medium                                                                                                 | M8           |
| S-12 | No audit logging                                                                         | Medium                                                                                                 | —            |
| S-13 | Storage rules never supplied or verified against production                              | **High**                                                                                               | M6           |
| S-14 | Admin claim set by nothing in the repo — admin may be unreachable, and is unreproducible | **High**                                                                                               | M6           |
| S-15 | Football data on Free tier: 100 req/day, called per-device                               | **High**                                                                                               | M4           |

> **Note on §9.3/§9.5 — RESOLVED 2026-07-27.** The live Firestore rules were supplied and are
> now versioned at `firebase/backup/firestore.production-before-phase1.rules`. They _were_
> locked down, so the practical severity of S-02 dropped exactly as anticipated above. The
> rules are now committed, reviewable, and covered by 33 emulator tests.
>
> **Two gaps remain open:**
>
> 1. **Storage rules were not supplied** — only Firestore. `firebase/storage.rules` is written
>    to mirror the Firestore posture but has **not** been diffed against production. Export and
>    diff before deploying. The legacy app uploads to Storage from two places
>    (`ProfileDetails.swift`, `AdminDashboardView.swift`), so the live posture matters.
> 2. **Nothing in this repository sets the `admin` custom claim.** There are no Cloud Functions
>    and no Admin SDK code. Claims must therefore have been set out-of-band, or not at all —
>    see §9.11.

---

## 10. Dependencies requiring upgrade or removal

| Dependency                                                                             | Action                                                   | Reason                             |
| -------------------------------------------------------------------------------------- | -------------------------------------------------------- | ---------------------------------- |
| `FirebaseDynamicLinks`                                                                 | **Remove**                                               | Deprecated and shut down by Google |
| `FirebaseVertexAI`, `FirebaseAI`, `FirebaseMLModelDownloader`                          | **Remove**                                               | Unused; privacy/review burden      |
| `FirebaseInAppMessaging-Beta`, `FirebaseAppDistribution-Beta`                          | **Remove**                                               | Beta SDKs, unused                  |
| `*Combine-Community` (×5)                                                              | **Remove**                                               | Unused                             |
| `FirebaseDatabase`, `FirebaseFunctions`, `FirebasePerformance`, `FirebaseRemoteConfig` | **Remove**                                               | Unused; replaced by own backend    |
| `google-ads-on-device-conversion`                                                      | **Remove** unless advertising is a confirmed requirement | Privacy disclosure burden          |
| `facebook-ios-sdk` 14.1.0                                                              | **Decide** — upgrade or drop                             | Privacy cost is high; see §12 Q9   |
| `Inject` 1.5.2                                                                         | **Debug-only** or remove                                 | Dev tool in production target      |
| `app-check`                                                                            | **Configure** or remove                                  | Currently linked but inert         |
| `firebase-ios-sdk`                                                                     | Keep — narrow to Auth, Messaging, Crashlytics            | Target role                        |
| Swift language mode                                                                    | Upgrade 5 → 6 with strict concurrency                    | New codebase only                  |

---

## 11. Reuse, refactor, replace

### 11.1 Reuse as-is

| Asset                               | Location               | Notes                                                      |
| ----------------------------------- | ---------------------- | ---------------------------------------------------------- |
| Club crest, all sizes               | `SakhninGallery/`      | Authoritative brand mark; crest red sampled as **#D80000** |
| Photography (fans, stadium)         | `Assets.xcassets/`     | Usable as placeholder content                              |
| Arabic & Hebrew UI translations     | `{ar,he}.lproj`        | ~18 keys, but human-quality — seed the new ARB files       |
| Firebase project `bnei-sakhnin`     | Console                | Keep for **FCM + Crashlytics only**                        |
| Bundle ID `com.BneiSakhninApp`      | `Config/Base.xcconfig` | **Decide** — see §12 Q1                                    |
| `Config/*.xcconfig` per-dev pattern | `Config/`              | Good practice; port the _idea_ to Flutter flavours         |

### 11.2 Reuse as specification (port the behaviour, not the code)

| Source                     | What to extract                                                  |
| -------------------------- | ---------------------------------------------------------------- |
| `SignInView.swift`         | Four-provider auth flow incl. correct Apple nonce handling       |
| `MatchDetailView.swift`    | Match events/statistics information architecture                 |
| `StandingsView.swift`      | League-table column set and layout                               |
| `CountdownView.swift`      | Countdown UX — a validated supporter feature                     |
| `FixturesAPI.swift`        | Fixture splitting logic (last / upcoming / previous)             |
| `AdminDashboardView.swift` | The club's actual content-editing workflow needs                 |
| `FiveMainPages/`           | Confirms the five-tab navigation model is understood by the club |

### 11.3 Refactor (only relevant if the "continue native Swift" option in §13 is chosen)

Not recommended, but for completeness: extract repositories from views, unify the two root
views, centralise `isAdmin`, replace `print()` with typed errors, introduce DI.

### 11.4 Replace entirely

All application source. All data access. All authorisation. The entire admin surface. The
Firestore data model. The direct third-party API integration. The (absent) test and CI setup.

---

## 12. Unknown business requirements

These cannot be resolved from the code and require answers from the club. Items marked
**[BLOCKING]** prevent the associated phase from starting.

### Identity & accounts

1. **[BLOCKING — Phase 1]** Final bundle ID / package name? Current `com.BneiSakhninApp` is
   non-standard and does not match the club's domain. Recommend `com.sakhninfc.app`. Changing
   it after first App Store submission is not possible.
2. Does the club own an Apple Developer **Organization** account (not Individual)? Required for
   Sign in with Apple, Wallet passes, and club-branded listing.
3. ~~**[BLOCKING — Phase 1]** Who has Firebase console access, and can they export the current
   Firestore/Storage rules?~~ **Partially resolved 2026-07-27** — Firestore rules supplied.
   **Storage rules still outstanding** (§9.11, S-13).
   3a. **[BLOCKING — Phase 1]** **Does any account actually hold the `admin` custom claim?** Check
   in the Firebase console (Authentication → a user → custom claims), or run
   `admin.auth().getUserByEmail('bnei.sakhnin.91@gmail.com')` and inspect `customClaims`. If no
   account has it, admin features have never worked in the app. Either way, **how the claim gets
   set must be documented and reproducible** — right now nothing in the repository does it.
   (§9.11)
4. Google Play Console organisation account status?
5. Which club email domain will send transactional mail? Current admin accounts are personal
   Gmail addresses.

### Content & editorial

6. Who are the content editors, and how many? What are their languages?
7. Must every article exist in all three languages, or is per-language publishing acceptable?
8. Is there an existing archive of news/media to migrate, and in what form?
9. Should Facebook Login be retained? It carries a real privacy and review cost for likely-low
   usage. Recommend dropping it.
10. Does the club have official social accounts to link, and a video hosting arrangement
    (YouTube channel vs. self-hosted)?

### Football data

11. **[BLOCKING — Phase 2]** Will match data be entered by club staff, imported from a
    provider, or both?
12. Which competitions must be covered (Ligat ha'Al, State Cup, Toto Cup, youth teams)?
13. Who operates the live match centre on match day, and from where (stadium connectivity)?
14. **[BLOCKING — Phase 2]** Does the club hold a **commercial** API-Sports licence, or must
    another provider / manual entry be used? The current free-tier usage is likely
    non-compliant for a published app.
15. Is there an agreement with the Israel Football Association for official data?

### Ticketing

16. **[BLOCKING — Phase 4]** Does the club already use an external ticketing company, and is
    the app expected to replace it or integrate with it?
17. **[BLOCKING — Phase 4]** Full seating map of Doha Stadium — stands, sections, rows, seat
    counts, gates?
18. Who controls stadium turnstiles, and can scanners integrate with them?
19. What is the current manual entry fallback procedure?
20. Are season tickets currently sold, and how are existing holders recorded?
21. Ticket pricing model, concession categories, and who approves prices?

### Payments & commerce

22. **[BLOCKING — Phase 4]** Which Israeli payment provider has the club been approved by
    (Tranzila, Cardcom, other)? Merchant onboarding lead time is typically weeks.
23. Is there an existing merchandise supplier / fulfilment process?
24. Who handles VAT, invoicing, and reconciliation? Is an accountant engaged?
25. Refund policy and authority?

### Legal & organisational

26. **[BLOCKING before launch]** Is a lawyer engaged to review privacy policy, terms, ticket
    terms, and refund policy? All legal documents produced by this project are **drafts
    requiring professional review**.
27. Who is the data controller of record, and is there a registered DPO?
28. Does the club have written permission to use player images and personal data (DOB,
    nationality) in the app?
29. What is the relationship with the website team, and is a shared backend a goal?
    (See `docs/EXISTING_WEBSITE_RELATIONSHIP.md`.)
30. What is the budget and timeline expectation, and who is the club-side decision owner?

---

## 13. Recommended migration path

### 13.1 The core decision

The brief specifies Flutter, Android, a NestJS backend, PostgreSQL, and a Next.js admin. The
repository contains a SwiftUI iOS app on Firestore. **There is no incremental path between
these two states** — they share no language, framework, platform set, or data store.

Three options were considered:

| Option                                                       | Description                                                                                                                                            | Verdict                                                                                                                                                                                                                                                                                         |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A. In-place Flutter migration**                            | Add Flutter alongside Swift, migrate screen by screen via platform views                                                                               | **Rejected.** Add-to-app Flutter integration is designed for large existing apps with substantial native investment. Here it would mean maintaining two UI stacks over ~6,000 lines of prototype code, and still delivers no Android app until the migration completes. Cost exceeds a rewrite. |
| **B. Continue native, add Android separately**               | Keep and harden SwiftUI, write a parallel Kotlin/Compose app                                                                                           | **Rejected** unless the club specifically wants native. Doubles all feature work permanently, needs two mobile teams, and contradicts the brief. Would only be right if deep iOS-specific capability were central — it is not.                                                                  |
| **C. Greenfield Flutter monorepo, current app as reference** | New `apps/mobile` in Flutter; existing Swift app kept read-only as a product spec and, if desired, kept on TestFlight until the new app reaches parity | **Recommended.**                                                                                                                                                                                                                                                                                |

**Recommendation: Option C.**

The decisive arguments are that (1) the existing app is a prototype with no tests, no backend,
and critical security defects, so there is little of durable value to preserve; (2) Android is a
hard requirement and does not exist in any form; and (3) the platform's real complexity —
ticketing, payments, RBAC, scanning, wallets — is _backend_ complexity that must be built from
zero regardless of the mobile choice. The mobile framework decision is therefore much less
expensive than it appears.

### 13.2 Repository strategy

Restructure **this repository** into the monorepo rather than starting a new one, preserving
git history and the branch record:

```
sakhnin-fc-platform/                 (this repo, restructured)
├── apps/
│   ├── mobile/                      # Flutter — iOS + Android
│   ├── api/                         # NestJS
│   ├── admin/                       # Next.js
│   └── ticket-scanner/              # Flutter (Phase 4)
├── packages/
│   ├── api-contracts/               # OpenAPI → generated clients
│   ├── shared-types/
│   ├── shared-config/
│   └── design-tokens/               # single source for Flutter + web
├── infrastructure/
│   ├── docker/  nginx/  terraform/  monitoring/
├── legacy/
│   └── ios-swiftui/                 # current app, moved, frozen, read-only
├── docs/
├── scripts/
└── .github/workflows/
```

Moving the current app to `legacy/ios-swiftui/` (via `git mv`, preserving history) keeps it
buildable as a reference and as a fallback, while making it unambiguous that it is not the
product going forward.

### 13.3 Sequenced path

**Step 0 — Contain (immediately, before anything else)**

- Rotate the API-Sports key.
- Export and commit the current Firestore/Storage rules; lock down `adminEmails`.
- Remove the client-side `ensureDefaultAdmin()` bootstrap.
- Add `Config/Local.user.xcconfig` to `.gitignore`.
- Remove `merge=ours` from `.gitattributes`.
- Audit the 14 branches; merge or delete.

_These are small, safe changes to the existing app that reduce live risk. They are worth doing
even though the app is being replaced, because it is presumably installed on real devices._

**Step 1 — Restructure**

- `git mv` the iOS app into `legacy/ios-swiftui/`.
- Create the monorepo skeleton; add tooling, lint, format, and CI at the root.

**Step 2 — Backend and contracts first**

- NestJS + PostgreSQL + Prisma + Redis, with auth, RBAC, and the content domain.
- OpenAPI contract published before mobile work starts, so the Flutter client is generated
  against a real specification rather than guessed.

**Step 3 — Design system before screens**

- Shared design tokens, then the Flutter design-system showcase screen the brief requires,
  validated in Arabic RTL, Hebrew RTL, and English LTR before any feature UI is written.

**Step 4 — Feature parity, then beyond**

- Rebuild the six validated behaviours from §4 against the new backend. That is the internal
  alpha and the point at which the legacy app can be retired.
- Then proceed through the brief's Phases 3–7.

**Step 5 — Retire legacy**

- Once the Flutter app reaches parity in TestFlight, delete `legacy/` in a dedicated commit.

### 13.4 Migration risks

| Risk                                                        | Impact       | Likelihood | Mitigation                                                                                                             |
| ----------------------------------------------------------- | ------------ | ---------- | ---------------------------------------------------------------------------------------------------------------------- |
| Leaked API key abused before rotation                       | Medium       | High       | Rotate today; it is a one-hour task                                                                                    |
| Live Firestore rules are permissive                         | **Critical** | Unknown    | Verify with console access before anything else                                                                        |
| Existing users' accounts orphaned by the move off Firestore | High         | Medium     | Keep Firebase Auth as the identity provider; migrate profile data with a one-off script; never break existing sign-ins |
| Unmerged work lost across 14 branches                       | Medium       | Medium     | Branch audit in Step 0, before restructure                                                                             |
| Football data licence non-compliance                        | High         | Medium     | Resolve Q14 before Phase 2                                                                                             |
| Payment provider onboarding delays Phase 4                  | High         | High       | Start merchant application in parallel with Phase 1                                                                    |
| Stadium topology unavailable                                | High         | Medium     | Resolve Q17 before Phase 4; build against a modelled placeholder                                                       |
| Scope expectation exceeds resourcing                        | High         | High       | Phase gates with explicit go/no-go; see `docs/IMPLEMENTATION_PLAN.md`                                                  |
| Club editorial capacity insufficient to fill the CMS        | Medium       | Medium     | Importer + seed content; train editors in Phase 2                                                                      |
| Team unfamiliar with Flutter/NestJS                         | Medium       | Unknown    | Resolve staffing before Step 2                                                                                         |

---

## 14. What was _not_ verified

Stated explicitly so that nothing in this document is mistaken for a stronger claim than it is:

- **The app was not built or run.** No Xcode build, no simulator run, no runtime behaviour was
  observed. All findings are from static reading of source, configuration, and git history.
- **Firestore and Storage security rules were not inspected** — they are not in the repository
  and console access was not available. §9.3's severity assessment depends on them.
- **The Firebase project's live configuration** (enabled providers, App Check enforcement,
  quotas, billing) was not inspected.
- **The API-Sports account** (plan tier, licence terms, quota state) was not inspected.
- **No branch other than `tarek_matches` was reviewed.** Other branches may contain fixes or
  regressions not reflected here.
- **The website's private infrastructure was not probed** beyond publicly served pages, headers,
  and static assets. See `docs/EXISTING_WEBSITE_RELATIONSHIP.md`.

---

## 15. Conclusion

The existing repository is a competent prototype that successfully validated several product
ideas — multi-provider sign-in, match presentation, standings, and the countdown feature are
all genuinely good and should survive as requirements. It is not, and was not built to be, a
production platform.

The gap to the brief is not a matter of adding features to this codebase. The brief describes a
system whose difficulty lives almost entirely in a backend that does not exist, enforcing rules
that cannot be enforced from a client, on a second platform that has not been started. The
recommendation is therefore to build the platform properly in a restructured monorepo, treat
the current app as the product specification it effectively is, and retire it once parity is
reached.

Two things should happen regardless of that decision, and should happen this week: **rotate the
leaked API key, and verify the Firestore rules.**

---

_Next documents: `docs/ARCHITECTURE.md`, `docs/IMPLEMENTATION_PLAN.md`, `docs/DATABASE_ERD.md`,
`docs/DESIGN_SYSTEM.md`, `docs/EXISTING_WEBSITE_RELATIONSHIP.md`._
