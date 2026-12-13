# Implementation Plan — Sakhnin FC Official Platform

**Version:** 0.1 (Phase 0 deliverable)
**Last updated:** 2026-07-26

> **Status, corrected 2026-07-29.** This said "Phase 0 in progress. Phase 1 blocked pending
> decisions in §3", and claimed §2 was "the authoritative view of progress". Neither holds:
> **phases 1 and 2 are built and running**, and §2 was not updated as that happened.
>
> Read this as the plan that was drawn, not as a progress report. `CHANGELOG.md` is the
> record of what was actually done; `docs/OVERNIGHT_LOG.md` § Needs you is the list of what
> is genuinely blocked, and it is a different list from §3 — the live blockers are Firebase
> credentials, two key rotations, a right-to-erasure decision, and GitHub Actions billing.
>
> The sizing, the gates and the sequencing for phases 4–7 are still worth reading. They were
> never invalidated; they were simply overtaken for the first two phases.

This document is the working plan of record for the phases that have not started. It is
updated at every phase boundary.

---

## 1. How to read this plan

Complexity is expressed in **T-shirt sizes with an engineer-week band**, assuming 2–3 engineers
working in parallel:

| Size | Band       | Meaning                                    |
| ---- | ---------- | ------------------------------------------ |
| S    | < 1 week   | Well-understood, low risk                  |
| M    | 1–3 weeks  | Understood, some unknowns                  |
| L    | 3–6 weeks  | Significant design work required           |
| XL   | 6–12 weeks | Multiple subsystems, external dependencies |

**These are estimates for planning, not commitments.** Bands widen considerably where external
parties are involved — payment merchant onboarding and stadium access in particular are
calendar-driven, not effort-driven.

Each phase has an explicit **gate**. A phase is not complete, and the next does not start, until
the gate passes. Gates exist to make "we'll fix it later" a visible decision rather than a
default.

---

## 2. Phase overview

```mermaid
gantt
    dateFormat YYYY-MM-DD
    title Phase dependencies (indicative sequencing, not committed dates)
    section Foundation
    P0 Discovery              :done, p0, 2026-07-26, 7d
    P0.5 Containment          :crit, p05, after p0, 5d
    P1 Foundation             :p1, after p05, 42d
    section Product
    P2 Content MVP            :p2, after p1, 42d
    P3 Engagement             :p3, after p2, 35d
    section Revenue
    P4 Ticketing              :crit, p4, after p2, 70d
    P5 Commerce               :p5, after p4, 35d
    section Later
    P6 Community              :p6, after p3, 35d
    P7 Advanced               :p7, after p5, 60d
```

| Phase | Name                                             | Size | Depends on        | Status                          |
| ----- | ------------------------------------------------ | ---- | ----------------- | ------------------------------- |
| 0     | Discovery & planning                             | M    | —                 | **Done**                        |
| 0.5   | Containment (security remediation of legacy app) | S    | 0                 | **Done**                        |
| 1     | Foundation                                       | XL   | 0.5, §3 decisions | **Done**                        |
| 2     | Content MVP                                      | XL   | 1                 | **Done**                        |
| 3     | Engagement                                       | L    | 2                 | **Done**                        |
| 4     | Ticketing                                        | XL   | 2, external deps  | **Built** — gate not passed     |
| 5     | Commerce                                         | L    | 4                 | **Built** — pickup only         |
| 6     | Community                                        | L    | 3                 | **Built** — flag off            |
| 7     | Advanced (membership, season tickets)            | XL   | 4, 5              | **Built** — fantasy not started |

Phases 3 and 4 may run in parallel once Phase 2 lands, given sufficient staffing. Phase 4 is the
critical path to revenue and has the longest external lead times — **its non-engineering
dependencies (§3) should be started during Phase 1, not when Phase 4 begins.**

### What "Built" means, and what it does not

Three phases are built to their engineering deliverables and **none of them has passed its
gate**, because every one of those gates is about people and process rather than code:

