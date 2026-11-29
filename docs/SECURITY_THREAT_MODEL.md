# Security Threat Model — Sakhnin FC Platform

**Version:** 0.1 · **Date:** 2026-07-27 · **Method:** STRIDE
**Scope:** the target platform (`ARCHITECTURE.md`), not the legacy iOS app — legacy findings are
in `CURRENT_STATE_AUDIT.md` §9.
**Status:** Living document. Revised at every phase boundary, and **mandatorily before Phase 4
(Ticketing) begins.**

---

## 1. How to read this

Each threat has an ID, a STRIDE category, a **likelihood × impact → risk** rating, and a
mitigation that is either **Designed** (specified, not yet built), **Built**, or **Open**.

Risk is deliberately weighted toward **match-day impact**. A vulnerability that lets 200
supporters through a turnstile they haven't paid for, or blocks 200 who have, is worse for this
club than one that leaks a display name. Football platforms fail in public, on a schedule, in
front of everyone.

| Rating       | Meaning                                                                   |
| ------------ | ------------------------------------------------------------------------- |
| **Critical** | Money lost, entry denied to paying supporters, or mass account compromise |
| **High**     | Exploitable for material gain, or significant privacy breach              |
| **Medium**   | Requires unusual conditions, or impact is contained                       |
| **Low**      | Nuisance, or heavily mitigated by design                                  |

---

## 2. Assets, ranked by what an attacker actually wants

| #   | Asset                              | Why it is a target                                                    |
| --- | ---------------------------------- | --------------------------------------------------------------------- |
| A1  | **Ticket validity**                | Free stadium entry. The most directly monetisable asset in the system |
| A2  | **Payment flows**                  | Direct financial gain; chargeback fraud                               |
| A3  | **Seat inventory**                 | Denial of sale; scalping                                              |
| A4  | **Admin accounts**                 | Full content control — defacement of an official club channel         |
| A5  | **User accounts**                  | Tickets held inside them; PII                                         |
| A6  | **Loyalty balances**               | Convertible to rewards                                                |
| A7  | **PII**                            | Legal exposure under Israeli Privacy Protection Law / GDPR            |
| A8  | **Match content**                  | Reputational damage if defaced                                        |
| A9  | **Scanner devices**                | Physical devices leaving the stadium                                  |
| A10 | **Signing keys** (QR, Wallet, JWT) | Compromise breaks A1 wholesale                                        |

## 3. Trust boundaries

```mermaid
graph TB
    subgraph UNTRUSTED
        FAN[Mobile app / supporter]
        WEB[Public internet]
    end
    subgraph SEMI["SEMI-TRUSTED — authenticated, still not trusted"]
        ADMIN[Admin dashboard / staff]
        SCAN[Scanner device / stadium staff]
    end
    subgraph TRUSTED
        API[API + workers]
        DB[(PostgreSQL)]
        SEC[Secret manager / signing keys]
    end
    subgraph EXTERNAL
        PAY[Payment provider]
        FCM[FCM / APNs]
    end
    FAN -->|TB1| API
    ADMIN -->|TB2| API
    SCAN -->|TB3| API
    PAY -->|TB4 signed webhook| API
    API --> DB
    API --> SEC
    API --> FCM
```

| Boundary | Rule                                                                                           |
| -------- | ---------------------------------------------------------------------------------------------- |
| **TB1**  | Every input hostile. No client-supplied price, permission, or identity is trusted              |
| **TB2**  | Staff are authenticated but not trusted: MFA, per-endpoint permission checks, audit everything |
| **TB3**  | Scanners hold **public keys only**. A stolen scanner must not be able to mint a ticket         |
| **TB4**  | Webhooks are **untrusted until the signature verifies**. Fail closed                           |

---

## 4. Threats

### 4.1 Tickets and stadium entry (A1, A9, A10)

