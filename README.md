# Sakhnin FC Platform

The official mobile platform for **Bnei Sakhnin Football Club** — mobile apps, backend API,
administration dashboard, and stadium ticket scanner.

> **Status: Phase 1 (Foundation), in progress.**
> The directory skeleton exists; most applications are not yet implemented. See
> [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md) for what is built, what is next,
> and what is blocked.

---

## Repository layout

```
apps/
  mobile/          Flutter — iOS + Android supporter app            (Phase 1)
  api/             NestJS — backend API and workers                 (Phase 1)
  admin/           Next.js — staff administration dashboard         (Phase 1)
  ticket-scanner/  Flutter — stadium entry scanner, staff only      (Phase 4)

packages/
  api-contracts/   OpenAPI spec and generated clients
  shared-types/    Types shared across TypeScript apps
  shared-config/   Shared lint / tsconfig / env schema
  design-tokens/   Single source of truth for colour, type, spacing
                   → generates Dart, CSS, and TypeScript outputs

infrastructure/
  docker/          Local development stack
  nginx/           Reverse proxy and TLS
  terraform/       Infrastructure as code
  monitoring/      Dashboards and alerts

firebase/          Firestore rules + tests for the legacy app
legacy/
  ios-swiftui/     The previous SwiftUI iOS app — FROZEN, see below
docs/              Architecture, audits, plans, runbooks
scripts/           Developer and operational tooling
```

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

Prerequisites: Docker, Node 20+, Flutter (stable), Xcode (iOS), Android Studio (Android).

```bash
# Firestore rules tests (the only test suite that runs today)
cd firebase && npm install && npm test
```

The full local stack (`docker compose up`) arrives with the Phase 1 backend foundation.

## Documentation

Start with the audit, then the architecture, then the plan.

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
