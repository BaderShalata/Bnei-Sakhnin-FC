# Stadium entry scanner

How a ticket becomes an admission, and what happens when the stadium network does not
cooperate. Operational companion to `docs/ARCHITECTURE.md` §7.3.

## The two credentials

Every request from a scanner carries both:

| Credential                | Says                        | Revoking it                              |
| ------------------------- | --------------------------- | ---------------------------------------- |
| `Authorization: Bearer …` | _who_ is operating the gate | closes **every** gate using that account |
| `X-Scanner-Device: …`     | _which_ handset is scanning | stops **one** handset, immediately       |

Neither substitutes for the other, and the second exists because of the first. Turnstile staff
share a small number of scanner accounts — issuing one per steward per match is not something a
club can operate — so the account is a useless revocation unit. Disabling it to deal with one
lost phone closes every gate at once, mid-match.

The device token is generated at enrolment, shown once, and stored only as a SHA-256 hash. A
leak of `scanner_devices` opens no gates.

## Enrolling a handset

Dashboard → **Tickets → Scanners → Enrol scanner**. Name it what a supervisor would say out
loud when asking for it back. Paste the token into the scanner's setup screen along with the
club address and a staff sign-in holding `ticket.scan`.

## Losing a handset

Dashboard → **Tickets → Scanners → Revoke**, with a reason. It takes effect on the device's
next request and affects no other gate.

Revocation is one-way. A device that has been out of the club's control is not one anybody
should be able to re-admit from a web form — enrol a new one, which takes thirty seconds and
leaves a record of both events. Revoking twice keeps the first reason, because the first reason
is the one that describes what actually happened.

## Before the doors open

Each gate downloads the **manifest** for the match on the club's wifi. A gate that first tries
to download it at kick-off is a gate that has not got one.

The manifest holds truncated SHA-256 hashes of the issued ticket nonces, the Ed25519 public
key, and nothing else. It is a file on the handset most likely to be lost at a stadium: a hash
answers the only question the gate has and is worth nothing to whoever picks the phone up.
Tickets already used are left out, so a scanner that goes offline after the manifest was cut
does not keep admitting somebody who has already walked in.

## During the match

Online first. The server is the only thing that can see every gate at once, and the check and
the mark are a single statement — two gates presented with the same screenshot cannot both
admit.

**When the network fails**, the gate falls back to the manifest and queues the scan. A
_refusal_ from the server is not a fallback: a revoked device or a missing permission stops the
gate rather than quietly downgrading it to deciding for itself. The scanner says on screen when
it is running on its own judgement.

Queued scans upload after the next successful online scan, or from the chip in the app bar.

## Reconciliation, and what a conflict means

Uploaded scans are applied **oldest first**, by the time on the turnstile rather than the order
they arrived. When the same ticket was admitted at two gates offline, the gate that genuinely
saw the person first is the one that reads as the admission; the other comes back as a
conflict.

Conflicts are reported, not swallowed. A duplicate that got through while the network was down
is exactly what reconciling exists to find out about — the club can go and look at it.

Uploading is safe to retry. Each scan carries an id the device generated, so a batch delivered
twice because the connection dropped mid-upload lands once.

## Watching a gate

`GET /api/v1/scan/summary/:matchId` returns admissions and refusals per gate. Refused scans are
recorded as well as successful ones: a gate with no record of its refusals is a gate nobody can
review.

## Still to build before a real sale

- **Manual override** with a permission check and a mandatory reason (`IMPLEMENTATION_PLAN.md`
  §9). Until it exists the fallback is the club's manual entry procedure.
- **Refunded tickets refused at the gate** — refunds are not built yet, so this is not testable.
- **Wallet passes** (Apple `.pkpass`, Google `EventTicketObject`).
- **The simulated match day** with real scanners, real staff, and a real crowd flow. That is
  the phase gate, and none of the above substitutes for it.
