# Overnight build log

Autonomous session, night of 2026-07-28. Newest entries first, below the summary.

**Read § Needs you first.** Everything else is context you can take at your own pace.

---

## Needs you

Every claim here was re-checked against the repository and the running stack before this
was written, rather than carried forward from an earlier entry.

### 0. GitHub Actions has stopped running — billing

**This one blocks everything else, and it is not a code problem.** As of
2026-07-29 05:06 UTC every CI job fails before it starts, with:

> The job was not started because recent account payments have failed or your spending
> limit needs to be increased. Please check the 'Billing & plans' section in your settings.

The last commit CI actually verified is `f298c28`. Everything after it has been verified
**locally instead**, with `./scripts/ci-locally.sh`, which runs the same twenty-one checks
the workflow runs — design tokens, API (including migrations, schema verification and the
database-backed integration tests), admin, mobile, and the Firestore rules against the
emulator. Confirmed that script catches a failure rather than merely printing a tick:
breaking a source file makes it exit 1 and name the check.

That is a substitute, not a replacement. It runs on one machine, with one Node version,
against a database that already has data in it. Until billing is sorted, "CI is green" is
not a statement anyone can make about this branch.

### 1. Rotate the API-Sports key

Confirmed still present in three commits — `4629af5` (4 files), `9e2c9ef` (2 files),
`c6df956` (3 files). It is out of the working tree, so nothing ships it any more, but
**history is not a hiding place**: anyone with repository access can read it. Rotation is
the only thing that closes this.

The literal also appears once in `.github/workflows/security.yml`, deliberately — it is the
detection rule that stops the same key being reintroduced. That adds no exposure beyond
what history already holds.

### 2. Rotate the Facebook client token

Confirmed in `legacy/ios-swiftui/BneiSakhninApp/BneiSakhninApp/Info.plist`. It is a
shipped-app identifier rather than a server secret, so the urgency is lower — but it should
go with the Facebook app review. Accepted in `.gitleaksignore` for scanning purposes only;
that does not close the rotation.

### 3. Firebase Messaging — blocked on credentials

Confirmed: 1 device registered, 0 with a delivery token. Preferences, quiet hours and
device lifecycle all work; nothing can be sent. Three things are needed and all require
console access:

- **An app registration for `com.sakhninfc.sakhninMobile`** in the `bnei-sakhnin` project,
  and the `GoogleService-Info.plist` it produces. The legacy plist cannot be reused: it is
  issued for bundle `com.BneiSakhninApp`, and a plist is bundle-specific. `google-services.json`
  is needed for Android on the same basis.
- **A service-account key** (Project settings → Service accounts) so the API can send via
  the FCM v1 API. A server credential — secret manager, never committed.
- **An APNs authentication key** (`.p8`) from the Apple developer account, uploaded to
  Firebase, before anything reaches an iPhone.

Deliberately not stubbed with a placeholder token. That would create device rows that look
reachable and are not, which is worse than the current state where the gap is visible.

**One trap for whoever wires this up.** Quiet hours and per-category preferences are
stored, validated and editable, and **nothing applies them**, because there is no send path
at all yet. That is not a bug today — there is nothing to suppress — but the moment a send
path exists it will deliver at 03:00 to someone who set quiet hours unless it asks. The
window normally crosses midnight (22:00–07:00), which is the case this kind of check is
usually written wrong, and `devices.timezone` is captured precisely so the decision can be
made in the supporter's own time rather than the server's. Whatever sends should go through
one function that answers "is this deliverable to this device right now", with that case
tested.

### 4. ~~Seventeen vulnerabilities in shipped dependencies~~ — resolved 2026-08-04, nothing needed from you any more

The NestJS 10 → 11 upgrade this section asked for was done on 2026-08-04, deliberately and
attended, with the migration guide read rather than remembered. `npm audit --omit=dev` now
reports **zero vulnerabilities in production code**, down from 17 (8 high, 9 moderate).
What it took, for the record:

- **NestJS 10 → 11 across the API** — common, core, platform-express, config 3 → 4,
  jwt 10 → 11, swagger 8 → 11, cli/schematics/testing to match. This cleared nodemailer's
  dependents `multer`, `qs`, `body-parser`, `express`, `lodash` and the old `js-yaml`.
  Exactly one line of application code needed changing: the JWT sign call now passes the
  TTL as seconds (`@nestjs/jwt` 11 types `expiresIn` against the `ms` package), which as a
  side effect makes the token's real lifetime and the `expiresIn` the client is told agree
  by construction.
- **`nodemailer` 6 → 9** — the API's usage is the stable surface (`createTransport` +
  `sendMail`), verified by registering a supporter and watching the Arabic verification
  email arrive in Mailpit.
- **`next` 16.2.12 → 16.3.0** — by the time of the upgrade this had become a plain semver
  bump that cleared `sharp`/libvips and `postcss`. The old warning here about `npm audit
fix --force` proposing `next@9.3.3` described the world as it was in July; it is stale
  and has been removed.
- **`@nestjs/terminus` removed** — it was a production dependency nothing imported; the
  health module is hand-rolled.
- **One override** — swagger 11.4.6 pins `js-yaml@5.2.1` (GHSA-pm4m-ph32-ghv5, DoS);
  the root `package.json` overrides it to `^5.2.3`, scoped to swagger only. Delete the
  override when swagger moves past it.

Express 5 arrived with the upgrade. The API has no wildcard routes, no `forRoutes`
middleware paths, and every query parameter is a flat scalar, so the new default `simple`
query parser matches how the API is actually called and `qs` stays gone. Verified against
the running server, not just the test suite: boot, versioned routes, param routes, 404
shape, validation rejection, 401s, Redis-backed rate-limit headers, Swagger UI.

**The CI gate is now `--audit-level=high`, tightened from `critical`.** The old level
existed because eight highs would have made the stricter gate red from day one, and a
permanently red check gets ignored. That reason is gone; the gate now passes clean and
fails the day a high regresses.

### 5. A user cannot be deleted once they have done anything audited

Found while cleaning up after myself, not by looking for it.

I created a throwaway administrator to drive the admin in a browser, and could not delete
it afterwards. Deleting a user cascades to `audit_logs.actor_user_id`, and the append-only
trigger refuses:

```
audit_logs is append-only: UPDATE is not permitted
HINT: Correct a mistaken entry by appending a new record, never by editing history.
```

The trigger is doing exactly what it was built to do — audit history that a delete can
rewrite is not an audit trail. But it means **account deletion currently fails for any
account that has ever performed an audited action**, which is every administrator and
eventually every supporter who buys a ticket. That collides with a right-to-erasure
request, and it is better to decide the answer now than during one.

The usual resolution is to erase the _person_ and keep the _record_: null or pseudonymise
the personal fields on `users` and leave the audit rows pointing at an id that no longer
identifies anybody. That is a deliberate design decision with legal weight, so I have not
made it unilaterally.

I left the throwaway account in place but neutralised — status `suspended`, `deleted_at`
set, sessions revoked, and the password replaced with 32 random bytes that were hashed and
never printed, so nobody knows it including me. Confirmed it now returns 401. **This is
local only**; it exists in your development database and nowhere else.

To create your own administrator:

```bash
ADMIN_PASSWORD="$(openssl rand -base64 24)" \
  npm run create-admin -w @sakhnin/api -- --email you@club.test --role super_admin
```

### 6. There is no password reset, and that blocks launch

Not a defect — a feature that does not exist. `/auth` offers register, verify-email, login,
refresh, logout, logout-all and me. Nothing else. A supporter who forgets their password has
no route back into their account, and neither does anyone helping them: the admin has no user
management screen either.

Entry 47 fixed the neighbouring dead end (a verification link that went astray), because
that one had a safe answer inside registration. This one does not, and I have not invented
it: a reset flow needs its own token lifecycle, its own rate limiting, its own enumeration
surface, and a decision about whether a reset revokes existing sessions. Those are choices
with security weight, not implementation details.

It should exist before a real supporter registers.

### 7. Decisions I made that you may want to revisit

- **Squad, fixtures, standings and articles are placeholder data**, and the distinction
  inside that matters more than the sentence I first wrote here.

  The **players and staff are unmistakably fake** — "Demo Player One", "لاعب تجريبي 1",
  "שחקן דמו 1". Nobody could take those for a squad sheet.

  The **opponents are real clubs**: Maccabi Haifa, Beitar Jerusalem, Hapoel Be'er Sheva.
  Their fixtures are plausible and their **results and league positions are invented**. That
  is fine for a demo and it is realistic, but it means a screenshot of the table or the
  results page shows fabricated outcomes attributed to named real organisations — and the
  fix earlier today, which made the table agree with the match data, made it _more_
  convincing rather than less. Worth knowing before this is shown to anyone outside the
  project, and worth replacing with real standings before it is shown to the club.

- **Doha Stadium's stand/section/row/seat topology is still modelled, not real** (Audit
  Q17). Ticketing cannot be built accurately until the real topology is supplied.
- **`.gitleaksignore` accepts one finding by fingerprint** — the Facebook token in the audit
  document. Scoped to a single secret, file, line and commit, with the reasoning inline.

---

## How to pick this up

```bash
docker compose -f infrastructure/docker/docker-compose.yml up -d   # postgres, redis, minio, mailpit
npm ci
npm run prisma:deploy -w @sakhnin/api && npm run db:verify -w @sakhnin/api
npm run db:seed -w @sakhnin/api                                    # roles and permissions
npm run db:seed-content -w @sakhnin/api                            # then football, squad, match-detail
# Signing in: there is an `admin@sakhninfc.test` from earlier in the session, but its
# password was generated with `openssl rand` and never printed, so unless you kept it,
# nobody can use it. The two accounts I created to drive the browser
# (dev-admin@, shot-admin@) are suspended with passwords nobody knows, including me.
# The line below makes you one you do know.
ADMIN_PASSWORD="$(openssl rand -base64 24)" \
  npm run create-admin -w @sakhnin/api -- --email you@club.test --role super_admin
npm run dev -w @sakhnin/api          # API on :3000
npm run dev -w @sakhnin/admin        # admin on :3001
cd apps/mobile && flutter run        # simulator
```