- **Phase 4 (Ticketing).** Inventory, checkout, payments, Ed25519 tickets, the scanner app,
  offline manifests and reconciliation, device revocation, and the admin screens all work and
  are tested. Still missing: manual override with a mandatory reason, refunds, Apple and Google
  Wallet passes, and — the gate itself — **a simulated match day with real scanners, real
  staff, and a real crowd flow, before a single real ticket is sold.**
- **Phase 5 (Commerce).** Scoped to **pickup only**, which this plan's own risk table endorses:
  "no fulfilment process exists (Audit Q23) — pickup-only is a valid, simpler v1." Shipping,
  delivery pricing and VAT arithmetic are deliberately not built. The accountant review named
  in the risk table is still a gate, not a follow-up.
- **Phase 6 (Community).** Behind `community.enabled`, which ships **off**. The gate is this
  plan's own sentence: **"do not launch without named moderators and a rota."** The moderation
  queue, suspensions and blocked-word list exist so that turning the flag on is a decision
  somebody can defend. Chat and the appeal workflow are not built.

- **Phase 7 (Advanced).** Memberships and season tickets are built, and every benefit is
  enforced rather than printed. **Fantasy is deliberately not started** — this plan's own
  condition is "not until match, player, and statistics data has been stable for a full season
  segment", and that has not happened. Membership also carries the sharpest store-policy risk
  in the programme (§12): `PAYMENT_AND_STORE_POLICY.md` must be re-verified against current
  Apple and Google rules **immediately before submission**, not assumed from this document.

The payments provider is still `MockPaymentProvider`. Nothing has taken a real payment.

---

## 3. Blocking decisions and external dependencies

Nothing in Phase 1 can responsibly start until the first three are resolved.

### 3.1 Decisions required now

| #   | Decision                                                                 | Owner           | Status                                                                                                                                                                           |
| --- | ------------------------------------------------------------------------ | --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | **ADR-001** — greenfield Flutter rebuild, legacy app frozen as reference | Club + dev team | **Resolved 2026-07-26 — approved**                                                                                                                                               |
| D2  | **Bundle ID / package name**                                             | Club            | **Resolved 2026-07-26 — `com.sakhninfc.app`**                                                                                                                                    |
| D3  | **Firebase console access** — export current Firestore/Storage rules     | Dev team        | **Partially resolved 2026-07-27.** Firestore rules supplied and versioned; §9.3 downgraded Critical → Medium. **Storage rules still outstanding**, and D3a below is now blocking |
| D3a | **Does any account hold the `admin` custom claim, and how is it set?**   | Dev team        | **Open — blocking.** Nothing in the repo sets it; admin features may never have worked. Audit §9.11                                                                              |
| D4  | **ADR-015** — drop Facebook Login                                        | Club            | **Resolved 2026-07-26 — dropped.** Providers: guest, email/password, Google, Apple                                                                                               |
| D5  | Cloud provider + region (data-residency implications for Israeli users)  | Club + dev team | Open — blocks Phase 1 deployment, not Phase 1 development                                                                                                                        |

### 3.2 External dependencies to start immediately (long lead times)

| Dependency                                                  | Lead time  | Needed by     | Start when         |
| ----------------------------------------------------------- | ---------- | ------------- | ------------------ |
| Apple Developer **Organization** account (D-U-N-S required) | 2–6 weeks  | Phase 1       | **Now**            |
| Google Play organisation account                            | 1–2 weeks  | Phase 1       | **Now**            |
| Payment provider merchant onboarding                        | 4–12 weeks | Phase 4       | **During Phase 1** |
| Apple Wallet Pass Type ID + certificate                     | 1–2 weeks  | Phase 4       | During Phase 2     |
| Google Wallet issuer account                                | 2–4 weeks  | Phase 4       | During Phase 2     |
| Football data commercial licence                            | 2–6 weeks  | Phase 2       | **Now**            |
| Legal review of privacy policy and terms                    | 2–4 weeks  | Before launch | During Phase 2     |
| Stadium seating map + gate topology                         | Unknown    | Phase 4       | **Now**            |

> The pattern to avoid: reaching Phase 4 with the engineering complete and waiting six weeks for
> a merchant account. Every item above should have a named owner before Phase 1 starts.

---

## 4. Phase 0 — Discovery and planning

