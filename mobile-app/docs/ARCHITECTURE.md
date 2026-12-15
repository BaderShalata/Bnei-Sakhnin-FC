# Architecture — Sakhnin FC Official Platform

**Version:** 0.1 (Phase 0 deliverable)
**Status:** Proposed. Supersedes nothing — this is the first architecture document for the project.
**Companion documents:** `CURRENT_STATE_AUDIT.md`, `IMPLEMENTATION_PLAN.md`, `DATABASE_ERD.md`,
`DESIGN_SYSTEM.md`, `EXISTING_WEBSITE_RELATIONSHIP.md`

> **This describes the target architecture, not what exists.** Phases 1 and 2 built a
> subset; ticketing, commerce, community and the scanner are not started. Where a section
> describes something unbuilt it is marked _Not built yet_ inline — the marks were added
> after a reader could reasonably have concluded from §4 that the mobile app already used
> Drift and a generated API client, and from §6.2 that rate limiting ran on Redis.
>
> **`CHANGELOG.md` is the record of what actually exists.** When the two disagree, the
> changelog is right and this document is a plan.

---

## 1. Architectural goals

In priority order. Where two goals conflict, the higher one wins, and the trade-off is recorded
as an ADR in §12.

1. **Trustworthy money and entry.** Tickets, payments, and stadium access must be correct under
   concurrency, adversarial input, and partial failure. A supporter turned away at the gate, or
   a seat sold twice, is worse than any missing feature.
2. **Arabic-first, genuinely trilingual.** Arabic is the primary language. RTL is a layout
   requirement, not a text-alignment afterthought.
3. **The club operates it without engineers.** Content, home layout, match data, and
   notifications must be fully controllable from the admin dashboard. Shipping a new app build
   to reorder the home screen is a failure.
4. **Independent of the existing website.** No production dependency on website HTML,
   availability, or undocumented endpoints.
5. **Server-enforced everything.** Authorisation, pricing, inventory, and loyalty are decided by
   the API. The client is a rendering surface.
6. **Maintainable by a small team.** Prefer boring, well-documented technology and one obvious
   way to do things over cleverness.
7. **Portable.** No hard lock-in to a single cloud provider.

### Explicit non-goals

- Microservices. A well-structured modular monolith is the correct scale here and for the
  foreseeable future.
- Real-time-everything. Live match updates need low latency; nothing else does.
- Offline write support beyond a narrow, enumerated set. Never offline payment.
- Custom infrastructure abstractions. Use managed services; wrap only where an exit is likely.

---

## 2. System context

```mermaid
graph TB
    subgraph Clients
        M[Flutter Mobile App<br/>iOS + Android]
        S[Flutter Ticket Scanner<br/>Android, staff only]
        A[Next.js Admin Dashboard<br/>web, staff only]
        W[Club Website<br/>separate team, future consumer]
    end

    subgraph Platform
        GW[nginx / Ingress<br/>TLS, rate limit, WAF]
        API[NestJS API<br/>modular monolith]
        WRK[BullMQ Workers<br/>same image, queue mode]
        PG[(PostgreSQL 16<br/>system of record)]
        RD[(Redis<br/>cache, queues, locks)]
        OS[(S3-compatible<br/>object storage)]
        CDN[CDN]
    end

    subgraph External
        FCM[Firebase Cloud Messaging]
        CR[Firebase Crashlytics]
        PAY[Payment Provider<br/>Tranzila / Cardcom]
        AW[Apple Wallet / APNs]
        GW2[Google Wallet]
        FD[Football Data Provider]
        MAIL[Transactional Email]
    end

    M --> GW
    S --> GW
    A --> GW
    W -.future.-> GW
    GW --> API
    API --> PG
    API --> RD
    API --> OS
    WRK --> PG
    WRK --> RD
    WRK --> OS
    RD -.jobs.-> WRK
    OS --> CDN
    CDN --> M
    API --> FCM
    API --> PAY
    PAY -.signed webhook.-> GW
    API --> AW
    API --> GW2
    WRK --> FD
    WRK --> MAIL
    M --> CR
    FCM --> M
```