Screenshots of every screen in Arabic and Hebrew are in `apps/mobile/screenshots/`.
`CHANGELOG.md` has the full record with reasoning.

---

## 49 — Two big security claims verified true; one small one was not

Mostly a negative-results entry, which is worth writing down so nobody spends the time again.

### Refresh-token reuse detection does exactly what the docs claim

The strongest security claim in the codebase, and it holds end to end. Verified live rather
than by reading:

```
1. log in                          → refresh token A
2. rotate A                        → tokens B
3. access token B                  → 200
4. replay the already-rotated A    → 401 "revoked for security reasons"
5. the family in the database      → A: rotated, B: reuse_detected
6. access token B, working at (3)  → 401 "Session has been revoked"
```

Step 6 is the one that matters and the one most implementations get wrong. Revoking the
family kills the **access** token too, immediately, because `AuthzGuard` checks
`isSessionActive` on every non-public request — not just the refresh token. A stolen token
does not buy the attacker fifteen minutes of API access while the JWT runs out.

`revokeFamily` filters on `revokedAt: null`, which looks like it would skip things, and does
— it skips the already-rotated token and catches its live successor. Correct as written.

### logout-all revokes the caller too

`{"revoked":2}`, and afterwards both devices return 401, including the one that made the
call, and its refresh token is dead. Which is right: "sign out everywhere" that leaves you
signed in is not what anyone means by it.

### The one that was wrong: the app kept the tokens it had just been told were stolen

`forceSignOut()` — the path taken when a refresh fails, i.e. a revoked session or **reuse
detection** — set the state and stopped. The dead access and refresh tokens stayed in secure
storage.

That is the exact opposite of what the deliberate sign-out argues, twenty lines up in the
same file: `logout()` clears storage _even when the network call fails_, because "leaving
them because the network was down is how a shared device leaks a session". Two sign-out
paths, and the one that kept the credentials was the one reached by suspected theft.

They are revoked server-side so nothing can be done with them against this API, which is why
this is the small find of the three. But it also meant every later launch spent a doomed
round trip discovering they no longer work before showing the sign-in screen. Now cleared,
after the state change so a slow secure-storage write cannot delay the screen.

Three tests, sabotage-checked. Also removed a do-nothing test subclass I had written on the
way — a class that overrides nothing is the same smell as a `case` that duplicates `default`.

---

## 48 — Anyone could lock a supporter out of their account permanently, for one request every fifteen minutes ⚠️ read this one

`failedLoginCount` was cleared only by a **successful** login. Never by the lock expiring.

So an account that had once reached ten failures sat at ten forever — permanently one failed
attempt away from another fifteen-minute lock. Which means holding someone out of their
account cost an attacker **one request every fifteen minutes**. Ninety-six a day, comfortably
under any rate limit, indefinitely, against any address they know.

Verified against the running stack:

```
count=10, lock expired
  one wrong attempt        → 401
  count=11, RE-LOCKED for another 15 minutes
  owner, correct password  → 401
```

The correct password is refused while locked, so the owner has no way in — and with no
password reset (§ Needs you 6) no way round it either. The two compound into an account that
is simply gone.

A served lock now settles the debt: once it expires the count starts again from zero. An
attacker needs ten failures per window rather than one, and the owner gets nine attempts.
Re-verified live on the same account — the identical wrong attempt leaves `count=1`, no lock,
and the owner logs in.

### The first version of this fix was worse than the bug

Resetting the count when a lock had expired, without also clearing the now-stale
`lockedUntil`, means **every** subsequent failure sees an expired lock and resets again. The
count would have stuck at 1 and the account could never lock at all. A permanent lockout
replaced by no lockout — a strictly worse trade, and invisible to the arithmetic.

I caught it by tracing the second failure through by hand before running anything, and the
integration test that pins it ("but the account can still be locked by ten fresh failures")
exists because of it. It is the test that fails on that exact sabotage.

Rate limiting also turned out to be doing real work here: an attempt to drive ten failures
straight through the HTTP endpoint only landed eight, the rest rejected before reaching the
service. Worth knowing that the two layers overlap.

Eleven tests — five on the arithmetic as a plain function, six on what the row actually holds
afterwards. Both halves sabotage-checked: never resetting fails five, resetting without
clearing the stale lock fails two.

---

## 47 — A supporter who missed their verification email could never use their account, ever ⚠️ read this one

There is no way out. Not a slow one — none.

- The verification link expires after 24 hours.
- Registering again does nothing: the address is taken, so it takes the
  already-exists branch and answers `202 verification_sent` regardless.
- Login refuses an unverified account.
- **There is no resend endpoint** — not in the API, the app, or the admin.
- **There is no password-reset flow at all.** The only mentions of one anywhere in the
  repository are comments about SMTP configuration.
- The admin has no user management screen: Overview, Content, Matches, Squad, Staff, Audit.

So a link that goes astray means that address can never hold a working account, and the API
says "verification_sent" every time they try.

Confirmed against the running stack, start to finish:

```
1. register                    → 202 {"status":"verification_sent"}
2. login                       → 401
3. expire the link
4. register again              → 202 {"status":"verification_sent"}
   stored expiry afterwards    → still in the past — no way back in
```

**And this compounds with entry 44.** The outbox gives up on an email after 90 seconds of
SMTP trouble. "Never received it" is not an unlucky edge case; it is the ordinary
consequence of registering during a deploy.

### The fix, and what it deliberately does not do

Registering for an address that exists but was **never verified** now issues a fresh link
and sends it. Verified addresses keep the existing behaviour exactly — the
duplicate-registration notice to the real owner.

Enumeration-safety survives: the response is the same 202 with the same body on every path,
and the outer 250 ms floor already pads all of them to one duration. An attacker gains
nothing, because the link goes to the address rather than to whoever asked for it.

**The password is deliberately not updated.** Accepting a new one here would let anyone
overwrite the credentials of an unverified account and then wait for the real owner to click
the link, handing over an account they had already created.

Which means this recovers "I never got the email" and **not** "I have forgotten my
password". There is still no reset flow, and that is a real gap rather than an oversight in
this change — it is a larger piece of work with its own token lifecycle, its own rate
limiting and its own enumeration surface. Worth doing before launch.

Verified end to end after the fix, on the same account that was stranded before it:
register again → fresh link stored → relay published it → token pulled out of the real
message in Mailpit → `verify-email` 200 → **login 200**.

Seven tests, sabotage-checked: sending every existing address down the duplicate-notice
branch again fails three.

One thing tidied on the way: the token/hash/expiry triple now comes from a single
`newVerification()`, because there are two callers now and two copies of "make a token, hash
it, set an expiry" is exactly the pair that drifts — and the way it drifts is that one of
them stops hashing.

### Also checked, and already correct

Rate limiting is **not** Redis-backed — `@nestjs/throttler` keeps counters in process
memory, so the limit is per-instance and resets on restart. That is not a new find:
`ARCHITECTURE.md` §268 already says so and marks it _partly built_. Recorded here only so
the next pass does not spend time rediscovering it. Redis has exactly one consumer in this
codebase, the permission cache.

Email verification expiry itself is checked correctly, `timestamptz` throughout, UTC.

---

## 46 — A revoked administrator stayed an administrator, and I took the API down proving it ⚠️ read this one

`PermissionResolverService.invalidate()` caught a Redis failure, logged a warning, and
returned normally. So a revocation reported success to the operator while the stale cache
entry carried on authorising the account for the rest of its 60-second TTL.

That is the exact outcome the design exists to prevent. Its own class comment rejects
putting permissions in the JWT because "a revoked role stays effective until the token
expires, **which is unacceptable** for actions like refunds and role grants" — and then a
Redis hiccup produced the same thing, quietly, while telling the operator it had worked.

Verified against the running stack. A probe administrator, then every role deleted with the
cache entry left in place, which is exactly what a failed `del` leaves behind:

```
roles_left: 0
  attempt 1: 200
  attempt 2: 200
  attempt 3: 200
```

A user with **zero roles**, fully authorised on an endpoint behind `audit.read`. It began
returning 403 only once the entry expired on its own.

A cache we could not delete from is a cache we cannot trust, so a failed invalidation now
disables cache _reads_ for the length of the TTL and permissions come from the database.
After that, anything we failed to delete has expired anyway — the window is self-closing.
The distrust is global rather than per-user: a Redis that refused one delete is not a Redis
whose other entries can be believed.

Deliberately **not** thrown. Making role management fail outright when Redis is unwell would
block an operator from revoking anything at all, at the moment they most need it to work.

Eight tests, sabotage-checked — removing the distrust window fails three. Testing it at all
required making the Redis client injectable, and `loadEnv()` moving to the branch that
actually needs a connection string: calling it unconditionally made the class impossible to
construct without a full environment, **which is why its failure paths had never been
tested**.

### And a mistake of mine, which is the more useful half of this entry

That injectable parameter took the API down for about seven minutes.

`redis?: Redis` is optional to TypeScript and means nothing to Nest's DI container. Nest
read it as a dependency, found no `Redis` provider, and refused to start the application —
not just this service. `@Optional()` is the decorator that says so, and I did not write it.

Worse than the error was how long it lasted. I restarted with `until curl ...; do sleep 2;
done`, which spins forever when the thing never comes up, and I noticed only when the
command hit its own timeout. **A readiness loop that cannot fail is not a check.** The
process had already exited with a stack trace in the log the whole time.

Two rules out of it: a wait-for-ready loop needs a bounded attempt count and has to look at
the log for a crash, and a DI-shaped change is not verified by a typecheck — only by
watching the application boot.

---

## 45 — Two of the three optimistic writes rolled back in silence

Every optimistic write path rolls back correctly when the server refuses: the follow button
un-presses, the removed row returns, the switch flips back. Each has a comment explaining
why — leaving the control where the supporter put it while the server disagrees means they
believe something untrue.

**Two of the three then said nothing at all.** The supporter watches the app undo what they
just did, for no stated reason. The reasonable conclusion is that the tap did not register,
so they tap again. Unfollowing was the worst: a row disappears and then reappears.