**Objective:** Understand what exists, decide what to build, and document both well enough that
the plan survives contact with the work.

**Size:** M · **Status:** In progress

### Deliverables

| Deliverable                             | Status                                 |
| --------------------------------------- | -------------------------------------- |
| `docs/CURRENT_STATE_AUDIT.md`           | Done                                   |
| `docs/ARCHITECTURE.md`                  | Done                                   |
| `docs/IMPLEMENTATION_PLAN.md`           | Done (this document)                   |
| `docs/DATABASE_ERD.md` v1               | Done                                   |
| `docs/DESIGN_SYSTEM.md` v1              | Done                                   |
| `docs/EXISTING_WEBSITE_RELATIONSHIP.md` | Done                                   |
| `docs/SECURITY_THREAT_MODEL.md`         | **Done** (delivered early, 2026-07-27) |
| `docs/STORAGE_ASSESSMENT.md`            | **Done** (2026-07-27)                  |
| `docs/BRANCH_AUDIT.md`                  | **Done** (2026-07-26)                  |
| Migration path proposal                 | Done (Audit §13)                       |

### Acceptance criteria

- Every existing file, dependency, and Firestore collection is accounted for in the audit.
- The website's technology and API surface are established by evidence, not assumption.
- Brand colours and typography are extracted from authoritative sources.
- All unknown business requirements are enumerated and assigned to a phase.
- A migration path with rejected alternatives and stated reasoning exists.

### Gate

Club sign-off on D1–D4. **Phase 1 does not start without it.**

---

## 5. Phase 0.5 — Containment

**Objective:** Reduce live risk in the existing, installed application. Worth doing regardless of
the Phase 1 decision, because the current app is presumably on real devices.

**Size:** S · **Depends on:** Phase 0

### Deliverables

1. **Rotate the API-Sports key.** Treat the committed key as compromised (Audit §9.1).
2. **Export, review, and commit Firestore + Storage security rules.** Lock `adminEmails` to
   deny all client writes.
3. **Remove `ensureDefaultAdmin()`** from `BneiSakhninApp.swift` — the client-side privilege
   escalation vector (Audit §9.3).
4. Add `Config/Local.user.xcconfig` to `.gitignore` (Audit §9.4).
5. Remove `merge=ours` from `.gitattributes` (Audit §1.2).
6. Branch audit across all 14 branches: merge, document, or delete. Nothing is deleted without a
   record of what it contained.
7. Enable secret scanning (gitleaks / GitHub push protection).
8. Configure Firebase App Check, or remove the dependency (Audit §9.5).

### Acceptance criteria

- New API key in use; old key revoked at the provider and confirmed non-functional.
- Firestore rules committed, and a test confirms an unauthenticated client cannot write to
  `adminEmails`.
- Secret scanning runs on every push and fails the build on a hit.
- Branch inventory documented; no unmerged work lost.

### Tests

- Firestore rules unit tests (`@firebase/rules-unit-testing`) covering: anonymous write to
  `adminEmails` denied; non-admin write to `news` denied; user write to another user's document
  denied.

### Risks

| Risk                                          | Mitigation                                                                                                        |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Tightening rules breaks the installed app     | Test rules against the current client before deploying; the app only _reads_ `adminEmails`, so deny-write is safe |
| Key rotation breaks installed apps mid-season | Rotate during a fixture gap; the app degrades to cached fixtures, not a crash                                     |

### Gate

No critical or high finding from Audit §9.10 remains open, except those that only the rebuild
resolves (S-04, S-10, S-11, S-12).

### Rollback

All changes are small and independently revertible. Firestore rules are versioned in the console
and can be rolled back in one action.

---

## 6. Phase 1 — Foundation

**Objective:** A running, tested, deployable skeleton of all three applications with
authentication, RBAC, localisation, and the design system in place. No product features.

**Size:** XL · **Depends on:** Phase 0.5 and §3.1 decisions

### Deliverables

**Repository**

- Monorepo restructure; legacy app `git mv`'d to `legacy/ios-swiftui/` with history preserved.
- Workspace tooling, shared lint/format/type-check configuration, `packages/design-tokens`,
  `packages/api-contracts`, `packages/shared-types`, `packages/shared-config`.
