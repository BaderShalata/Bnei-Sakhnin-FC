# apps/api — NestJS backend

**Built.** Phases 1 and 2 are running; ticketing, commerce and community are not started.

Modular monolith: one deployable, strict internal modules with published interfaces.
NestJS + TypeScript strict + Prisma + PostgreSQL + Redis. See `docs/ARCHITECTURE.md` §3 for
the module map and why this is not microservices.

BullMQ is in the architecture and **not in use yet** — the transactional outbox relay, the
scheduled-article publisher and the abandoned-upload sweeper are in-process polling loops.

## Running it

```bash
docker compose -f ../../infrastructure/docker/docker-compose.yml up -d
cp .env.example .env          # then fill in JWT_SECRET
npm run prisma:deploy -w @sakhnin/api
npm run db:verify -w @sakhnin/api      # asserts the objects Prisma cannot see
npm run db:seed -w @sakhnin/api        # roles and permissions; creates no users
npm run dev -w @sakhnin/api
```

`db:seed` deliberately creates no accounts. Make one:

```bash
ADMIN_PASSWORD="$(openssl rand -base64 24)" \
  npm run create-admin -w @sakhnin/api -- --email you@club.test --role super_admin
```

API docs are at `/api/docs` in every environment except production, where they are not
served — the schema is a map of the attack surface.

## Social sign-in (Google and Apple)

`POST /api/v1/auth/social` exchanges a **Firebase ID token** — `getIdToken()` on the user the
app has just signed in with Google or Apple — for exactly what `POST /auth/login` returns. It
happens once; from then on the app refreshes against this API like any other session. Firebase
Auth is the upstream identity provider and nothing more (`docs/ARCHITECTURE.md` §8.1, ADR-005),
kept so the legacy app's users arrive with their sign-ins intact.

```json
{ "idToken": "<Firebase ID token>", "locale": "ar" }
```

`locale` is optional and only used when the sign-in creates the account. The rate limit is
login's: 10 a minute per IP.

**It is off until configured.** With `FIREBASE_PROJECT_ID` unset the endpoint answers
`503 SOCIAL_SIGN_IN_UNAVAILABLE` and email sign-in carries on. To switch it on:

1. In the Firebase console, open the project the legacy app's users already live in — a new
   project would orphan every one of them. Under **Authentication → Sign-in method**, enable
   **Google** and **Apple**. Apple also needs the club's Services ID, Apple team ID, key ID and
   private key from its Apple developer account: Android has no native Sign in with Apple and
   goes through that web flow.
2. Set `FIREBASE_PROJECT_ID` to the project ID from **Project settings → General** (something
   like `sakhnin-fc`, not the project number) and restart the API.

The API needs nothing else — no service account, no Firebase SDK. Tokens are checked against
Google's published signing certificates, fetched over HTTPS from `www.googleapis.com` and
cached for the `max-age` Google sends with them. If they cannot be fetched, the endpoint
answers `503 SERVICE_UNAVAILABLE` rather than calling a good token bad. The apps' half of the
setup (Android signing fingerprints, the iOS URL scheme, the Sign in with Apple capability)
belongs with the mobile app.

| Code                         | Status | When                                                                     |
| ---------------------------- | ------ | ------------------------------------------------------------------------ |
| `SOCIAL_SIGN_IN_UNAVAILABLE` | 503    | No `FIREBASE_PROJECT_ID`                                                 |
| `INVALID_SOCIAL_TOKEN`       | 401    | A bad signature, another project's token, expired, or not Google / Apple |
| `SOCIAL_EMAIL_REQUIRED`      | 422    | A new account would have neither a verified email nor a phone number     |
| `AUTHENTICATION_REQUIRED`    | 401    | A suspended or deleted account — the code login gives                    |

**Which account a token signs in to**, in order: the account already linked to that Google or
Apple identity; an account linked to the same Firebase uid (the legacy bridge), which then has
the identity recorded; an account with the token's email address, **only if the provider
verified it**; otherwise a new supporter account. Apple private-relay addresses are verified
addresses like any other.

If the third step finds an account whose address was never verified, the provider's
verification counts as the proof — and the account's password is cleared and every session
revoked, because whoever set them never proved they own the address. That is what stops
somebody registering a supporter's address first and waiting for them to arrive (pre-account
takeover). A supporter who wants a password back uses the reset flow, which only reaches their
inbox.

## Before touching ticketing

The three areas carrying real correctness risk — seat concurrency, payment integrity,
ticket authenticity — are designed in `docs/ARCHITECTURE.md` §7. Read that first.
