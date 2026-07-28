# Overnight build log

Autonomous session, 2026-07-28 night. Newest entries at the top.

Read this first in the morning: **§ Needs your attention** is the only part that requires you.

---

## Needs your attention

1. **Rotate the API-Sports key.** Still live in git history (`4629af5`, `9e2c9ef`, `c6df956`).
   Redaction reduced spread; only rotation removes the exposure. Nothing I can do from here.
2. **Rotate the Facebook client token** alongside the Facebook app review
   (`docs/CURRENT_STATE_AUDIT.md` §9.2). Accepted in `.gitleaksignore` for scanning purposes
   only — that does not close the rotation.

---

## 1 — Squad and players  ✅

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