- `README.md`, `CONTRIBUTING.md`, `CHANGELOG.md`.

**Backend (`apps/api`)**

- NestJS + TypeScript strict + Prisma + PostgreSQL + Redis + BullMQ.
- Migrations and seeds; environment validation that refuses to boot on bad config.
- Identity module: registration, email/password, Firebase social-token exchange, email
  verification, password reset, refresh rotation with reuse detection, device sessions.
- RBAC: roles, permissions, guards; the route-coverage test from ARCHITECTURE §8.2.
- Shared infrastructure: error taxonomy, audit log, transactional outbox, idempotency,
  structured logging, health checks, rate limiting, secure headers.
- Feature flags and app config with admin CRUD.
- OpenAPI published and client generation wired.

**Mobile (`apps/mobile`)**

- Flutter project with iOS + Android flavours (dev/staging/prod).
- Riverpod, GoRouter, Dio with auth-refresh interceptor, Drift, secure storage, Freezed.
- i18n scaffolding: ARB for ar/he/en, locale + direction resolution, Arabic default.
- **Design-system showcase screen** — built and reviewed _before_ any feature screen.
- Auth flows: guest, email/password, Google, Apple. (Facebook per D4.)
- Analytics and Crashlytics abstractions.

**Admin (`apps/admin`)**

- Next.js App Router + TanStack Query + Zod + design tokens.
- Cookie sessions, MFA, RBAC-driven navigation, RTL/LTR shell in three languages.
- User, role, and feature-flag management. Audit log viewer.

**Infrastructure**

- Docker Compose: Postgres, Redis, MinIO, Mailpit, API, admin.
- Dockerfiles, health checks, migration/seed/backup scripts.
- GitHub Actions: install → format → lint → type-check → test → build → dependency audit →
  secret scan → migration validation.

### Acceptance criteria

- `docker compose up` yields a working local stack from a clean checkout, documented in
  `README.md` and verified by a second engineer.
- A user can register, verify email, sign in on mobile, and be visible in the admin dashboard.
- An admin can sign in with MFA, change a feature flag, and see the change reflected in the
  mobile app without a new build.
- Every protected endpoint has a declared permission; the coverage test passes.
- The showcase screen renders correctly in Arabic RTL, Hebrew RTL, and English LTR, in light and
  dark themes, at maximum dynamic type size.
- CI is green on a pull request and blocks merge on failure.
- No secrets in source; `.env.example` files complete.

### Tests required

| Area    | Tests                                                                                                                                                                   |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend | Unit (services, guards); integration (auth flows, refresh rotation + reuse detection, RBAC denial paths); migration up/down                                             |
| Mobile  | Unit (repositories, controllers); widget (auth screens, design-system components); golden (core components ×3 locales ×2 themes); localisation completeness; RTL layout |
| Admin   | Component; form validation; RBAC visibility; Playwright E2E for sign-in + MFA                                                                                           |

### Risks

| Risk                                                      | Impact | Mitigation                                                                                                      |
| --------------------------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------- |
| Team unfamiliar with Flutter/NestJS                       | High   | Resolve staffing before starting; budget ramp-up time explicitly                                                |
| Firebase social-token exchange more complex than expected | Medium | Spike it in week 1; it is the one genuinely novel integration in this phase                                     |
| Monorepo tooling friction consumes disproportionate time  | Medium | Choose one tool, keep configuration minimal, timebox to one week                                                |
| Existing users orphaned by the identity change            | High   | Firebase Auth retained upstream (ADR-005); write and test the profile migration script in this phase, not later |
| Design system churns after screens are built              | Medium | Showcase screen and design review **before** feature UI — this is why it is a Phase 1 deliverable               |

### Definition of done

CI green; local stack reproducible from README; auth working end-to-end across all three apps;
RBAC enforced server-side and tested; three languages with correct direction; no lint, type, or
test failures; `CHANGELOG.md` updated; deployed to staging.

### Rollback

Legacy app remains buildable at `legacy/ios-swiftui/` throughout. Nothing user-facing ships in
this phase, so rollback is "do not deploy".