**The single most important line in this diagram is the dashed one from the payment provider
back to the gateway.** Payment truth arrives by signed webhook, never by client redirect.

---

## 3. Why a modular monolith

The brief lists a large number of domains, which invites a microservice decomposition. That
would be a mistake at this stage:

- The domains are **highly transactional across boundaries**. Issuing a ticket touches
  inventory, orders, payments, tickets, loyalty, and notifications. In one database this is a
  single transaction; across services it is a saga with compensating actions and a permanent
  class of partial-failure bugs.
- The team is small. Microservices trade implementation simplicity for operational complexity,
  and there is no operations capacity to spend.
- Traffic is spiky but small in absolute terms — a match day for a club of this size is
  thousands of concurrent users, not millions. Vertical scaling plus Redis covers it.

The API is therefore **one deployable, internally divided into strict modules** with explicit
public interfaces. Modules may only call each other through those interfaces, enforced by lint
rules. If a module ever genuinely needs independent scaling — the live match gateway is the
most likely candidate — it can be extracted, because the boundary already exists.

### 3.1 Module map

```
apps/api/src/
├── modules/
│   ├── identity/        auth, sessions, devices, MFA, RBAC
│   ├── content/         articles, categories, tags, translations, revisions
│   ├── media/           uploads, processing, signed URLs, moderation
│   ├── football/        competitions, seasons, teams, players, staff, matches,
│   │                    events, lineups, statistics, standings
│   ├── live/            live match centre, SSE/WS gateway, operator actions
│   ├── engagement/      polls, predictions, MOTM
│   ├── loyalty/         ledger, badges, challenges, leaderboards
│   ├── ticketing/       venues, inventory, holds, tickets, QR, scans, transfers
│   ├── commerce/        products, variants, carts, orders, shipments, coupons
│   ├── payments/        provider adapters, webhooks, refunds, reconciliation
│   ├── wallet/          Apple Wallet, Google Wallet
│   ├── membership/      plans, memberships, season tickets
│   ├── community/       posts, comments, reactions, reports, moderation
│   ├── notifications/   FCM, topics, segments, scheduling, delivery logs
│   ├── search/          SearchProvider abstraction
│   ├── config/          feature flags, app config, home layout
│   ├── integration/     ExternalContentProvider adapters (see §9)
│   └── admin/           admin-only orchestration endpoints
└── shared/
    ├── database/  prisma client, transactions, soft delete
    ├── audit/     append-only audit log
    ├── outbox/    transactional outbox
    ├── errors/    error taxonomy
    ├── i18n/      translation resolution
    ├── security/  guards, permissions, signing, idempotency
    └── observability/ logging, metrics, tracing
```

**Dependency rule:** modules depend downward on `shared/` and sideways only via published
interfaces. `loyalty` is never written to directly — every point movement goes through
`LoyaltyService`, per the brief.

---

## 4. Mobile architecture

**Flutter (stable), feature-first, with a pragmatic clean-architecture split.**

```
apps/mobile/lib/
├── core/
│   ├── network/       Dio, interceptors, retry, auth refresh
│   ├── storage/       secure storage, Drift database
│   ├── router/        GoRouter, deep links
│   ├── i18n/          ARB files, locale + direction resolution
│   ├── design/        design tokens, theme, shared widgets
│   ├── analytics/     AnalyticsService abstraction
│   └── errors/        failure types, error mapping
└── features/
    └── <feature>/
        ├── data/        datasources/ dto/ repositories/
        ├── domain/      entities/ repositories/ usecases/
        └── presentation/ controllers/ screens/ widgets/
```