A rollback is only honest if the reason comes with it — the same argument that justified
rolling back in the first place. `showActionFailed` now does that for all three.

### And the one that did explain was explaining in the wrong language

`notification_settings_screen` showed `ApiException.message` — the raw string. That is fine
for a validation error, where the server's own text carries detail no generic string could.
But **the client synthesises its own text for transport failures and that text is hardcoded
English**, so an Arabic-speaking supporter who lost connection read:

> No connection. Check your network and try again.

In an app whose entire premise is Arabic-first. `localizedMessage(context)` was already
there, already used by every error _screen_; the one write path that reported inline did not
use it.

### Two things not built

A `Semantics(liveRegion: true)` wrapper went into the helper first — then Material's own
`SnackBar` turned out to wrap itself in exactly that. Removed rather than kept as a second
copy.

There is no widget test for the two call sites, only for the helper. Worth being plain about
that. What does cover them is narrower than it looks and happened by luck: removing the
`showActionFailed` call makes the bound exception variable unused, and `flutter analyze`
fails on it. That would not catch `on ApiException { }` with nothing bound.

Six tests on the helper, sabotage-checked: showing the raw message again fails two.

---

## 44 — A verification email queued during a deploy died in twelve seconds, and the probe said ok ⚠️ read this one

Two defects that compound into one bad outcome, both confirmed against the running stack
before anything was changed.

### The backoff only worked on messages younger than 96 seconds

The relay retried with exponential backoff — measured from `created_at`. That works only
while the message is younger than the longest wait. **A message queued while the relay was
down is far older than that on its very first attempt**, so every wait was trivially
satisfied.

Inserted one pending message aged an hour and watched the running relay:

```
3603s old  retry=1  status=pending
3606s old  retry=2  status=pending
3609s old  retry=3  status=pending
3612s old  retry=4  status=pending
3616s old  retry=5  status=failed
```

**Five retries in twelve seconds, then permanently failed.** No backoff at all — in exactly
the situation backoff exists for, since a relay restart means everything is recovering at
once and SMTP most likely still is. For a verification email that means a supporter who
registered during a deploy can never use their account.

Backoff is now measured from a new `last_attempt_at`, stamped on every attempt. Re-run
after the fix: retry=1, then six seconds later retry=2, then a twelve-second wait.

### And the probe reported health at the moment the message was lost

`/health/work` counts `stuckOutboxMessages` as `status: 'pending'`. The moment the relay
gives up, the message stops being pending and **drops out of the count**. With one
permanently failed message sitting in the table:

```json
{ "status": "ok", "overdueScheduledArticles": 0, "stuckOutboxMessages": 0 }
```

The probe went green _because_ the message had been lost for good. The relay's own comment
says failed messages are "left in place for inspection" — nothing was inspecting, and the
one thing that could have was filtering them out.

`failedOutboxMessages` is now counted separately, with no time threshold: `failed` is
terminal, so there is no window in which it is merely late. Same probe, same message, after:
`{"status":"behind", …,"failedOutboxMessages":1}`.

The admin's overview banner needed the third clause too — without it the alert could render
saying only "Background work is behind", both other counts zero, with no explanation, in the
one case that actually needs a person.

### One thing left deliberately undone

Five attempts at 6+12+24+48 spans **90 seconds**. That is seven times the twelve the broken
schedule delivered, and still less than many deploys take. Lengthening the budget is a
policy change with its own cost — a message sits pending longer before anyone is told — and
the compensating control is the other half of this fix: giving up is now loud. **Whoever
sets up alerting should decide whether 90 seconds is the right budget.** It is asserted as
an exact number in `retry-schedule.spec.ts` so that changing it is a deliberate act.

Eleven tests: six on the schedule as a plain function, five on the relay against a real
database. Sabotage-checked in both halves — measuring from `createdAt` again fails two,
dropping the `lastAttemptAt` stamp fails two more.

While writing the relay tests: `processBatch` reads _every_ pending row, so a test with a
failing fake mailer would bump the retry count of any genuine pending message in the
development database. Fixtures are now purged before each test rather than accumulating.

The new partial index is raw SQL that Prisma cannot express, so it is asserted in
`verify-schema.ts` — the same blind spot that once let a generated migration DROP the four
full-text indexes.

---

## 43 — The app told a supporter in a full stadium that something went wrong ⚠️ read this one

Every screen picks between two states: `OfflineView` when there is no usable connection,
`ErrorView` otherwise. All eleven screens choose correctly. The predicate behind them did
not.

It recognised a refused connection and a connect timeout, and nothing else. **A congested
network does not refuse connections — it opens one and then crawls.** That arrives as a
_receive_ timeout, twenty seconds after the tap, and was classified as a server problem:

> Something went wrong

Thirty thousand people on one cell at kick-off is the most likely failure this app will ever
see, and it produced the message that explains least and suggests nothing. "No connection.
Check your network" was both true and actionable, and it was right there.

Two more went the same way. A **send** timeout — the request itself never gets out, which is
what a weak uplink looks like. And a **captive portal**, which is stadium wifi, a café or a
hotel: it intercepts TLS, so it surfaces as a handshake or certificate failure rather than
anything network-shaped. The supporter has not signed in to the wifi, and the app told them
the club's servers were broken.

What makes this the hardest kind to notice: **nothing looks wrong.** An error state appears,
with a retry button, exactly as designed. Only the words are wrong — and only for the people
least able to do anything about it.

The classification is now a top-level `isTransportOffline`, testable without a socket,
covering connect/send/receive timeouts, connection errors, bad certificates, and
`SocketException`/`TlsException`/`HttpException` inside a dio `unknown`. Ten tests, including
three that keep it honest in the other direction — a 500 from a reachable server is not
offline, and telling someone to check their connection would send them to restart a router
that is working perfectly. Sabotage-checked: reverting to the original two cases fails four.

**Not verified live.** Inducing a receive timeout means hanging the API, which is in use. The
wiring is covered by a test that goes through the real `ApiClient` and a real `Dio` with a
throwing adapter, rather than only the predicate in isolation.

While here: `ApiErrorCode.fromWire` sends any unrecognised code to `internal`, which is
retryable and honest, so yesterday's new `SERVICE_UNAVAILABLE` needed no change. Recorded
because the tempting move was to add a case that does exactly what the default already does.

---

## 42 — A storage blip deleted the editor's upload and told them their file was broken ⚠️ read this one

Entry 41 was a guard whose message got swallowed. Looking for the same shape in the API
found something worse, because this one destroys data.

`StorageService.head()` and `readPrefix()` both returned `null` for **every** failure —
object genuinely missing, connection refused, timeout, bad credentials, a body stream that
broke half way through. `confirmUpload` could only read `null` from `readPrefix` as "these
bytes are not a recognised image", and that path calls `reject()`, which sets the asset to
`rejected` **and deletes the object from storage**. The editor is told:

> That file is not a supported image.

Their perfectly good photo is gone, and they have been told it was their fault.

What makes it sharper: twenty lines above, there is a deliberate decision _not_ to delete an
upload when the alt text is missing, on the grounds that making a correctable mistake cost a
re-upload is "the sort of hostility that teaches people to paste 'image' into the field and
move on". An outage is not even the editor's mistake, and it deleted the file anyway.

**Verified against the running stack, and the first attempt did not reproduce it.** Stopping
MinIO entirely takes the milder `head` branch — "The upload did not complete. Try again.",
misleading but harmless. The destructive path needs `head` to succeed and `readPrefix` to
fail, which is the realistic case rather than an exotic one: `head` is a single small
metadata call, `readPrefix` transfers a body. A total outage is precisely the shape of
failure that never exposes this.

Storage now distinguishes the two. `null` means the object is not there — nothing else. Any
other failure raises `StorageUnavailableError`, and `confirmUpload` reads both objects
before passing any judgement, so no branch between the read and the verdict can reach
`reject`. The asset stays `pending`, the bytes stay put, and the editor gets a new
`SERVICE_UNAVAILABLE` (503):

> Storage is not responding, so this upload could not be checked. Nothing has been lost —
> try again shortly.

Re-verified end to end: MinIO stopped → 503 and the asset still `pending`; MinIO restarted →
**the same upload confirms**, no re-upload needed.

Sixteen tests — nine on the classification itself (a plain function: a 403 is not an absent
object, a broken stream is not an absent object) and seven on the confirm path, including
the two that stop this becoming "never reject anything": a genuine non-image is still
rejected and deleted, and a genuinely missing object still reads as an incomplete upload.
Both halves sabotage-checked; reverting the classification fails six, reverting the confirm
path fails four.

One aside worth keeping: cleaning up the probe data, the append-only trigger refused to let
me delete the audit row for the probe upload and rolled back the whole statement with it.
That is the trigger doing exactly its job — and the same behaviour described in § Needs you 5.

---

## 41 — The admin would have sent an administrator's password over plaintext http ⚠️ read this one

Entry 40 dealt with the API's own configuration. The admin has almost none — one variable,
`API_URL` — and one guard on it, which checks that it is _set_.

That is not enough. Every request the admin makes carries
`Authorization: Bearer <access token>` (`api-client.ts`), and the login form posts an
administrator's password. Over `http://` to any host but this machine, both cross a network
in the clear.

Verified against a running admin rather than by reading: a production build pointed at
`http://10.0.0.5:3000` — this machine's LAN address, not loopback — served the dashboard
normally, signed in, with everything looking entirely healthy.

In production a remote API must now be `https`. Loopback stays allowed and deliberately so:
an admin and an API sharing a host is a normal deployment and that traffic never reaches a
wire. Confirmed the guard does not break that case, again against the running stack.

A value that is not a URL at all is refused everywhere, not just in production — `fetch`
would have failed on it and the operator been told the API was unreachable.

### The part that was worse than the missing guard

Writing it exposed something that had been true all along. `apiUrl()` was called **inside**
`apiFetch`'s `try`, so its error was caught by the same `catch` that handles a dead API and
reported as:

> The administration API is not responding … the API or its database is probably down.