---

## 7. Phase 2 — Content MVP

**Objective:** The first internally testable release. The club can publish content and match data
from the admin dashboard, and supporters can consume it in the app.

**Size:** XL · **Depends on:** Phase 1

### Deliverables

**Backend** — content module (articles with draft/scheduled/published/archived, categories, tags,
authors, translations, revisions, soft delete); media module (pre-signed uploads, processing
worker, thumbnails, MIME + malware validation, CDN); football module (competitions, seasons,
teams, venues, players, staff, matches, events, lineups, statistics, standings); notifications
module (FCM, topics, preferences, scheduling, delivery logs, deep links); dynamic home-layout
configuration; `ExternalContentProvider` interface with the three adapters from ARCHITECTURE §9.

**Mobile** — dynamic home feed driven by admin-configured blocks; news list, detail, search,
filters, save-for-later, sharing; players and staff; fixtures, results, match detail; standings
with Sakhnin highlighted and five-match form; media centre; push notifications with deep-link
routing; offline cache for news, fixtures, and results; **full localisation of all UI copy** —
directly remedying Audit §3.3.

**Admin** — CMS with preview, scheduling, revision history, and publish workflow; media library;
player, staff, and team management; match management; standings management; notification
composer; home-layout builder with reorder, schedule, and targeting.

### Acceptance criteria

- An editor creates an article in Arabic, adds Hebrew and English translations, schedules it, and
  it appears in the app at the scheduled time with a push notification that deep-links correctly.
- An operator enters a full match — lineups, events, final score — and it renders correctly.
- An admin reorders home blocks and the app reflects it **with no new release**.
- Every screen has working loading, empty, error+retry, and offline states.
- The app is usable with no network for cached content.
- All UI copy is translated; a test fails on any missing ARB key.
- Deep links (`sakhninfc://` plus Universal/App Links) resolve from cold start, warm start, and
  notification tap.

### Tests required

Backend: publishing workflow state machine, translation fallback chain, media validation
rejecting a disguised executable, notification scheduling and time zones, standings computation.
Mobile: repository and controller units, widget tests per screen state, golden tests for news and
player cards in three locales, deep-link routing, offline behaviour, localisation completeness.
Admin: Playwright E2E for the full publish workflow and the home-layout builder.

### Risks

| Risk                                              | Impact       | Mitigation                                                                                                  |
| ------------------------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------------- |
| Football data licence unresolved (Audit Q14)      | **Blocking** | Resolve during Phase 1; design for manual entry as the fallback so the phase is never blocked on a provider |
| Match data entry burden on club staff             | High         | Importer for development; measure real entry time with an operator during the phase                         |
| Home-layout builder is more complex than it looks | Medium       | Ship a fixed default layout first; add reorder, then scheduling, then targeting — in that order             |
| Editorial capacity insufficient to fill the CMS   | Medium       | Seed content; train editors in this phase; `docs/CONTENT_EDITOR_GUIDE.md` is a deliverable                  |
| Media storage costs underestimated                | Low          | Lifecycle rules and size caps from day one                                                                  |

### Definition of done

As Phase 1, plus: internal TestFlight and Play internal-testing builds distributed to club staff;
`docs/ADMIN_GUIDE.md` and `docs/CONTENT_EDITOR_GUIDE.md` written; club content team trained.

### Gate

Club staff use the admin dashboard to run real content for two weeks without engineering
assistance. **This is the honest test of goal §1.3 in ARCHITECTURE.**

---

## 8. Phase 3 — Engagement

**Objective:** Give supporters reasons to open the app between match days.

**Size:** L · **Depends on:** Phase 2

### Deliverables

Polls (single/multi select, result-visibility modes, segmentation, live results, CSV export);
Man of the Match; predictions with a configurable scoring engine and **versioned per-round rule
snapshots**; loyalty ledger with idempotency keys, daily caps, cooldowns, and fraud rules; badges,
levels, streaks, weekly challenges, seasonal campaigns; leaderboards; rewards catalogue and
redemption; saved content; notification personalisation and favourite players.

