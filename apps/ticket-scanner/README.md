# apps/ticket-scanner — stadium entry scanner

Staff only. Flutter, Android first; iOS builds from the same source.

Holds **public verification keys only**. A scanner that walks out of the ground can check
tickets and can never mint one — which is why ticket tokens are Ed25519 rather than an HMAC.
A shared secret on a turnstile handset would mean whoever picks it up can issue tickets for
the season. See `docs/ARCHITECTURE.md` §7.3 and `docs/SECURITY_THREAT_MODEL.md` §4.1.

## What it does

1. **Enrol** — a supervisor pastes a device token from the dashboard (Tickets → Scanners) and
   signs in with a staff account holding `ticket.scan`. Both travel on every request: the
   bearer token says _who_ is operating the scanner, the device token says _which_ scanner.
   Neither substitutes for the other.
2. **Prepare** — pick the match, name the gate, download the offline manifest. Done on the
   club's wifi before the doors open. A gate that first tries to download it at kick-off is a
   gate that has not got one.
3. **Scan** — online first, because the server is the only thing that can see every gate at
   once. On a transport failure it falls back to the manifest and queues the scan. A _refusal_
   from the server is not a fallback: a revoked device must stop the gate, not quietly
   downgrade it to deciding for itself.
4. **Reconcile** — queued scans upload after the next successful online scan, or from the chip
   in the app bar. Duplicates come back as conflicts and are reported, not swallowed.

## Why the manifest holds hashes

It is a file on the handset most likely to be lost at a stadium. A truncated SHA-256 answers
the only question the gate has — "is this one of ours?" — and is worth nothing to whoever
picks the phone up. The length is asserted on both sides by a test, because if the two ever
disagree the scanner refuses every ticket in the ground.

## Revoking a lost device

Dashboard → Tickets → Scanners → Revoke, with a reason. It takes effect on the next request
and affects no other gate. It is one-way: enrol a new device rather than re-admitting one that
has been out of the club's control.

Turnstile staff share a small number of scanner accounts — issuing one per steward per match
is not something a club can operate — which is exactly why the account is the wrong revocation
unit and the device is the right one.

## Running it

```sh
flutter pub get
flutter run              # a device or emulator
flutter test             # the offline decision logic, with no camera and no network
flutter analyze lib test
```

On the Android emulator the club address is `http://10.0.2.2:3000`, which is how the emulator
reaches the host machine.

## What is deliberately not here

- **No signing key**, ever. See above.
- **No supporter data.** The scanner learns an opaque nonce, a match, and an expiry.
- **No manual override yet.** The plan requires one with a permission check and a mandatory
  reason (`docs/IMPLEMENTATION_PLAN.md` §9). Until it exists the fallback is the club's manual
  entry procedure — a documented pre-launch condition, not something this app substitutes for.