| ID   | Threat                                                                 | STRIDE | Risk         | Mitigation                                                                                                                                                                | Status   |
| ---- | ---------------------------------------------------------------------- | ------ | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| T-01 | **QR forgery** — attacker crafts a valid-looking ticket                | S, T   | **Critical** | Ed25519-signed opaque token; server holds private key; scanners verify with public key only                                                                               | Designed |
| T-02 | **QR replay** — one legitimate ticket screenshotted and shared to many | S      | **Critical** | Unique partial index `ticket_scans(ticket_id) WHERE result='accepted'` — DB-enforced single admission. Duplicate returns prior gate/time/operator                         | Designed |
| T-03 | **Ticket ID enumeration**                                              | I      | High         | `public_reference` non-sequential; QR carries an opaque token, never a DB id; `qr_token_hash` stored, not the token                                                       | Designed |
| T-04 | **Stolen scanner used to validate fake tickets**                       | S, E   | High         | Public-key-only scanners; per-device registration and revocation; revocation invalidates the manifest key                                                                 | Designed |
| T-05 | **Offline manifest extracted from a lost scanner**                     | I      | Medium       | Manifest encrypted at rest, contains hashes not tokens, scoped to one match, expires after it                                                                             | Designed |
| T-06 | **Offline duplicate admission** — same ticket at two offline gates     | S      | **High**     | _Accepted residual risk._ Offline mode trades duplicate-detection strength for the ability to open gates. Duplicates surface at sync and are flagged for review. See §6.1 | Designed |
| T-07 | **Signing-key compromise**                                             | S, E   | **Critical** | Keys only in secret manager, never in any client; `qr_key_version` enables rotation without invalidating issued tickets; rotation schedule                                | Designed |
| T-08 | **Refunded ticket still admits**                                       | T      | High         | Status checked at scan time, not issue time; refund flips status inside the payment transaction                                                                           | Designed |
| T-09 | **Malicious admin issues comp tickets**                                | E, R   | Medium       | `ticket.issue` permission; every issuance audited with actor and reason; reconciliation reports                                                                           | Designed |
| T-10 | **Scanner operator abuses manual override**                            | E, R   | Medium       | Override requires a distinct permission **and** a written reason; audited; anomaly alerting on override rate                                                              | Designed |

### 4.2 Payments (A2)

| ID   | Threat                                                   | STRIDE | Risk         | Mitigation                                                                                                                                            | Status   |
| ---- | -------------------------------------------------------- | ------ | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| T-11 | **Client-side price tampering**                          | T      | **Critical** | All amounts computed server-side from the catalogue. Client sends IDs and quantities only. _This exact pattern exists in the legacy app — audit §9.8_ | Designed |
| T-12 | **Forged payment webhook** grants a free ticket          | S      | **Critical** | Signature verified before parsing; unverified events recorded but never actioned; fail closed                                                         | Designed |
| T-13 | **Webhook replay** double-credits an order               | T      | High         | `payment_events.provider_event_id` UNIQUE — DB-enforced idempotency                                                                                   | Designed |
| T-14 | **Client-redirect spoofing** — "success" without payment | S, T   | **Critical** | Redirect is display-only. **Only the signed webhook transitions state.** Tickets issue from the webhook path                                          | Designed |
| T-15 | **Coupon abuse** — reuse beyond limits                   | T      | Medium       | `coupon_redemptions` UNIQUE on `(coupon_id, user_id)` where per-user limit is 1; server-side validation only                                          | Designed |
| T-16 | **Card data exposure**                                   | I      | **Critical** | Hosted checkout/fields only. **No schema column can hold a PAN or CVV.** Provider token encrypted; logs redacted                                      | Designed |
| T-17 | **Double-charge via retry**                              | T      | High         | `Idempotency-Key` required on checkout; stored response replayed                                                                                      | Designed |
| T-18 | **Chargeback fraud**                                     | R      | Medium       | Audit trail of purchase, wallet add, and scan; reconciliation; provider dispute evidence                                                              | Designed |

### 4.3 Inventory (A3)

| ID   | Threat                                                | STRIDE | Risk         | Mitigation                                                                                                                                                                      | Status   |
| ---- | ----------------------------------------------------- | ------ | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| T-19 | **Double-selling a seat**                             | T      | **Critical** | Unique partial index on `(match_id, seat_id)` for active tickets and on active holds; `SELECT … FOR UPDATE`. **Enforced by the database, so no application bug can violate it** | Designed |
| T-20 | **Hold exhaustion** — bot holds all seats, never pays | D      | **High**     | Short hold TTL; per-user concurrent-hold cap; rate limiting; expired holds treated as released on read, so a stalled worker cannot block sales                                  | Designed |
| T-21 | **GA capacity overflow**                              | T      | High         | `CHECK (sold_count + held_count <= capacity)`                                                                                                                                   | Designed |
| T-22 | **Scalping via bulk purchase**                        | —      | Medium       | `ticket_types.max_per_user`; membership priority windows; rate limiting                                                                                                         | Designed |

