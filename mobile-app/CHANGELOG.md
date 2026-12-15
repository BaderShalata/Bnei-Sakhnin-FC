# Changelog

All notable changes to the Sakhnin FC platform are documented here.

Format based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
This project will adopt [Semantic Versioning](https://semver.org/) from the first release.

---

## [Unreleased]

### The website's squad, exactly, and a safer connection to the website (2026-12-16)

- **The squad is exactly the website's.** A player the website's Players page does not list
  leaves the app's squad, a player entered in our admin included (never deleted: followers and
  polls keep them). For a player it lists, the website is the source of truth: what it clears
  is cleared in the app too, from the shirt number to the biography, and a photo it stops
  showing goes, unless an editor uploaded it in our admin. The website has no nationality or
  height for any of its players, so the app no longer shows those either; what it showed was
  older data of the app's own. A read of the website never writes over an editor's save made
  while it ran: the next read brings the player in line.
- **Matching a player already in the app is stricter.** Names in Arabic or Hebrew letters must
  agree wherever both have them, and names in Latin letters on the whole given name, not only
  its initial (Majid Suleiman is not Mahmoud Suleiman). A former player is taken over only on
  a name in Arabic or Hebrew letters. Each match is logged as a warning for the club's staff to
  check.
- **Shirt 16.** Our admin saves either of the two players the website gives 16, as long as the
  number is left as it is; giving a player a number another active player wears, or bringing
  one back in a worn shirt, is still refused. Each read of the website logs a warning naming
  the players it gives one shirt, and the check of real data fails on any other shared shirt.
- **What the app is told about each player.** The squad, a player's page and the players a
  supporter follows carry `detailedPosition`, one of the website's sixteen codes (`CB`, `ST`),
  and `kitPhoto`, whether the photo is the website's studio cut-out in the kit. The squad and a
  player's page carry `nationalityName`, the country as the website names it, in the reader's
  language or as the website falls back (English, then Arabic, then Hebrew). The players a
  supporter follows now carry their photo, appearances and assists too. A player with no name
  in the reader's language is named in English before the other right-to-left script, as on
  the website. The app does not show these yet. Migration
  `20261215090000_players_website_details`: a `countries` table, filled from the website's,
  and `players.detailed_position`.
- **Lineups.** The live data feed links a lineup player to a squad player only when exactly one
  active player in that shirt has a name that agrees with the feed's, by the club website's
  rules: the initials, and family names allowing for spelling differences. A shared first name,
  or the shirt number alone, no longer links the wrong player for good, and when two players in
  one shirt both agree, neither is linked. Players stored under the website's spelling are
  linked under the feed's: Boshank (Bushnaq), Shabiro (Shviro), Abu Ria (Abu Riya), Hajaj
  (Hagag), Taji (Tagi) and Zabidat (Zbedat). A former club player in an opponent's lineup
  shows the feed's photo, not the club's studio photo of him in the club's kit. A club
  player's photo from the website comes at its `/club-player-photos/<id>?v=<version>` address,
  which can be kept for a year, rather than a storage link signed again every 15 minutes, so
  the phone's lineup photos and the match page's ETag stop changing every quarter hour; an
  editor's own upload still comes first.
