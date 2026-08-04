#!/usr/bin/env bash
#
# Runs, locally, everything .github/workflows/ci.yml runs.
#
# Written because CI stopped being available mid-session: GitHub Actions refused to start
# any job with "recent account payments have failed or your spending limit needs to be
# increased". That is a billing setting, not a code problem — but while it holds, "CI is
# green" is not a statement anyone can make, and the honest substitute is to run the same
# checks here and say so.
#
# It is also useful with CI working: catching a failure in ninety seconds locally beats
# catching it in eight minutes on a runner.
#
# Assumes the local stack is up:
#   docker compose -f infrastructure/docker/docker-compose.yml up -d
#
# Usage:  ./scripts/ci-locally.sh
# Exit:   0 only if every check a runner would run has passed.

set -uo pipefail
cd "$(dirname "$0")/.."

failures=()
run() {
  local name="$1"; shift
  printf '\n\033[1m▸ %s\033[0m\n' "$name"
  if "$@"; then
    printf '  \033[32mok\033[0m\n'
  else
    printf '  \033[31mFAILED\033[0m\n'
    failures+=("$name")
  fi
}

# --- Design tokens -----------------------------------------------------------------
run "formatting" npm run format
run "no high/critical vulnerabilities in shipped deps" npm audit --omit=dev --audit-level=high
run "tokens: generated output matches tokens.json" npm run check -w @sakhnin/design-tokens
run "tokens: invariants" node packages/design-tokens/tokens.test.mjs

# --- API ---------------------------------------------------------------------------
run "api: prisma generate" npm run prisma:generate -w @sakhnin/api
run "api: migrations applied" npm run prisma:deploy -w @sakhnin/api
run "api: schema objects Prisma cannot see" npm run db:verify -w @sakhnin/api
run "api: typecheck" npm run typecheck -w @sakhnin/api
run "api: lint" npm run lint -w @sakhnin/api
run "api: build" npm run build -w @sakhnin/api
# Uses the dist/ the build check just produced. The emitter refuses to run under tsx —
# esbuild drops the decorator metadata Swagger reads, and the result is a plausible
# document with zero schemas.
run "api: OpenAPI contract matches the code" bash -c '
  cd apps/api && node dist/tools/emit-openapi.js >/dev/null &&
  cd ../.. && git diff --exit-code -- packages/api-contracts/openapi.json'
run "contracts: generated types match the spec" npm run check -w @sakhnin/api-contracts
run "api: unit tests" npm test -w @sakhnin/api
run "api: integration tests" npm run test:integration -w @sakhnin/api

# --- Admin -------------------------------------------------------------------------
run "admin: typecheck" npm run typecheck -w @sakhnin/admin
run "admin: lint" npm run lint -w @sakhnin/admin
run "admin: tests" npm test -w @sakhnin/admin
run "admin: build" npm run build -w @sakhnin/admin

# --- Mobile ------------------------------------------------------------------------
# The two `git diff --exit-code` checks are the point of this section: the app compiles
# against generated Dart, and stale generated output means it compiles against values
# nobody reviewed.
run "mobile: token output is current" bash -c '
  npm run build -w @sakhnin/design-tokens >/dev/null &&
  git diff --exit-code packages/design-tokens/lib'
run "mobile: pub get" bash -c 'cd apps/mobile && flutter pub get >/dev/null'
run "mobile: generated localisations are current" bash -c '
  cd apps/mobile && flutter gen-l10n >/dev/null 2>&1 && git diff --exit-code lib/l10n'
run "mobile: analyze" bash -c 'cd apps/mobile && flutter analyze'
run "mobile: tests" bash -c 'cd apps/mobile && flutter test'

# --- Ticket scanner ----------------------------------------------------------------
# A second Flutter app, and the one whose failure mode is a gate that will not open. Its
# tests are the offline decision logic, which runs with no camera and no network.
run "scanner: pub get" bash -c 'cd apps/ticket-scanner && flutter pub get >/dev/null'
run "scanner: analyze" bash -c 'cd apps/ticket-scanner && flutter analyze lib test'
run "scanner: tests" bash -c 'cd apps/ticket-scanner && flutter test'

# --- Firestore rules ---------------------------------------------------------------
# Needs the Firebase emulator and a JDK. Skipped rather than failed when they are absent:
# a check that cannot run is not a check that passed, and saying which is which matters.
if command -v java >/dev/null 2>&1; then
  run "firestore: rules against the emulator" bash -c '
    cd firebase && npx firebase emulators:exec --only firestore --project sakhnin-rules-test "npx vitest run"'
else
  printf '\n\033[1m▸ firestore: rules against the emulator\033[0m\n'
  printf '  \033[33mSKIPPED — no JDK on PATH. This check did not run.\033[0m\n'
  failures+=("firestore rules (SKIPPED, not verified)")
fi

# --- Result ------------------------------------------------------------------------
printf '\n'
if [ ${#failures[@]} -eq 0 ]; then
  printf '\033[32mEverything CI would run has passed locally.\033[0m\n'
  exit 0
fi

printf '\033[31mNot clean — %d check(s) did not pass:\033[0m\n' "${#failures[@]}"
for f in "${failures[@]}"; do printf '  - %s\n' "$f"; done
exit 1