That is exactly the misdirection the guard exists to prevent, and it applied to the older
"`API_URL` is not set" guard too — a guard written to name the variable, whose message
never reached anyone. Confirmed on screen before the fix, with a healthy API and a
one-line configuration fault.

The resolution now happens before the `try`, in both `api-client.ts` and the proxy, and a
configuration fault is a distinct state (`misconfigured`) with its own panel: _"It has no
usable address for the API, so it has not tried to call one — the API itself is probably
fine."_ The variable is named; **its value is not** — that panel also renders for someone
who is not signed in, and the value is usually an internal address. The full reason goes to
the server log.

Six unit tests, plus the aliasing needed to load server-only modules under vitest at all.
Both guards checked by deleting them and watching the right tests fail — the host check
reverted to the substring form the API had, which let `[::1]` through.

---

## 40 — Every local-stack default in .env.example passed a production boot ⚠️ read this one

Following the JWT placeholder in entry 39, the rest of the example turned out to be the same
story. Verified by booting with each in turn before changing anything — **all five accepted
with `NODE_ENV=production`**:

| Setting                           | Value shipped in the example                                         |
| --------------------------------- | -------------------------------------------------------------------- |
| `REDIS_URL`                       | `redis://localhost:6380`                                             |
| `S3_ENDPOINT`                     | `http://localhost:9000`                                              |
| `SMTP_HOST`                       | `127.0.0.1`, with mailpit's port                                     |
| `S3_ACCESS_KEY` / `S3_SECRET_KEY` | `sakhnin_local` / `sakhnin_local_dev` — published in this repository |
| `DATABASE_URL`                    | `127.0.0.1`, which the **existing** guard missed                     |

That last one is worth its own line. There was already a production guard on `DATABASE_URL`,
and it was a substring test for the word "localhost" — so `postgresql://u:p@127.0.0.1:5432/x`
walked straight past it. The guard existed, looked right, and did not cover the obvious
second spelling of the thing it guarded against.

**SMTP is the one that matters.** A database or Redis on loopback refuses to connect and the
process dies loudly, which is survivable. Pointed at mailpit, every verification and
password-reset message goes to a catcher that is not running — supporters register, never
hear back, and nothing anywhere reports an error. It is the only one of the five that fails
silently.

### The test fixture named "a well-formed production environment" was not one

It inherited the local Redis URL and the MinIO credentials from the shared fixture and
passed anyway, because nothing checked either. The new guards failed it — which is the
guards working — and it now holds values a real deployment would have.

### And one of mine

The commit fixing all of this went out with `./scripts/ci-locally.sh` **failing** on
formatting. I ran the check, read "Not clean", and pushed regardless, because the commit and
the check were separate commands and nothing stopped the second. Same shape as the docs edit
dropped earlier today: the check reported the problem and I did not act on the report.
Corrected in the commit after.

---

## 39 — The placeholder JWT secret passed every length check ⚠️ read this one

`.env.example` shipped
`JWT_SECRET=replace-me-with-openssl-rand-base64-48-minimum-32-chars`. That is 55 characters,
so it satisfied the 32-character development minimum **and the 48-character production
one**. A deployment that copied the example and skipped the single step the README asks for
would boot happily, signing every access token with a secret anyone who can read this
repository already has — enough to forge a token for any account, including a super
administrator.

Verified rather than reasoned about: `loadEnv` accepted it with `NODE_ENV=production` and
every other production assertion satisfied.

`env.ts`'s own header states the rule it was breaking — secrets are "never given a
placeholder value that looks real". The placeholder does not look real. That was no
protection at all, because nothing was checking: length was the only thing measured, and
length was never the property that mattered.

Placeholder-shaped secrets are refused in every environment now, not only production — a
shared development secret is how a token minted against one environment turns out to work
against another.

### The clean clone that found it

Cloned the repository fresh and followed the documented first-run path, which is worth
doing occasionally in its own right. The good news first: **a clean clone builds.** Twelve
checks — design tokens and their invariants, Prisma generate, API typecheck/lint/build/unit
tests, admin typecheck/lint/tests/build, formatting — all pass, plus `flutter pub get`,
`analyze` and `test`, and both generated-output guards are current. Nothing needed is
missing from the repository.

The secret was found at the step after that: copying the example and asking what happens
next.

---

## 38 — Deployment configuration: two ways it would have gone wrong quietly ✅

**A missing `API_URL` looked like a healthy API being down.** Both the proxy and the API
client fell back to `http://127.0.0.1:3000`. In a deployed environment that finds nothing,
so the admin would report "the administration API is not responding" and send whoever is on
call to investigate an API that is perfectly healthy — cause and symptom in different
places. It refuses to guess in production now and the error names the variable, the same
rule the API applies to itself.

**The admin's `.env.example` was never committed.** `apps/admin/.gitignore` carries `.env*`
— what Next's template ships — which swallowed the example along with the real ones. A
fresh clone had no configuration reference for the admin at all.

That is the second time this pattern class has bitten. CONTRIBUTING already records the
first: a `.gitignore` entry containing a slash is anchored to the repository root, so
`Config/Local.user.xcconfig` stopped matching when the file moved into `legacy/` and a
secret stopped being ignored. Same shape — a pattern that quietly starts or stops matching
and tells nobody.

**Also covered: the failure screens had no translation tests.** Twelve now assert the exact
strings for error, offline and empty in all three languages. Exact rather than "not empty",
because a fallback to English is still a non-empty string and would pass anything looser —
which matters, since this project has already shipped an English error message inside a
Hebrew screen.

One note on process. The first version of the `apiUrl` spec assigned to
`process.env.NODE_ENV`, which Next types as read-only. Every test passed, because vitest
does not typecheck — and `scripts/ci-locally.sh` failed on `admin: typecheck`. That is
precisely why the runner does more than run tests.

---

## 37 — Setting the importer to "false" switched it on ⚠️ read this one

`z.coerce.boolean()` applies JavaScript truthiness to the string, so `"false"` is `true`.
So is `"0"`, `"no"` and `"off"` — only the empty string is false. Two settings used it and
both fail in the dangerous direction:

- **`CONTENT_IMPORTER_ENABLED=false` enabled the importer.** The one
  `docs/EXISTING_WEBSITE_RELATIONSHIP.md` §6 says must never run, switched on by the value
  written to switch it off.
- **`S3_FORCE_PATH_STYLE=false` left path style on** — the setting real AWS S3 needs, as
  opposed to MinIO. The first deploy off the local stack would have produced broken URLs
  for every image, with the configuration insisting otherwise.

Found by accident, and only because production behaves differently: booting with
`NODE_ENV=production` and the _correct_ value failed with "The content importer must never
run in production", blaming the operator for setting it right. In every other environment
it would have failed silently and in the worse direction.

`envBoolean` reads true/false/1/0/yes/no/on/off and **rejects anything else** rather than
falling back to the default — a silent fallback is how a typo becomes a setting nobody
chose, and it is invisible precisely because the default looks safe.

**Swagger was verified in the same run**, not merely read: `/api/docs` returns 404 under
`NODE_ENV=production` while `/health/live` returns 200. The gate was correct; nobody had
ever watched it work.

---

## 36 — A long article was a 500, and the body had no maximum ⚠️ fixed

An editor pasting a long trilingual article got "An unexpected error occurred", lost the
draft, and left an unhandled-exception entry that reads like a server bug. Measured against
the running API first: 90KB accepted, 150KB a 500.

Three separate faults:

1. **The parser's limit was an accident.** Nothing set one, so Express's 100kb default
   applied. An article carries three bodies, and Arabic and Hebrew are two bytes a
   character in UTF-8 — a long piece in three languages passes 100kb easily.
2. **A body-parser rejection was a 500.** `PayloadTooLargeError` is not a Nest
   `HttpException`, so it fell through to the catch-all. Written against the error the
   parser actually throws, reproduced in isolation rather than taken from the docs.
3. **The article body had no maximum.** Title capped at 200, summary at 400, body
   unbounded — so the only limit was whatever the parser happened to allow.

Verified after: 150KB and 500KB return 400 naming `translations.0.body` and the limit,
2000KB returns 413 with a message saying what to do.

The filter has tests now — its first. One asserts an unexpected exception still leaks
nothing: no stack, no SQL, no internal address. That is the property the whole class exists
for and nothing was checking it.

---

## 35 — Behind a proxy, the whole crowd shared one rate-limit bucket ⚠️ read this one

Rate limiting keys on the client IP, and Express was never told a proxy exists — so
`req.ip` is the socket address, which behind a load balancer or TLS terminator is _the
proxy's_, identical for every request in the system.

Verified before changing anything: three completely distinct client addresses all received
429 once thirty combined requests had been made, one of them on its very first request. In
production that is the app failing for everybody at once, and match day — thousands of
supporters refreshing the same score — is exactly when it would happen.

`TRUST_PROXY_HOPS` is a hop **count**, not `true`. Trusting the header outright lets any
client set `X-Forwarded-For` to whatever it likes, evading the limit entirely and poisoning
every log line that records an address. Verified after: with the count at 1, one address
exhausts its own thirty and starts receiving 429 while two others carry on unaffected.

It defaults to 0, which is correct locally and wrong the moment a load balancer exists.
`.env.example` says so in as many words, because guessing high is the unsafe direction.

---

## 34 — Prettier had no configuration, so its check was noise ✅

`npm run format` has existed since the monorepo was set up. It reported 149 problems and
nothing ever ran it — and CONTRIBUTING has been telling contributors to run it before
pushing that whole time. A check everyone has learned to ignore is worse than no check,
because it trains people to ignore the next one too.

The cause was not a formatting problem. **There was no Prettier config**, so it measured
the code against defaults the code was never written to — 80 columns, where this codebase
is plainly written to about 95. The width was measured rather than picked: at 95 the
existing code differs in 54 source files, against 90 at the default and 69 at 110.

`.prettierignore` covers the three things that must not be touched: `legacy/` (frozen —
reformatting it would bury a real security change in an unreadable diff), generated output
(CI regenerates it and asserts `git diff --exit-code`, so rewriting it makes the generator
and the repository disagree), and build artefacts. Confirmed afterwards that both
generators still produce byte-identical output from the reformatted `tokens.json`.

