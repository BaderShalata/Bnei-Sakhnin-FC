# Changelog

All notable changes to the Sakhnin FC platform are documented here.

Format based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
This project will adopt [Semantic Versioning](https://semver.org/) from the first release.

---

## [Unreleased]

### Phase 0.5 — Threat model and App Check decision (2026-07-27)

#### Added

- `docs/SECURITY_THREAT_MODEL.md` — STRIDE model of the target platform. 46 threats across
  tickets/entry, payments, inventory, identity, loyalty, content, and availability, each with a
  risk rating and a mitigation traced to a specific design element. Includes four explicitly
  **accepted residual risks** (notably offline-scan duplicate detection, which requires club
  sign-off before the first ticketed match) and eight open items. Delivered ahead of its Phase 1
  slot because it constrains the Phase 4 ticketing design.

#### Decided

- **App Check: leave as-is, do not add client code** (audit §9.5, downgraded High → Low).
  The original rating assumed permissive Firestore rules; with the verified claim-gated rules in
  place the marginal value is small. Enabling it properly needs console configuration *before*
  client code — doing it in the wrong order would break the installed app. Removing the unused
  SPM product was also rejected: unpicking one of 30 linked Firebase products by hand-editing
  `project.pbxproj` risks breaking the build for no security gain, and the dependency is inert.
  Attestation moves to the API layer in the new platform.

### Phase 0.5 — Silent content-corruption fix (2026-07-27)

#### Fixed

- **Failed media uploads no longer publish broken content.** `AdminDashboardView.saveItem()`
  coalesced a failed upload's `nil` to `""` and saved the Firestore document anyway, inserted
  the item into the list, and dismissed the sheet — indistinguishable from success. Every
  article, video, and shop item created while Storage was unavailable was published to
  supporters with no media, and the operator was never told.

  Root cause was type-level: `String?` conflated "operator selected no media" with "upload
  failed". Both were `nil`; both became `""`. Replaced with an explicit `MediaUploadOutcome`
  enum (`notProvided` / `uploaded` / `failed`) so the two cases cannot be confused again.

  - A failed main-image or video upload now **aborts the save** and shows the operator an alert.
  - Extra images are **count-checked**, because `uploadExtraImages` drops individual failures
    silently; a partial upload aborts and reports how many failed.
  - Firestore write errors now surface an alert instead of returning silently.
  - Items with genuinely no media still save normally.

  Fixed independently of the Storage decision — publishing content with silently missing media
  is wrong regardless of where media lives. Does **not** make uploads work while Storage is
  disabled; it makes the failure honest. `** BUILD SUCCEEDED **`.
  See `docs/STORAGE_ASSESSMENT.md` §5.4.

### Phase 0.5 — Cloud Storage assessment and deployment block (2026-07-27)

Firebase Console confirmed Cloud Storage is **not enabled** on `bnei-sakhnin`, so there were no
production Storage rules to export and none to diff against.

#### Added

- `docs/STORAGE_ASSESSMENT.md` — full analysis of every Storage code path: exact files and
  lines, target project and bucket, reachability, production usage, failure behaviour, and a
  migrate-don't-enable recommendation with five open questions.

#### Blocked

- **Cloud Storage deployment blocked by construction**, not convention:
  - `firebase.json` no longer declares a `storage` target, so `firebase deploy --only storage`
    has nothing to target.
  - `firebase/storage.rules` renamed to `firebase/storage.rules.BLOCKED` with the reason in its
    header, so no glob or config edit can pick it up.
  - Three CI guards added to `.github/workflows/security.yml` that fail the build if the block
    is undone without removing the guard in the same change. **All three were negative-tested**
    — deliberately violated, confirmed to fail, then restored.
- Storage emulator removed from `firebase.json`. Firestore rules tests re-run: **33/33 pass**.

#### Corrected

- I previously reported "two legacy upload locations". That counted files importing
  `FirebaseStorage`, not call sites. There are **two files but five Storage call sites** — four
  uploads and one delete.
- A self-referential bug in the third CI guard was caught by testing it: its grep pattern
  matched its own source line, so the job failed against itself. Fixed by excluding the guard
  file from its own scan.

#### Key findings

- **Silent data corruption in the admin dashboard (High).** `AdminDashboardView.swift:571–573`
  coalesces a failed upload's `nil` to `""` and **saves the Firestore document anyway**, inserts
  the item into the list, and dismisses the sheet — the complete visual signature of success.
  Every article, video, and shop item created while Storage is unavailable is published to
  supporters with no media, and the admin is never told. `uploadExtraImages` additionally returns
  silently fewer URLs than images selected.
- **The avatar upload is not admin-gated.** `ProfileDetails.swift:108` puts a `PhotosPicker` in
  the main profile screen and uploads automatically on selection, so **any signed-in user** can
  reach Storage. Enabling Storage against the current client would hand every supporter an
  upload endpoint with no size limit, no MIME verification, and no malware scanning.
- **The avatar path is the only Storage call site with correct failure handling** — it shows the
  user an error and writes nothing to Firestore on failure. The four admin paths use `print()`.
- **Evidence of an earlier bucket.** `AdminDashboardView.swift:343` branches on
  `firebasestorage.app` with an else branch logging "Skipped deleting image from old bucket",
  suggesting a different Firebase project was used earlier. Orphaned objects may exist elsewhere.
- Bucket probes were **inconclusive** (`403` for `.firebasestorage.app`, `404` for
  `.appspot.com`) and cannot distinguish "locked" from "absent"; recorded so the 403 is not
  misread as proof of existence. The console is authoritative.

### Phase 0.5 — Containment, part 2 (2026-07-27)

Key rotation completed by the club, and the live production Firestore rules supplied. Both
Phase 0.5 blockers are now closed.

#### Security

- **API-Sports key rotated and verified.** The new key is configured in the git-ignored
  `Config/Local.user.xcconfig`. Verified against the provider's `/status` endpoint:
  the new key is active; **the old key `7ed365ad…` is confirmed revoked** and now returns
  `Missing application key`. S-01 is resolved.
- **Production Firestore rules obtained and versioned** at
  `firebase/backup/firestore.production-before-phase1.rules`. Moved out of
  `.github/workflows/`, where it did not belong.
- **Rewrote `firebase/firestore.rules` to preserve the production custom-claim model.** The
  first draft used an `exists()` lookup against `adminEmails` to determine admin status, which
  was **weaker than what production already had** and would have been a regression on deploy.
  Production's `request.auth.token.admin == true` is the stronger primitive and is retained.
  The draft also relaxed `adminEmails` read to any signed-in user, making the admin roster
  enumerable; that is reverted to production's admin-only read.
- **Additive hardening over production**, all covered by tests: field-level immutability on
  `/users` so a client cannot write `role` / `isAdmin` / `points` / `loyaltyBalance` onto its
  own document; shape constraints on `adminEmails` documents; explicit
  create/update/delete split instead of blanket `write`.
- **`firebase/storage.rules` updated to the same claim model.** Flagged in-file: production
  Storage rules were **not** supplied and this has not been diffed against them.
- **Rules tests expanded to 33 and run against the emulator — all passing.** Includes
  regression tests pinning the claim-based boundary, and an explicit test that presence in
  `adminEmails` alone confers no rights.
- Emulator moved to port 8085; 8080 was occupied by another local service.
- Declared `firebase` explicitly in `firebase/package.json`; it was only present transitively.

#### Corrected

- **Audit §9.3 / S-02 downgraded from Critical to Medium.** The original assessment assumed
  `adminEmails` was client-writable. It was not — production gates it on a custom auth claim
  that a client cannot self-assign, so **the unauthenticated bootstrap write was always denied
  and the escalation was never exploitable.** Removing the bootstrap was still correct; it
  attempted a privileged write from an untrusted context on every launch and failed silently.
  The production rules are well-constructed. The original analysis is retained in the audit
  for the record.

#### New findings

- **§9.11 (S-14, High) — admin features may be silently non-functional in production.**
  Production requires the `admin` claim to *read* `adminEmails`; the client determines admin
  status by reading that collection and **never reads custom claims** (verified by grep — no
  `getIDTokenResult` anywhere). **Nothing in this repository sets the claim** — no Cloud
  Functions, no Admin SDK code. So either claims were set out-of-band and the mechanism is
  undocumented and unreproducible, or they were never set and admin has never worked in-app.
  Related: `AdminDashboardView.swift:127` "add admin" writes a document but cannot grant a
  claim, so it cannot actually promote anyone.
- **§9.12 (S-15, High) — the football data plan cannot support a published app.** The rotated
  key is on the **Free tier: 100 requests/day**. The app calls the provider directly from every
  device and fetches on launch, so the quota is exhausted after roughly **fifty app launches**.
  Independently confirms the Phase 2 design: this data must move behind the backend with
  server-side caching.

### Phase 0.5 — Containment, part 1 (2026-07-26)

Security remediation of the existing iOS app. Small, independently revertible changes that reduce
live risk on builds already installed on devices. The app's behaviour is unchanged for users.

#### Security

- **Removed the client-side admin bootstrap.** `ensureDefaultAdmin()` in
  `BneiSakhninApp.swift` ran unauthenticated on every cold start and wrote to the `adminEmails`
  Firestore collection — the same collection consulted to decide administrator status. Any client
  could grant itself admin using the Firestore REST API alone. Admin provisioning is now
  console-only until backend RBAC lands in Phase 1. (Audit §9.3)
- **Removed the hardcoded API-Sports key from all four source files.** The key now comes from
  `FOOTBALL_API_KEY`, supplied via the git-ignored `Config/Local.user.xcconfig` and surfaced
  through `Info.plist`. Added `AppSecrets.swift` as the single accessor, which returns `nil` and
  raises a descriptive assertion when unconfigured rather than sending an unauthenticated request.
  **This is containment, not a fix — the real remedy is Phase 2, where the key moves behind the
  backend.** (Audit §9.1)
- **Added `firebase/firestore.rules`** with a deny-by-default posture: client writes to
  `adminEmails` are denied unconditionally, users can only read and write their own documents,
  role/`isAdmin`/loyalty fields are immutable from the client, and published content is
  read-public / admin-write.
- **Added `firebase/storage.rules`** with scoped write paths, size caps, and content-type limits.
- **Added `firebase/firestore.rules.test.js`** — 30 tests against the Firestore emulator, six of
  which assert specifically that the privilege-escalation path is closed.
- **Added `.github/workflows/security.yml`** — gitleaks over full history, a targeted grep that
  fails the build if the known-compromised key reappears, a check that secret config files are
  genuinely git-ignored, and the Firestore rules test suite.
- **Added `Config/Local.user.xcconfig` to `.gitignore`.** It was untracked but unignored, one
  `git add .` away from being committed with `DEVELOPMENT_TEAM` in it. (Audit §9.4)

#### Fixed

- **Removed `*.pbxproj merge=ours` from `.gitattributes`.** It silently discarded the incoming
  branch's project-file changes on every merge conflict — a mechanism for losing file
  registrations without any conflict being reported. (Audit §1.2)
- **`Config/Base.xcconfig` was never wired into the Xcode project.** No `baseConfigurationReference`
  existed, so the entire per-developer configuration mechanism was inert. Now wired to all three
  project-level build configurations. Target-level settings still win, so `DEVELOPMENT_TEAM` and
  `PRODUCT_BUNDLE_IDENTIFIER` are unchanged — verified via `-showBuildSettings`.
- **`Config/Base.xcconfig` had two further defects**, both silent: the include path
  `"Config/Local.user.xcconfig"` resolved relative to the file's own directory and so pointed at
  `Config/Config/…` and never loaded; and the `#include?` sat above the assignments, so base values
  would have overwritten any local override regardless. The include is now last and correctly
  pathed. Verified: `BUNDLE_SUFFIX` now resolves to the developer's local value.

#### Added

- `docs/BRANCH_AUDIT.md` — all 14 remote branches analysed. **13 have zero unique commits and are
  safe to delete**; only `tarek_matches` carries unmerged work (one commit). Includes a guarded
  cleanup script that re-checks before deleting.

#### Not done — requires access this project does not have

- **The API-Sports key has NOT been rotated.** It remains valid and remains in git history. This
  requires action at the provider. **Until it is rotated, the leak is not contained.**
- **Firestore rules have NOT been deployed**, and the live rules were never inspected — Firebase
  console access is blocker D3. The committed rules are written from source analysis and must be
  diffed against production before deploying.
- Firebase App Check remains linked but unconfigured. (Audit §9.5)

### Phase 0 — Discovery and planning (2026-07-26)

Documentation only. **No application source code, configuration, or asset was created, modified,
or deleted.** The existing iOS app is untouched and still builds exactly as before.

#### Added

- `docs/CURRENT_STATE_AUDIT.md` — full audit of the existing repository: structure, technologies,
  dependency inventory, working and broken features, 12 security findings, technical debt
  register, reuse/refactor/replace analysis, 30 unknown business requirements, and a recommended
  migration path with rejected alternatives.
- `docs/ARCHITECTURE.md` — target architecture: modular monolith, system context, mobile and admin
  design, data architecture, detailed designs for the three hard problems (seat concurrency,
  payment integrity, ticket authenticity), and 16 architecture decision records.
- `docs/IMPLEMENTATION_PLAN.md` — eight phases with dependencies, deliverables, acceptance
  criteria, required tests, risks, definition of done, and rollback strategy. Includes a new
  Phase 0.5 (Containment) covering security remediation of the existing app.
- `docs/DATABASE_ERD.md` — first-version schema across 11 domains with Mermaid ER diagrams, the
  database constraints that make double-selling seats impossible, index strategy, and seed plan.
- `docs/DESIGN_SYSTEM.md` — brand analysis from the club crest and official website, full token
  set with WCAG contrast ratios verified by computation, typography with script-specific
  adjustments, RTL rules, and core component specifications.
- `docs/EXISTING_WEBSITE_RELATIONSHIP.md` — investigation of the official website, confirmation
  that no public API exists, what was and was not taken as inspiration, importer constraints, and
  the future-cooperation path.
- `CHANGELOG.md` — this file.

#### Key findings

- **The repository is a native SwiftUI iOS application, not Flutter.** ~6,000 lines of Swift
  across 35 files, iOS-only, with no backend, no tests, and no CI. See `CURRENT_STATE_AUDIT.md`
  §0 and §13.
- **A live API-Sports key is committed in four source files and present in git history**
  (commits `4629af5`, `9e2c9ef`, `c6df956`). Requires immediate rotation.
  See `CURRENT_STATE_AUDIT.md` §9.1.
- **Client-side privilege escalation.** `ensureDefaultAdmin()` writes to the `adminEmails`
  Firestore collection on every cold start while unauthenticated; admin status is then decided by
  reading that same collection. See `CURRENT_STATE_AUDIT.md` §9.3.
- **The official website exposes no public API.** Verified by DNS checks, path probing, and
  analysis of the served markup — it is a Next.js app using React Server Components with no
  client-visible data endpoints. See `EXISTING_WEBSITE_RELATIONSHIP.md` §3.2.
- **Brand red is `#D80000`**, sampled from the official club crest — not the `#C3291C` currently
  used in the app. See `DESIGN_SYSTEM.md` §1.2.
- **Localisation is ~18 keys.** Effectively all UI copy is hardcoded English.
  See `CURRENT_STATE_AUDIT.md` §3.3.

#### Blocked on

Decisions D1–D4 in `IMPLEMENTATION_PLAN.md` §3.1. Phase 1 does not start until they are resolved.

---

## Phase log

| Phase | Name | Status | Completed |
|-------|------|--------|-----------|
| 0 | Discovery and planning | **Complete** | 2026-07-26 |
| 0.5 | Containment | **Code complete** — blocked on key rotation + Firebase console access (D3) | — |
| 1 | Foundation | Ready to start (D1, D2, D4 resolved) | — |
| 2 | Content MVP | Blocked | — |
| 3 | Engagement | Blocked | — |
| 4 | Ticketing | Blocked | — |
| 5 | Commerce | Blocked | — |
| 6 | Community | Blocked | — |
| 7 | Advanced | Blocked | — |