| Concern                                                      | Choice                      | Rationale                                                                                                                                                                      |
| ------------------------------------------------------------ | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| State                                                        | Riverpod (code-gen)         | Compile-time safety, testable, no BuildContext coupling                                                                                                                        |
| Navigation                                                   | GoRouter                    | Declarative, first-class deep links, required for notification routing                                                                                                         |
| HTTP                                                         | Dio                         | Interceptors for auth refresh, retry, idempotency headers                                                                                                                      |
| Models _(not built yet — hand-written `fromJson` today)_     | Freezed + json_serializable | Immutability and exhaustive state unions                                                                                                                                       |
| Local DB _(not built yet)_                                   | **Drift**                   | Chosen over Isar: SQL is the right tool for the relational cache we need (fixtures, articles, tickets), migrations are first-class, and the maintenance situation is healthier |
| Secure storage                                               | flutter_secure_storage      | Refresh tokens, ticket signing material                                                                                                                                        |
| Images                                                       | cached_network_image        |                                                                                                                                                                                |
| Push _(not built yet — blocked on credentials)_              | firebase_messaging          |                                                                                                                                                                                |
| Crash _(not built yet)_                                      | firebase_crashlytics        |                                                                                                                                                                                |
| API client _(not built yet — hand-written Dio client today)_ | Generated from OpenAPI      | Contract is the source of truth                                                                                                                                                |

### 4.1 The abstraction rule

The brief warns against interfaces with one meaningless implementation. Applied concretely:

**Do abstract** — `PaymentProvider`, `WalletProvider`, `SearchProvider`,
`ExternalContentProvider`, `AnalyticsService`. Each has a real second implementation now (mock/
sandbox) and a likely real swap later.

**Do not abstract** — repositories with exactly one datasource, use-cases that only forward a
single repository call, wrappers around Dio or Drift. Call the repository from the controller.

### 4.2 Mandatory per-feature states

Every feature ships with: loading, empty, error (with retry), offline, and populated. This is
enforced by making the controller return a sealed union, so an unhandled state is a compile
error rather than a blank screen — directly addressing audit finding §5.3.

---

## 5. Admin dashboard architecture

Next.js (App Router) + TypeScript + TanStack Query + React Hook Form + Zod, sharing
`packages/design-tokens` and `packages/api-contracts` with the other apps.

- **Session cookies, not localStorage.** `HttpOnly`, `Secure`, `SameSite=Lax`, short-lived, with
  CSRF protection on mutations. Admin sessions are the highest-value credential in the system.
- **MFA required** for all staff accounts.
- **Re-authentication** before sensitive actions: refunds, ticket cancellation, role grants,
  user suspension, feature-flag changes, bulk notifications.
- **Written reason required** and stored in the audit log for the same set of actions.
- Server Components for data-heavy read views; Client Components for editors.
- RBAC drives UI visibility **as a convenience only** — every endpoint independently enforces
  permissions server-side.

---

## 6. Data architecture

### 6.1 PostgreSQL is the system of record

Full schema in `DATABASE_ERD.md`. Cross-cutting conventions:

| Convention   | Rule                                                                            |
| ------------ | ------------------------------------------------------------------------------- |
| Primary keys | UUIDv7 — time-sortable, index-friendly, non-enumerable                          |
| Timestamps   | `created_at`, `updated_at` as `timestamptz`, always UTC                         |
| Soft delete  | `deleted_at` only where recovery or audit genuinely requires it                 |
| Money        | **Integer minor units (agorot)** plus a `currency` column. Never floating point |
| Translations | Separate `*_translations` tables keyed by `(entity_id, locale)`                 |
| Concurrency  | `version` column with optimistic locking on mutable business rules              |
| Enums        | Postgres native enums for closed sets; check constraints elsewhere              |
| Audit        | Append-only `audit_logs`; no updates, no deletes                                |

### 6.2 Redis

Five distinct roles, on logically separate databases (pub/sub channels belong to the whole
server):

1. **Cache** — standings, home layout, feature flags, article lists. Explicit TTLs and
   event-driven invalidation.
2. **Queues** _(not built yet)_ — BullMQ for notifications, media processing, wallet updates,
   imports, expiry sweeps, reconciliation. Today the transactional outbox relay, the
   scheduled-article publisher and the media sweeper are in-process polling loops.
3. **Locks** _(not built yet)_ — advisory distributed locks. Note that Redis locks are **not** the correctness
   mechanism for seat inventory (see §7.1).
