# Contributing

## Branches

`main` is the default branch and is protected. Work on short-lived branches and integrate often
— the Phase 0 audit found branches sitting 30–39 commits behind `main`, which is how merges
become archaeology.

```
feat/<short-description>     new capability
fix/<short-description>      defect fix
chore/<short-description>    tooling, dependencies, housekeeping
docs/<short-description>     documentation only
security/<short-description> security remediation
```

## Commits

Conventional Commits, with a body that explains **why**, not what — the diff already says what.

```
security: move API-Sports key out of source into build configuration

The key was hardcoded in four source files and present in git history across
three commits. In two of them it was a default parameter value, so it was
embedded in the API surface itself.
...
```

If a commit fixes something the audit recorded, cite the section (`docs/CURRENT_STATE_AUDIT.md
§9.1`). That link is what makes the reasoning findable in a year.

## Dependencies

**Commit `package-lock.json` in the same commit as any `package.json` change.** `npm install`
rewrites the lock file on demand so a local build never notices it is stale; `npm ci`
refuses, which is the entire reason CI uses it. This has broken CI twice.

To check before pushing, rather than finding out from a red build:

```bash
npm install                 # reconcile the lock file
git add package-lock.json   # in the same commit as the package.json change
```

## Before you push

```bash
# whichever apply to what you touched
npm run format && npm run lint && npm run typecheck && npm test   # TS
npm run test:integration -w @sakhnin/api                          # needs the local stack
dart format . && flutter analyze && flutter test                  # Flutter
cd firebase && npm test                                           # Firestore rules
```

**Read the whole output, or check the exit code — not one grepped line.** `Tests 40 passed`
sitting directly beneath `Test Files 2 failed` is a passing count from a failing run, and
filtering for the line you expect is how a broken suite gets reported as green. This has
already happened here.

Or run the lot the way a runner would:

```bash
./scripts/ci-locally.sh
```

**Restart `next start` after a rebuild.** Rebuilding the admin while it is serving leaves
it handing out chunks from two different builds, and the symptom is an error that looks
like a real bug in whatever you touched last. It cost a diagnostic cycle here: a page threw
"the API could not be reached" while the API was demonstrably healthy.

That executes every check in `.github/workflows/ci.yml` — design tokens, API, admin,
mobile, and the Firestore rules against the emulator — and exits non-zero naming whatever
failed. Catching a failure in ninety seconds locally beats catching it in eight minutes on
a runner.

CI runs formatting, lint, type-check, tests, secret scanning, and a dependency audit that
fails on a **high or critical** vulnerability in a shipped dependency. The gate sat at
`critical` only while eight highs needed major upgrades (NestJS 10 → 11, Next) — a gate
that is red from the day it is added gets ignored. Those upgrades landed 2026-08-04 and
the production audit is clean, so the stricter level now means something: it passes today
and fails the day a high regresses. Dev-tree findings stay excluded — build tooling never
reaches a supporter.

CI will catch you; catching yourself is faster.

## Secrets — read this once, properly

**Never commit a secret. Not temporarily, not in a branch you intend to rebase.** Anything
pushed must be treated as compromised and rotated, because history is public to anyone with
repository access.

Secrets belong in:

- a git-ignored `Local.user.xcconfig` (legacy iOS app)
- `.env` files, git-ignored, with a committed `.env.example` carrying names and shapes but
  never values
- a secret manager, in deployed environments

**A subtlety that has already bitten this repository:** a `.gitignore` pattern containing a
slash is _anchored to the repository root_. `Config/Local.user.xcconfig` matches only at the
root — when that file moved into `legacy/`, it silently stopped being ignored. Prefer
unanchored patterns (`Local.user.xcconfig`) or `**/`-prefixed ones for files that might move.

Equally: **a guard that asserts about a hardcoded path goes green when the file moves.** If you
write a check, make it discover its subject rather than assume where it lives.

## Definition of done

A change is not done until all of the following hold. This is the same list in
`docs/IMPLEMENTATION_PLAN.md` §13 and it is not aspirational.

- [ ] UI works, backend works, data persists correctly
- [ ] Permissions enforced **server-side**, not just hidden in the UI
- [ ] Arabic, Hebrew, and English supported where relevant; RTL and LTR both tested
- [ ] Loading, empty, error, and offline states exist
- [ ] Tests exist and pass
- [ ] Documentation updated
- [ ] Analytics events added where appropriate
- [ ] Audit logging for administrative or financial actions
- [ ] No secrets, no lint errors, no type errors
- [ ] Failure handling exists; rollback or recovery exists where required
- [ ] `CHANGELOG.md` updated
- [ ] Works in staging
- [ ] Meets accessibility expectations

## Code review

Reviewers should ask, in roughly this order:

1. Can a client forge, tamper with, or bypass this?
2. What happens when the network fails halfway through?
3. Does this work in Arabic, right-to-left, at 200% text size?
4. Is the failure path visible to the user, or does it fail silently?
5. Would a colleague understand _why_ this is written this way in six months?

Question 4 deserves emphasis. The single most common defect class found in the Phase 0 audit was
**silent failure** — `print()` to a console nobody reads, a `nil` coalesced to `""`, a document
saved anyway. Publishing broken content while showing the operator a success screen is worse
than crashing.

## Legacy code

`legacy/ios-swiftui/` is frozen. Security fixes only — no new features. If you find yourself
wanting to build something there, it belongs in `apps/`.