### 4.4 Identity and access (A4, A5)

| ID   | Threat                                        | STRIDE | Risk         | Mitigation                                                                                                                                                                         | Status             |
| ---- | --------------------------------------------- | ------ | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| T-23 | **Credential stuffing**                       | S      | High         | Argon2id; per-account and per-IP rate limits; lockout with backoff; suspicious-login logging                                                                                       | Designed           |
| T-24 | **Refresh-token theft**                       | S      | **Critical** | Rotation with reuse detection — a replayed token revokes the whole family; tokens stored hashed; short-lived access tokens                                                         | Designed           |
| T-25 | **Privilege escalation to admin**             | E      | **Critical** | Backend-enforced permission checks on every endpoint; a test asserts no route lacks a declared permission. _Legacy analogue: audit §9.3 — mitigated in production by claim-gating_ | Designed           |
| T-26 | **Admin account takeover**                    | S, E   | **Critical** | Mandatory MFA; cookie sessions (`HttpOnly`/`Secure`/`SameSite`); re-auth before sensitive actions; audit log                                                                       | Designed           |
| T-27 | **Self-granted role via profile write**       | E      | High         | Role/permission fields not client-writable. **Built** in `firestore.rules` for the legacy app; carried into the API design                                                         | **Built** (legacy) |
| T-28 | **Session fixation / non-revocable sessions** | S      | Medium       | Per-device sessions, individually revocable; "log out everywhere"                                                                                                                  | Designed           |
| T-29 | **Account-deletion abuse** to escape a ban    | R      | Medium       | Suspension state survives deletion via a retained hashed identifier; documented in retention policy                                                                                | **Open**           |

### 4.5 Loyalty (A6)

| ID   | Threat                                     | STRIDE | Risk         | Mitigation                                                                                             | Status   |
| ---- | ------------------------------------------ | ------ | ------------ | ------------------------------------------------------------------------------------------------------ | -------- |
| T-30 | **Point farming** by replaying earn events | T      | High         | `loyalty_transactions.idempotency_key` UNIQUE; daily caps; cooldowns                                   | Designed |
| T-31 | **Direct balance manipulation**            | T      | **Critical** | Ledger is the source of truth; balance is a cache; **no module writes points except `LoyaltyService`** | Designed |
| T-32 | **Clock manipulation** for streaks         | T      | Medium       | Server time only; client timestamps never trusted                                                      | Designed |
| T-33 | **Multi-account farming**                  | —      | Medium       | Verified-account requirements for high-value rewards; device fingerprinting; manual review             | Designed |

### 4.6 Content, community, platform (A7, A8)

| ID   | Threat                                 | STRIDE | Risk   | Mitigation                                                                                                                                                                  | Status    |
| ---- | -------------------------------------- | ------ | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| T-34 | **Malicious file upload**              | T, E   | High   | Magic-byte MIME verification (never the declared type), size caps, malware scan in a worker, `status` gate so nothing is servable before `ready`, no execution from storage | Designed  |
| T-35 | **Stored XSS via rich content**        | T      | High   | Sanitise on write **and** on render; CSP on admin and web                                                                                                                   | Designed  |
| T-36 | **SSRF via importer / webhooks**       | I, E   | High   | URL allowlist; block private ranges and metadata endpoints; no redirect following                                                                                           | Designed  |
| T-37 | **SQL injection**                      | T, I   | Medium | Prisma parameterises everything; no raw SQL without review                                                                                                                  | Designed  |
| T-38 | **Content scraping**                   | I      | Low    | Rate limiting; accepted for public content — it is published material                                                                                                       | Accepted  |
| T-39 | **Community abuse / illegal content**  | —      | High   | Moderation queue, filters, reporting, suspension. **Feature flag stays off until moderators are staffed**                                                                   | Designed  |
| T-40 | **Notification spam / hijack**         | S, D   | Medium | `notification.send` permission; audited; rate-limited; deep links validated against an allowlist                                                                            | Designed  |
| T-41 | **PII over-collection**                | I      | Medium | Data minimisation; DOB only where consented; analytics forbidden from carrying email, phone, or tokens                                                                      | Designed  |
| T-42 | **Secret leakage into the repository** | I      | High   | **Built** — gitleaks in CI, targeted grep for the known-compromised key, git-ignore verification. _This threat already materialised: audit §9.1_                            | **Built** |

