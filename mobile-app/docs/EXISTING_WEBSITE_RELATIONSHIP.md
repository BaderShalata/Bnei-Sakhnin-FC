# Existing Website Relationship

**Version:** 0.1 (Phase 0 deliverable)
**Website:** https://sakhninfc.com
**Investigated:** 2026-07-26
**Revised:** 2026-12-13 — match data now comes from the website's database (ADR-017)
**Status:** Informational, apart from that one integration, described below.

---

## Revision 2026-12-13: match data comes from the website's database

In December 2026 this project was given SFTP access to the website's server and an account on
its PostgreSQL database, and the decision was taken to unite the two around one source of
football data. This supersedes the parts of this document that say no integration exists.

**What changed.** The API reads fixtures, results, live scores, the league table, lineups, team
statistics and published YouTube highlights from the website's database, and imports them into
this platform's own database (`apps/api/src/modules/football/club-site-feed/`). API-Football is
switched off whenever `CLUB_SITE_DATABASE_URL` is set, and its key is no longer in the
development environment.

**How.** Through an SSH tunnel opened inside the API process, with the server's host key pinned
by fingerprint, and only in read-only transactions: the database account could write, the
importer never does. Rows it owns carry `club-site:` external references. Names, crests and
thumbnails set by the club's admins are never overwritten, and the match console will not take
over a website-fed match whose score is not backed by events — corrections go to the website's
admin instead.

**What did not change.** The mobile app and the admin dashboard still talk only to our API. Our
PostgreSQL database remains the system of record, and if the website is unreachable the app
keeps serving the last import while the feed retries. Everything else in this document still
stands: content is authored in the admin CMS, nothing was copied from the website's code or
design, and the importer constraints in §6 apply to the content importer as before.

**Told when it changes.** The website's own code now sends a PostgreSQL notification on channel
`club_site_sync` after each successful Bamboo sync task, and after an admin saves a match, a
team or a highlight (`src/custom_services/appSignal.ts` and five call sites, at the repository
root). The payload is the task's name, never data. The API listens on a read-only session
through the same tunnel and reads the website's tables a second later, instead of waiting for
its next poll; polling carries on, slower, as the safety net (ARCHITECTURE.md §8.7, ADR-018).
The notification is best effort: if it fails, the website logs a warning and the save or sync
succeeds as before. It takes effect once the website's server has been rebuilt with it (`next
build` and a restart). Until then the API simply keeps polling at the old pace.

**Still open.** The website's football data originates with the Israeli Football Association
(`football.co.il`), delivered through the website's data provider. As §6 notes, that material is
not the club's to relicense: the club should confirm that its arrangement covers showing the
data and the team crests in the app.

---

## 1. Position statement

The official club website was built and is operated by a **separate team**. This project has no
access to its source code, database, CMS, hosting, private APIs, or administrative accounts, and
assumes none.

**The mobile platform is fully independent.** It has its own backend API, PostgreSQL database,
admin dashboard, CMS, authentication, media storage, match data, player data, and notification
system. The website is not in the production request path for anything.

The website is used only as:

- a **visual identity reference**,
- a **public content reference** for what the club publishes,
- **inspiration** for branding, and
- a possible source of **temporary development fixtures**, where legally and technically
  appropriate.

---

## 2. What the investigation covered

Only publicly served resources were examined — pages, response headers, static assets, and the
client-side JavaScript and CSS that any browser downloads when visiting the site. No
authentication was attempted, no private endpoint was probed for access, no rate-intensive
crawling was performed, and no protected data was accessed.

| Method        | Detail                                                    |
| ------------- | --------------------------------------------------------- |
| HTTP headers  | `curl -I` on the Arabic home page                         |
| Page markup   | Single fetch of `/ara/home` (103 KB)                      |
| Static assets | Three CSS bundles (142 KB total) fetched and analysed     |
| DNS           | Resolution checks for `api.`, `admin.`, `cms.` subdomains |
| Path probing  | Three requests: `/api`, `/api/v1`, `/ara/api`             |
| `robots.txt`  | Requested — returns the application's 404 page            |

---

## 3. Findings

### 3.1 Technology

| Property     | Finding                                                         |
| ------------ | --------------------------------------------------------------- |
| Framework    | **Next.js**, App Router, built with Turbopack                   |
| Rendering    | Server-side / React Server Components                           |
| Web server   | **nginx 1.30.4**                                                |
| Styling      | **Tailwind CSS**, largely default palette                       |
| Fonts        | **Tajawal** (Arabic), **Assistant** (Hebrew), **Inter** (Latin) |
| Media        | Dedicated CDN host `media-1.sakhninfc.com`                      |
| Localisation | Path-based (`/ara/…`), with a `preferredLocale…` cookie         |
| `robots.txt` | Not present                                                     |

### 3.2 Public API surface: none

This is the finding that matters most for architecture, and it is unambiguous.

| Check                                 | Result        |
| ------------------------------------- | ------------- |
| `api.sakhninfc.com`                   | No DNS record |
| `admin.sakhninfc.com`                 | No DNS record |
| `cms.sakhninfc.com`                   | No DNS record |
| `GET /api`                            | 404           |
| `GET /api/v1`                         | 404           |
| `GET /ara/api`                        | 404           |
| JSON/GraphQL endpoints in page markup | None found    |
| Client-side data-fetch URLs           | None found    |

Because the site uses React Server Components, **data is fetched server-side and streamed as
pre-rendered payload**. There is no client-visible data API to consume, documented or otherwise.

**Conclusion: the website exposes no public or documented API.** No adapter can be written against
it today. This is not a gap to work around — it confirms that building our own backend is the only
viable path, which is what the brief already requires.

### 3.3 Third-party data

The home page references `football.co.il` and `static.football.co.il` — the Israeli Football
Association. The website appears to source league standings, fixtures, and team crests from there.

This is useful context: it suggests an IFA-derived data path exists for Israeli clubs and may be
available to the club directly. Worth investigating as an alternative to a commercial provider
(see Audit §12, Q15).

### 3.4 Publicly visible content

| Content type               | Present | Notes                               |
| -------------------------- | ------- | ----------------------------------- |
| News / blog                | Yes     | Match reports with images           |
| Match fixtures and results | Yes     | With scores                         |
| League standings           | Yes     | 14 teams, full table                |
| Players                    | Yes     | Photo, name, position, shirt number |
| Video highlights           | Yes     | With thumbnails                     |
| Financial reports          | Yes     | PDF, `/assets/doc/financial/`       |
| Club information           | Yes     | About, contact                      |
| Tickets                    | **No**  | Not sold on the website             |
| Store                      | **No**  | No merchandise commerce             |
| User accounts              | **No**  | No authentication surface           |
| Community                  | **No**  |                                     |

The website is a **publishing site**, not a transactional platform. The app is therefore not
duplicating or competing with it — ticketing, commerce, accounts, loyalty, and community are all
genuinely new capability for the club.

---

## 4. Visual elements used as inspiration

Documented in detail in `DESIGN_SYSTEM.md` §1.

**Adopted:**

- The **typography stack** — Tajawal / Assistant / Inter. A deliberate, well-chosen per-script
  pairing; reusing it gives the app continuity with the club's web presence.
- Dark-surface treatment for match-day and media contexts.
- Content hierarchy patterns — how news, matches, and players are prioritised.

**Not adopted:**

- The website's Tailwind-default greys and reds. These are framework defaults, not brand-derived
  values. The app's brand red is sampled from the crest instead (`#D80000`).