Both the workflow and `scripts/ci-locally.sh` run the check now.

### Two things checked and left alone

- **`apps/ticket-scanner` is an honest placeholder** — a README saying Phase 4, no code, and
  deliberately absent from the `workspaces` list, so nothing tries to build it. Nothing to
  fix.
- **The matches screen's empty states are correct.** Everything empty shows a message;
  section headings only render when they have something under them, so there is never a bare
  "Fixtures" heading over nothing.

Also re-verified the whole mobile app against the running API after today's server-side
changes to the squad, standings and next-match shapes: the matches screen renders the next
match with its countdown, the fixtures, and the results.

---

## 33 — Tests for the session, and server actions checked ✅

The lockout fix had been verified by driving a browser, which found the bug and leaves
nothing to stop it returning. Eleven tests now cover the proxy's decision table, calling the
real `proxy` rather than an extracted copy of its logic. Each of the three behaviours was
confirmed to discriminate by breaking it: never refreshing fails three tests, not clearing
the cookie fails two, treating an unreachable API as a signed-out operator fails two.

**The admin had no test runner at all.** Its `test` script was
`echo "no admin tests yet" && exit 0` — success reported without checking anything — and no
CI job ran it regardless. It runs vitest now, wired into both the workflow and
`scripts/ci-locally.sh`.

**Server actions were checked and are fine.** They POST to the page URL, so the proxy
covers them: with a tab left open past expiry, clicking a button that runs an action
refreshed the token and the action succeeded. Verified rather than assumed.

One thing that cost a diagnostic cycle and is now in CONTRIBUTING: rebuilding the admin
while `next start` is serving leaves it handing out chunks from two builds, and the symptom
is an error that looks exactly like a real bug in whatever you touched last. Restart it.

---

## 32 — Every operator was locked out fifteen minutes after signing in ⚠️ read this one first

The access token lives fifteen minutes. The session cookie lives thirty days. Nothing
refreshed it.

So a quarter of an hour after signing in, every admin page entered an infinite redirect
loop and the operator was shown Chrome's _"redirected you too many times. Try deleting your
cookies"_ — with a perfectly good refresh token sitting in that very cookie, unused. On
match day that is the operator console going dark mid-game.

It survived this long because every check anyone ran, including all of mine, signed in
fresh and finished inside the window. Found by deliberately forging an expired token rather
than by waiting.

Three separate faults, all now fixed and each verified against the running stack:

1. **Nothing refreshed.** It happens in the proxy now, because a Server Component cannot
   set a cookie during render. Doing it in `apiFetch` would obtain a token with nowhere to
   keep it, so every request would rotate again — and the API revokes a token family when
   an already-rotated token is presented, so that is how an operator gets signed out of
   every device at once.
2. **The loop was reachable without expiry.** A token that is invalid but not expired — a
   revoked session, a tampered cookie — bounced the same way, because `requireUser`
   redirected to /login while leaving the cookie for the proxy to bounce on. Renders now
   sign out via a `/logout` route handler that clears the cookie first. Still reproducible
   after fixing (1), which is how it was found.
3. **An API outage was a blank 500.** It renders a page now, and the page says the operator
   is still signed in and nothing is lost — because the instinct otherwise is to sign in
   again on another device and make it worse.

### Where the error boundary has to live, which took three tries

`requireUser` runs in `(dashboard)/layout.tsx`, because a layout is the one place a check
cannot be forgotten. That puts its failure out of reach of every boundary:

| Attempt                 | Why it does not catch it                                                  |
| ----------------------- | ------------------------------------------------------------------------- |
| `(dashboard)/error.tsx` | A segment boundary covers its page and children, not its own layout.      |
| `app/error.tsx`         | A route group shares the segment level, so it is a sibling, not a parent. |
| `app/global-error.tsx`  | A client component. The failure is a server render; it never runs.        |

Each was tried against a real outage and each left a blank 500. The layout handles it
itself now — which also stops every page below making the same doomed request.

---

## 31 — The league table contradicted the results page ⚠️ fixed

Maccabi Haifa's row said unbeaten, with a win as its most recent form entry. The results
page one tap away showed them losing 1–2 to Sakhnin. Hapoel Haifa's form led with a loss
where the record shows a 0–0 draw.

The figures were hand-written and _internally_ consistent — played equalled wins plus draws
plus losses, points equalled 3W+D — which is exactly why nobody noticed. Consistency with
itself is not consistency with the matches.

The known results now come from the match rows; only the older part of the season, which
this database does not hold, is invented, and padding cannot contradict anything because
there is nothing visible for it to contradict. Same fix the timeline got: goals are
generated FROM the recorded score rather than typed beside it.

No discrimination check was needed — the test failed on the real data the first time it ran
and named both disagreements.

---

## 30 — The next-match card abandoned today's game at kick-off ⚠️ read this one

`nextMatch` filtered upcoming fixtures on `kickoffAt >= now`. So at 20:00:01 on match day —
with the operator not yet having pressed "Kick off" — the card silently switched to the
fixture six days later, and switched back whenever somebody in the ground remembered to
press it.

That gap is minutes long, it happens every single match day, and it lands at exactly the
moment every supporter opens the app. Reproduced against the running API before changing
anything: pushing the soonest kick-off two minutes into the past made the next match jump
six days forward.

Three hours of grace is a match plus a realistic delay. Beyond that, a fixture nobody ever
started is not "next" either — it is a data problem, and advertising it would hide that.

**A malformed identifier was a 500.** `GET /football/matches/not-a-uuid` returned "An
unexpected error occurred" and logged an unhandled exception, because Prisma raises P2023
when it cannot parse a UUID and nothing mapped it. Every bot probing a guessed path did the
same, burying real errors in the log that exists to surface them. Mapped centrally, so all
fourteen id-taking routes are covered rather than the one I happened to hit.

**The countdown ticked forever once it reached zero** — ninety minutes of wasted wake-ups
on the one day the screen stays open, and the widget's own note says a timer left running
is a battery drain nobody attributes to the app that caused it.

### One of my tests was asserting nothing, and I nearly shipped it

The first version of "stops ticking once it reaches zero" relied on the framework
complaining about a pending timer at teardown. It does not — `dispose()` cancels the timer
anyway — so the test passed with the fix removed. It counts clock reads now, since every
tick reads the clock exactly once, and with the fix removed it reports seven instead of two.

That is the third time tonight a test of mine passed for the wrong reason. The habit that
catches it is cheap: **delete the fix, watch the test fail, put the fix back.** It takes a
minute and it is the only thing that distinguishes a test from a comment.

---

## 29 — Stoppage time sorted by when it was typed ⚠️ fixed

The public timeline ordered by minute and then by `created_at`, ignoring `stoppage_minute`
entirely. So 45' and 45+2' were separated only by which the operator entered first — and on
match day they catch up, entering the 45+2 substitution and then remembering the 45' card.
A timeline that contradicts what happened is the fastest way to make a match page
untrustworthy.

Reproduced against the running API before fixing it, and confirmed correct afterwards.

`nulls: 'first'` is the part that is easy to get wrong: Postgres sorts NULLs last in
ascending order, so the obvious clause would have put 45' _after_ 45+2' — the same bug with
extra steps.

**And the operator console had no field for stoppage time at all.** The API accepted it, the
app rendered it as "45+2'", and the person who would enter it had nowhere to type it. Same
shape as the photo: each half working, nothing joining them. It is a separate input rather
than a parsed "45+2", because 45+2 is not minute 47 and a field that must be parsed under
match-day pressure is a field that gets typed wrong.

One cleanup mistake worth recording: I removed the probe event with a direct `DELETE`
rather than retracting it through the service, so the stored score still counted a goal the
timeline no longer had. The integration test that asserts a finished match's timeline
agrees with its scoreline caught it immediately. That test earned its place.

---

## 28 — The session refresh had no tests ✅

The most consequential client-side logic in the app was untested. The property that matters
is not "a 401 refreshes" — it is that **five simultaneous 401s cause exactly one refresh**.

The API rotates refresh tokens and revokes the whole family when an already-rotated one is
presented. A client that fires five refreshes presents four stale tokens, which is
indistinguishable from theft: the family is revoked and the supporter is signed out of
every device they own, having done nothing but open a screen that makes several requests at
once. The lock that prevents this is four lines and easy to lose in a refactor.

Confirmed the test discriminates rather than merely passing: removing the lock makes it
report five refreshes instead of one. A concurrency assertion that happens to pass is the
easiest kind of false assurance there is.

Also checked, and **correct as it stands, so nothing was changed**: a concurrent save on an
article shows "This article was changed by someone else while you were editing. Reload to
see their changes before saving yours", keeps everything the editor typed, and refuses the
second attempt the same way rather than silently overwriting. Verified with two genuine
clients racing, not a database poke. Recorded here so nobody spends time re-checking it.

---

## 27 — Went looking for more breaks like the photo one ✅

The photo defect had a particular shape: every piece worked, and two halves referred to
different columns. So I checked every field in the schema against every line of TypeScript
and Dart in the repository — 318 fields across 152 files — to find the ones nothing
touches.

**Nothing else of that kind turned up.** What the sweep did find, and what each one is:

| Field                                              | What it means                                                                                                                                                                       |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `user_profiles.photo_asset_id`, `avatar_url`       | No profile-photo feature exists at all. A gap, not a break — nothing promises one.                                                                                                  |
| `feature_flags.*` (8 fields), `idempotency_keys.*` | Whole models declared for Phase 3. Expected.                                                                                                                                        |
| `auth_identities.provider_user_id`, `firebase_uid` | Social sign-in is Phase 3. Expected.                                                                                                                                                |
| `consent_records.policy_version`                   | Nothing records consent — **and nothing asks for it either**, so there is no mismatch between what the app claims and what it stores. Checked the registration screen specifically. |
| `user_sessions.last_used_at`                       | Defaults to the creation time and is never updated. Harmless today because nothing displays it; it would be wrong the moment a "your sessions" screen exists.                       |
| `user_roles.granted_by`                            | Not recorded. The audit log covers who promoted whom, so the information is not lost.                                                                                               |
| `seasons.starts_on`, `ends_on`                     | Unused by fixtures or standings.                                                                                                                                                    |
| `players.photo_url`, `staff_members.photo_url`     | The legacy columns from entry 25, deliberately left.                                                                                                                                |