4. **Rate limiting** _(built)_ — fixed-window counters in **Redis**, shared by every instance,
   keyed by IP, with per-route overrides on sign-in, registration and search
   (`apps/api/src/shared/throttling/redis-throttler.storage.ts`). The counting is one atomic
   Lua script rather than INCR-then-EXPIRE, because a crash between the two steps leaves a
   counter with no expiry — somebody rate limited for ever. Redis being unreachable **fails
   open, loudly**: the limiter exists to protect the API and must not become its single point
   of failure, so during a Redis blip there is effectively no limit and an error is logged.
   That trade-off is deliberate and this sentence is its documentation. Still true: the limit
   is only per-IP if `TRUST_PROXY_HOPS` matches the number of proxies actually in front (see
   `apps/api/src/config/env.ts`). The earlier in-process storage remains only under
   `NODE_ENV=test`, where the suite must not require Redis.
5. **Pub/sub** _(built)_ — `football:match-changed` carries the ids of matches that changed, so
   the instance that imported a change tells the live connections held by every instance
   (§8.7). Without Redis, and under `NODE_ENV=test`, delivery stays within the one instance.

### 6.3 Object storage and CDN

S3-compatible (Silo locally, any provider in production). Originals private; derivatives served
via CDN. Uploads via pre-signed URLs direct from client to storage — the API never proxies
media bytes. MIME sniffing, size limits, and malware scanning happen in a worker before an asset
is marked available. Signed, short-lived URLs for anything non-public. A URL is signed as of
the start of a 15-minute window (`SIGNING_WINDOW_SECONDS` in `storage.service.ts`), so the same
object gets the same URL for those 15 minutes: an unchanged response stays byte-identical, which
its ETag depends on (§8.7), and the phone's image cache hits. Each URL stays valid for at least
as long as asked, and at most 15 minutes longer.

---

## 7. The three hard problems

Most of this platform is standard CRUD. Three areas carry genuine correctness risk and deserve
explicit design.

### 7.1 Seat inventory under concurrency

**Threat:** two supporters buy the same seat.

**Design:** correctness lives in PostgreSQL, not in Redis and not in application code.

- A unique partial index guarantees at most one active hold or sold ticket per seat:
  `UNIQUE (seat_id) WHERE status IN ('held','sold')`.
- Seat selection opens a transaction, takes `SELECT ... FOR UPDATE` on the seat rows, and
  inserts the hold. Conflicts fail fast with `INVENTORY_UNAVAILABLE`.
- General-admission inventory uses a counter row with a `CHECK (sold + held <= capacity)`
  constraint, updated inside the same transaction.
- Holds carry `expires_at`. A BullMQ sweep releases expired holds, **and** every read path
  treats an expired hold as released, so a stalled worker cannot block sales.
- **The payment webhook, not the client, converts a hold to a sold ticket.**

The invariant is enforced by the database, so no application bug or race can violate it.

### 7.2 Payment integrity

**Threats:** client-side price tampering (already present in the legacy app, audit §9.8), forged
webhooks, double-charging, lost payments.

**Design:**

- All prices, discounts, delivery costs, and totals are computed server-side from server-held
  catalogue data. The client sends item identifiers and quantities, never amounts.
- Checkout requires an `Idempotency-Key`; replays return the original result.
- The provider is behind the `PaymentProvider` interface. A `MockPaymentProvider` ships from day
  one so the whole flow is testable before merchant onboarding completes.
- Webhooks: signature verified before parsing, timestamp checked against replay window, event ID
  recorded in `webhook_events` for idempotency, then processed inside a transaction.
- Payments move through an explicit state machine; illegal transitions are rejected, not logged.
- A reconciliation job compares provider transactions against local orders daily and alerts on
  mismatch.
- **No card data ever touches our systems.** Hosted checkout or hosted fields only; we persist
  provider token, brand, last four, expiry.

### 7.3 Ticket authenticity and stadium entry

**Threats:** forged QR codes, replayed screenshots, scanner devices lost at a stadium with no
connectivity.