- Desktop-first layout density, card layouts, and table designs. The app is mobile-first and needs
  its own layout language.

**No website code, markup, stylesheet, image, or text was copied.** Brand colours come from the
club crest asset already present in this repository, not from the website.

---

## 5. Information recreated manually

Everything. The application's database is populated by club staff through the admin dashboard, or
by seed data for development. Specifically:

| Data                            | Source in production                                      |
| ------------------------------- | --------------------------------------------------------- |
| News articles                   | Written by club editors in the admin CMS                  |
| Player and staff profiles       | Entered by club staff                                     |
| Match fixtures, results, events | Entered by club staff or a licensed data provider         |
| League standings                | Computed from our match data, or from a licensed provider |
| Media                           | Uploaded by club staff to our object storage              |
| Club information                | Entered by club staff                                     |

---

## 6. Information that may be imported temporarily

**For development and seeding only. Never in production.**

The `TemporaryPublicContentImporter` may, if enabled, read publicly visible information — article
titles and summaries, publication dates, player names and positions, fixture dates and results —
purely to populate a realistic development environment.

### Mandatory constraints

Per the brief, the importer:

| Constraint            | Implementation                                                          |
| --------------------- | ----------------------------------------------------------------------- |
| Optional              | Disabled by default in every environment                                |
| Backend-only          | Runs as a BullMQ worker job; no HTTP route triggers it in production    |
| Never in Flutter      | The mobile app has no importer code and no knowledge of the website     |
| Easy to disable       | Single environment variable `CONTENT_IMPORTER_ENABLED`, default `false` |
| Stores source URL     | `articles.external_source_url`                                          |
| Stores timestamps     | `articles.external_synced_at`                                           |
| Prevents duplicates   | `articles.external_source_id`, unique per source                        |
| Logs failures         | `sync_logs` table with counts and error detail                          |
| Respects legal limits | Public pages only; conservative rate limiting; identifying User-Agent   |
| Never private data    | No authentication attempted, ever                                       |

### Legal position

**This is not settled, and must be before the importer is used for anything beyond local
development.**

The website's content is the club's own property, and this project is being built _for_ the club —
so the club can authorise use of its own material. But that authorisation must be **explicit and
recorded**, not assumed from organisational proximity. Separately:

- Photographs may be licensed from agencies with terms that do not extend to app use.
- Player images and personal data carry their own consent requirements (Audit §12, Q28).
- Content sourced by the website from `football.co.il` is **not the club's to relicense**.

**Recommendation: obtain written confirmation from club management that the importer may be used
for development seeding, and do not use imported content in any production, staging, or
supporter-visible environment.** Production content is authored in the admin CMS. This is not
merely the safe position — it is also the correct one architecturally, because it makes the
club's own database the system of record from day one.

---

## 7. Integration requiring website-team cooperation

None of the following is planned, and none is required. Documented so that the option remains open
if the club and the website team choose to pursue it.

| Integration                   | What it needs from the website team                 |
| ----------------------------- | --------------------------------------------------- |
| Read content from the website | A documented, versioned, authenticated public API   |
| Website consumes our API      | Their agreement to migrate their data source to us  |
| Shared media storage          | Access to their CDN, or migration of assets to ours |
| Single sign-on                | An identity provider and trust relationship         |
| Unified analytics             | Shared measurement plan and property                |

### Long-term target, if cooperation is agreed

```
Admin Dashboard → Central Backend API → Mobile App
                                      → Website
                                      → Ticket Scanner
```

One CMS, one database, one content pipeline. The club's editors publish once and it appears
everywhere. This is the right end state and it is what our architecture is designed to permit.

**It is explicitly not being implemented now.** Per the brief, it requires official access and
technical cooperation that do not exist. What we do instead is ensure our backend could serve the
website later without redesign: versioned REST API, OpenAPI contract, locale-aware content
responses, CORS configurable per origin, and read endpoints that are not mobile-specific.

### What would be needed, in future

If cooperation is agreed, the following would be required from the website team:

1. A named technical contact and an agreed integration owner.
2. Their assessment of migration effort from their current CMS.
3. Agreement on which system is the source of truth for each content type — **this must be
   decided before any code is written**, because dual-authority content is the failure mode that
   sinks these projects.
4. Their staging environment for integration testing.
5. Agreement on API contracts, rate limits, and caching behaviour.
6. A media migration plan for existing assets on `media-1.sakhninfc.com`.
7. A support and on-call arrangement — if the website depends on our API, our uptime becomes
   their problem.

---

## 8. Credentials and documentation needed in future

Only relevant if §7 is pursued. **None of these are needed now, and none should be requested
now.**

| Item                                      | Purpose                             |
| ----------------------------------------- | ----------------------------------- |
| Website API documentation                 | To build `FutureWebsiteApiProvider` |
| API credentials for a staging environment | Integration development             |
| CDN access or asset export                | Media migration                     |
| Content model documentation               | Field mapping                       |
| A named technical contact                 | Everything above                    |

---

## 9. Adapter design

Per the brief, `modules/integration/` defines:

```typescript
interface ExternalContentProvider {
  getArticles(params: ArticleQuery): Promise<ExternalArticle[]>;
  getPlayers(params: PlayerQuery): Promise<ExternalPlayer[]>;
  getMatches(params: MatchQuery): Promise<ExternalMatch[]>;
  getStandings(params: StandingsQuery): Promise<ExternalStanding[]>;
  getVideos(params: VideoQuery): Promise<ExternalVideo[]>;
}
```

| Adapter                          | Status                   | Behaviour                                                                      |
| -------------------------------- | ------------------------ | ------------------------------------------------------------------------------ |
| `ManualAdminContentProvider`     | **Default, production**  | Reads our own PostgreSQL database. The source of truth                         |
| `FutureWebsiteApiProvider`       | Placeholder              | Throws `NotImplementedError`. Implemented only if a documented API is provided |
| `TemporaryPublicContentImporter` | Optional, off by default | Development seeding only, under §6 constraints                                 |

The interface exists so that a future integration is a configuration change rather than a
rewrite. It does **not** exist to make the website a data source today.

---

## 10. Summary

| Question                                | Answer                                                                               |
| --------------------------------------- | ------------------------------------------------------------------------------------ |
| Does the website expose a usable API?   | **No** — verified, not assumed                                                       |
| Does the app depend on the website?     | **For match data only**, since 2026-12-13 (ADR-017). For everything else, no         |
| Was website code or design copied?      | **No**                                                                               |
| What was taken from the website?        | The typography stack, and general content-hierarchy inspiration                      |
| Where do brand colours come from?       | The club crest asset in this repository, sampled per-pixel                           |
| Can content be imported?                | Only for development seeding, only with written club permission, never in production |
| Is a shared backend planned?            | Designed for, not implemented. Requires cooperation that does not currently exist    |
| What is the production source of truth? | **The application's own PostgreSQL database**                                        |

---

_Revised if the relationship with the website team changes. Any move toward shared infrastructure
requires a new ADR in `ARCHITECTURE.md`._