Worth saying plainly: this sweep would **not** have caught the photo bug. Both columns were
in use — just by different halves. Finding that needed following one photo from the file
picker to the phone, which is a different kind of checking and there is no substitute for it.

---

## 26.5 — Uploads that were started and never confirmed ✅

An upload is two client steps and one API verification: ticket, PUT, confirm. A client that
closes the tab between the second and third left a `pending` row forever and, if the PUT
landed, an object in the bucket that nothing references.

Not just untidy. **Bytes that were never confirmed were never verified** — the magic-number
check happens at confirmation — so an abandoned upload is an unvetted file of unknown type
sitting in the club's bucket indefinitely. The rejection path already deletes on exactly
that reasoning; this closes the case where nobody ever asked.

Storage is deleted before the row. The other order removes the only record that the object
exists, leaving an orphan nobody can later find. If the object delete fails, the row stays.

Verified against the running stack rather than only in tests: an asset timestamped thirty
minutes old was removed by a live poll 280 seconds later.

---

## 26 — Status filter on the content list ✅

With scheduling in place the list holds four kinds of thing at once, and the question an
editor arrives with — "what is waiting to go out?" — had no answer short of reading every
row. The filters are links rather than a client control, so each is a URL that can be
bookmarked or sent to a colleague, and filtering happens server-side because the list is
cursor paginated: filtering whichever page happened to load would hide articles that exist.

The empty state names the filter. "No articles yet" under an active filter is untrue, and
sends the reader looking for a bug instead of clicking "All".

One real fix underneath: `status` was cast (`as never`) straight into a Prisma enum filter,
so `?status=nonsense` returned a 500 with a Prisma error in it. It is a 400 naming the four
valid values now.

---

## 25 — Photos of players and staff, all the way through ⚠️ read this one

**A photo uploaded through the admin had never once reached a supporter.** The admin writes
`photo_asset_id`; the public squad and player endpoints read `photo_url`, a column nothing
has ever written to. So every upload went through magic-number verification, alt text, a
presigned PUT and a confirmation step — and then resolved to `null` on the way out. The
pipeline worked perfectly and produced nothing anyone could see. The mobile app compounded
it by not rendering a photo at all.

Both endpoints now resolve the asset the way articles resolve a cover image, and return
`photo: { url, altText }` rather than a bare string — a URL cannot carry alternative text,
so the old field could not have described the image even once it started working. Staff
join the same pipeline via a hand-written migration adding `photo_asset_id`, and the staff
editor gains the upload control.

**Three defects found by looking rather than by testing:**

1. The fallback avatar was filled with `surfaceRaised` — pure white in the light theme, the
   same colour as the card behind it. The initial floated with no container and read as a
   layout bug. A border would not have fixed it: `border` is a hairline divider tone,
   1.18:1 on the light surface.
2. The loading placeholder had the identical bug, so an arriving photo was a hole in the
   row.
3. My own test was passing for the wrong reason. "An undescribed photo is not announced"
   read the label off a node picked by hand and compared it to `''` — which passes whether
   or not the lookup is right. Asserting on the image _flag_ instead showed the widget was
   wrong: `Semantics(image: true)` sets that flag regardless of `excludeSemantics`, so an
   avatar with no alt text was still announced as "image" and nothing else.

Verified end to end in a browser: a PNG uploaded through the staff editor was sniffed as
`image/png`, attached to the head coach, and returned by `/football/staff?locale=ar` with
its Arabic alt text — and it renders on the simulator.

---

## 24 — The overview now answers what people open it with ✅

It showed a count of the permissions you hold, which nobody has ever needed on landing. It
answers three real questions now: what is going out and when, what is unfinished, and is
anything stuck.

Every number comes from data that exists — no placeholder charts, no invented metrics. That
was the original page's stated principle and it still holds: a fabricated number on a
dashboard is worse than an empty one, because somebody eventually believes it.

The one that earns its place is **"published, missing a translation"**. Nothing else in the
admin surfaces it, so a gap sits there until a supporter meets it as "not available in your
language". The app says that honestly, but the club would rather fill it in.

Verified including the failure path, not just the happy one: with an article thirty minutes
overdue the `/health/work` banner appears and reads correctly.

---

## 23 — The audit log is readable, and six nav links went nowhere ✅

Every administrative action has been recorded since the audit service landed, and there was
no way to read any of it without opening a SQL client. An audit trail nobody can look at
deters nobody and answers no question. There is a screen now, behind `audit.read` —
reading a trail that names people is itself a privileged act.

**The first screenshot of it was visibly out of order, and that found a real bug.** The
query ordered by id, on the reasoning that UUIDv7 sorts by time. It mostly does — 64 of the
71 rows locally are v7 — but `create-admin` wrote its seven with `randomUUID`, and a v4 id
sorts randomly. Ordering an audit log on a property every future writer has to remember to
preserve is the wrong dependency; it orders by `created_at` now, with id as a tiebreaker so
pages cannot overlap. `create-admin` uses `uuidv7` too.

Worth noting how this was caught: not by a test, but by looking at the page and reading the
timestamps down the column. The assertion I would have written — "returns rows" — would
have passed.

**Six navigation links pointed at 404s.** Tickets, Store, Community, Users and Feature
flags were all in the sidebar and none of them existed. A link to nothing does not read as
"not built yet", it reads as broken software, and whoever clicks it cannot tell which. They
are listed in a comment beside `NAV_ITEMS` with the permission each will need, and each
returns on the day its screen exists.

---

## 22 — A probe for work that fails by going quiet ✅

Two things in this API fail silently. A scheduled article that is never promoted, and an
email that is owed and never sent, raise no error anywhere — the only evidence is something
that should have happened and did not, which nobody notices until a supporter asks where
the announcement went.

`/health/work` counts both, five minutes past due against a 30-second poll. It is a third
endpoint on purpose: folding it into readiness would pull a perfectly capable instance out
of the load balancer and make the backlog worse, and folding it into liveness would restart
on the one symptom a restart cannot fix.

Verified by making it fail — an article thirty minutes overdue reports `behind`, and it
returns to `ok` by itself once the relay's next pass publishes it.

---

## 21 — Coaching staff reach the app, and are covered by tests ✅

`/football/staff` had existed since the squad module landed and the app never called it. So
staff could now be maintained in the admin and still nobody could see them, which makes
maintaining them pointless. They appear at the bottom of the Squad tab, showing the
translated job title rather than the role enum.

The row is flat, with no chevron and no ripple, because there is no staff detail screen to
open — a row that looks tappable and does nothing is a worse answer than one that plainly
is not. The staff fetch is also allowed to fail without failing the tab: someone who opened
Squad came for the players.

Five integration tests against real Postgres cover what an editor relies on without
thinking about it — chiefly that unticking "currently on the staff" actually removes
someone from the club page. A coach who has left and still appears is the club publishing
something untrue about a named person.

Captured the new mobile work in Arabic and Hebrew before calling it done. The featured
badge mirrors to the correct edge and the staff heading and titles right-align.

---

## 20 — Article preview, and a tighter limit on search ✅

**Preview.** An editor could write in three languages and publish without ever seeing the
result laid out — and scheduling made that worse, since an article can now go out at 07:00
with nobody awake to look at it first.

It is a reading column, not a phone mock-up, and it answers the two questions that only
become visible once words are on a page: is a translation missing, and does an Arabic or
Hebrew paragraph actually read right-to-left. It shows the **fallback a supporter would
get** rather than an empty column, labelled — an unlabelled fallback looks like a
translation that exists.

One bug caught by looking at the first screenshot of it: the preview took its text
direction from the language _requested_ rather than the one being _shown_, so an Arabic
fallback rendered inside an LTR column with the full stop at the front of every sentence.
A preview that invents defects is worse than no preview.

The body renders as text nodes, never as HTML. It is authored as plain text, and a preview
that interpreted markup would be a stored-XSS surface aimed precisely at the one browser
holding an editor's session.

**Search rate limit.** Search is the most expensive public endpoint and the only
unauthenticated one running trigram scans across two tables — the 0.45 similarity threshold
that makes typo tolerance work is also what stops a query being answered from an index
alone. Thirty a minute is far above a person (the client debounces at 300 ms) and brings a
script to the ceiling in about two seconds. Verified: requests 1–30 return 200, 31–35
return 429.

---

## 19 — Admin editors were erasing typed work ⚠️ read this one

Submitting any admin editor with a missing field showed the correct message and returned a
**completely blank form**. Slug, category, all three languages of title, summary and body:
gone, with the mistake still to correct.

React resets uncontrolled fields inside a `<form action={…}>` once the action returns, and
does not distinguish a rejected save from a successful one. All three editors used
`defaultValue`, so all three did it. Found while testing the new staff editor; the article
editor is where it hurts, because a body field holds a thousand words in three languages.

`useFormFields` holds the values in state so the reset renders them straight back.
Confirmed by driving a browser before and after: the player editor used to come back with
both fields empty and now comes back with the text still in them.

**Also fixed: the admin was hard to read in dark mode.** Most secondary text —
table headers, slugs, dates, the operator console's minute markers — measured about 1.9:1,
because it set a colour from the ink scale, and the ink scale deliberately does not flip
with the theme (the status badges depend on that). Text on a flipping surface now comes
from theme-aware variables. Third instance of this same mistake in the app, so the rule is
written in `globals.css` rather than just the instances being fixed.

---

## 18 — Nothing was linting the API, and tests were never type-checked ⚠️

Two more of the shape this night keeps producing: the check existed, reported nothing, and
was believed.

**`apps/api` had a `lint` script, the typescript-eslint packages, and no config file.**
Running it exits 2 with "ESLint couldn't find a configuration file". CI only ever ran the
admin's lint step, so nobody saw it. The largest and most security-sensitive codebase in
the repository was the one with no linter. There is a config now, on
`recommendedTypeChecked` plus `no-floating-promises` — an un-awaited promise in a handler
is how a write silently does not happen — and CI runs it.