**Design:**

- The QR payload is **never a database identifier**. It is a compact signed token —
  `{ticket_id_opaque, event_id, nonce, exp}` signed with a rotating server key (Ed25519).
- Scanners hold only **public** verification keys. A stolen scanner cannot mint tickets.
- Online path: scanner calls the API, which atomically checks and marks the ticket used inside a
  transaction. Duplicate scans return `TICKET_ALREADY_USED` with the prior scan's time, gate,
  and operator.
- Offline path (stadium connectivity is unreliable and this is not optional): the scanner
  pre-downloads an **encrypted manifest** of valid ticket hashes for that match, verifies
  signatures locally, records scans in an append-only local log, and syncs on reconnect.
  Duplicates detected only at sync time are flagged for review rather than silently accepted —
  offline mode trades some duplicate-detection strength for the ability to open the gates, and
  that trade is made consciously.
- Every scan writes an audit record: device, operator, gate, timestamp, result.
- Devices are registered and individually revocable. Revocation invalidates the device's
  manifest key.
- Manual override exists, requires a specific permission and a written reason, and is audited.
- **A documented manual entry fallback exists for total system failure** (audit §12 Q19).

---

## 8. Cross-cutting concerns

### 8.1 Authentication and sessions

Short-lived JWT access tokens (~15 min) plus opaque, rotating refresh tokens stored hashed
server-side. Refresh rotation with reuse detection: a replayed refresh token revokes the entire
family and logs a suspicious-login event. Sessions are per-device and individually revocable,
supporting "log out everywhere". Full detail in `docs/AUTHENTICATION.md`.

Firebase Auth is retained **only** as an upstream identity provider for the social login flows,
so existing users are not orphaned (audit §13.4). The Firebase ID token is exchanged once at our
`/auth/social` endpoint for our own tokens; Firebase is not in the request path thereafter.

### 8.2 Authorisation

Permission-based RBAC. Roles are bundles of permissions; guards check permissions, never role
names, so roles can be reorganised without touching code. Every protected endpoint declares its
permission explicitly. A test asserts that no route is reachable without a declared permission —
this closes the "someone forgot the guard" gap by construction.

### 8.3 Internationalisation

- Content translations live in `*_translations` tables; UI strings in ARB (mobile) and JSON
  (admin), generated into typed accessors.
- Locale resolution: explicit user preference → `Accept-Language` → Arabic default.
- Fallback chain: requested → Arabic → Hebrew → English → any available. Never an empty string.
- Direction is derived from locale, and layouts use directional properties (`start`/`end`)
  throughout — never `left`/`right`.

### 8.4 The transactional outbox

Notifications, wallet updates, and search indexing must not fire when the transaction that
caused them rolls back — and must not be lost when it commits. Side effects are written to an
`outbox` table **inside the business transaction**, and a relay publishes them to BullMQ
afterwards. This eliminates the "ticket issued but no notification / notification but no ticket"
class of bug outright.

### 8.5 Observability

Structured JSON logs with `request_id` and `correlation_id` propagated from client through API,
workers, and webhooks. Never logged: passwords, OTPs, full authorization headers, card data,
payment tokens, private messages. Metrics, tracing, health checks (`/health/live`,
`/health/ready`, `/health/work`), and alerting on payment failures, webhook failures, scan
anomalies, queue backlog, and database health.

The three probes answer three different questions and must not be conflated:

| Probe           | Question                       | Action on failure                                                                                                                                         |
| --------------- | ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/health/live`  | Is the process running?        | Restart the container.                                                                                                                                    |
| `/health/ready` | Can it serve traffic?          | Remove from the load balancer; do **not** restart — the problem is a dependency.                                                                          |
| `/health/work`  | Is background work keeping up? | Alert a human. Neither restart nor remove: a stalled relay is not fixed by either, and taking a capable instance out of rotation makes the backlog worse. |

`/health/work` exists because the transactional outbox and the scheduled-article publisher
both fail _silently_. A message that is owed and never sent, or an article whose moment
passed with nothing published, raises no error — the only evidence is an absence. The probe
turns that absence into a number.

### 8.6 Feature flags

Server-evaluated, cached client-side with a short TTL, supporting global/platform/version/segment
targeting, percentage rollout, and an emergency kill switch. Community, chat, fantasy, ticket
sales, store, membership, dynamic QR, and rewards all ship behind flags — so a match-day problem
is a config change, not a release.

### 8.7 Live updates: told, not polled

A goal travels from the website's database to the phone in a second or two. Polling remains,
slower, as the safety net for every link in the chain (ADR-018).

1. **Website → API.** After each successful sync task, and after an admin saves a match, a team,
   a highlight, a story or a player, or hides a player from the Players page or shows them
   again, the website runs `pg_notify('club_site_sync', <task name>)` on its own database
   (`src/custom_services/appSignal.ts` at the repository root; best effort, it never fails the
   save). The API listens through the same SSH tunnel, on a connection of its own that is
   read-only for the whole session (`club-site-signals.ts`). A signal marks what it names as
   changed in Redis (the matches, the highlights, the news or the squad; `stats` marks both the
   matches and the squad, whose season figures are counted from the same statistics) and the
   scheduler reads it a second later, at most once every ten seconds per topic however many
   signals arrive. Each (re)connection of the listener counts as a signal for everything, since
   anything may have changed while it was away. While signals arrive the scheduler still reads
   every 2 minutes near a match, 15 minutes otherwise, and 30 minutes for highlights, the news
   and the squad; when none has been heard for 3 minutes near a match (25 otherwise) it goes
   back to the old 30 seconds, 5 minutes, 15 minutes for highlights and 10 for the news and the
   squad. That covers a website not yet rebuilt with the signal, and a listener that cannot
   connect. Any signal counts, so a change the website does not signal (a story or a player
   saved on a website not yet rebuilt with those signals) waits up to 30 minutes.
2. **API → phone.** Whatever changes a match (the club-site import, the API-Football import, the
   match console) reports it to `MatchChangesService`, which publishes the ids on Redis (§6.2).
   `GET /api/v1/football/matches/:id/live` is a server-sent event stream: `changed` when the
   match changed, `ping` every 25 seconds, and `end` at once for a match that is over (finished,
   postponed or cancelled). It closes after two hours or when the API shuts down. Events carry no
   match data: the app fetches the match page, which stays the one source of what it shows
   (ADR-013).
3. **The phone.** While a live match is on screen the app holds the stream and fetches the match
   when told (`LiveMatchRefresh`). As the safety net it fetches every 2 minutes while the stream
   is up and every 30 seconds while it is not, and opens a dropped stream again after 2, 5 and
   15 seconds, then every 30, fetching the match once it is back. A stream silent for 70 seconds
   is taken for dead. In the background the stream is closed, and the match is fetched the moment
   the app is in front again.
4. **Cheap fetches.** The match page is held for 30 seconds in each API instance
   (`MatchPageCache`; requests that arrive together share one build, and the page is dropped
   when the match changes), so a goal sent to thousands of phones builds the page once per
   instance. Every JSON answer carries a weak ETag, Express's default, and the app asks again
   with If-None-Match (`RevalidationStore`): a page that did not change costs a 304 of a few
   hundred bytes rather than the page. Signed media URLs are stable for that reason (§6.3).

---

## 9. Website independence

The production system depends on the club website for **nothing**. Per
`EXISTING_WEBSITE_RELATIONSHIP.md`, the website is a separate team's Next.js application with no
public API, and our investigation confirmed none exists.

An `ExternalContentProvider` interface exists in `modules/integration/` with three adapters:

| Adapter                          | Status                                                                      |
| -------------------------------- | --------------------------------------------------------------------------- |
| `ManualAdminContentProvider`     | **Default and production source of truth** — our own database               |
| `FutureWebsiteApiProvider`       | Placeholder. Implemented only if the website team provides a documented API |
| `TemporaryPublicContentImporter` | Optional, backend-only, disabled by default, development seeding only       |

The importer never runs in the Flutter app, is off by default in every environment, records
source URL and import timestamp, deduplicates, logs failures, and touches only public data.

**Revised 2026-12-13 (ADR-017): one exception, match data.** The API takes fixtures, results,
live scores, the league table, lineups, team statistics and YouTube highlights from the club
website's own database, which already carries the Israeli Football Association's data for the
website. It reads through an SSH tunnel to the website's server, in read-only transactions, and
imports into this platform's database; the apps still talk only to our API, and keep serving the
last import if the website is unreachable. API-Football is off whenever `CLUB_SITE_DATABASE_URL`
is set. The website also tells the API when its data changed (ADR-018, §8.7); it writes nothing
for the API and depends on it for nothing. Details in the 2026-12-13 revision of
`EXISTING_WEBSITE_RELATIONSHIP.md`.

**Revised 2026-12-14 (ADR-019): the news too.** The same feed reads the website's published,
public stories and keeps the app's articles in step with them: each language's title, summary
and text (its Markdown or HTML as plain paragraphs), date, featured flag, category and cover.
A story the website stops showing is unpublished in the app; an article an editor deletes in
our admin stays deleted. Stories the club's editors write in our admin still show alongside.
The website signals each saved story (`posts`), so once its server is rebuilt with that
signal a new one reaches the app in seconds.
Details in the 2026-12-14 revision of `EXISTING_WEBSITE_RELATIONSHIP.md`.

**Revised 2026-12-14 (ADR-019): and the squad.** The same feed reads the first team the
website's Players page lists (the season's verified roster, less the players the website leaves
out or hides) and keeps the app's squad in step with it: names, shirt numbers, positions, dates
of birth, heights, nationalities, photos, and each player's appearances, goals and assists for
the season, counted as the website's player page counts them. A player is stored once, by the
website's id (`players.club_site_id`), and one already in the squad is matched to the website's
by name, never by shirt number alone. A player the website stops listing leaves the squad and
is never deleted; players entered in our admin are left alone. The season and the left-out
players are copied into the API (`SITE_FIRST_TEAM`) and must change with the website's
`firstTeamRoster.ts`. Consent for the players' photos and personal data is still to be
confirmed: the 2026-12-14 squad revision of `EXISTING_WEBSITE_RELATIONSHIP.md`.

---

## 10. Environments

| Environment | Purpose                                                    | Data       | Payments      |
| ----------- | ---------------------------------------------------------- | ---------- | ------------- |
| Local       | Docker Compose: Postgres, Redis, Silo, Mailpit, API, admin | Seeded     | Mock provider |
| Development | Shared integration                                         | Seeded     | Sandbox       |
| Staging     | Production mirror; release gate                            | Anonymised | Sandbox       |
| Production  | Live                                                       | Real       | Live          |

Configuration is environment variables only, validated at boot with Zod — the process refuses to
start on a missing or malformed variable rather than failing at 3 a.m. on match day. Secrets come
from a secret manager, never from source. `.env.example` files carry names and shapes, never
values.

---

## 11. Security posture summary

Detailed STRIDE analysis in `docs/SECURITY_THREAT_MODEL.md`. Architectural commitments:

- TLS everywhere, HSTS, secure headers, strict CORS.
- Rate limiting per IP, user, and endpoint class; account lockout with backoff.
- Input validated at the edge with DTOs; output encoded; Prisma parameterises all SQL.
- Uploads: type allowlist, magic-byte verification, size caps, malware scan, no execution.
- SSRF protection on any server-side fetch (importer, webhooks).
- Webhook signature verification, mandatory and fail-closed.
- Secrets rotated on a schedule; dependency and secret scanning in CI.
- Audit logs for every administrative and financial action.
- Encryption at rest for the database and for sensitive columns (provider tokens).
- Backups with **tested** restores — an untested backup is not a backup.

---

## 12. Architecture decision records

| ID      | Decision                                                              | Status                  | Rationale                                                                                                        |
| ------- | --------------------------------------------------------------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------- |
| ADR-001 | Greenfield Flutter rebuild; legacy SwiftUI app frozen as reference    | **Accepted 2026-07-26** | No shared surface with the target; Android absent; prototype has critical security defects. Audit §13.1          |
| ADR-002 | Monorepo in the existing repository                                   | Accepted                | Preserves history and branch record; one CI, shared contracts and tokens                                         |
| ADR-003 | Modular monolith, not microservices                                   | Accepted                | Cross-domain transactions; small team; modest traffic. §3                                                        |
| ADR-004 | PostgreSQL as system of record; Firebase reduced to FCM + Crashlytics | Accepted                | Relational integrity is mandatory for ticketing and payments                                                     |
| ADR-005 | Retain Firebase Auth as upstream social identity provider             | Accepted                | Existing users keep their sign-ins; avoids a risky identity migration                                            |
| ADR-006 | Drift over Isar for mobile persistence                                | Accepted                | Relational cache, first-class migrations, healthier maintenance                                                  |
| ADR-007 | Seat correctness enforced by DB constraints, not application locks    | Accepted                | Only mechanism that cannot be defeated by an application bug. §7.1                                               |
| ADR-008 | Signed opaque QR tokens; scanners hold public keys only               | Accepted                | Lost scanner cannot mint tickets. §7.3                                                                           |
| ADR-009 | Payment truth from signed webhook only                                | Accepted                | Client redirect is attacker-controlled. §7.2                                                                     |
| ADR-010 | Transactional outbox for all side effects                             | Accepted                | Eliminates a whole class of consistency bugs. §8.4                                                               |
| ADR-011 | Money as integer agorot                                               | Accepted                | Float arithmetic on currency is a defect                                                                         |
| ADR-012 | REST + OpenAPI, not GraphQL                                           | Accepted                | Simpler caching and rate limiting; generated clients; team familiarity                                           |
| ADR-013 | SSE for live match, WebSocket only if bidirectional chat ships        | Accepted                | SSE survives proxies and reconnects more simply; chat is flagged and later                                       |
| ADR-014 | Postgres full-text search first, behind `SearchProvider`              | Accepted                | Sufficient at this scale; avoids running OpenSearch prematurely                                                  |
| ADR-015 | Drop Facebook Login                                                   | **Accepted 2026-07-26** | High privacy/review cost, low expected usage. Audit §12 Q9. Providers are guest, email/password, Google, Apple   |
| ADR-016 | Bundle ID `com.sakhninfc.app`                                         | **Accepted 2026-07-26** | Current `com.BneiSakhninApp` is non-standard; irreversible after first submission                                |
| ADR-017 | Match data from the club website's database; API-Football retired     | **Accepted 2026-12-13** | One football source for website and app; read-only tunnel; IFA data licence still to confirm. §9                 |
| ADR-018 | Push live updates: website NOTIFY to API, SSE to app; poll as backup  | **Accepted 2026-12-13** | A goal reaches the phone in seconds, not a minute; fewer reads of the website, fewer requests. §8.7              |
| ADR-019 | News and squad from the club website's database, as it publishes them | **Accepted 2026-12-14** | The app's news, highlights and squad are the website's; one place to publish them. Club's written OK pending. §9 |

---

## 13. Deferred decisions

| Question                                                       | Needed by      | Blocker reference |
| -------------------------------------------------------------- | -------------- | ----------------- |
| Cloud provider and region (Israel data-residency implications) | Phase 1 deploy | —                 |
| Football data: provider licence vs. manual entry               | Phase 2        | Audit Q11, Q14    |
| Payment provider selection                                     | Phase 4        | Audit Q22         |
| External ticketing integration vs. replacement                 | Phase 4        | Audit Q16         |
| Stadium seating topology                                       | Phase 4        | Audit Q17         |
| Chat: SSE vs. WebSocket vs. managed service                    | Phase 6        | —                 |
| Search: whether Meilisearch is ever needed                     | Post-launch    | —                 |

---

_This document will be revised at each phase boundary. Changes to accepted ADRs require a new
ADR superseding the old one, not an edit in place._