- **Told when a player changes.** The website's admin signals `players` after saving a player
  and after hiding a player from the Players page or showing them again (`save/route.ts` and
  `list-visibility/route.ts` under the website's `src/app/api/admin/player-management/`), and
  the feed reads the squad again when the website's statistics sync signals `stats`, since the
  season's figures are counted from them. The admin's signals take effect once the website's
  server is rebuilt with those two files and `src/custom_services/appSignal.ts`; until then a
  player saved there reaches the app within 30 minutes.
- **A safer connection to the website's database.** A connection the website's server will not
  forward (its PostgreSQL restarting, say) now fails that connection alone; before, it stopped
  the whole API. The website server's key must be pinned whenever the tunnel is configured, in
  every environment (`CLUB_SITE_SSH_HOST_FINGERPRINTS`), and a key not pinned is refused rather
  than trusted. Each read is still READ ONLY first, and is now also bounded on the website's
  server: 15 seconds a statement, 5 waiting for a lock, 30 idle in a transaction. The
  connection that listens for the website's signals is bounded too.
- **Story text as the website shows it.** HTML comments, what a script or a style holds, the
  lines that give a reference link its address, and tags split over several lines stay out of
  the app's text, as the website shows none of them. A reference link keeps its words, and an
  address in angle brackets shows bare.
- **Tests.** The news and squad integration tests hold the feed's pass while they run, so a
  running API cannot read the real website into the database in the middle of one, and they
  set aside the real stories and players a development database holds, putting them back
  exactly. The standings form-guide test compares only rows whose whole season is stored, and
  fails if it compared nothing.

### Arabic first, BSTV, About, and the website's names and badges (2026-12-14)

- **Arabic first.** A first launch opens the app in Arabic, whatever the phone's language,
  until the supporter picks another in Settings. "Device language" stays a choice there, and
  is now remembered as one; a language picked before this version stays picked. A "Device
  language" choice made before this version was saved as no choice at all, so the app opens
  in Arabic until it is picked again.
- **BSTV.** The video section is called BSTV (Bnei Sakhnin TV) in every language: the tab,
  the player screen's title and the admin.
- **About the club.** The More sheet opens the club website's About page, word for word in
  Arabic, Hebrew and English (copied from the website's source, where it changes first): the
  opening, the story, six seasons, the values, the academy, the community, the club's
  documents and a closing call. Its links go to the app's own screens where the app has the
  thing itself (the squad, the fixtures), and to the website or the Football Association in
  the in-app browser where it does not; a link that cannot be opened says so, and closing the
  browser before a page loads is not treated as a failure. A screen reader reaches the whole
  page a scroll at a time, and hears the ways out of the app as links and the ways to the
  app's own screens as buttons.
- **The first team, in the website's words.** The More sheet's squad row and page title are
  the website's "First team" (الفريق الأول / הקבוצה), and its four group headings are the
  website's (الدفاع، الوسط، الهجوم / הגנה, קישור, התקפה).
- **Competition badges.** Match cards, the standings header and the match page show the
  badge the website shows for the competition: Ligat Ha'Al's (Winner) and the State Cup's,
  copied from the website's assets, in the website's 66 by 40 box on white. A competition
  the website has no badge for (the Toto Cup) shows the website's grey trophy in the same
  box, so the names beside it line up from card to card. The box grows with the text up to
  twice its size. The match, match-detail and standings responses carry `competitionSlug`,
  the competition's key in every language. Matches, standings and match pages saved on the
  phone before this version are fetched again, so a badge shows at once rather than after
  the saved copy expires.
- **No word broken through the middle.** A card's top line no longer runs over on a narrow
  phone at a large text size, as it could before the badge. How the match stands goes under
  the name when the two do not fit side by side, and the name takes a second line rather
  than an ellipsis, as the website wraps it. When the badge would leave the competition's
  name less room than its longest word, on a card or over the standings, the badge takes a
  line of its own and the name runs the full width under it. At the very largest text sizes,
  where a word is wider than even that, the name is set only as much smaller as keeps the
  word whole (never smaller than the app's own size).

### The app's news and highlights are the website's (2026-12-14)

The club wants the app to carry the news and the highlights the website publishes (ADR-019).

- **News from the website.** The website feed now also reads the website's published, public
  stories and keeps the app's articles in step: each language's title, summary and text (its
  Markdown, or the HTML of a drafted match report, as plain paragraphs), the date, the featured
  flag, the category and the cover. A story the website stops showing is unpublished; an
  article deleted in our admin stays deleted; stories written in our admin show alongside.
  Home and the news list show them unchanged. Migration `20261214110000_articles_external_ref`.
- **Told when a story is saved.** The website's admin signals `posts` after saving a story, so
  it reaches the app in seconds once the website's server is rebuilt; until then a story
  reaches the app within 30 minutes (the feed reads the news every 10 minutes, or every 30
  while the website's other signals arrive).
- **Every highlight.** Highlights the website has no length for are no longer skipped; a video
  without a length shows none (migration `20261214120000_videos_optional_duration`).
  `durationSeconds` can be `null` in the public and admin video responses. Our admin, in the
  app and the API, saves a YouTube video without a length, since nothing can read one from a
  YouTube link, and an edit without one clears it; an MP4 file or an HLS stream still needs
  its length, an address that only looks like YouTube's included.
- **Highlights play in the app.** A YouTube video, as every website highlight is, plays on
  the video screen in YouTube's own embedded player (the IFrame Player API, the only way
  YouTube's terms allow), never in the YouTube app. Its controls and captions follow the
  app's language; it starts by itself, picks up where it was after a retry, pauses as the
  screen leaves and while the app is hidden, and keeps YouTube's smallest player
  (200 by 200) on the narrowest phones. Its place, and an error, survive a long description
  scrolled away and back; a drag across the player moves its timeline rather than the
  page; in landscape on a notched phone the player and the words keep clear of the notch.
  Every shape of YouTube link the website stores plays (`music.youtube.com`, `/watch/?v=`,
  `/e/`), and a YouTube link with no video in it shows as not available. A video YouTube
  will not show in other apps says so, without a retry that cannot help. Adds
  `youtube_player` 4.0.3, which sends the app's identity YouTube now requires of every
  embed (error 153); iOS builds it through Swift Package Manager.
- **The squad is the website's.** The website feed now also reads the first team the website's
  Players page lists (the season's verified roster, less the players the website leaves out
  or hides) and keeps the app's squad and player pages in step: each language's name, with
  the website's Arabic spelling where its data has only the Latin one, the shirt number,
  position, date of birth, height, nationality, the photo (through the website's resizer, a
  few dozen kilobytes, in place of one uploaded in our admin) and the season's appearances,
  goals and assists, counted as the website's player page counts them. A player already in
  the app is matched by name, never by shirt number alone, and keeps their page, followers
  and poll history; one the website does not list leaves the squad without being deleted, a
  player entered in our admin included. Each position is ordered as on the website: by
  number, players without one last, then by name. The season and the players the website
  leaves out are copied into the API (`SITE_FIRST_TEAM`) and must change with the
  website's `firstTeamRoster.ts`. Read every 10 minutes (30 while the website's signals
  arrive), and a second or two after the website signals `players` or `stats`. Migration
  `20261214130000_players_club_site_id`.
- **Two players in one shirt.** The website lists Loei Halaf and Subhi Abu Yunes both as 16,
  and the app shows both; lineups tell them apart by name, and draw a squad photo copied from
  the website as the studio photo in the kit it is. Our admin saves either of them, as long
  as the number is left as it is.
- **Still needed:** the club's written confirmation that the website's stories may be shown in
  the app, and that its players' photos and personal details may be too
  (`EXISTING_WEBSITE_RELATIONSHIP.md`, 2026-12-14 revisions), and the website feed's
  connection settings on any machine that should show the website's data.

### The unblocked remainder, finished (2026-08-08)

Every engineering item that did not depend on the club was taken to done. What is left on
the list now genuinely needs someone else — billing, credential rotation, Firebase keys,
real data, the launch gates, the erasure policy, and the wallet-signing certificates.

#### The contract now describes every response, not just the admin's

- Response models for all remaining public endpoints — football (squad, standings, match
  detail, next match), content, search, shop (catalogue, basket, quote, checkout),
  community feed and posts, polls, predictions, loyalty, membership, notifications,
  follows, ticketing, and the gate/scan surface. **133 operations; the only two without a
  JSON response model are the payment webhook (provider-facing) and the wallet pass (a
  file, not JSON) — both deliberate.** 188 schemas.
- Modelling the ticket checkout **caught a real divergence**: the fresh path and the
  idempotent-replay path returned different JSON — the replay was missing `currency` — so
  a supporter double-tapping "pay" got the same fact in two shapes. Both now return the
  same `describe()` result. This is the contract doing exactly what it is for.

#### Admin account lookup (#10)

- `/admin/users?email=` — read-only, `user.read`, for whoever answers support email: find
  an account, see status, verification, lockout, community suspension, active-session
  count, last sign-in. **Every search is audited with the query and who ran it** — a
  privileged read of personal data should leave a trail. Read-only by design; the writes
  that exist live on their own screens with their own permissions. Admin page at
  `/users`, with the nav entry moved out of the "planned but not built" list it had sat
  in since Phase 3.

#### Mobile appeal surface (#7)

- The supporter side of the appeal workflow whose API shipped on 2026-08-07: a
  "Moderation & appeals" screen off the account tab showing decisions that targeted them
  (hidden/removed post, suspension), with a reason and a filing sheet. Filed appeals show
  their status and the moderator's reply. Flag-aware the same way the feed is — a 404
  reads as "not launched yet", never an error. The row is always present because a
  moderated supporter needs the route to exist regardless of a flag the app does not
  hold.

#### Wallet-pass button (#11)

- An "Add to phone wallet" button on each ticket that handles the API's 503 gracefully —
  a new `unavailable` error code maps the server's `SERVICE_UNAVAILABLE` to a plain "not
  available yet" over a still-working ticket, never a red error. Debug-gated for now, the
  same call as the design-system row: the flow is complete and exercised, but no supporter
  is shown a button that cannot yet succeed. It ships to everyone by deleting one guard
  once the club's signing certificates exist.

### The engineering backlog, cleared to its gates (2026-08-07)

Every open engineering thread taken to a defensible state in one pass. Two were
deliberately **not** built, on the plan's own words: fantasy ("not until match, player,
and statistics data has been stable for a full season segment" — it has not been) and
community chat ("later and separately flagged — explicitly not required for first
production release").

#### The contract now covers everything the admin consumes

- Response models for every admin-consumed operation — audit, flags, content, polls,
  match operator, tickets, refunds, scanner devices, shop, community moderation, media,
  auth, health, and the public fixtures/results/categories the admin also reads.
  117 paths, 112 schemas.
- **Every `apiFetch` call site in the admin now types from the generated contract** —
  around thirty-five hand-declared interfaces deleted. The conversion caught a third
  real drift: the article editor's hand-written type claimed `coverImage.url` was
  required; the API may omit it for an asset that is not ready.
- Article status is now a proper enum in the contract, which immediately caught the
  content page passing an unnarrowed string.
- The route-coverage spec's parser now finds the class that carries `@Controller` rather
  than the first exported class — response DTOs above a controller were silently renaming
  it and reporting DTO fields as unguarded routes.

#### The appeal workflow (Phase 6's open deliverable)

- A supporter appeals a moderation decision that targeted them — hide, remove, or
  suspend — once per decision, ever; the unique constraint is the policy. A moderator
  answers with a note the supporter reads.
- **Overturning actually reverses the decision** through the same moderation paths that
  made it: the post is restored, the suspension lifted, the reversal writing the same
  moderation events the original did. The integration tests forbid the one state the
  table must never hold: "overturned" over content that is still down.
- Supporter routes (`/community/appeals`, `/community/appeals/mine` — the honest version
  of content silently disappearing), admin queue (`/admin/community/appeals` + decide),
  admin page at `/community/appeals`. Behind the same community flag as everything else.
  The mobile surface waits for the flag decision; the API it will call is finished.

#### Wallet passes: the seam, honestly unconfigured

- `WalletPassProvider` with an `UnconfiguredWalletPassProvider` default that answers
  SERVICE_UNAVAILABLE and says why — the Apple certificate and Google issuer account are
  club-side dependencies with lead times, and there is nothing to sign with until they
  arrive. What CAN exist now is tested: ownership decides before availability (somebody
  else's ticket id answers 404 and learns nothing), and a voided ticket cannot become a
  pass — a refunded supporter must not mint something presentable at a gate.

#### The account screen stops looking like a debug build

- `/auth/me` now returns email and display name; the card greets the supporter by name
  with their address underneath, instead of "sections will be added gradually" over a raw
  UUID. The Design-system showcase row is debug-builds-only.

#### One strictness contract for both compilers

- `packages/shared-config/tsconfig.strict.json` — `strict` plus the four flags beyond it,
  extended by both apps. The admin had none of the four; wiring it up surfaced two real
  `exactOptionalPropertyTypes` defects immediately.

#### Checked and left alone

- The `js-yaml` override stays: `@nestjs/swagger` 11.4.6 (latest) still pins 5.2.1.

### The first domain where the compiler reads the contract (2026-08-04)

The admin squad and staff endpoints are the first whose **responses** the OpenAPI
contract models — and the first where a renamed API field breaks the admin's typecheck
instead of rendering a blank column nobody notices.

#### Added

- Response DTOs for the eight admin squad/staff operations
  (`admin-squad.responses.ts`), used twice on purpose: as `@ApiOkResponse` types they put
  the shapes into `openapi.json` (53 → 60 schemas), and as the controllers' declared
  return types they make `tsc` check the service's real return values against the
  published contract. A rename cannot update the code and leave the spec lying.
- `apps/admin/src/lib/contract.ts` — `ApiOk<'/path'>` extracts an endpoint's success
  payload from the generated types. An endpoint whose response is not yet modelled
  resolves to `never`, which fails loudly rather than widening to `any`.

#### Changed

- The admin's squad and staff pages and both editors consume the contract instead of
  hand-declared `interface Row` guesses. The very first conversion caught a real drift:
  the editors' hand-written type claimed `photo.url` was required, while the API has
  always been allowed to omit it for an asset that is not ready — only the contract knew.

#### Verified

- Sabotage: renaming `squadNumber` → `shirtNumber` in the API propagated through
  emit → regenerate and failed the admin typecheck at the three exact usage sites, then
  compiled clean again once reverted. That failure is the entire point of the package.

### The contract exists, and the sweeps speak Hebrew (2026-08-04)

#### Added

- **`packages/api-contracts` is no longer a README promising work.** The OpenAPI document
  is committed (`openapi.json`, 112 paths, 53 schemas), emitted from the compiled API by
  `npm run openapi:emit -w @sakhnin/api`, with TypeScript types generated from it
  (`src/schema.d.ts`, openapi-typescript). Two CI checks keep all three honest: the spec
  is re-emitted and diffed against the code, and the types are regenerated and diffed
  against the spec — both proven to fail when sabotaged, including once catching this
  change's own gate being vacuous because the spec file was not yet tracked.
- The emitter runs from `dist/`, never `tsx`: esbuild drops the decorator metadata
  Swagger reads, and the result is a plausible document with **zero** schemas. The
  emitter refuses to write one.
- **What the contract does not yet say:** responses. All 53 schemas are request DTOs;
  none of the 128 operations declares a response model, so the generated types describe
  what a client may send, not what it gets back — the half the admin still hand-declares.
  Typing responses is deliberate endpoint-by-endpoint work, recorded in the package
  README rather than attempted in one sweep.

#### Verified

- **Both drive sweeps pass in Hebrew** — ten core screens and the deeper phase 4–7
  screens, zero rendering exceptions, «נגד» in the buy-tickets title where the Latin "v"
  used to be.
- **The half-blank screenshot mystery is solved and documented in the harness.** After
  the screenshot surface conversion, frames render only when pumped — so when a network
  reply lands between pumps, the next pump is the first frame to build that content, its
  entrance animations start on that exact frame at opacity 0, and the capture shows blank
  where the content is. The settle helper now ends build-frame → wall-clock second →
  evaluate-frame, and the comment on it says what symptom to expect so nobody hunts a
  rendering bug that does not exist a third time.

### The screens nobody had photographed (2026-08-04)

The Arabic drive sweep had been failing silently since 2026-07-29 — the man-of-the-match
poll pushed its tap targets below the fold, where a lazy ListView builds nothing and a
bare finder finds nothing — and no harness had ever opened the screens phases 4–7 added.
Fixing the sweep and writing a deeper one (points, membership, wallet, buy-tickets, match
detail, product, a cart with something in it, the fans tab) surfaced five real defects,
each fixed where it lived:

#### Fixed

- **Every club-marked fixture row threw on paint.** The restyle's red leading edge was a
  border side, and a `borderRadius` is only legal on a border whose four sides match. The
  drive run that signed it off never saw it — the poll happened to keep every row below
  the fold. The edge is now a clipped strip inside the card, and a sabotage-verified
  widget test (`club_row_paint_test.dart`) puts a club row on screen so it can never again
  pass unpainted.
- **All eight notification-settings rows had invisible tap feedback.** The section panel
  was an opaque decorated Container with no Material between it and the tiles, so ink
  splashes painted behind the fill. The panel is now a shaped Material — same border,
  same corners, working ink.
- **Adding a shirt, tapping back, then tapping the snackbar's basket action crashed** —
  the action closed over the popped screen's context. It now captures the navigator,
  which survives the pop and is what the action meant anyway.
- **The buy-tickets title said "نتانيا v سخنين".** The `matchVersus` key («ضد») existed
  and the countdown card already used it; the call site building this label did not.
- **The match-detail tabs were dark red on club red.** No TabBarTheme existed, so
  Material's `onSurface` default applied on the one TabBar in the app — which sits in the
  AppBar, whose foreground is white in both modes. Labels and indicator are now white.
- **Shirt sizes came back M, S, XL, L.** The catalogue ordered variants by price alone,
  and every size costs the same, so insertion order shipped. Sizes now sort in wear order
  within a price, with an integration test that fails if the sort is removed.

#### Harness

- `rtl_sweep_test` scrolls to lazily-built targets instead of assuming them on screen;
  `deep_sweep_test` covers the deeper screens; both settle on the wall clock before
  capturing, because a pump's duration does not reliably elapse in the live binding and
  two healthy screens had photographed as blank white. Both sweeps now pass in Arabic
  with zero rendering exceptions.

### Dependency remediation — NestJS 11, and a production audit that reads zero (2026-08-04)

The overnight log's standing item 4 — seventeen vulnerabilities in shipped dependencies,
8 high and 9 moderate — is closed. `npm audit --omit=dev` reports **zero**.

#### Changed

- **NestJS 10 → 11 across the API** — common, core, platform-express, config 3 → 4,
  jwt 10 → 11, swagger 8 → 11, cli/schematics/testing to match. This brought Express 5,
  multer 2, and current `qs`/`body-parser`/`lodash`/`js-yaml`, clearing every advisory
  that reached the API through the framework. The migration guide was fetched and read;
  the API's surface turned out to sit almost entirely outside the breaking changes — no
  wildcard routes, no `forRoutes` middleware, flat scalar query parameters (so Express 5's
  default `simple` query parser matches real usage and `qs` stays gone), and a
  `Reflector` call that already handled `undefined`.
- **The one application-code change:** the JWT sign call passes its TTL as seconds
  (`@nestjs/jwt` 11 types `expiresIn` against the `ms` package's literals, not plain
  string). Side effect worth having: the token's real lifetime and the `expiresIn` the
  client is told are now the same number by construction, where before an unparseable TTL
  string would have made them silently disagree.
- **`nodemailer` 6 → 9** — the mail service uses the stable surface (`createTransport` +
  `sendMail`) and needed no changes. Verified end-to-end: a registration's Arabic
  verification email arrived in Mailpit.
- **`next` 16.2.12 → 16.3.0** in the admin — by now a plain semver bump, and it clears
  `sharp`/libvips (four CVEs) and `postcss`. The July warning against `npm audit fix
--force` (it then proposed a seven-major downgrade to `next@9.3.3`) no longer describes
  the tooling's behaviour and was removed from the log.

#### Removed

- **`@nestjs/terminus`** — a production dependency nothing imported. The health module is
  hand-rolled (`live`/`ready`/`work`), and carrying an unused framework module was pure
  attack surface.

#### Security

- **Scoped override:** swagger 11.4.6 pins `js-yaml@5.2.1` (GHSA-pm4m-ph32-ghv5,
  exponential parsing DoS). The root `package.json` overrides it to `^5.2.3`, scoped to
  `@nestjs/swagger` only so eslint's `js-yaml@4` line is untouched. Delete the override
  when swagger catches up.
- **CI audit gate tightened from `critical` to `high`**, in the workflow and in
  `ci-locally.sh`. The looser level existed because eight standing highs would have made
  the stricter gate red from day one; with the audit clean, `high` passes today and fails
  the day something real regresses — which is the only state in which a gate means
  anything.

Verified with `./scripts/ci-locally.sh` (GitHub Actions still refuses all jobs over
billing): all checks green, including the API's 178 unit and 246 integration tests, and a
live boot smoke-tested over versioned routes, param routes, 404 shape, validation
rejection, 401s, and rate-limit headers.

### Phase 1 and 2 — the platform (2026-07-28 / 29)

Replaces the legacy SwiftUI-only app with a working platform: NestJS API, Flutter app,
Next.js admin, and a shared design-token system. The legacy app is frozen under
`legacy/ios-swiftui/` and still builds.

#### Needs a human

1. **Rotate the API-Sports key.** It remains in git history (`4629af5`, `9e2c9ef`,
   `c6df956`). Redaction stops it spreading; only rotation removes the exposure.
2. **Rotate the Facebook client token** alongside the Facebook app review
   (`docs/CURRENT_STATE_AUDIT.md` §9.2). Accepted in `.gitleaksignore` for scanning purposes
   only — that does not close the rotation.
3. **Firebase Messaging is not wired**, so devices register without a delivery token.
   Everything else about notifications works; nothing can actually be sent yet.
4. **Name the community moderators and their rota.** `community.enabled` ships off, and the
   implementation plan's own condition for turning it on is a staffed rota — not a screen. The
   moderation queue, suspensions and blocked-word list exist so that switching it on is a
   decision somebody can defend; they do not make the decision.
5. **Decide how right-to-erasure works.** There are now four append-only tables — `audit_logs`,
   `loyalty_transactions`, `inventory_movements` and `moderation_events` — and a paid order
   that moved stock cannot be deleted at all. A supporter who has acted, earned a point, bought
   a shirt or been moderated cannot simply be removed, and the alternative (anonymise in place)
   is a decision about what the club must keep and for how long, not an implementation detail.
6. **A simulated match day before a single real ticket is sold.** Real scanners, real staff,
   real crowd flow. It is the Phase 4 gate and nothing in the codebase substitutes for it.
7. **An accountant on the shop's VAT and invoicing** before it takes real money. The plan calls
   this a gate, not a follow-up.

#### Added — API

- **Identity** — Argon2id passwords, rotating refresh tokens with reuse detection
  (presenting an already-rotated token revokes the entire family), permission-based RBAC
  with 35 permissions across 11 seeded roles. Registration is enumeration-safe: identical
  status, body _and_ timing whether or not the address exists, and no session until the
  address is verified.
- **Transactional email** via an outbox written inside the same transaction as the change
  that caused it, so a rolled-back registration sends nothing and a committed one is
  durably owed a message. Arabic, Hebrew and English, RTL.
- **Content** — articles with translations in their own table keyed by `(article_id,
locale)`, cursor pagination, and a fallback chain that never returns an empty string.
- **Football** — fixtures, results, league table, match detail with timeline, lineups and
  statistics, squad and staff.
- **Match operator** — kick-off, half time, full time, event entry and retraction. The
  score is _derived_ from goal events and cannot be typed.
- **Media** — presigned uploads straight to storage, with the file's real type sniffed from
  its magic number at confirmation.
- **Notifications** — per-category preferences, quiet hours, device registration and
  detachment.
- **Favourites** — following players, which is what makes the "My players" toggle mean
  something concrete.
- **Search** — full-text over articles and players behind a `SearchProvider` interface.

#### Added — Mobile (Flutter)

Arabic-first and RTL throughout. Sign-in and registration, news feed with cover images,
article detail, matches with a live countdown, league table, squad and player pages, search,
notification settings. Tajawal, Assistant and Inter are bundled rather than fetched, because
a supporter at a stadium may have no usable connection.

#### Added — Admin (Next.js 16)

Cookie sessions, permission-filtered navigation, a trilingual article editor with image
upload, a match-day operator console, and squad management. Next 16 renamed `middleware.ts`
to `proxy.ts` and made `cookies()` async; the bundled documentation was read rather than
working from memory.

#### Added — Design tokens

One `tokens.json` generating Dart, CSS and TypeScript, with committed output and a CI check
so the platforms cannot drift. Invariants assert contrast floors, the 48dp touch minimum,
and the RTL rules — Arabic forbids letter-spacing, because tracking breaks the cursive
connections between letters.

#### Added — scheduling, staff and the featured treatment (2026-07-29)

- **Article scheduling.** `ArticleStatus.scheduled` had existed in the schema since the
  content model landed and nothing used it, so an editor preparing a matchday piece had to
  be awake when it should go out. An admin sets a future time; a polling relay promotes it
  when due. The ordering matters more than the relay: the public query gates on
  `published_at <= now()` regardless of status, so a stopped promoter **delays** an article
  rather than leaking it. A late announcement is a support ticket; an early one can be a
  signing nobody had approved.
- **Coaching staff in the admin.** `/admin/squad/staff` had existed with no way to reach it.
  No version field, because the API deliberately does not lock staff optimistically —
  sending one would have implied a guarantee that is not there.
- **Featured articles in the app.** `isFeatured` was returned by the API, parsed by the Dart
  model, and thrown away by the feed. The card is now outlined and badged — badged, because
  a red border alone says nothing to a supporter with a colour vision deficiency or a phone
  in direct sun. It is deliberately _not_ reordered: hoisting featured items client-side
  would break cursor pagination, since the cursor is the id of the last row the server sent.

#### Added — preview, staff on the app, and an operational probe

- **Article preview** in the admin, per language, showing the fallback a supporter would
  actually be served and labelling it. Renders the body as text, never as HTML: a preview
  that interpreted markup would be a stored-XSS surface aimed at the one browser holding an
  editor's session.
- **Coaching staff on the Squad tab**, with the translated job title rather than the role
  enum. Flat rows, because there is no staff detail screen and a row that looks tappable
  and does nothing is worse than one that plainly is not.
- **`/health/work`** — counts scheduled articles and outbox messages that are overdue. A
  third probe rather than part of readiness: a stalled relay does not stop the process
  serving traffic, and pulling it from the load balancer would make the backlog worse.
- **A working overview.** What is scheduled and when, what is still a draft, and which
  published articles are missing a translation — the last of which nothing else in the
  admin surfaced. Plus a banner when `/health/work` reports a backlog. Every figure is
  derived from real data; there are no placeholder metrics.
- **An audit log screen.** Read-only by construction — the table rejects UPDATE and DELETE
  at the database level and the controller has no write route. Behind `audit.read`, because
  reading a trail that names people is itself privileged.
- **Search is rate-limited to 30/minute**, below the global 120. It is the only
  unauthenticated endpoint doing trigram scans, and the typo threshold that makes it useful
  is also what stops it being answered from an index.

#### Added — the reset reaches a screen, flags reach a switch, limits reach Redis (2026-07-31)

Three gaps between "built" and "usable", each found by following a feature to where a person
actually meets it.

**The mobile reset screens.** The reset email linked to `/reset-password` — a route the app did
not have. "Forgotten your password?" now sits under the sign-in button as a text link, carrying
the address already typed, and the confirmation is deliberately the same sentence whether or not
the address has an account, because a screen that said "no such account" would hand back exactly
the enumeration the endpoint withholds. The token field **accepts whatever somebody pastes**:
the whole link, the link with a trailing full stop, wrapped in angle brackets, split by a mail
client's line break, or the bare code — eleven tests of things real people paste, because a
field that accepts only one shape sends a supporter back to their inbox to try a different
selection. The done screen returns to sign-in, because the session this app was holding was
revoked by the reset and there is nothing to go back to.

**The feature-flags screen.** Switching the community on meant running SQL against production —
the kind of thing that gets done at eleven at night by whoever still has database access, with
no record of who or why. Every change now needs a reason and is audited; the community flag's
precondition (the plan's own "named moderators and a rota") is shown **next to the switch**,
not in a wiki; turning something _on_ confirms and turning it _off_ does not, because killing a
feature during an incident should be one press; a typo'd key is refused rather than created;
and a row nothing in the codebase reads is labelled as doing nothing.

**Rate limiting moved to Redis**, closing the "partly built" item ARCHITECTURE has carried
since Phase 2. The in-process counters meant two instances silently doubled every limit, and a
match-day scale-up to ten would have multiplied the search limit by ten at the moment it
matters. The counting is one atomic Lua script rather than INCR-then-EXPIRE — a crash between
those two steps leaves a counter with no expiry, which rate limits somebody for ever. Redis
being unreachable **fails open, loudly**: the limiter exists to protect the API and must not
become its single point of failure. Verified live: the 429 arrived on schedule, and the counter
sat in Redis with a ticking TTL.

**And a bug the walkthrough caught before anybody else could:** the flag PATCH answered
`400 "That identifier is not valid"` while the flag _actually changed_, and the audit trail
showed nothing. The audit write used the flag key as `entity_id` — a UUID column — so Prisma
refused it after the upsert had already committed. A launch switch that flips while reporting
failure and leaves no record is three bugs in one response. The change and its audit now commit
in one transaction with the row's UUID, and the same bug was found and fixed in the
blocked-words audit, which passed the word itself.

#### Added — the three launch blockers (2026-07-30)

All seven phases were built and three things were still listed as blocking. None of them was a
phase; all three were the kind of gap that only shows up when somebody asks "what happens when
it goes wrong".

**Password reset.** A supporter who forgot their password had no way back into their account,
and the club's only answer was to change it by hand. Four decisions, each hard to change later:

- **A reset revokes every session**, including the one making the request, in the same
  transaction as the password change. Somebody resetting a password is usually somebody who
  thinks their account has been taken; leaving the attacker's session alive is the one outcome
  that makes the whole feature pointless, and it is the default if nobody writes the line.
- **The request endpoint reveals nothing** — same body, same status, same 250 ms floor, whether
  or not the address exists. The same rule registration already follows.
- **A reset also verifies the address and clears a lockout.** Somebody who can read the inbox
  has proved what the verification email asks them to prove, and a supporter who has just done
  that should not still be locked out.
- **The token is hashed, single use, and one-live-per-account.** Asking for a second link
  invalidates the first, so a stack of working links cannot accumulate in an inbox somebody
  else may later reach.

The reset email says what to do if it was **not** you. "Ignore this email" is the standard
wording and it is wrong: ignoring it is exactly what somebody taking the account is counting on.
`APP_PUBLIC_URL` is a new setting, separate from `API_PUBLIC_URL`, because a password form
served by the API would be a second place that renders a password field and a second thing to
keep out of a phishing kit. It must be https in production, and a test says so.

**Refunds — and "a refunded ticket is refused at the gate", which is a Phase 4 acceptance
criterion nothing enforced.** A refunded supporter could walk straight in, after the club had
already given the money back. One service for all three kinds of order, because a refund is the
same decision every time: give the money back and undo what it bought. Tickets are **voided
rather than deleted** — the ticket has to keep existing for the gate to recognise it, because
deleting it would make a refund indistinguishable from a forgery and a steward would say the
wrong thing. Merchandise returns to the shelf through the ledger as a `returned` movement, with
the refund reason on the row. A membership is cancelled, which stops the benefits at once.

The gate now answers **`refunded`**, not `already_used`. A voided ticket fails the claiming
update and would otherwise land in the already-used branch — telling a steward "already used"
about somebody who has never been through a turnstile. Two different problems with two
different next actions: one is a conversation at the gate, the other is the ticket office.

A used ticket's seat is deliberately **not** returned to capacity. That supporter went to the
match; returning the seat would oversell the next sale.

**The manual gate override.** A scanner that cannot be overridden does not stop overrides
happening — it moves them to a propped-open door, which leaves no record at all. So it exists,
it is recorded as its own outcome so it can be counted, it requires a reason (enforced by a
CHECK), and it needs **its own permission**: `ticket.override` is deliberately not held by the
shared steward account, because it is the one action at a turnstile that admits somebody the
system said no to. On the scanner it is behind a long-press, and it renders amber rather than
green — the steward should see, at a glance and afterwards, that this one was their decision
and not the system's. It never attaches itself to a ticket: an override is a statement that a
person was admitted, not a claim about which ticket they held.

Two things the database caught:

- **`ck_password_reset_window` refused a test that back-dated an expiry.** The constraint was
  right and the test was wrong; it drives the clock instead now.
- **Postgres refuses to use a new enum value in the transaction that adds it**, so the two new
  scan outcomes and the CHECK that depends on them are separate migrations.

And one the tests caught the hard way: the refund suite's cleanup wrapped its deletes in
`.catch(() => undefined)`, which is why twenty-eight probe orders were still sitting in the
refundable list hours later. Swallowing a cleanup failure does not clean anything up — it only
removes the evidence that it did not. It now distinguishes orders it _can_ delete from orders
that moved stock, which cannot be deleted at all.

15 integration tests for the reset, 16 for refunds and the override, 21 for the environment.
Verified live: identical answers for a known and an unknown address, a reset link that killed a
live session at the moment it was used and refused its own replay, a refunded ticket answered
`refunded` at the gate, and an override recorded with its reason — then refused when the new
permission had not yet been seeded, which is the permission catalogue working as designed.

#### Added — Phase 7: membership and season tickets (2026-07-30)

Three tiers, a digital card, and — the part that makes it a membership rather than a badge —
**benefits that are enforced**. A tier whose benefits are only printed on a card is a
subscription the club cannot honour, which is a refund conversation rather than a feature. So
each one bites somewhere real:

- **The loyalty multiplier** is applied at the single place points enter the ledger, not at
  each caller that awards them. A multiplier applied at the call site is one a new caller
  forgets, and the supporter who paid for it never finds out. Deductions are deliberately
  untouched — spending 100 points costs 100, not 150, or membership punishes the member for
  using it.
- **The shop discount** is applied server-side at checkout, combined with any coupon rather
  than replacing it, and the two together are clamped to the basket so they can never take a
  total negative.
- **The ticket priority window** is checked where the claim is made, not where the button is
  drawn. A benefit checked only in the app is one anybody can have by sending the request
  themselves — and a member who paid for early access would be queueing next to them.

`ticket_types` grew a `general_sale_at`, because a priority window needs something to be early
relative to and "on sale" previously meant "exists". **Null means on sale now**: a fixture whose
window nobody filled in must not stop selling by omission.

**Season tickets are built on the Phase 4 ticketing domain rather than beside it.** On purchase
an ordinary `Ticket` is issued for every remaining home fixture, so the gate, the scanner, the
offline manifest and the duplicate detection all work on them with no special case. A season
ticket that needed its own scanner path would be a second place for a turnstile to be wrong, on
the one day of the week nobody can debug it. Issuing is idempotent per fixture rather than
tracked by a high-water mark, because a fixture added to a season later would sit permanently
below any watermark.

A membership is bought through the same checkout as everything else — a third kind of order
line — and granted by the **webhook**, never by the client's redirect. Renewing extends from the
current end date rather than from today, so renewing a fortnight early does not throw the
fortnight away. Card numbers are random rather than sequential: a counter tells the holder how
many members the club has and lets them read out somebody else's.

Two defects found by driving it:

- **A ×1.25 tier displayed as "×1.3".** The multiplier was rendered at a fixed one decimal
  place, which overstated a real benefit by four per cent — in the club's favour, which is the
  worse of the two directions to be wrong in.
- **A season ticket tried to attach its tickets to a membership id where an order id belongs.**
  Caught by the foreign key rather than by a typecheck, because both are UUIDs.

**Fantasy is deliberately not built.** The plan is explicit: "not started until match, player,
and statistics data has been stable for a full season segment." That has not happened, and a
game built on statistics that are still moving produces a league table supporters cannot trust
and a support queue nobody planned for.

26 unit tests for the benefit arithmetic, 17 integration tests driving the three modules that
consume it. Verified live: joined Gold → the webhook granted it → card issued → a ₪130 basket
quoted at ₪117 with the member discount shown as its own line → tickets six hours before
general sale allowed for the member and refused for a non-member with the exact time they open.

#### Added — Phase 6: the community, behind a flag that is off (2026-07-30)

Supporter posts, comments, likes, reports, blocks — and, before any of it, the moderation
capacity. The plan makes that a launch gate rather than a follow-up: **"do not launch without
named moderators and a rota. Flag stays off until staffed."** So the queue, the suspensions and
the blocked-word list were built first, and the flag is what the club turns on when the rota is
real. It ships **off**, and a switched-off community answers 404 rather than 403 — there is
nothing to be refused access to, and 403 would tell somebody the club is building one.

Two flags, not one. `community.enabled` opens reading; `community.posting` opens writing. That
lets the club run a read-only feed on a weekend when one moderator is on the rota, which is
what a careful launch actually looks like. Moderation is deliberately **not** behind either: a
moderator has to reach the queue _after_ the feed has been pulled during an incident, which is
exactly when there is most in it.

Three checks run before a post is stored, and the **order** is the design:

1. May this person post — suspended, unverified, or too fast.
2. Is this the same thing they just said.
3. Does it trip the blocked-word list.

Putting the word list first would let somebody suspended for abuse learn which words the filter
catches, one attempt at a time. A refusal never names the matched word, for the same reason.

**Matching is against normalised text**, which for an Arabic-first club is most of the work:
diacritics stripped, أ إ آ folded to ا, ة to ه, ى to ي, tatweel removed, punctuation and
spacing dropped, and three-or-more repeated characters collapsed. `b.a.d w.o.r.d` and a word
written with vowel marks both match; `football` keeps its double letter. It is not a defence
against a determined person — nothing at this layer is — it is what stops the ordinary case
reaching a supporter's screen while a moderator is asleep.

The database carries the rules that a service cannot be trusted with alone:

- **One report per supporter per item**, by two partial unique indexes. Reporting the same post
  ten times is one supporter, not ten reports — otherwise a small group decides what a
  moderator sees first. A repeat report answers success, because telling somebody it did not
  count invites them to find another way.
- **One live suspension per supporter.** Two moderators acting on the same report would
  otherwise produce two overlapping ones, and lifting one leaves the other — which reads to the
  supporter as a ban nobody will admit to.
- **Comments nest one level**, by trigger. A thread that nests without limit is unreadable on a
  phone and unmoderatable at depth: hiding a comment forty levels down leaves the forty above
  it referring to something nobody can see.
- **`moderation_events` is append-only**, like the audit log and the loyalty and stock ledgers.
  It is the record that answers "who took this down and on what grounds" weeks later, in front
  of somebody who disagrees with it.
- **Anything not visible must carry a reason**, by CHECK. A takedown nobody wrote a reason for
  is one nobody can defend.

A defect found by driving it: **a supporter could not delete their own post once a moderator
had looked at it.** `moderation_events.post_id` was a foreign key with `ON DELETE SET NULL`,
and SET NULL is an UPDATE, which the append-only trigger refuses — so the delete failed with
"moderation_events is append-only", a true sentence about the wrong subject. RESTRICT would
have been worse: it makes the moderation record a reason somebody cannot remove their own
words, which is precisely backwards. The columns are now plain, with no foreign key: the record
outlives the content, which is the point of keeping it. (The sabotage check could not even be
performed — re-adding the constraint fails, because rows already point at posts that are gone.)

Other decisions worth stating: a block works in **both directions**, because a one-way block is
one somebody can watch you through. A hidden post stays visible to its author, with the reason,
because making it vanish teaches nobody anything and produces a support ticket instead of a
lesson. A suspension does **not** touch the account — a suspended supporter can still buy a
ticket and read the news — because barring somebody from the club is a much heavier decision
than stopping them commenting, and not one a community moderator should make by accident.

Chat is deliberately absent; the plan puts it "later and separately flagged". So is the appeal
workflow, which needs a process decision before it needs code.

29 API integration tests, 26 unit tests for the content rules, 12 for the mobile models.
Verified live: flag off → 404 while the queue still answers → flag on → posted in Arabic →
the same words refused → too fast refused → flag off again.

#### Added — Phase 5: the club shop (2026-07-30)

Supporters can buy merchandise. **Pickup only**, deliberately — the plan's own risk table says
so: "no fulfilment process exists (Audit Q23) — pickup-only is a valid, simpler v1." Shipping,
delivery pricing and VAT arithmetic are not built, because building them against a process the
club has not decided on produces something an accountant has to unpick.

**The payment path is Phase 4's, reused rather than reimplemented.** Orders carry both ticket
and merchandise lines — `ck_order_items_subject` makes each line exactly one — and the same
webhook that issues tickets decrements stock. A parallel commerce checkout would be a second
place for a double charge to live.

Three things are enforced by the database rather than by a service, because each is a race:

- `ck_product_variants_stock` (`reserved <= on_hand`) makes overselling the last shirt
  impossible. Verified with two concurrent checkouts of a single unit: one order, one refusal.
- `inventory_movements` is **append-only**, like the loyalty ledger. There is no "set stock to
  40" anywhere in the system — only "twelve arrived" and "I counted the shelf". A figure
  nobody can explain is not reachable from any service, and the opening stock of every variant
  goes through the ledger too.
- A unique index on `(coupon, user)` is the once-per-supporter rule, and a conditional update
  hands out the last redemption exactly once. Both tested concurrently.

**A basket reserves nothing.** Somebody who left a shirt in a cart three weeks ago must not be
holding the last one; the reservation happens at checkout and lasts as long as the payment
does. A guest basket works on a token the app keeps and is folded into the account on sign-in —
quantities summed, then clamped to stock, then the guest basket deleted.

Two defects found by driving it rather than by reading:

- **A signed-in supporter looked like a guest on every public route.** The global guard
  returned early on `@Public()` without ever populating `request.user`, so a signed-in
  supporter's shopping went to a guest token instead of their account — and checkout, which is
  not public, then found an empty basket. Nothing errored anywhere; the basket simply belonged
  to nobody. Public routes now identify the caller when they can, and treat every failure —
  expired token, revoked session, Redis down — as "anonymous" rather than as a refusal.
- **The concurrency test was not concurrent.** Two `Promise.all` checkouts do not reliably
  overlap: the first finishes before the second reaches its `SELECT`, so the test passed with
  the row lock deleted. What the lock actually buys is not the guarantee — the CHECK constraint
  already refuses the second write — it is the _answer_: without it the loser dies on a raw
  constraint violation, which reaches the app as "something went wrong" at the moment somebody
  is trying to give the club money. The test now arranges the contention rather than hoping
  for it, and fails when the lock is removed.

Also: `inventory_movements.order_id` is `RESTRICT`, not `SET NULL`. A paid order that moved
stock is a financial record and should not be deletable — and `SET NULL` would attempt an
UPDATE on the ledger, which the append-only trigger refuses with a true sentence about the
wrong subject. This lands in the same open question as `audit_logs`; see "Needs a human" on
right-to-erasure.

26 API integration tests, 16 unit tests for the pricing arithmetic, 6 for the guard, 10 for the
mobile models. Verified live end to end: guest basket → sign in → merged → coupon quoted at 15%
→ checkout → replay returned the same order → signed webhook → stock moved 60 → 58 with a
`sold` ledger row naming the order → pickup queue → collected → a second collection refused.

#### Added — Phase 4 completed: the gate (2026-07-30)

The scanner exists. `apps/ticket-scanner` was a README; it is now a Flutter app that reads a
QR at a turnstile, decides in under a second, and keeps deciding when the stadium network
gives out. Plus the admin screens that put tickets on sale at all — until now the only way was
to run a seed script on the server, which is the same gap the polls page closed, with money
attached.

**A device is a second factor on top of the operator's session**, and it exists for one
scenario the session cannot answer: a handset with a signed-in scanner account walks out of the
ground. Turnstile staff share a small number of accounts — issuing one per steward per match is
not something a club can operate — so the account is a useless revocation unit. Disabling it to
deal with one lost phone closes every gate at once, mid-match. Revoking a device stops exactly
one handset, immediately, and is one-way. The token is shown once at enrolment and stored as a
SHA-256 hash.

**Offline reconciliation applies scans oldest first, by the time on the turnstile** rather than
the order they were uploaded. When the same ticket was admitted at two gates with no network,
the gate that genuinely saw the person first is the one that reads as the admission — the
alternative makes it depend on which steward found signal first, which is noise. The other
comes back as a **conflict and is reported, not swallowed**: a duplicate that got through while
the network was down is precisely what reconciling exists to find out about. Uploading is safe
to retry, because each scan carries an id the device generated.

Three things found while building it:

- **The manifest promised hashes and shipped nonces.** The docstring said "hashes only… a lost
  scanner reveals which tickets exist, never who holds them", the field was called `nonces`, and
  it contained nonces — each one a working ticket, sitting on the handset most likely to be lost
  at a stadium. The test that should have caught it was named "carries hashes" and asserted
  `manifest.nonces` contained the nonce.
- **A scan could be recorded against a fixture that does not exist.** Two tests invented a match
  id to exercise the wrong-fixture path and passed, writing scans attributed to nothing. A gate
  configured for a fixture that does not exist is a misconfigured device, not a scan outcome,
  and it must be loud rather than reading as `wrong_match` for everyone in the queue.
- **A token is now verified against the moment at the turnstile**, not the moment of the upload.
  A two-hour outage must not retroactively invalidate a ticket that was good when it was
  presented; the supporter is already inside either way.

The scanner holds **public verification keys only** and cannot be made to hold anything else —
which is the whole reason ticket tokens are Ed25519 rather than an HMAC. A shared secret on a
turnstile handset means whoever picks it up can issue tickets for the season.

Twenty-three Dart tests covering the offline decision with no camera and no network, eleven new
API integration tests, and seven for device enrolment and revocation. Verified live: enrolment,
a scan refused with no device header, two gates uploading the same ticket out of order (the
earlier gate took the admission), a replayed batch landing once, revocation stopping the device
on the next request, and a second revocation keeping the first reason. `docs/SCANNER.md` written.

Still open before a real ticket is sold: manual override with a mandatory reason, refunds,
wallet passes, and the simulated match day that is the phase gate.

#### Added — Phase 3 begins: polls and Man of the Match

Supporters can vote on a poll attached to a fixture. Three rules carry it, all enforced
server-side: **the clock decides, not the status** (a poll left `open` past its closing time
takes no votes, the same ordering as scheduled articles); **results stay hidden** until
voting closes or until this supporter has voted, because a running tally shown to someone who
has not voted measures popularity rather than opinion; and **one vote per person**, enforced
by a unique index rather than a check.

Two defects found by driving the running API rather than by reading, both of which a
typecheck passes:

- The DTO validated option ids as **UUIDv4**. This project issues UUIDv7, so the vote
  endpoint rejected every real option.
- The unique index was `(poll, user, option)` — which stops the same option twice and
  nothing else. One supporter could vote for every player in a Man of the Match poll, which
  is the implementation plan's own acceptance criterion. Votes now claim a slot 0..N-1 per
  `(poll, user)`, so two concurrent first votes both compute slot 0 and one loses on the
  index. No check-then-insert window. Verified with ten simultaneous requests: one 201, nine
  409s, one row stored.

Sixteen integration tests. The three CHECK constraints and both unique indexes are raw SQL
Prisma cannot see, so `verify-schema.ts` now asserts constraints as well as indexes.

#### Fixed — the app kept the tokens it had just been told were stolen

`forceSignOut()` — the path taken when a refresh fails, meaning a revoked session or reuse
detection — set the state and stopped, leaving the dead token pair in secure storage. The
opposite of what the deliberate sign-out argues twenty lines up: `logout()` clears storage
even when the network call fails, because "leaving them because the network was down is how a
shared device leaks a session". Two sign-out paths, and the one that kept the credentials was
the one reached by suspected theft. They are revoked server-side so nothing can be done with
them, but it also meant every later launch spent a doomed round trip before showing sign-in.

#### Verified — reuse detection and logout-all both do what the docs claim

Checked live, not by reading, and nothing needed changing. Replaying an already-rotated
refresh token returns 401, marks the successor `reuse_detected`, **and immediately kills the
access token issued from it** — `AuthzGuard` checks session liveness on every non-public
request, so a stolen token buys no window while the JWT runs out. `logout-all` revokes the
caller's own session too.

#### Fixed — anyone could lock a supporter out permanently, for one request every 15 minutes

`failedLoginCount` was cleared only by a successful login, never by the lock expiring. An
account that had once reached ten failures therefore sat at ten forever, permanently one
attempt away from another fifteen-minute lock — so holding someone out of their account cost
an attacker one request every fifteen minutes, indefinitely, against any address they know.
The correct password is refused while locked, and with no password reset there is no way
round it. Verified live: count 10, lock expired, one wrong attempt → count 11, re-locked,
owner 401.

A served lock now settles the debt — after it expires the count starts from zero, so an
attacker needs ten failures per window and the owner gets nine attempts. Re-verified live:
the identical attempt now leaves count 1, no lock, owner logs in.

**The first version of this fix was worse than the bug.** Resetting the count without also
clearing the stale `lockedUntil` meant every later failure saw an expired lock and reset
again — the count would stick at 1 and the account could never lock at all. Caught by tracing
the second failure by hand; the integration test that pins it is the one that fails on that
exact sabotage.

#### Fixed — a supporter who missed their verification email could never use their account

There was no way out at all. The link expires after 24 hours; registering again takes the
already-exists branch and answers `202 verification_sent` without issuing anything; login
refuses an unverified account; there is no resend endpoint anywhere; there is no
password-reset flow; and the admin has no user management screen. Confirmed live end to end.
It compounds with the outbox fix above — the relay gives up after 90 seconds of SMTP
trouble, so "never received it" is the ordinary consequence of registering during a deploy.

Registering for an address that exists but was never verified now issues a fresh link and
sends it. Verified addresses are unchanged. Enumeration-safety survives — same response,
same body, same 250 ms floor on every path — and the link goes to the address, not to
whoever asked. The password is deliberately **not** updated: accepting one here would let
anyone overwrite an unverified account's credentials and wait for the real owner to click.

Verified end to end on the account that was stranded before the fix: register again → fresh
link → relay published → token taken from the real message → verified → logged in.

**Still missing, and it is a real gap:** there is no password reset. This recovers "I never
got the email", not "I forgot my password". Worth building before launch — it needs its own
token lifecycle, rate limiting and enumeration surface.

#### Fixed — a revoked administrator stayed an administrator when Redis hiccuped

`PermissionResolverService.invalidate()` caught a Redis failure, logged a warning and
returned normally, so a revocation reported success while the stale cache entry kept
authorising the account for the rest of its 60-second TTL. That is exactly what the design
exists to prevent — its own comment rejects permissions-in-the-JWT because "a revoked role
stays effective until the token expires, which is unacceptable". Confirmed against the
running stack: a user with **zero roles** kept getting 200 from an endpoint behind
`audit.read` until the entry expired.

A cache that could not be deleted from cannot be trusted, so a failed invalidation now
disables cache reads for the length of the TTL and permissions come from the database; after
that anything undeleted has expired, so the window closes itself. Distrust is global, not
per-user. Deliberately not thrown — failing role management outright when Redis is unwell
would block revocation at the moment it matters most.

Testing this required making the Redis client injectable and moving `loadEnv()` onto the
branch that needs it: calling it unconditionally made the class impossible to construct
without a full environment, which is why these paths had never been tested.

#### Fixed — two of the three optimistic writes rolled back in silence

Follow, unfollow and the notification switches all roll back correctly when the server
refuses, each with a comment explaining why. Two of them then said nothing, so the supporter
watches the app undo their own action for no stated reason — which reads as a tap that never
registered, so they tap again. Unfollowing was worst: a row vanishes and then reappears. A
rollback is only honest if the reason comes with it, which is the same argument that
justified rolling back at all.

The one path that did explain was doing it in English. It showed `ApiException.message` raw,
and the client's own text for transport failures is hardcoded English — so an Arabic-speaking
supporter who lost connection read "No connection. Check your network and try again." in an
Arabic-first app. `localizedMessage` was already there and already used by every error
screen.

Not built: a `Semantics(liveRegion: true)` wrapper, once Material's `SnackBar` turned out to
provide exactly that itself.

#### Fixed — a verification email queued during a deploy died in twelve seconds, and the probe said ok

Two defects that compound. The relay's exponential backoff was measured from `created_at`,
which works only while a message is younger than the longest wait — **a message queued while
the relay was down is far older than that on its first attempt**, so every wait was
trivially satisfied. Confirmed live: an hour-old message went retry=1 through retry=5 and
`failed` across four consecutive polls, twelve seconds in total, with no backoff at all.
That is precisely the moment backoff exists for, since a relay restart means SMTP is most
likely still recovering too. For a verification email it means someone who registered during
a deploy can never use their account. Backoff now measures from a new `last_attempt_at`
stamped on every attempt.

And `/health/work` counted only `status: 'pending'`, so the moment the relay gave up the
message stopped being pending and dropped out of the count — the probe returned `ok`
_because_ a message had been lost for good. `failedOutboxMessages` is now counted with no
time threshold, since `failed` is terminal, and the admin's overview banner gained the
matching clause; without it the alert could render saying only "Background work is behind"
with no explanation.

**Left deliberately undone:** five attempts span 90 seconds, still less than many deploys
take. Lengthening the budget is a policy decision with its own cost, and giving up is now at
least loud. Asserted as an exact number so changing it is deliberate.

#### Fixed — the app told a supporter in a full stadium that something went wrong

Every screen chooses between `OfflineView` and `ErrorView`, and all eleven choose correctly.
The predicate behind them recognised a refused connection and a connect timeout only. **A
congested network does not refuse connections — it opens one and then crawls**, which
arrives as a _receive_ timeout and was reported as a server problem. Thirty thousand people
on one cell at kick-off is the likeliest failure this app will ever see, and it produced the
message that explains least. A send timeout and a captive portal (which intercepts TLS, so
it looks like a certificate failure rather than a network one) went the same way.

Hard to notice because nothing looks broken: an error state appears with a retry button
exactly as designed, and only the words are wrong. `isTransportOffline` is now a top-level
function covering all three timeout kinds, connection errors, bad certificates and
socket/TLS/HTTP exceptions wrapped in dio's `unknown`. Ten tests, three of which keep it
honest the other way — a 500 from a reachable server is not offline, and sending someone to
restart a working router is its own kind of wrong.

#### Fixed — a storage blip deleted the editor's upload and blamed their file

`head()` and `readPrefix()` returned `null` for every failure alike — a missing object, a
refused connection, a timeout, a stream that broke part-way through. `confirmUpload` could
only read that as "not a recognised image", which calls `reject()`, which **deletes the
object**. The editor was told _"That file is not a supported image."_ about a file that was
fine, and it was already gone. Twenty lines above sits a deliberate decision not to delete an
upload over missing alt text, because making a correctable mistake cost a re-upload is
hostile; an outage is not even the editor's mistake.

A total MinIO outage does _not_ reproduce it — that takes the milder `head` branch. It needs
`head` to succeed and `readPrefix` to fail, which is the likelier failure of the two: one is
a small metadata call, the other transfers a body. Storage now returns `null` only for a
genuinely absent object and raises `StorageUnavailableError` otherwise; the confirm path
reads both objects before passing judgement, so nothing between the read and the verdict can
reach `reject`. New `SERVICE_UNAVAILABLE` (503) tells the editor nothing has been lost.
Verified end to end: storage down → 503, asset still pending; storage back → the same upload
confirms.

#### Fixed — the admin would have sent an administrator's password over plaintext http

Its one configuration variable, `API_URL`, was checked only for being set. Every request
the admin makes carries `Authorization: Bearer <access token>` and the login form posts a
password, so `http://` to any host but this machine puts both on the wire in the clear.
Confirmed against a running admin: pointed at this machine's LAN address, a production
build served the dashboard signed-in and looking entirely healthy. A remote API must now be
`https`; loopback stays allowed, because an admin and an API sharing a host is a normal
deployment and that traffic never reaches a wire.

Writing the guard exposed the worse half. `apiUrl()` was called **inside** the `try` around
`fetch`, so every configuration error — including the older "`API_URL` is not set" guard,
written precisely to name the variable — was caught by the `catch` for a dead API and
reported as _"the API or its database is probably down"_. The guard's message never reached
anyone. Configuration faults are now a distinct state with their own panel, naming the
variable but not its value: the same panel renders for a visitor who is not signed in, and
the value is usually an internal address.

#### Fixed — every local-stack default in `.env.example` passed a production boot

Redis, S3, SMTP and the published MinIO credentials were all accepted with
`NODE_ENV=production`, and the existing `DATABASE_URL` guard was a substring test for
"localhost" that `127.0.0.1` walked past. SMTP is the dangerous one: pointed at mailpit,
every verification and password-reset message goes to a catcher that is not running and
nothing reports an error. One host-based check now covers all four addresses, and the
published storage credentials are refused by name.

#### Fixed — the placeholder JWT secret passed every length check

`.env.example` shipped a 55-character placeholder, which satisfied both the development and
production minimums — so a deployment that copied the example and skipped replacing it
would sign every token with a secret published in this repository. Placeholder-shaped
secrets are refused in every environment now.

#### Fixed — setting the content importer to "false" switched it on

`z.coerce.boolean()` applies JavaScript truthiness to a string, so `"false"`, `"0"`, `"no"`
and `"off"` were all `true`. The importer that must never run was enabled by the value
written to disable it, and `S3_FORCE_PATH_STYLE=false` left path style on — which would
have broken every image URL on the first deploy to real S3. Booleans are parsed properly
now and an unrecognised value is refused rather than guessed.

#### Fixed — behind a proxy the whole crowd shared one rate-limit bucket

Express was never told a proxy exists, so every request appeared to come from the same
address: three distinct clients were verified to share one bucket, one of them refused on
its first request. `TRUST_PROXY_HOPS` is a hop count rather than `true`, because trusting
the header outright lets a client forge its own address and bypass the limit entirely.

#### Fixed — a long article was a 500, and its body had no maximum

An editor pasting a long trilingual article lost the draft to "an unexpected error
occurred". The body parser's 100kb default was never set deliberately, a rejection from it
was not mapped to 413, and the article body had no length limit at all. Also: nothing was
auditing dependencies despite CONTRIBUTING saying CI did — 17 vulnerabilities in shipped
code are now recorded, most of which clear with a NestJS 10 → 11 upgrade.

#### Fixed — the formatter had no configuration, so its check was noise

`npm run format` reported 149 problems and nothing ran it, because there was no Prettier
config: it measured the code against 80-column defaults the code was never written to. The
config now records the style already in use, generated output and the frozen legacy app are
excluded, and both CI and the local runner enforce it.

#### Fixed — every operator was locked out fifteen minutes after signing in

The access token lives fifteen minutes, the session cookie thirty days, and nothing
refreshed it — so every admin page entered an infinite redirect loop a quarter of an hour
after sign-in, with a valid refresh token sitting unused in the cookie. Refreshing now
happens in the proxy (the only place a navigation can set a cookie), a render that must
sign someone out goes through a `/logout` route handler that clears the cookie first, and
an API outage renders a page saying the session survived rather than a blank 500.

#### Fixed — the league table contradicted the results page

Maccabi Haifa's row said unbeaten while the results page showed them losing to Sakhnin. The
standings were hand-written and internally consistent, which is why it went unnoticed:
consistency with itself is not consistency with the matches. They are derived from the
seeded results now, with only the unseen part of the season invented.

#### Fixed — the next-match card abandoned today's game at kick-off

`nextMatch` required `kickoffAt >= now`, so between the scheduled kick-off and the operator
pressing "Kick off" the card switched to the fixture six days later — a window of minutes
that happens every match day, at the moment every supporter opens the app. There is a
three-hour grace window now: a match plus a realistic delay.

Also fixed: a malformed identifier in a path was a 500 rather than a 400 (Prisma's P2023
was unmapped, so every bot probing a guessed URL logged an unhandled exception), and the
mobile countdown kept ticking every second after kick-off, for the ninety minutes the
screen stays open.

#### Fixed — a stoppage-time event sorted by when it was typed

The timeline ordered by minute then creation time and ignored `stoppage_minute`, so 45' and
45+2' were separated only by which the operator entered first. On match day they catch up,
which puts them in the wrong order. `nulls: 'first'` matters: Postgres sorts NULLs last, so
the obvious clause would have put 45' after 45+2'. The operator console also had no field
for stoppage time at all — the API accepted it and the app displayed it, with nothing in
between.

#### Added — session refresh is tested

Five simultaneous 401s must cause exactly one refresh: the API revokes a token family when
an already-rotated token is presented, so a client that fires five looks like theft and
signs the supporter out everywhere. Confirmed the test discriminates by removing the lock
and watching it report five.

#### Added — abandoned uploads are cleaned up

An upload that was ticketed and PUT but never confirmed left a `pending` row forever and an
object in the bucket nothing referenced. Bytes that were never confirmed were never
verified — the magic-number check happens at confirmation — so those were unvetted files of
unknown type accumulating in the club's storage. A sweeper removes them fifteen minutes
past the five-minute upload-URL expiry, deleting the object before the row so a failure
leaves a record rather than an orphan.

#### Fixed — a photo uploaded in the admin had never reached a supporter

The admin's image upload writes `photo_asset_id`. The public squad and player endpoints
read `photo_url` — a column nothing has ever written to. Every photo an editor uploaded was
magic-number verified, alt-texted, stored, confirmed, and then resolved to `null` on the
way out; the mobile app did not render one at all. Both ends are fixed, the shape carries
alternative text now, and staff join the same pipeline. Players and staff show a photo,
with a fallback that reads as deliberate rather than as a broken image.

Also: the content list can be filtered by status, and `status` is validated instead of cast
into a Prisma enum filter — `?status=nonsense` used to be a 500.

#### Fixed — two more of the same shape

5. **Nothing was linting the API.** `apps/api` has had a `lint` script and the
   typescript-eslint packages since the workspace was created, and no `eslint.config.mjs`.
   The script exits 2 with "couldn't find a configuration file", and CI only ever ran the
   admin's. The largest and most security-sensitive codebase here was the unlinted one.

6. **`tsc --noEmit` never looked at a test.** `tsconfig.json` excluded `**/*.spec.ts`, and
   `prisma/` and `scripts/` were never in `include` — so the project's type-safety gate
   skipped every test, every seed and the schema-verification script. Including them turned
   up four real errors that had been invisible. The build now uses `tsconfig.build.json`,
   which excludes tests from compilation without excluding them from checking.

#### Fixed — the audit log sorted by the wrong column, and six links led nowhere

The audit view ordered by id, on the reasoning that UUIDv7 sorts by time. It mostly does —
but `create-admin` wrote its rows with `randomUUID`, and a v4 id sorts randomly, so the
page came back visibly out of chronological order. Ordering an audit log on a property that
every future writer has to remember to preserve is the wrong dependency; `created_at` is a
default the database fills in. Caught by reading the timestamps down the column, not by a
test — the assertion anyone would write ("returns rows") passes either way.

Separately, six sidebar links (Tickets, Store, Community, Users, Feature flags) pointed at
pages that do not exist. A link to nothing reads as broken software rather than as
unfinished software, and the person clicking cannot tell which.

#### Fixed — data loss in every admin editor

Submitting an editor with a missing field showed the right message and returned a
completely blank form. React resets uncontrolled fields inside a `<form action>` once the
action returns, and does not distinguish a rejected save from a successful one; all three
editors used `defaultValue`. The article editor is where it hurt: a body field holds a
thousand words in three languages, and the way you find out is by losing an afternoon to a
typo in a slug.

Also fixed: most of the admin's secondary text measured about 1.9:1 in dark mode, because
the ink scale in the tokens does not flip with the theme and should not — the status badges
depend on it. Text on a flipping surface now comes from theme-aware variables instead.

#### Fixed — the four that matter

These are listed together because they share a shape: **the thing meant to provide
assurance was itself broken.** That is worse than an ordinary bug, because it reports
safety it is not actually checking.

1. **The scoreline read backwards in Arabic.** Sakhnin 2–1 rendered to an Arabic reader as
   Sakhnin 1–2 — the app reporting a defeat in a match the club won, in the club's primary
   language. The teams sat in a `Row`, which mirrors under RTL; the score was a single
   interpolated string, which does not. Fixed by making the scores siblings of the team
   names, and verified by **geometry rather than by eye** — "2 - 1" and "1 - 2" are the same
   glyphs in a different order, and it had already survived being looked at once.

2. **Search returned 500 for every locale, for several commits.** A generated Prisma
   migration silently `DROP`ped the full-text columns and all four indexes: `migrate diff`
   compares the live database against `schema.prisma`, so anything added by raw SQL looks
   like drift. The generated SQL was applied without being read. Nothing caught it because
   every API test is a unit test that never touches the database.
   `scripts/verify-schema.ts` now asserts those objects exist and runs in CI.
   **Generated SQL is not reviewed SQL.**

3. **The route-coverage guard was checking 20 of 37 routes.** The test that exists to
   guarantee no endpoint is reachable without a declared permission was skipping nearly half
   the API: its parser discarded pending decorators on meeting a multi-line
   `@ApiOperation({…})`. No route was genuinely unguarded — the defect was in the assurance,
   not the authorisation.

4. **The audit reprinted the credentials it reported.** Caught only after fixing a
   permissions error that had been making the secret scanner fail for unrelated reasons —
   a security check that goes red for the wrong reason trains everyone to ignore it.

#### Smaller lessons, recorded so they are not relearned

- A `.gitignore` pattern containing a slash is anchored to the repository root, and silently
  stops matching when a file moves.
- A guard that asserts about a hardcoded path goes green when its subject moves.
- `npm install` rewrites the lock file on demand; `npm ci` refuses. A stale lock file is
  therefore invisible locally and only fails in CI. It broke the build twice.
- `tester.pageBack()` locates the back button by its **English tooltip**, so it fails in an
  Arabic build.
- A patch script that reports success for a replacement which silently did not match will
  hide a real fix.
- `tsBuildInfoFile` outside `outDir`, combined with `deleteOutDir`, produces a green build
  with no output.
- Postgres ships a stemmer for Arabic and English but **none for Hebrew**.

#### Verification

Everything was checked against a running stack, and the failing cases exercised too: reuse
detection revoking a token family, a stale save refused, an empty article body rejected, a
`<script>` payload renamed to `.png` rejected at confirmation, and a database blip degrading
readiness while liveness stayed up.

CI runs design tokens, the API against real Postgres and Redis, schema verification, the
admin build, Flutter analyze and tests, and the Firestore rules suite against the emulator.

---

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
  place the marginal value is small. Enabling it properly needs console configuration _before_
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
  Production requires the `admin` claim to _read_ `adminEmails`; the client determines admin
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

| Phase | Name                   | Status                                                                     | Completed  |
| ----- | ---------------------- | -------------------------------------------------------------------------- | ---------- |
| 0     | Discovery and planning | **Complete**                                                               | 2026-07-26 |
| 0.5   | Containment            | **Code complete** — blocked on key rotation + Firebase console access (D3) | —          |
| 1     | Foundation             | Ready to start (D1, D2, D4 resolved)                                       | —          |
| 2     | Content MVP            | Blocked                                                                    | —          |
| 3     | Engagement             | Blocked                                                                    | —          |
| 4     | Ticketing              | Blocked                                                                    | —          |
| 5     | Commerce               | Blocked                                                                    | —          |
| 6     | Community              | Blocked                                                                    | —          |
| 7     | Advanced               | Blocked                                                                    | —          |