**`tsc --noEmit` never looked at a test.** `tsconfig.json` excluded `**/*.spec.ts`, and
`prisma/` and `scripts/` were never in `include`. So the type-safety gate this project
leans on skipped every test file, every seed and the schema-verification script. Including
them surfaced four real errors that had been invisible. The build uses
`tsconfig.build.json` now, which excludes tests from _compilation_ without excluding them
from _checking_ — verified that `dist/` still has `main.js` and no `.spec.js`.

`prefer-nullish-coalescing` is deliberately limited to non-strings. This codebase coalesces
empty strings on purpose — `''` is not alt text — and `'' ?? fallback` keeps the empty
string, so enforcing `??` there would have introduced the bug rather than prevented it.

---

## 17 — Featured articles reach the app ✅

`isFeatured` was set in the admin, returned by the API, parsed by the Dart model, and
thrown away by the feed. An editor marking a piece as featured had no effect any supporter
could see.

The card is outlined in brand red **and** badged with a word, because a red border says
nothing to a supporter with a colour vision deficiency or a phone in direct sun. It is
deliberately not reordered: hoisting featured items client-side would break cursor
pagination, since the cursor is the id of the last row the _server_ returned.

Making the badge legible turned up a real gap — `ColorScheme.onPrimary` is white in both
themes, which is right on the light-mode red and about 3.1:1 on the lighter dark-mode one.
The tokens have always shipped a matched pair per theme; nothing exposed it. A test now
asserts the pair clears 4.5:1 in both, so the assertion rather than the palette is what
keeps white-on-red from coming back.

---

## 16 — Article scheduling, and the staff screen ✅

**Scheduling.** `ArticleStatus.scheduled` had been in the schema since the content model
landed and nothing used it, so an editor preparing a matchday piece had to be awake when it
should go out. An admin now picks a future time and a polling relay promotes it when due.

The ordering matters more than the relay does. The public query already gates on
`published_at <= now()` regardless of status, so a stopped promoter **delays** an article
rather than leaking it. A late announcement is a support ticket; an early one can be a
signing nobody had approved. Verified end to end: an article scheduled 35 seconds out was
absent from the feed, promoted by the live relay, and present 50 seconds later with its
original timestamp intact.

A past time is refused rather than published immediately — it is almost always a mistyped
year or an unexpected timezone, and publishing would hide the mistake.

**Staff screen.** Entry 15 said this was not worth building at that hour. It was, and it
now exists: list, create and edit, mirroring the player editor. No version field, because
the API deliberately does not lock staff optimistically — sending one would have implied a
guarantee that is not there.

---

## 15 — Admin staff management ✅

Coaching staff are now editable through the API alongside players. The role title is
translated separately from the role enum — "Head Coach" and "المدرب الرئيسي" are the same
role, and a supporter should read it in their own language rather than an English enum
value, so both are required per language.

**No optimistic locking here, unlike players.** That is a deliberate asymmetry rather than
an oversight: a staff list is edited rarely and by one person, so a version field would be
ceremony without a matching risk. Players change during a transfer window with several
people in the admin at once, which is where a silent overwrite actually costs something.

_Superseded by entry 16 — the admin screen exists now._

---

## 14 — RTL regression tests, and the followed-players list ✅

**Chose assertions over golden images, deliberately.** Flutter goldens are font- and
platform-sensitive: one generated here can fail on a CI runner for reasons unrelated to any
regression, and a check that goes red for the wrong reason teaches everyone to ignore it —
the exact failure the secret scanner already demonstrated tonight. The tests instead assert
the properties that actually broke, and hold on any machine:

- a signed goal difference keeps its sign leading in all three languages, and is laid out
  LTR — with a companion test showing that removing the Directionality wrapper reinstates
  the bug, so the wrapper is visibly load-bearing rather than decorative
- tabular figures keep a changing score the same width, which is the property that mandate
  exists for
- the scoreline geometry test from earlier covers the reversed-score bug

**Followed players list.** The follow API had no surface: a supporter could follow from a
player's page but had no way to see who they follow, or to stop. A setting you cannot
review is one people stop trusting. Unfollow is optimistic and rolls back on failure.

---

## 13 — Database-backed tests ✅

Seventeen integration tests that touch real Postgres, in their own suite and their own CI
step so the unit suite stays fast and dependency-free.

They exist because of a specific failure: a dropped column took search down for several
commits while forty unit tests stayed green, because not one of them touches the database.

**Demonstrated rather than assumed.** Dropping the column again reproduces it exactly: the
unit suite reports 40 passed, the integration suite fails five tests, and the schema
verifier names the missing objects. That is the gap these close.

They are deliberately shallow — they notice that something is _gone_, not whether ranking
is good. Alongside search they assert invariants that would otherwise only surface in front
of a supporter: no two active players sharing a squad number, every finished match carrying
both scores, a match timeline agreeing with its own scoreline, and the league table adding
up.

---

## 12 — Remaining screenshots reviewed, CHANGELOG written ✅

Went through the rest of the Arabic and Hebrew captures. The article, squad, player and
notification screens all render correctly — right-aligned, mirrored, no clipping, no
physical left/right leaking through.

One inconsistency found and fixed: the seeded Arabic player names used Eastern Arabic-Indic
numerals (١, ٢, ٣) while the design system requires Western numerals everywhere, including
Arabic UI, because scores and squad numbers must be instantly scannable
(DESIGN_SYSTEM.md §3.1). Seed data should not contradict the rule the UI is built to.

`CHANGELOG.md` now covers Phase 1 and 2. Note: the first attempt would have overwritten
294 lines of existing Phase 0/0.5 history — the tooling refused because the file had not
been read first. Worth remembering that "write the changelog" and "replace the changelog"
look identical until something stops you.

---

## 11 — Search was broken, and nothing noticed ⚠️ read this one too

Reviewing the Hebrew screenshots showed search returning an error. It had been broken for
several commits, and the cause is a process bug rather than a coding one.

**A later migration silently dropped every search column and index.** I generate migrations
with `prisma migrate diff --to-schema-datamodel`, which compares the live database against
schema.prisma. The full-text `search_vector` columns and their four indexes were added by
raw SQL, so Prisma could not see them — and the next unrelated migration (adding player
admin fields) treated them as drift and issued DROP for all six objects. I applied it
without reading the generated SQL.

Nothing caught it. Every API test is a pure unit test that never touches the database, so
"search returns 500 for every locale" was invisible until a screenshot in Hebrew happened
to show the error card.

Three fixes:

- The generated columns are declared in schema.prisma as `Unsupported("tsvector")`, so the
  diff leaves them alone. The GIN indexes are declared too.
- `scripts/verify-schema.ts` asserts every object Prisma cannot express still exists —
  including a live query, because a column can exist and still not work — and CI runs it
  after `migrate deploy`. Next time the build fails instead of the feature.
- The trigram indexes still cannot be expressed in schema.prisma at all, which is exactly
  why the verifier checks them by name.

**Second bug from the same screenshot:** the error card read "An unexpected error occurred"
in English inside a Hebrew screen. API messages are English by design — they are for logs
and developers — so the client now translates by error _code_, which is the contract. The
server's own text is kept only for validation errors, where it carries specific detail no
generic string could replace.

---

## 10 — Arabic and Hebrew RTL sweep ✅ ← read this one

Captured all ten screens in Arabic and again in Hebrew. **Found the worst bug of the
night.**

### The scoreline was reversed in Arabic

The match Sakhnin 2–1 Tel Aviv rendered to an Arabic reader as **Sakhnin 1–2** — the app
reporting a defeat in a match the club won.

Cause: the teams sat in a Row, which mirrors correctly under RTL so the home side moves to
the right edge. The score was a single interpolated string, `"$home - $away"`, and a string
does not mirror with the Row around it — the digits stayed where they were while the names
swapped sides. Every scoreline in the app had it: the next-match card, the results list and
the match-detail header.

Fixed by making the scores siblings of the team names in the same Row, so they mirror
together. Verified by geometry rather than by eye, because "2 - 1" and "1 - 2" are the same
glyphs and only their positions differ — `test/rtl_scoreline_test.dart` asserts the home
score is nearer the home team than the away score is, in both directions, and includes a
companion test demonstrating that the single-string form fails that.

### The goal difference lost its sign

`+10` rendered as `10+` and `-15` as `15-`: the bidi algorithm moves a leading sign to the
far end of a run inside RTL text, which reads as a different number. Fixed by forcing LTR
on that cell — a signed number is a left-to-right construct even inside Arabic.

### Two things learned about the tooling

- `tester.pageBack()` finds the back button **by its English tooltip**, so it fails in an
  Arabic build. A test helper that only works in English is the wrong tool for verifying
  other languages; the sweep pops via the navigator instead.
- A patch script reported "fixed" for a replacement that silently did not match, because
  the file had been reformatted since. The scoreline fix appeared to be applied and was
  not. Replacements now assert they changed something and fail loudly otherwise.

---

## 9 — Favourite players ✅

Follow/unfollow a player, so the "My players" notification toggle finally means something
concrete: when a followed player scores, his followers are who gets told — and only those
with that category switched on. The query filters on the preference itself rather than
leaving the caller to remember.

**Both follow and unfollow are idempotent.** A double-tap on a slow connection is the normal
case, not a mistake, and reporting it as a conflict would make the button feel broken. The
composite primary key makes duplicates impossible by construction rather than by check.

The button is optimistic — a follow that waits for a round trip feels broken — and rolls
back on failure, because leaving it where the supporter tapped while the server disagrees
would have them believing they follow someone they do not.

Follow state is only fetched when signed in. A signed-out supporter can read every player
page; asking the server about a follow they cannot have would fail for no reason.

---

## 8 — Admin squad management ✅

Staff can add and edit players without SQL. Mirrors the article editor deliberately — same
trilingual tabs, same optimistic locking, same image upload — because a second editing
pattern in the same admin is a second set of habits to learn.

**Squad numbers are unique among active players.** Two number 9s is not cosmetic: the
shirt number is how supporters identify a player, and a duplicate makes the squad list and
every match lineup ambiguous. The conflict message names who already wears it.