### Acceptance criteria

- A user votes once per poll; a second attempt is rejected server-side.
- A prediction submitted after the deadline is rejected.
- Editing a future round's rules does **not** change any already-scored historical round.
- Every loyalty movement is a ledger entry with `balance_after`; no module writes points directly.
- Replaying a loyalty event with the same idempotency key awards points once.
- Leaderboards paginate correctly and show the user's own rank.

### Tests required

Duplicate-vote prevention; deadline enforcement; scoring-engine unit tests per rule type; rule
snapshot immutability; loyalty idempotency, daily caps, and cooldowns; **loyalty abuse
simulation** — scripted attempts to farm points via repeated events, clock manipulation, and
concurrent requests.

### Risks

| Risk                              | Mitigation                                                                                                                                                  |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loyalty abuse                     | Ledger + idempotency + caps + audit; abuse tests are a gate, not a nice-to-have                                                                             |
| Predictions perceived as gambling | **Free entry only, no stakes, no odds, no cash prizes.** Documented in `PAYMENT_AND_STORE_POLICY.md`; confirm against current store rules before submission |
| Scoring disputes                  | Immutable rule snapshots per round; a user-visible explanation of how each score was computed                                                               |

---

## 9. Phase 4 — Ticketing

**Objective:** Sell and validate real tickets. The highest-risk phase in the programme.

**Size:** XL · **Depends on:** Phase 2 + all §3.2 external dependencies

### Deliverables

Stadium topology (venues, stands, sections, rows, seats, gates); ticket types and price
categories; inventory with holds and expiry; checkout with server-side pricing and idempotency;
`PaymentProvider` adapter (mock + real) with signed webhook handling, refunds, and reconciliation;
ticket issuance with signed opaque QR and key rotation; `apps/ticket-scanner` (Flutter, Android)
with online and offline validation, encrypted manifests, and device registration/revocation;
Apple Wallet `.pkpass` generation and updates; Google Wallet EventTicketObject; transfers;
refunds; reporting.

### Acceptance criteria

- Two concurrent purchases of the same seat: exactly one succeeds; the other gets
  `INVENTORY_UNAVAILABLE`.
- An abandoned checkout releases its hold at expiry, and the seat becomes purchasable.
- A client redirect claiming success **without** a corresponding webhook issues no ticket.
- A forged or replayed webhook is rejected.
- A tampered QR payload fails signature verification.
- A second scan of the same ticket returns `TICKET_ALREADY_USED` with the prior scan's gate,
  time, and operator.
- A scanner with no connectivity validates from its offline manifest and reconciles on reconnect.
- A revoked scanner device cannot validate.
- A refunded ticket is refused at the gate.
- A rescheduled fixture pushes updates to both Apple and Google Wallet passes.

### Tests required

This is the most heavily tested phase in the programme:

- **Concurrency:** parallel purchase attempts against the same seat and against
  general-admission capacity, run at high parallelism in CI.
- **Payments:** webhook signature verification, replay rejection, idempotent processing, state
  machine legality, partial refunds, reconciliation mismatch alerting.
- **QR security:** forged signature, expired token, replayed token, key rotation across a
  rotation boundary.
- **Scanner:** offline manifest validation, duplicate detection at sync, device revocation,
  manual override permission + reason enforcement.
- **Wallet:** pass generation, update push on reschedule, cancellation.
- **E2E:** browse → select seat → pay → receive ticket → add to wallet → scan → duplicate scan
  rejected → refund → entry refused.

### Risks

| Risk                                               | Impact       | Likelihood              | Mitigation                                                                                     |
| -------------------------------------------------- | ------------ | ----------------------- | ---------------------------------------------------------------------------------------------- |
| Merchant onboarding delays the phase               | High         | High                    | Start during Phase 1; `MockPaymentProvider` keeps all other work unblocked                     |
| Stadium connectivity fails on match day            | **Critical** | Medium                  | Offline manifests are mandatory, not optional; field-test at the venue before any real sale    |
| Seat map inaccurate                                | High         | Medium                  | Verify physically against the stadium before selling; a wrong seat map is a match-day incident |
| Double-selling                                     | **Critical** | Low with DB constraints | DB-enforced invariant (ARCHITECTURE §7.1) + concurrency tests as a release gate                |
| Wallet certificate handling                        | Medium       | Medium                  | Certificates live only in backend secret storage; **never** in the Flutter app                 |
| Scanner device lost or stolen                      | High         | Medium                  | Public-key-only scanners; per-device revocation; documented lost-device procedure              |
| Store policy misread on digital vs. physical goods | High         | Medium                  | `PAYMENT_AND_STORE_POLICY.md` written and re-verified against current rules before submission  |

