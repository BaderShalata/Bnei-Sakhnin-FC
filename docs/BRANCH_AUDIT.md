# Branch Audit

**Date:** 2026-07-26
**Phase:** 0.5 — Containment
**Method:** `git rev-list --left-right --count origin/main...<branch>` for every remote branch

---

## 1. Result

**The result is unusually clean: 13 of the 14 remote branches have zero unique commits.** Every
one has been fully merged into `main`. Only `tarek_matches` carries unmerged work — a single
commit, which is the current working HEAD.

This was worth verifying rather than assuming. The `.gitattributes` `merge=ours` rule on
`*.pbxproj` (Audit §1.2) silently discards incoming project-file changes on merge, so there was a
real possibility that branches _looked_ merged while their file registrations had been dropped.
That is not what happened — the commits themselves are genuinely in `main`.

## 2. Inventory

| Branch                 | Unique commits | Behind `main` | Last commit                                         | Disposition                 |
| ---------------------- | -------------: | ------------: | --------------------------------------------------- | --------------------------- |
| `main`                 |              — |             — | 2025-12-01 · Merge PR #36                           | **Keep** — default branch   |
| `tarek_matches`        |          **1** |             0 | 2025-12-02 · game notifications and match stats     | **Keep** — active, unmerged |
| `videoFixUpload`       |              0 |             1 | 2025-12-01 · Video Upload Fixed                     | Delete — merged             |
| `countdownHome`        |              0 |             3 | 2025-12-01 · Countdown Interface                    | Delete — merged             |
| `AdminShop`            |              0 |             5 | 2025-12-01 · Merge branch 'main' into AdminShop     | Delete — merged             |
| `Restructure-frontend` |              0 |             8 | 2025-12-01 · Countdown to Homepage and Standings    | Delete — merged             |
| `tarek_match_stats`    |              0 |             9 | 2025-11-12 · Merge PR #32                           | Delete — merged             |
| `yazan_signup_fix`     |              0 |            10 | 2025-11-12 · Finish profile and admin updates       | Delete — merged             |
| `AdminWork`            |              0 |            14 | 2025-11-07 · adding admin                           | Delete — merged             |
| `tarek_notifications`  |              0 |            19 | 2025-10-31 · adding birthday notifications          | Delete — merged             |
| `tarek_facebook_login` |              0 |            21 | 2025-10-31 · give me a commit message               | Delete — merged             |
| `tarek_git_ignore`     |              0 |            30 | 2025-09-26 · Clean up OS/Xcode junk files           | Delete — merged             |
| `yazan_test`           |              0 |            36 | 2025-09-24 · profile details and facebook login     | Delete — merged             |
| `userProfile-branch`   |              0 |            38 | 2025-06-19 · User login functionality               | Delete — merged             |
| `stam`                 |              0 |            39 | 2025-06-18 · enabling sign in with google and apple | Delete — merged             |

## 3. The one unmerged commit

```
4629af5  game notifications and match stats   (tarek_matches, 2025-12-02)
```

This is the branch currently checked out and the branch on which Phase 0 and Phase 0.5 work has
been performed. It should be merged to `main` through a normal pull request.

## 4. Recommended cleanup

Safe to run — no work is lost, because every branch below has zero unique commits. Verify the
count yourself before deleting; the command is included so the check and the deletion stay
together.

```bash
for b in stam userProfile-branch yazan_test tarek_git_ignore tarek_facebook_login \
         tarek_notifications AdminWork yazan_signup_fix tarek_match_stats \
         Restructure-frontend AdminShop countdownHome videoFixUpload; do
  unique=$(git rev-list --count "origin/main..origin/$b")
  if [ "$unique" -eq 0 ]; then
    echo "deleting origin/$b (0 unique commits)"
    git push origin --delete "$b"
  else
    echo "SKIPPING origin/$b — $unique unique commit(s), review first"
  fi
done
```

Local branches can be pruned afterwards with `git fetch --prune` plus manual deletion of the
local copies.

## 5. Notes

- **`stam`** ("just because" in Hebrew) and **`Restructure-frontend`** looked most likely to hold
  abandoned exploratory work. Both are fully merged, so nothing is at risk.
- Branch names are inconsistent (`tarek_*`, `yazan_*`, `AdminWork`, `stam`, `countdownHome`). A
  naming convention — `feat/`, `fix/`, `chore/` with a ticket reference — should be adopted in
  Phase 1 alongside branch protection on `main`.
- Long-lived branches at 30–39 commits behind `main` indicate infrequent integration. Phase 1's CI
  setup should be paired with a short-lived-branch policy to prevent recurrence.

---

_Recorded as part of Phase 0.5. See `docs/IMPLEMENTATION_PLAN.md` §5._