### 4.7 Availability (D)

| ID   | Threat                                        | Risk         | Mitigation                                                                                                                                        | Status   |
| ---- | --------------------------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| T-43 | **Match-day traffic spike**                   | High         | Redis caching, CDN, autoscaling, load test before first ticketed match                                                                            | Designed |
| T-44 | **Third-party data quota exhaustion**         | **High**     | Server-side fetch + cache, one upstream call serving all users. _Already a live problem — audit §9.12: Free tier, 100 req/day, called per-device_ | Designed |
| T-45 | **Stadium connectivity failure on match day** | **Critical** | Offline scanner manifests; **documented manual entry fallback requiring club approval and producing an audit trail**                              | Designed |
| T-46 | **Payment provider outage during a sale**     | High         | Graceful degradation, queued retries, clear user messaging, no silent failure                                                                     | Designed |

---

## 5. Cross-cutting controls

| Control                                              | Applies to                                                |
| ---------------------------------------------------- | --------------------------------------------------------- |
| Deny-by-default authorisation                        | T-25, T-26, T-27                                          |
| Database-enforced invariants (unique indexes, CHECK) | T-02, T-13, T-15, T-19, T-21, T-30                        |
| Signed, verified, idempotent webhooks                | T-12, T-13, T-14                                          |
| Server-side computation of all money                 | T-11, T-15                                                |
| Transactional outbox                                 | Prevents "ticket issued, no notification" and its inverse |
| Append-only audit log                                | T-09, T-10, T-18, T-26                                    |
| Secret manager + rotation                            | T-07, T-16, T-42                                          |
| Rate limiting (IP / user / endpoint)                 | T-20, T-23, T-30, T-40                                    |
| Structured logs with a redaction allowlist           | T-16, T-41                                                |
| Tested restores                                      | Recovery from any destructive event                       |

---

## 6. Accepted residual risks

Recorded explicitly so they are decisions, not oversights.

**6.1 — Offline scan duplicate detection (T-06).** Stadium connectivity is unreliable. A scanner
in offline mode cannot know a ticket was just accepted at another offline gate; duplicates surface
only at sync. We accept this because the alternative — refusing entry when the network is down —
is a worse match-day outcome. Mitigated by per-gate manifest scoping, sync-time flagging, and
alerting on duplicate rates. **Requires club sign-off before first ticketed match.**

**6.2 — Public content is scrapable (T-38).** It is published material. Not worth defending.

**6.3 — Shipped API keys are extractable.** Any key in a mobile binary can be recovered. Mitigated
architecturally: the app holds no provider keys after Phase 2 — all third-party calls move behind
the backend.

**6.4 — Legacy app cart price is client-written (audit §9.8).** Not exploitable today because no
checkout exists. Will not be carried into the new platform.

---

## 7. Open items

| #    | Item                                                                             | Blocks         | Owner             |
| ---- | -------------------------------------------------------------------------------- | -------------- | ----------------- |
| TM-1 | T-29 — ban evasion via account deletion: define retention of a hashed identifier | Phase 3        | Eng + legal       |
| TM-2 | Penetration test before first real ticket sale                                   | Phase 4 gate   | Club              |
| TM-3 | Load test at projected match-day concurrency                                     | Phase 4 gate   | Eng               |
| TM-4 | Confirm data residency obligations for Israeli users                             | Phase 1 deploy | Club + legal      |
| TM-5 | Key-rotation runbook (QR, JWT, Wallet)                                           | Phase 4        | Eng               |
| TM-6 | Incident response plan — `docs/INCIDENT_RESPONSE.md`                             | Phase 1        | Eng               |
| TM-7 | Fraud-review process for loyalty and ticketing anomalies                         | Phase 3        | Club ops          |
| TM-8 | Confirm admin custom-claim provisioning is documented and reproducible           | Phase 1        | Eng — audit §9.11 |

---

## 8. Review triggers

Revisit this document when any of the following occur, not only at phase boundaries:

- A new payment, ticketing, or wallet integration is added
- The QR or token format changes
- A new role or permission is introduced
- An incident occurs (update with what was learned)
- Before each of Phase 4, 5, and 6 begins
- Annually thereafter

---

_Threats are ordered by asset, not by discovery. IDs are stable — do not renumber; mark
superseded threats as such._