### Definition of done

All of the above, **plus** the brief's explicit pre-launch conditions: concurrency testing,
payment testing, scanner field testing at the actual stadium, offline testing, and operational
training completed. `docs/TICKETING.md`, `docs/SCANNER.md`, `docs/WALLET_INTEGRATION.md`,
`docs/PAYMENTS.md` written. A manual entry fallback procedure exists, is approved by the club,
and produces an audit trail.

### Gate

**A simulated match day with real scanners, real staff, and a real (test) crowd flow — before a
single real ticket is sold.** Ticket sales ship behind a feature flag and are enabled for one
match at limited volume first.

### Rollback

Ticket sales feature flag is an immediate kill switch. The manual entry procedure is the
operational fallback. Refunds are processable through the admin dashboard.

---

## 10. Phase 5 — Commerce

**Objective:** Sell official merchandise.

**Size:** L · **Depends on:** Phase 4 (reuses payments, checkout, coupons)

### Deliverables

Products, variants (size/colour), SKUs, stock and inventory movements, images, categories,
collections, sale prices; guest and authenticated carts with merge on login; server-side pricing,
coupon validation, delivery and tax calculation; idempotent checkout; order lifecycle through to
delivered/returned/refunded; shipping and pickup; returns and refunds; low-stock alerts.

### Acceptance criteria

- A client-tampered price or coupon is rejected; totals always come from the server.
- Overselling the last unit under concurrency is impossible.
- A guest cart merges correctly on login without duplication or loss.
- Order state transitions are legal-only and audited.

### Risks

| Risk                                     | Mitigation                                                  |
| ---------------------------------------- | ----------------------------------------------------------- |
| No fulfilment process exists (Audit Q23) | Resolve before starting; pickup-only is a valid, simpler v1 |
| VAT and invoicing incorrect (Audit Q24)  | Accountant review is a gate, not a follow-up                |
| Inventory drift vs. physical stock       | Inventory movement ledger + periodic reconciliation         |

---

## 11. Phase 6 — Community

**Objective:** Supporter-to-supporter interaction, behind a feature flag, with moderation
capacity in place **before** launch rather than after.

**Size:** L · **Depends on:** Phase 3

### Deliverables

Official and supporter posts; images and short video within limits; likes, comments, replies,
mentions, hashtags; sharing and saving; reporting, blocking, muting; moderation queue with
blocked-word list, spam and duplicate detection, rate limiting, suspensions, content removal,
moderator notes, and audit logs; pinned posts; official and staff badges; community guidelines;
appeal workflow. Chat (match rooms, official rooms) **later and separately flagged** — explicitly
not required for first production release.

### Risks

| Risk                               | Mitigation                                                                          |
| ---------------------------------- | ----------------------------------------------------------------------------------- |
| Moderation capacity insufficient   | **Do not launch without named moderators and a rota.** Flag stays off until staffed |
| Abuse, harassment, illegal content | Reporting, proactive filters, rapid takedown, documented escalation                 |
| Legal exposure for hosted content  | Legal review of community guidelines and takedown process                           |
| Match-day toxicity spikes          | Slow mode, per-match kill switch, pre-scheduled moderator coverage                  |

---

## 12. Phase 7 — Advanced

**Objective:** Memberships, season tickets, fantasy, and personalisation.

**Size:** XL · **Depends on:** Phases 4 and 5

Membership plans, digital membership card, benefits, renewals, expiry reminders, loyalty
multipliers, ticket priority; season tickets built on the Phase 4 ticketing domain; fantasy game
behind a feature flag — **not started until match, player, and statistics data has been stable
for a full season segment**; advanced personalisation; sponsor integrations.

