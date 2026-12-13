# Sakhnin FC Platform

The official mobile platform for **Bnei Sakhnin Football Club** — mobile apps, backend API,
administration dashboard, and stadium ticket scanner.

> **Moved 2026-12-13.** This used to be the TarekZSh/Bnei-Sakhnin-App repository. It now lives
> in the `mobile-app/` folder of BaderShalata/Bnei-Sakhnin-FC, next to the club website, with
> its full history. Run every command in this README from `mobile-app/`. CI is
> `.github/workflows/ci.yml` and `security.yml` at the repository root.

> **Status, corrected 2026-08-04: every phase is built; none of the gated ones has passed
> its gate.** The 2026-07-29 version of this note said ticketing, commerce and community
> were not started, which stopped being true within the day. The API, Flutter supporter
> app, Next.js admin and the stadium scanner all run against a real database — content,
> football, ticketing with offline scanning, the shop (pickup only), community (flag off),
> memberships and season tickets, password reset, refunds, and a gate override. What
> "built" does **not** mean is launchable: the payment provider is still a mock, the gates
> in `docs/IMPLEMENTATION_PLAN.md` §"What Built means" are about people and process
> (a simulated match day, an accountant, a moderator rota), and push notifications are
> blocked on Firebase credentials.
>
> `CHANGELOG.md` is the current record. `docs/OVERNIGHT_LOG.md` § Needs you lists what only
> the club can do.

---

## Repository layout

Five of these hold a README and nothing else, and they are marked as such — a directory
that exists reads as a thing that exists.

```
apps/
  mobile/          Flutter — iOS + Android supporter app            built
  api/             NestJS — backend API and workers                 built
  admin/           Next.js — staff administration dashboard         built
  ticket-scanner/  Flutter — stadium entry scanner, staff only      built

packages/
  design-tokens/   Single source of truth for colour, type, spacing built
                   → generates Dart, CSS, and TypeScript outputs
  api-contracts/   OpenAPI spec and generated TS types              built — responses untyped
  shared-types/    Types shared across TypeScript apps              empty
  shared-config/   Shared lint / tsconfig / env schema              empty

infrastructure/
  docker/          Local development stack                          built
  nginx/           Reverse proxy and TLS                            empty
  terraform/       Infrastructure as code                           empty
  monitoring/      Dashboards and alerts                            empty

firebase/          Firestore rules + tests for the legacy app
legacy/
  ios-swiftui/     The previous SwiftUI iOS app — FROZEN, see below
docs/              Architecture, audits, plans, runbooks
scripts/           Developer and operational tooling
```

The empty packages are not idle bookkeeping. Nothing is shared between the API and the admin
today — the admin declares its own view of every API response, so a field renamed in the API
is caught by neither compiler until someone opens the page. Each of those READMEs says what
belongs there and what its absence currently costs.

## The `legacy/` directory

`legacy/ios-swiftui/` is the club's previous native iOS app. It is **frozen** and retained as a
product reference and fallback until the Flutter app reaches parity, at which point it is
deleted (ADR-001).

**Do not build new features there.** Security fixes only. It still builds:

```bash
cd legacy/ios-swiftui/BneiSakhninApp
open BneiSakhninApp.xcodeproj
```

It needs a git-ignored `legacy/ios-swiftui/Config/Local.user.xcconfig` — copy
`Local.user.xcconfig.sample` next to it and fill in your `DEVELOPMENT_TEAM` and
`FOOTBALL_API_KEY`. **Never commit that file.**

## Getting started

Prerequisites: Docker, Node 22 (`.nvmrc`; `engines` enforces `>=22 <23`), Flutter (stable),
Xcode (iOS), Android Studio (Android).

This said the Firestore rules were "the only test suite that runs today" and that the local
stack "arrives with the Phase 1 backend foundation". Both arrived; here is the real thing.

```bash
npm install                                       # workspaces, from the root
docker compose -f infrastructure/docker/docker-compose.yml up -d

cp apps/api/.env.example apps/api/.env            # then set JWT_SECRET — it will not boot without one
npm run prisma:deploy -w @sakhnin/api
npm run db:verify -w @sakhnin/api                 # asserts the objects Prisma cannot see
npm run db:seed -w @sakhnin/api                   # roles and permissions; creates no users

npm run dev -w @sakhnin/api                       # API on :3000
npm run dev -w @sakhnin/admin                     # admin on :3001
cd apps/mobile && flutter run --dart-define=API_URL=http://127.0.0.1:3000
```

`db:seed` deliberately creates no accounts. Make one with `create-admin` — see
[`apps/api/README.md`](apps/api/README.md).

To run everything the CI workflow runs, in one go:

```bash
./scripts/ci-locally.sh
```

That script exists because **GitHub Actions is currently refusing every job over a billing
setting** — see `docs/OVERNIGHT_LOG.md` § Needs you 0. Until that is resolved, "CI is green"
is not a statement anyone can make about this repository.

## Documentation

**Start with [CHANGELOG.md](CHANGELOG.md) and [OVERNIGHT_LOG.md](docs/OVERNIGHT_LOG.md)** —
they describe what is there now. The documents below were written before it was built, and
each says at its head where it has since diverged.

| Document                                                                  | What it covers                                            |
| ------------------------------------------------------------------------- | --------------------------------------------------------- |
| [CURRENT_STATE_AUDIT.md](docs/CURRENT_STATE_AUDIT.md)                     | What existed before this project, and its problems        |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md)                                   | Target architecture and every significant decision (ADRs) |
| [IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md)                     | Phases, gates, risks, open decisions                      |
| [DATABASE_ERD.md](docs/DATABASE_ERD.md)                                   | Schema and the constraints that enforce correctness       |
| [DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md)                                 | Brand, tokens, typography, RTL rules                      |
| [SECURITY_THREAT_MODEL.md](docs/SECURITY_THREAT_MODEL.md)                 | STRIDE model and accepted residual risks                  |
| [STORAGE_ASSESSMENT.md](docs/STORAGE_ASSESSMENT.md)                       | Why Cloud Storage stays disabled                          |
| [EXISTING_WEBSITE_RELATIONSHIP.md](docs/EXISTING_WEBSITE_RELATIONSHIP.md) | Boundary with the club website                            |
| [CHANGELOG.md](CHANGELOG.md)                                              | What changed, when, and why                               |
| [OVERNIGHT_LOG.md](docs/OVERNIGHT_LOG.md)                                 | The autonomous build sessions — **read § Needs you**      |

## Non-negotiables

These are not style preferences. Each exists because its absence has already caused a defect, or
would cause one that is expensive to reverse.

1. **No secrets in source.** Environment variables and secret managers only. CI enforces this.
2. **Authorisation is enforced by the backend.** Hiding a UI control is not a security measure.
3. **Money is integer minor units (agorot).** Never floating point.
4. **Prices, discounts, and totals are computed server-side.** The client sends IDs, never amounts.
5. **Payment truth comes from the signed webhook**, never a client redirect.
6. **Arabic is the primary language.** RTL is a layout requirement, not text alignment.
7. **Every feature ships loading, empty, error, offline, and retry states.**
8. **Administrative and financial actions are audit-logged.**

See [CONTRIBUTING.md](CONTRIBUTING.md) before your first commit.

## Licence

Proprietary. © Bnei Sakhnin Football Club.