Player photos reuse the media pipeline, so they are magic-number verified and alt-texted
like any other image rather than being a URL somebody pasted.

Verified: create, duplicate-number refusal, optimistic-lock refusal on a stale save, and
the new player appearing in the public squad endpoint.

---

## 7 — Search ✅ (last backlog item)

Full-text search over articles and players, behind a `SearchProvider` interface so a real
engine can replace Postgres without touching call sites (ARCHITECTURE.md §13.1).

**Postgres ships a stemmer for Arabic and English but none for Hebrew.** Hebrew falls back
to exact-token matching plus trigram similarity. That is a real limitation, documented in
the migration rather than discovered later — and it is the concrete reason the interface
exists.

**Partial words needed `word_similarity`, not `similarity`.** Plain similarity compares
whole strings, so "stadi" scored badly against "Improvements at Doha Stadium" purely
because the title is long, and partial search found nothing. `word_similarity` matches the
best word inside the string, which is what someone typing halfway through a word means.

**The typo threshold was measured, not guessed.** Postgres defaults to 0.6, which rejects
ordinary single-letter typos: "stadum" scores 0.571 and "saknin" 0.500, while nonsense
scores 0.000. Set to 0.45 — an enormous margin above noise — and applied with `SET LOCAL`
so it stays scoped to search.

Search covers every language, not just the requested one, and says which language each hit
came from. A hit in the reader's own language outranks the same relevance in another, so a
fallback never displaces something they can actually read. Results are deduplicated by
slug, because one article matching in three languages is one article.

Client-side: 300ms debounce, and a stale response is discarded if the query has moved on.

---

## 6 — Notification preferences and device registration ✅

Per-category toggles, quiet hours, and device lifecycle. Seven properties verified against
the running API.

**Marketing is a separate opt-in, off by default.** Bundling it with service messages is
how a supporter ends up unable to turn off advertising without also losing their ticket
confirmations — the screen says so explicitly.

**Quiet hours are all-or-nothing.** One end without the other describes no window, and
silently keeping the old other end produces a window nobody chose.

**Signing out detaches the device token before revoking the session.** On a shared phone,
leaving it attached sends the next person's notifications — including ticket and order
alerts — to the account that just signed out. Verified end to end on the simulator.

The device identifier is generated once and kept in the keychain, surviving sign-out: it
identifies the installation, not the person. Regenerating it would leave a trail of orphan
rows that notifications are still addressed to. It is deliberately not a hardware
identifier — those are restricted, change across reinstalls anyway, and would allow
correlating one device across accounts, which is more than delivery needs.

The FCM token itself is never returned by the API; the client only learns whether
notifications are currently reachable.

**Not yet wired:** Firebase Messaging. Devices register without a token, so rows exist and
carry timezone for quiet-hours scheduling, but nothing can actually be delivered yet.
Sending a placeholder token would create rows that look reachable and are not.

---

## 5.5 — Route-coverage guard was checking 20 of 37 routes ⚠️ fixed

Worth reading. The test that exists to guarantee no endpoint is reachable without a
declared permission was silently skipping nearly half the API: its parser discarded pending
decorators when it met a multi-line `@ApiOperation({...})`, so every documented route was
dropped. The "we found more than five handlers" guard was far too weak to notice.

Now counted two independent ways and asserted equal. No route turned out to be genuinely
unguarded — the defect was in the assurance, not the authorisation, which is the more
dangerous of the two to leave standing.

---

## 5 — Match-operator tooling ✅

Admin console for match day: kick off / half time / full time, event entry, and retraction.

**The score is derived from goal events and cannot be typed.** There is no score field
anywhere in the API or the UI. This is what makes a timeline that disagrees with its own
scoreline structurally impossible rather than merely discouraged — and it matters because
the match-detail seed produced exactly that mismatch the first time it was written by hand.

**An own goal is credited to the opposition.** Recording it against the scorer's own team
is the classic way a scoreline ends up wrong on both sides at once. Verified: home own goal
at 40' moved the away score to 2, not the home score.

**Retraction is a soft delete with a required reason.** Match-day corrections happen under
pressure and are often themselves mistaken, so the retracted row stays — the operator sees
it struck through with the reason, the public timeline hides it, and the score recomputes.
Verified: retracting a goal took the score back down and the public feed never showed it.

A scoring event without a team is refused, because it could not be credited and would be
silently dropped by the recompute.

---

## 4b — Admin image upload UI ✅

Editors can now attach cover images through the editor. Closes the gap noted below.

**Alt text comes before the file picker, and the picker refuses to act without it.** Asking
afterwards is exactly how alt text ends up blank or reading "image".

**Saving is blocked while an upload is in flight.** Otherwise the article saves with the
previous image — or none — while the editor believes the new one attached. That is the
Phase 0 legacy defect (`docs/CURRENT_STATE_AUDIT.md`: save proceeds after media failure)
reappearing in a new place, so the button is disabled rather than trusting timing.

The API refuses to attach an asset that is not `ready`: a pending asset has not been
verified and a rejected one has already been deleted from storage, so either would put a
broken or unvetted image on the front of an article.

Upload runs in three visible steps — ticket, PUT, confirm — because each fails differently,
and only the third decides whether the image is usable. Storage accepting the bytes means
only that it accepted bytes.

---

## 4 — Media upload ✅ (API + mobile rendering)

Presigned uploads to MinIO. Bytes go straight from the browser to storage rather than
through the API — proxying them would tie up a Node process for the length of every
transfer, on an API that also serves match day.

Security decisions, each verified by trying to defeat it:

- **The object key is generated server-side.** A client-supplied key is a directory
  traversal and an overwrite primitive at once.
- **Files are identified by magic number on confirmation, not by what the client
  declared.** A script renamed to `.png` uploads fine — storage cannot tell — and is
  rejected at confirmation and deleted. Verified with an actual `<script>` payload.
- **Size is read back from storage**, not trusted from the request.
- **SVG is deliberately absent from the allowlist**: it is a script-execution vector
  dressed as an image.
- **Signed GET URLs**, so the bucket is never public.

**Bug caught while testing:** missing alternative text initially _rejected and deleted_ the
upload. That is hostile — it is a correctable mistake, and making it cost a re-upload
teaches people to type "image" into the field, which defeats requiring it at all. Now the
asset stays pending and the editor can simply confirm again.

Articles reference a media asset rather than storing a URL: a stored URL goes stale when
storage moves and cannot carry alt text. Alt text travels with the image everywhere.

**Still to do:** the admin editor has no upload control yet, so images can currently only
be attached through the API. Next item.

---

## 3 — Match detail ✅

API `/football/matches/:id`; mobile screen with Timeline / Lineups / Stats tabs, reached by
tapping any fixture or result. Tabs rather than one scroll: on match day a supporter is
looking for one specific thing, and scrolling past two full squads to find it is worse than
a tap. Tabs with no data are omitted, so an empty "Stats" never reads as a failure.

Events are append-mostly. A correction marks the old event deleted and adds a replacement
rather than editing in place — a supporter who saw a goal awarded and then silently
unawarded cannot tell whether they misread it or the app lied.

**Two real problems caught, both by looking rather than by testing:**

1. The first seed attached three goals to a 0-0 draw. A timeline that contradicts its own
   scoreline is the fastest way to make a match page untrustworthy. Goals are now generated
   FROM the recorded score, so they cannot disagree whichever match is picked. Possession is
   written as a complementary pair so it always sums to exactly 100.
2. The yellow card rendered brown, because it reused the semantic `warning` token —
   `#8A5A00`, darkened for text contrast. A card is a physical object with a literal
   colour, not a warning state. Added dedicated `color.card.*` tokens with an outline, so
   the fill can be the real colour and still stay visible on any surface. A token invariant
   now asserts card yellow is not the warning amber.

Also: seeding only one match left the others showing "no events recorded", which is
indistinguishable from a broken screen. Every finished match is now covered.

---

## 2 — League table ✅

API `/football/standings`; mobile screen reached from Matches. The legacy app had standings
and the audit listed it among the six behaviours worth preserving.

Stored as a projection rather than computed from results per request: the league applies
deductions and tie-break rules we do not model, and the table is opened constantly on match
day. Goal difference is derived on read, so it can never disagree with the two columns
beside it — a table that does not add up is the first thing a supporter notices.

A database check constraint enforces `played = won + drawn + lost`.

The form guide carries the letter as well as the colour, so W/D/L is readable to a
colour-blind supporter. The club's own row is tinted and bolded. The table scrolls
horizontally rather than compressing nine columns into 360dp, which would make all of them
unreadable.

---

## 1 — Squad and players ✅

API `/football/squad`, `/football/players/:slug`, `/football/staff`; mobile Squad tab with
player detail. Grouped goalkeepers-first; empty positions omitted rather than shown as bare
headings, which read as a loading failure.

Season aggregates (appearances, goals, assists) are denormalised on the player row. The
squad list shows them for every player, and recomputing from match events per request would
make the most-viewed screen the most expensive one.

Age is derived on the client, never stored — an age column is wrong the day after it is
written and nobody notices.

Seeded 11 players, one deliberately Arabic-only so the locale fallback is exercised on this
screen too.

**Two things caught while building:**

- A screenshot appeared to show two nav tabs selected at once. It was the tap ripple caught
  mid-animation, not a bug — confirmed against the next screenshot. Worth recording because
  the instinct was to "fix" something that was already correct.
- The squad seed set `dateOfBirth` only in the upsert's `create` branch, so re-running it
  against existing rows silently skipped the new column. Both branches now share one field
  set, which is the only way they cannot drift.

---

## Session start — services verified

- Docker stack healthy: postgres, redis, minio, mailpit
- API responding on :3000
- Disk 16 GB free
- Branch `phase-0/discovery-and-containment`, PR #38, all checks green at start

Backlog for the night, in value order:

1. Squad / players — API, admin, mobile
2. League standings table
3. Match detail — lineups, events, stats
4. Media upload for articles (MinIO, signed URLs)
5. Admin match-operator tooling
6. Notification preferences + device registration
7. Search

---