Membership carries the sharpest store-policy risk in the programme: real-world club membership
benefits and digital-content subscriptions are treated differently by Apple and Google.
`PAYMENT_AND_STORE_POLICY.md` must be re-verified against current rules immediately before
implementation, not assumed from this document.

---

## 13. Cross-phase working rules

Applied at every phase boundary, per the brief:

1. Complete the current phase before starting the next.
2. Run format, lint, type-check, and tests. Fix all failures.
3. Update documentation and `CHANGELOG.md`.
4. Verify the repository is runnable from a clean checkout.
5. Confirm no secrets are committed.
6. Deploy to staging and verify.
7. Update this document's §2 status table.

### Definition of done (applies to every feature)

Mobile/admin UI works · backend works · data persists correctly · permissions enforced
server-side · ar/he/en supported where relevant · RTL and LTR tested · loading, empty, error, and
offline states exist · tests exist · documentation exists · analytics events exist where
appropriate · audit logging exists for administrative and financial actions · no secrets exposed ·
no lint errors · no type errors · failure handling exists · rollback or recovery exists where
required · works in staging · meets accessibility expectations.

---

## 14. Rollback strategy

| Layer       | Mechanism                                                                                                                                                 |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Feature     | Feature flag kill switch — the primary and fastest control                                                                                                |
| Application | Rolling deployment with health checks; previous image redeployable                                                                                        |
| Database    | Expand/contract migrations only. Every migration reversible or paired with a documented forward fix. Backup taken immediately before production migration |
| Mobile      | Staged rollout (Play) and phased release (App Store); halt on crash-rate regression. Server-side flags mean most problems need no new build               |
| Payments    | Refund path always available; reconciliation detects mismatches                                                                                           |
| Ticketing   | Sales flag off; manual entry fallback; scanner override with audit trail                                                                                  |
| Data        | Point-in-time recovery; **restore tested on a schedule**, per `BACKUP_AND_RESTORE.md`                                                                     |

**Never** run a destructive migration in the same deployment as an application change. Expand,
deploy, backfill, verify, then contract in a later release.

---

## 15. Open decisions register

| ID  | Decision                                             | Needed by      | Owner      | Status                                            |
| --- | ---------------------------------------------------- | -------------- | ---------- | ------------------------------------------------- |
| D1  | Approve greenfield Flutter rebuild (ADR-001)         | Phase 1        | Club + dev | **Resolved — approved**                           |
| D2  | Bundle ID / package name (ADR-016)                   | Phase 1        | Club       | **Resolved — `com.sakhninfc.app`**                |
| D3  | Firebase console access + rules export               | Phase 0.5      | Dev        | **Firestore resolved; Storage rules outstanding** |
| D3a | Admin custom claim: who holds it, how is it set      | Phase 1        | Dev        | **Open — blocking**                               |
| D6a | Football data plan upgrade (Free tier = 100 req/day) | Phase 2        | Club       | **Open** — Audit §9.12                            |
| D4  | Drop Facebook Login (ADR-015)                        | Phase 1        | Club       | **Resolved — dropped**                            |
| D5  | Cloud provider and region                            | Phase 1 deploy | Club + dev | Open                                              |
| D6  | Football data: licence vs. manual entry              | Phase 2        | Club       | Open                                              |
| D7  | Competitions in scope                                | Phase 2        | Club       | Open                                              |
| D8  | Payment provider                                     | Phase 4        | Club       | Open                                              |
| D9  | External ticketing: replace or integrate             | Phase 4        | Club       | Open                                              |
| D10 | Stadium seating topology                             | Phase 4        | Club       | Open                                              |
| D11 | Merchandise fulfilment process                       | Phase 5        | Club       | Open                                              |
| D12 | Moderation staffing                                  | Phase 6        | Club       | Open                                              |
| D13 | Membership benefit structure                         | Phase 7        | Club       | Open                                              |

Full context for each is in `CURRENT_STATE_AUDIT.md` §12.

---

_Updated at every phase boundary. §2 is the authoritative status view._
