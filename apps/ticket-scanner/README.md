# apps/ticket-scanner — stadium entry scanner

**Phase 4.** Not yet implemented. Staff only, Android.

Holds **public verification keys only** — a stolen scanner must not be able to mint a ticket.
Online and offline validation with encrypted per-match manifests, because stadium connectivity
is unreliable and that is not optional. See `docs/ARCHITECTURE.md` §7.3 and
`docs/SECURITY_THREAT_MODEL.md` §4.1.
