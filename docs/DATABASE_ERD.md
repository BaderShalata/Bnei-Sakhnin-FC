# Database ERD — Sakhnin FC Official Platform

**Version:** 0.1 (Phase 0 deliverable)
**Engine:** PostgreSQL 16 · **ORM:** Prisma

> **Status, corrected 2026-07-29.** This said "Proposed. No migrations exist yet", and that
> is no longer true — **36 tables exist and are migrated.** Read this as the design that was
> drawn first, not as a description of the database. `apps/api/prisma/schema.prisma` is the
> only authority on what is actually there.
>
> Identity (§3), content (§4) and football (§5) are **built**, and the built names differ
> from the ones drawn here — see the table at the head of §5. Engagement (§6), loyalty (§7),
> ticketing (§8), payments (§9), commerce (§10) and community (§11) are **not built**: no
> table in any of those sections exists, and their design has not been revisited against
> anything real.

---

## 1. Conventions

These apply to every table unless explicitly noted.

| Convention         | Rule                                                             | Reason                                                                                                             |
| ------------------ | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Primary key        | `id UUID` — **UUIDv7**                                           | Time-sortable (good index locality), non-enumerable, safe to expose                                                |
| Timestamps         | `created_at`, `updated_at` — `timestamptz`, UTC                  | Israel observes DST; local time in the DB is a bug factory                                                         |
| Soft delete        | `deleted_at timestamptz NULL` — **only where justified**         | Applied to content, users, community. **Not** to tickets, payments, or ledger entries, which are immutable records |
| Money              | `*_minor BIGINT` + `currency CHAR(3)`                            | **Integer agorot.** Floating-point currency is a defect, per brief §26                                             |
| Translations       | Separate `*_translations` table, unique on `(entity_id, locale)` | Arbitrary language sets without schema change                                                                      |
| Locale             | `locale VARCHAR(5)` — `ar`, `he`, `en`                           | ISO 639-1, extensible                                                                                              |
| Optimistic locking | `version INTEGER` where concurrent edits are likely              | Prevents lost updates in the admin dashboard                                                                       |
| Enums              | Native Postgres enums for closed sets                            | Type safety at the storage layer                                                                                   |
| Audit              | `audit_logs` is **append-only** — no UPDATE, no DELETE           | Enforced by a trigger and by permissions                                                                           |

### 1.1 Naming

`snake_case` tables and columns; plural table names; `<entity>_id` foreign keys; indexes named
`idx_<table>_<columns>`; unique constraints `uq_<table>_<columns>`.

---

## 2. Domain map

```mermaid
graph LR
    ID[Identity & Access] --> CN[Content]
    ID --> FB[Football]
    ID --> EN[Engagement]
    ID --> LY[Loyalty]
    ID --> TK[Ticketing]
    ID --> CM[Commerce]
    ID --> CO[Community]
    FB --> TK
    FB --> EN
    TK --> PY[Payments]
    CM --> PY
    TK --> WL[Wallet]
    ID --> NT[Notifications]
    SYS[System: flags, config, audit, outbox, idempotency]
```

Eleven domains. Each section below gives the ER diagram and the design decisions that are not
obvious from the diagram alone.

---

## 3. Identity and access

```mermaid
erDiagram
    users ||--o| user_profiles : has
    users ||--o{ auth_identities : "signs in via"
    users ||--o{ user_sessions : has
    users ||--o{ devices : registers
    users ||--o{ user_roles : assigned
    roles ||--o{ user_roles : grants
    roles ||--o{ role_permissions : includes
    permissions ||--o{ role_permissions : "granted by"
    users ||--o| notification_preferences : configures
    users ||--o{ consent_records : accepts

    users {
        uuid id PK
        citext email UK "nullable - phone-only signup"
        varchar phone UK "E.164, nullable"
        varchar password_hash "argon2id, nullable for social-only"
        timestamptz email_verified_at
        timestamptz phone_verified_at
        user_status status "active|suspended|deleted"
        varchar preferred_locale "default ar"
        boolean mfa_enabled
        varchar mfa_secret_encrypted
        timestamptz last_login_at
        int failed_login_count
        timestamptz locked_until
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }
    user_profiles {
        uuid id PK
        uuid user_id FK UK
        varchar display_name
        varchar avatar_media_id FK
        date date_of_birth "nullable, minimised"
        varchar city
        uuid favourite_player_id FK
        jsonb content_interests
        timestamptz created_at
        timestamptz updated_at
    }
    auth_identities {
        uuid id PK
        uuid user_id FK
        auth_provider provider "password|google|apple|facebook|phone"
        varchar provider_user_id
        varchar firebase_uid "legacy bridge"
        jsonb provider_metadata
        timestamptz created_at
    }
    user_sessions {
        uuid id PK
        uuid user_id FK
        uuid device_id FK
        varchar refresh_token_hash UK "sha256, never plaintext"
        uuid token_family_id "reuse detection"
        timestamptz expires_at
        timestamptz revoked_at
        varchar revoked_reason
        inet ip_address
        varchar user_agent
        timestamptz last_used_at
        timestamptz created_at
    }
    devices {
        uuid id PK
        uuid user_id FK
        varchar device_identifier
        device_platform platform "ios|android|web"
        varchar fcm_token
        varchar app_version
        varchar os_version
        varchar timezone "IANA"
        timestamptz last_seen_at
        timestamptz created_at
    }
    roles {
        uuid id PK
        varchar key UK "super_admin|club_admin|content_editor|..."
        varchar name
        boolean is_system "cannot be deleted"
        timestamptz created_at
    }
    permissions {
        uuid id PK
        varchar key UK "article.publish|ticket.refund|..."
        varchar description
        varchar domain "grouping for admin UI"
    }
    user_roles {
        uuid user_id PK_FK
        uuid role_id PK_FK
        uuid granted_by FK
        varchar grant_reason
        timestamptz expires_at "nullable, temporary elevation"
        timestamptz created_at
    }
    role_permissions {
        uuid role_id PK_FK
        uuid permission_id PK_FK
    }
    notification_preferences {
        uuid id PK
        uuid user_id FK UK
        boolean news
        boolean matches
        boolean goals
        boolean tickets
        boolean store
        boolean community
        boolean marketing "default FALSE - explicit opt-in"
        boolean favourite_players
        time quiet_hours_start
        time quiet_hours_end
        timestamptz updated_at
    }
    consent_records {
        uuid id PK
        uuid user_id FK
        consent_type type "privacy|terms|marketing|community"
        varchar policy_version
        varchar locale
        boolean granted
        inet ip_address
        timestamptz created_at
    }
```

### Design notes

- **`email` and `phone` are both nullable** because sign-up may be phone-only or Apple-relay-only.
  A check constraint requires at least one identifier.
- **`password_hash` is nullable** — social-only accounts have no password. Argon2id, not bcrypt.
- **`user_sessions.token_family_id`** implements refresh-token reuse detection: presenting an
  already-rotated token revokes the whole family and raises a suspicious-login event.
- **`user_roles.expires_at`** supports temporary elevation (e.g. a match-day operator for one
  fixture), which is safer than permanent grants.
- **`consent_records` is append-only.** Withdrawal is a new row with `granted = false`, never an
  update — the history of what a user agreed to and when is the entire point.
- **`marketing` defaults to `FALSE`.** Opt-in, per the brief and applicable law.
- Account deletion sets `users.deleted_at` and `status = 'deleted'`, anonymises the profile, and
  schedules hard deletion per the retention schedule. Financial records are retained per legal
  obligation with the user reference severed — documented in `PRIVACY_AND_RETENTION.md`.

---

## 4. Content and media

```mermaid
erDiagram
    articles ||--o{ article_translations : "translated as"
    articles }o--|| article_categories : "in"
    articles ||--o{ article_tag_links : tagged
    article_tags ||--o{ article_tag_links : links
    articles ||--o{ article_revisions : "versioned by"
    articles }o--o| media_assets : "cover"
    articles }o--|| users : authored_by
    media_assets ||--o{ media_variants : "derived into"
    article_categories ||--o{ article_category_translations : "translated as"

    articles {
        uuid id PK
        varchar slug UK
        content_status status "draft|scheduled|published|archived"
        boolean is_featured
        boolean is_breaking
        uuid category_id FK
        uuid author_id FK
        uuid cover_media_id FK
        timestamptz published_at
        timestamptz scheduled_for
        int version
        varchar external_source_id "importer dedupe"
        varchar external_source_url
        timestamptz external_synced_at
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }
    article_translations {
        uuid id PK
        uuid article_id FK
        varchar locale
        varchar title
        varchar excerpt
        text body_html
        varchar seo_title
        varchar seo_description
        timestamptz created_at
        timestamptz updated_at
    }
    article_revisions {
        uuid id PK
        uuid article_id FK
        int version
        jsonb snapshot
        uuid changed_by FK
        timestamptz created_at
    }
    article_categories {
        uuid id PK
        varchar key UK
        int sort_order
        boolean is_active
    }
    article_category_translations {
        uuid id PK
        uuid category_id FK
        varchar locale
        varchar name
    }
    article_tags {
        uuid id PK
        varchar key UK
    }
    article_tag_links {
        uuid article_id PK_FK
        uuid tag_id PK_FK
    }
    media_assets {
        uuid id PK
        media_type type "image|video|audio|document"
        varchar storage_key UK
        varchar mime_type "verified by magic bytes"
        bigint size_bytes
        int width
        int height
        int duration_seconds
        media_status status "uploading|scanning|ready|rejected"
        varchar scan_result
        uuid uploaded_by FK
        jsonb alt_text_translations "accessibility"
        boolean is_public
        timestamptz created_at
        timestamptz deleted_at
    }
    media_variants {
        uuid id PK
        uuid media_asset_id FK
        varchar variant_key "thumb|small|medium|large|hls"
        varchar storage_key
        varchar format "webp|avif|jpeg|m3u8"
        int width
        int height
        bigint size_bytes
    }
```

### Design notes

- **`media_assets.status`** gates visibility. An upload is `uploading` → `scanning` → `ready`.
  Nothing is servable before `ready`, so a malicious upload is never exposed even briefly.
- **`mime_type` is the verified type**, determined by magic-byte inspection in the worker — never
  the client-declared `Content-Type`.
- **`alt_text_translations`** is `jsonb` keyed by locale rather than a side table: alt text is
  always fetched with the asset and never queried independently.
- **`external_source_*` columns** support `TemporaryPublicContentImporter` deduplication and
  provenance, per the brief and `EXISTING_WEBSITE_RELATIONSHIP.md`.
- `article_revisions.snapshot` is a full `jsonb` copy. Storage is cheap; reconstructing state from
  diffs during an incident is not.

---

## 5. Football domain

**Built — under different names.** The diagram below is the design; these are the tables.
Anyone reading the diagram and writing a query against it gets an error naming a table that
does not exist, which is a cheap failure. The expensive one is the last two rows: they are
not renames, they are structure this section never drew.

| Drawn here         | Actually built                                                               | Note                                                                     |
| ------------------ | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `standings`        | `standing_rows`                                                              | One row per team per season, as designed.                                |
| `staff`            | `staff_members`                                                              |                                                                          |
| `match_lineups`    | `match_lineup_entries`                                                       | One row per player per match, as designed.                               |
| `match_statistics` | `match_team_stats`                                                           | Per team per match, not per player.                                      |
| —                  | `player_follows`                                                             | Favourites. Added with the mobile app; §6 has no equivalent.             |
| —                  | `competition_translations`, `team_translations`, `staff_member_translations` | The convention in §1 applied to entities this section left untranslated. |

The translation tables matter more than the renames. This section gave `players` a
`player_translations` table and stopped there — so competitions, teams and staff would have
had a single hardcoded name each, in one language, in an Arabic-first product. The
convention was right in §1 and simply was not carried through here.

```mermaid
erDiagram
    competitions ||--o{ seasons : has
    seasons ||--o{ matches : contains
    seasons ||--o{ standings : produces
    teams ||--o{ matches : "home"
    teams ||--o{ players : fields
    teams ||--o{ staff : employs
    teams ||--o{ standings : ranked
    venues ||--o{ matches : hosts
    matches ||--o{ match_events : records
    matches ||--o{ match_lineups : "lists"
    matches ||--o{ match_statistics : measures
    players ||--o{ match_lineups : "appears in"
    players ||--o{ match_events : "involved in"
    players ||--o{ player_translations : "translated as"
    players ||--o{ player_season_stats : accumulates

    competitions {
        uuid id PK
        varchar key UK "ligat_haal|state_cup|toto_cup"
        competition_type type "league|cup|friendly"
        int sort_order
        boolean is_active
    }
    seasons {
        uuid id PK
        uuid competition_id FK
        varchar label "2025/26"
        date starts_on
        date ends_on
        boolean is_current
    }
    teams {
        uuid id PK
        varchar slug UK
        varchar short_code "3 letters"
        uuid logo_media_id FK
        boolean is_club_team "TRUE for Bnei Sakhnin"
        varchar external_ref "provider id"
        timestamptz created_at
    }
    venues {
        uuid id PK
        varchar slug UK
        int capacity
        decimal latitude
        decimal longitude
        varchar timezone "IANA"
    }
    players {
        uuid id PK
        varchar slug UK
        uuid team_id FK
        int shirt_number
        player_position position "GK|DF|MF|FW"
        uuid photo_media_id FK
        varchar nationality "ISO 3166-1"
        date date_of_birth "nullable - consent required"
        int height_cm
        preferred_foot foot "left|right|both"
        date joined_on
        player_status status "active|former|loaned_out|loaned_in"
        jsonb social_links
        int sort_order
        timestamptz created_at
        timestamptz deleted_at
    }
    player_translations {
        uuid id PK
        uuid player_id FK
        varchar locale
        varchar full_name
        varchar shirt_name
        text biography
    }
    staff {
        uuid id PK
        uuid team_id FK
        staff_role role "head_coach|assistant|medical|technical|management"
        uuid photo_media_id FK
        int sort_order
        staff_status status
    }
    matches {
        uuid id PK
        uuid season_id FK
        uuid home_team_id FK
        uuid away_team_id FK
        uuid venue_id FK
        int round_number
        timestamptz kickoff_at "UTC"
        varchar timezone "display tz"
        match_status status "scheduled|delayed|live|half_time|finished|postponed|cancelled|abandoned"
        int home_score
        int away_score
        int home_score_ht
        int away_score_ht
        int home_score_penalties
        int away_score_penalties
        int minute_elapsed
        int added_time
        uuid referee_id FK
        uuid man_of_the_match_player_id FK
        text report_html
        boolean tickets_available
        int version
        varchar external_ref
        timestamptz created_at
        timestamptz updated_at
    }
    match_events {
        uuid id PK
        uuid match_id FK
        match_event_type type "goal|own_goal|penalty|yellow|red|substitution|var"
        int minute
        int added_minute
        uuid team_id FK
        uuid player_id FK
        uuid related_player_id FK "assist or player off"
        jsonb detail
        uuid recorded_by FK "operator, for audit"
        timestamptz occurred_at
        timestamptz created_at
        timestamptz deleted_at "corrections keep history"
    }
    match_lineups {
        uuid id PK
        uuid match_id FK
        uuid team_id FK
        uuid player_id FK
        boolean is_starter
        int shirt_number
        varchar position_code
        int minute_on
        int minute_off
    }
    match_statistics {
        uuid id PK
        uuid match_id FK
        uuid team_id FK
        varchar stat_key "possession|shots|shots_on_target|corners|fouls"
        decimal value
    }
    standings {
        uuid id PK
        uuid season_id FK
        uuid team_id FK
        int position
        int played
        int won
        int drawn
        int lost
        int goals_for
        int goals_against
        int goal_difference
        int points
        int points_deducted
        varchar form "last 5: WWDLW"
        qualification_zone zone "champions|europa|relegation|none"
        timestamptz computed_at
    }
    player_season_stats {
        uuid id PK
        uuid player_id FK
        uuid season_id FK
        int appearances
        int minutes
        int goals
        int assists
        int yellow_cards
        int red_cards
        int clean_sheets
    }
```

### Design notes

- **`kickoff_at` is `timestamptz` in UTC, with a separate `timezone` for display.** Fixture times
  are the single most common source of timezone bugs in football apps; storing both the instant
  and the intended display zone removes the ambiguity.
- **`match_events.deleted_at`** rather than hard delete: live-match corrections are frequent, and
  the audit trail of "a goal was recorded then retracted" matters. `recorded_by` identifies the
  operator, per the brief's requirement that every live update be audited.
- **`standings` is a materialised snapshot**, recomputed on match completion rather than derived
  on read. Point deductions and tie-break rules vary by competition and are painful to express as
  a live query.
- **`players.date_of_birth` is nullable** and only populated where publicly available and
  consented (Audit Q28).
- **`external_ref`** on teams, players, and matches allows provider reconciliation without making
  the provider authoritative.

---

## 6. Engagement — polls, predictions, fantasy

```mermaid
erDiagram
    polls ||--o{ poll_translations : "translated as"
    polls ||--o{ poll_options : offers
    poll_options ||--o{ poll_option_translations : "translated as"
    poll_options ||--o{ poll_votes : receives
    users ||--o{ poll_votes : casts
    prediction_rounds ||--o{ prediction_questions : asks
    prediction_rounds ||--|| prediction_rules : "scored by snapshot"
    prediction_questions ||--o{ prediction_answers : answered
    users ||--o{ prediction_answers : submits

    polls {
        uuid id PK
        poll_type type "motm|goal_of_month|opinion|lineup|design"
        uuid match_id FK "nullable"
        uuid cover_media_id FK
        boolean multi_select
        int max_selections
        result_visibility results_mode "immediate|after_vote|after_close"
        boolean verified_only
        jsonb target_segment
        timestamptz opens_at
        timestamptz closes_at
        poll_status status "draft|scheduled|open|closed"
        timestamptz created_at
    }
    poll_translations {
        uuid id PK
        uuid poll_id FK
        varchar locale
        varchar question
        text description
    }
    poll_options {
        uuid id PK
        uuid poll_id FK
        uuid player_id FK "nullable"
        uuid media_id FK
        int sort_order
        int vote_count "denormalised counter"
    }
    poll_option_translations {
        uuid id PK
        uuid option_id FK
        varchar locale
        varchar label
    }
    poll_votes {
        uuid id PK
        uuid poll_id FK
        uuid option_id FK
        uuid user_id FK
        inet ip_address
        timestamptz created_at
    }
    prediction_rounds {
        uuid id PK
        uuid season_id FK
        varchar label
        timestamptz opens_at
        timestamptz deadline_at
        uuid rules_snapshot_id FK
        prediction_round_status status
    }
    prediction_rules {
        uuid id PK
        int version
        jsonb rules "exact_score|correct_winner|goal_diff|bonus|tiebreak"
        boolean is_immutable "TRUE once attached to a round"
        timestamptz created_at
    }
    prediction_questions {
        uuid id PK
        uuid round_id FK
        uuid match_id FK
        prediction_question_type type "exact_score|winner|first_scorer|best_player|total_goals|clean_sheet"
        jsonb correct_answer "null until resolved"
        timestamptz resolved_at
    }
    prediction_answers {
        uuid id PK
        uuid question_id FK
        uuid user_id FK
        jsonb answer
        int points_awarded
        timestamptz scored_at
        timestamptz created_at
    }
```

### Design notes

- **`prediction_rounds.rules_snapshot_id` is the mechanism the brief requires**: a round points at
  an immutable `prediction_rules` row. Editing rules creates a _new_ version for _future_ rounds.
  Historical scores can never silently change — which is the difference between a game supporters
  trust and one they don't.
- **`poll_votes` has `UNIQUE (poll_id, user_id)`** for single-select and
  `UNIQUE (poll_id, user_id, option_id)` for multi-select. Duplicate prevention is a database
  constraint, not application logic.
- **`poll_options.vote_count` is denormalised** and updated in the same transaction as the vote.
  Live poll results are read far more often than votes are cast.
- Fantasy tables (`fantasy_teams`, `fantasy_players`, `fantasy_rounds`, `fantasy_transfers`,
  `fantasy_leagues`) are deliberately **deferred to Phase 7** and not modelled here. The brief is
  explicit that fantasy must not begin until match, player, and statistics data is stable, and
  modelling it now would encode assumptions about statistics that have not yet been validated.

---

## 7. Loyalty and gamification

```mermaid
erDiagram
    users ||--|| loyalty_accounts : owns
    loyalty_accounts ||--o{ loyalty_transactions : "ledger of"
    users ||--o{ user_badges : earns
    badges ||--o{ user_badges : awarded
    badges ||--o{ badge_translations : "translated as"
    challenges ||--o{ challenge_progress : tracks
    challenges ||--o{ challenge_translations : "translated as"
    users ||--o{ challenge_progress : progresses

    loyalty_accounts {
        uuid id PK
        uuid user_id FK UK
        bigint balance "cached; ledger is authoritative"
        bigint lifetime_earned
        int level
        int current_streak_days
        date last_activity_date
        timestamptz updated_at
    }
    loyalty_transactions {
        uuid id PK
        uuid user_id FK
        bigint amount "signed: positive earn, negative spend"
        loyalty_txn_type transaction_type "earn|spend|expire|adjust|reverse"
        varchar reason
        varchar source_entity_type
        uuid source_entity_id
        varchar idempotency_key UK
        bigint balance_after
        uuid created_by FK "nullable; set for manual adjustment"
        timestamptz expires_at
        timestamptz created_at
    }
    badges {
        uuid id PK
        varchar key UK
        uuid icon_media_id FK
        badge_tier tier "bronze|silver|gold|special"
        jsonb criteria
        boolean is_active
    }
    badge_translations {
        uuid id PK
        uuid badge_id FK
        varchar locale
        varchar name
        varchar description
    }
    user_badges {
        uuid user_id PK_FK
        uuid badge_id PK_FK
        timestamptz awarded_at
    }
    challenges {
        uuid id PK
        varchar key UK
        challenge_type type "daily|weekly|seasonal"
        jsonb criteria
        bigint reward_points
        uuid reward_badge_id FK
        timestamptz starts_at
        timestamptz ends_at
        boolean is_active
    }
    challenge_translations {
        uuid id PK
        uuid challenge_id FK
        varchar locale
        varchar title
        varchar description
    }
    challenge_progress {
        uuid id PK
        uuid challenge_id FK
        uuid user_id FK
        int current_value
        int target_value
        timestamptz completed_at
    }
```

### Design notes

- **`loyalty_transactions` is the ledger and the source of truth.** `loyalty_accounts.balance` is
  a cache, reconcilable at any time by summing the ledger. This is the brief's requirement, and it
  is the only design under which point disputes are resolvable.
- **`idempotency_key` is `UNIQUE`.** A replayed "user opened the app" event awards points once,
  by database constraint. This is the primary anti-abuse control.
- **`amount` is signed** and `balance_after` is stored, so any row can be audited in isolation
  without replaying the whole ledger.
- **Rows are never updated or deleted.** A mistake is corrected by a `reverse` transaction, which
  preserves the history.
- No module writes to this table directly — everything goes through `LoyaltyService`, per the
  brief and ARCHITECTURE §3.1.

---

## 8. Ticketing

The most constraint-heavy part of the schema. Correctness here is enforced by the database.

```mermaid
erDiagram
    venues ||--o{ stands : "divided into"
    stands ||--o{ sections : contains
    sections ||--o{ rows : contains
    rows ||--o{ seats : contains
    venues ||--o{ gates : has
    matches ||--o{ ticket_inventory : "sells via"
    ticket_types ||--o{ ticket_inventory : priced_as
    ticket_inventory ||--o{ inventory_holds : "held by"
    ticket_inventory ||--o{ tickets : "issued as"
    orders ||--o{ tickets : contains
    tickets ||--o{ ticket_scans : scanned
    tickets ||--o{ ticket_transfers : transferred
    scanner_devices ||--o{ ticket_scans : performs

    stands {
        uuid id PK
        uuid venue_id FK
        varchar key
        int capacity
        uuid default_gate_id FK
        boolean is_seated
    }
    sections {
        uuid id PK
        uuid stand_id FK
        varchar key
        int capacity
    }
    rows {
        uuid id PK
        uuid section_id FK
        varchar label
        int seat_count
    }
    seats {
        uuid id PK
        uuid row_id FK
        varchar label
        seat_attribute attribute "standard|accessible|restricted_view|vip"
        boolean is_active
    }
    gates {
        uuid id PK
        uuid venue_id FK
        varchar key
        varchar label
    }
    ticket_types {
        uuid id PK
        varchar key "general|assigned|vip|child|adult|comp|sponsor|staff|season|member"
        boolean requires_holder_name
        boolean is_transferable
        int max_per_user
    }
    ticket_inventory {
        uuid id PK
        uuid match_id FK
        uuid stand_id FK
        uuid ticket_type_id FK
        bigint price_minor
        char currency
        int capacity
        int sold_count
        int held_count
        boolean is_seated
        boolean is_on_sale
        timestamptz sales_open_at
        timestamptz sales_close_at
        int version
    }
    inventory_holds {
        uuid id PK
        uuid inventory_id FK
        uuid seat_id FK "null for general admission"
        uuid user_id FK
        uuid order_id FK
        int quantity
        hold_status status "active|converted|released|expired"
        timestamptz expires_at
        timestamptz created_at
    }
    tickets {
        uuid id PK
        uuid order_id FK
        uuid inventory_id FK
        uuid match_id FK
        uuid seat_id FK
        uuid user_id FK
        uuid gate_id FK
        varchar public_reference UK "non-sequential, human-readable"
        varchar qr_token_hash "hash of issued token"
        int qr_key_version "supports rotation"
        varchar holder_name
        ticket_status status "pending|active|used|cancelled|refunded|transferred|expired|blocked"
        bigint price_paid_minor
        char currency
        timestamptz issued_at
        timestamptz used_at
        timestamptz created_at
    }
    ticket_scans {
        uuid id PK
        uuid ticket_id FK
        uuid scanner_device_id FK
        uuid operator_user_id FK
        uuid gate_id FK
        scan_result result "accepted|duplicate|invalid|revoked|wrong_match|override"
        boolean was_offline
        varchar override_reason
        timestamptz scanned_at
        timestamptz synced_at
    }
    scanner_devices {
        uuid id PK
        varchar device_identifier UK
        varchar label
        uuid assigned_gate_id FK
        varchar public_key
        device_status status "active|revoked|lost"
        timestamptz last_seen_at
        timestamptz revoked_at
        varchar revoked_reason
    }
    ticket_transfers {
        uuid id PK
        uuid ticket_id FK
        uuid from_user_id FK
        uuid to_user_id FK
        transfer_status status "pending|accepted|declined|cancelled"
        timestamptz expires_at
        timestamptz created_at
    }
```

### The constraints that matter

These are the design, not implementation detail:

```sql
-- A seat can be held or sold at most once per match.
CREATE UNIQUE INDEX uq_seat_active_per_match
  ON tickets (match_id, seat_id)
  WHERE status IN ('pending','active','used') AND seat_id IS NOT NULL;

CREATE UNIQUE INDEX uq_seat_active_hold
  ON inventory_holds (inventory_id, seat_id)
  WHERE status = 'active' AND seat_id IS NOT NULL;

-- General-admission capacity can never be exceeded.
ALTER TABLE ticket_inventory
  ADD CONSTRAINT chk_capacity CHECK (sold_count + held_count <= capacity);

-- A ticket can be accepted at most once.
CREATE UNIQUE INDEX uq_ticket_accepted_scan
  ON ticket_scans (ticket_id) WHERE result = 'accepted';
```

**Double-selling is prevented by the database, not by application code.** No application bug,
race, or retry can violate these. This is the single most important design decision in the
schema — everything about the ticketing flow follows from it.

### Other notes

- **`tickets.qr_token_hash`, not the token.** We store a hash so a database leak does not yield
  usable tickets. `qr_key_version` allows signing-key rotation without invalidating issued
  tickets.
- **`public_reference` is non-sequential** so ticket volumes are not inferable and references are
  not guessable.
- **`ticket_scans.was_offline` and `synced_at`** distinguish live scans from manifest scans
  reconciled later — the offline duplicate-detection trade-off from ARCHITECTURE §7.3 is visible
  in the data.
- **`override_reason` is required** when `result = 'override'`, enforced by a check constraint.

---

## 9. Payments

```mermaid
erDiagram
    orders ||--o{ payments : "paid by"
    payments ||--o{ payment_events : logs
    payments ||--o{ refunds : "refunded by"
    users ||--o{ saved_payment_methods : saves

    payments {
        uuid id PK
        uuid order_id FK
        varchar provider "tranzila|cardcom|mock"
        varchar provider_transaction_id UK
        bigint amount_minor
        char currency
        payment_status status "created|pending|authorised|captured|failed|cancelled|partially_refunded|refunded|chargeback"
        varchar failure_code
        varchar card_brand
        varchar card_last_four
        varchar card_expiry "MM/YY"
        boolean three_ds_completed
        varchar idempotency_key UK
        timestamptz created_at
        timestamptz updated_at
    }
    payment_events {
        uuid id PK
        uuid payment_id FK
        varchar event_type
        varchar provider_event_id UK
        jsonb payload_redacted "card data stripped"
        boolean signature_verified
        timestamptz occurred_at
        timestamptz processed_at
    }
    refunds {
        uuid id PK
        uuid payment_id FK
        bigint amount_minor
        varchar reason
        uuid initiated_by FK
        refund_status status "pending|succeeded|failed"
        varchar provider_refund_id
        timestamptz created_at
    }
    saved_payment_methods {
        uuid id PK
        uuid user_id FK
        varchar provider
        varchar provider_token_encrypted "never a PAN"
        varchar card_brand
        varchar card_last_four
        varchar card_expiry
        boolean is_default
        timestamptz created_at
        timestamptz deleted_at
    }
```

### Design notes

- **No column in this schema can hold a card number or CVV.** `saved_payment_methods` stores an
  encrypted _provider token_ plus display metadata only. This is a schema-level guarantee, not a
  policy someone has to remember.
- **`payment_events.provider_event_id` is `UNIQUE`** — webhook idempotency enforced by the
  database. A replayed webhook cannot double-process.
- **`signature_verified` is stored** so that an unverified event is visible in the record rather
  than indistinguishable from a verified one.
- **`payload_redacted`** — webhooks are logged with sensitive fields stripped before storage.
- Status values implement the state machine from the brief; illegal transitions are rejected in
  the service layer and asserted in tests.

---

## 10. Commerce

```mermaid
erDiagram
    products ||--o{ product_translations : "translated as"
    products ||--o{ product_variants : "sold as"
    product_variants ||--o{ inventory_movements : "stock changes"
    product_variants ||--o{ cart_items : "in cart"
    product_variants ||--o{ order_items : "ordered"
    carts ||--o{ cart_items : contains
    orders ||--o{ order_items : contains
    orders ||--o{ shipments : ships_as
    coupons ||--o{ coupon_redemptions : redeemed
    orders ||--o{ coupon_redemptions : applies

    products {
        uuid id PK
        varchar slug UK
        uuid category_id FK
        bigint base_price_minor
        char currency
        boolean is_active
        int sort_order
        timestamptz deleted_at
    }
    product_translations {
        uuid id PK
        uuid product_id FK
        varchar locale
        varchar name
        text description
    }
    product_variants {
        uuid id PK
        uuid product_id FK
        varchar sku UK
        varchar barcode
        varchar size
        varchar colour
        bigint price_minor "overrides base"
        bigint sale_price_minor
        int stock_quantity
        int low_stock_threshold
        boolean is_active
    }
    inventory_movements {
        uuid id PK
        uuid variant_id FK
        int quantity_delta "signed"
        movement_type type "purchase|sale|return|adjustment|damage"
        uuid reference_id "order or adjustment"
        uuid created_by FK
        varchar reason
        timestamptz created_at
    }
    carts {
        uuid id PK
        uuid user_id FK "null for guest"
        varchar session_token "guest carts"
        timestamptz expires_at
        timestamptz created_at
    }
    cart_items {
        uuid id PK
        uuid cart_id FK
        uuid variant_id FK
        int quantity
        timestamptz created_at
    }
    orders {
        uuid id PK
        varchar public_reference UK
        uuid user_id FK
        order_type type "tickets|merchandise|membership"
        order_status status "pending_payment|paid|processing|ready_for_pickup|shipped|delivered|cancelled|returned|refunded"
        bigint subtotal_minor
        bigint discount_minor
        bigint delivery_minor
        bigint tax_minor
        bigint total_minor
        char currency
        fulfilment_method fulfilment "pickup|delivery|digital"
        jsonb delivery_address
        varchar idempotency_key UK
        timestamptz created_at
        timestamptz updated_at
    }
    order_items {
        uuid id PK
        uuid order_id FK
        uuid variant_id FK
        varchar name_snapshot "name at purchase time"
        int quantity
        bigint unit_price_minor
        bigint line_total_minor
    }
    shipments {
        uuid id PK
        uuid order_id FK
        varchar carrier
        varchar tracking_number
        shipment_status status
        timestamptz shipped_at
        timestamptz delivered_at
    }
    coupons {
        uuid id PK
        varchar code UK
        coupon_type type "percentage|fixed|free_delivery"
        int percentage_off
        bigint fixed_off_minor
        bigint min_order_minor
        int total_usage_limit
        int per_user_limit
        int used_count
        boolean members_only
        boolean first_purchase_only
        jsonb applies_to "product or ticket scope"
        timestamptz starts_at
        timestamptz ends_at
        boolean is_active
    }
    coupon_redemptions {
        uuid id PK
        uuid coupon_id FK
        uuid order_id FK
        uuid user_id FK
        bigint discount_applied_minor
        timestamptz created_at
    }
```

### Design notes

- **`order_items` snapshots the name and unit price at purchase time.** An order must render
  correctly years later even after the product is renamed, repriced, or deleted.
- **All monetary fields are stored on the order**, computed server-side. The client never supplies
  an amount — directly addressing Audit §9.8.
- **`inventory_movements` is a ledger**, mirroring the loyalty design. `stock_quantity` is a
  cache; the movement history explains every change.
- **`coupon_redemptions`** with `UNIQUE (coupon_id, user_id)` where `per_user_limit = 1` enforces
  per-user limits in the database.

---

## 11. Community and notifications

```mermaid
erDiagram
    users ||--o{ posts : writes
    posts ||--o{ comments : receives
    comments ||--o{ comments : replies
    posts ||--o{ reactions : receives
    posts ||--o{ reports : reported
    reports ||--o{ moderation_actions : "resolved by"
    users ||--o{ user_blocks : blocks
    notifications ||--o{ notification_deliveries : "delivered as"

    posts {
        uuid id PK
        uuid user_id FK
        post_type type "supporter|official"
        text body
        jsonb media_ids
        uuid match_id FK "match room"
        boolean is_pinned
        post_status status "published|hidden|removed"
        int like_count
        int comment_count
        timestamptz created_at
        timestamptz deleted_at
    }
    comments {
        uuid id PK
        uuid post_id FK
        uuid parent_comment_id FK
        uuid user_id FK
        text body
        comment_status status
        int like_count
        timestamptz created_at
        timestamptz deleted_at
    }
    reactions {
        uuid id PK
        uuid user_id FK
        varchar target_type "post|comment"
        uuid target_id
        varchar reaction "like|love|fire"
        timestamptz created_at
    }
    reports {
        uuid id PK
        uuid reporter_user_id FK
        varchar target_type
        uuid target_id
        report_reason reason "spam|abuse|hate|violence|other"
        text detail
        report_status status "open|reviewing|actioned|dismissed"
        timestamptz created_at
    }
    moderation_actions {
        uuid id PK
        uuid report_id FK
        uuid moderator_user_id FK
        moderation_action_type action "remove|warn|suspend|ban|dismiss"
        text reason "required"
        timestamptz expires_at "for suspensions"
        timestamptz created_at
    }
    user_blocks {
        uuid blocker_user_id PK_FK
        uuid blocked_user_id PK_FK
        boolean is_mute_only
        timestamptz created_at
    }
    notifications {
        uuid id PK
        notification_type type
        jsonb title_translations
        jsonb body_translations
        varchar deep_link
        jsonb target_segment
        varchar target_topic
        uuid target_user_id FK
        timestamptz scheduled_for
        notification_status status "draft|scheduled|sending|sent|failed"
        uuid created_by FK
        timestamptz sent_at
    }
    notification_deliveries {
        uuid id PK
        uuid notification_id FK
        uuid user_id FK
        uuid device_id FK
        delivery_status status "queued|sent|delivered|failed|invalid_token"
        varchar failure_reason
        timestamptz sent_at
        timestamptz opened_at
    }
```

### Design notes

- **`notifications.title_translations` / `body_translations` are `jsonb`** keyed by locale, so one
  notification is composed once and delivered in each user's language.
- **`moderation_actions.reason` is `NOT NULL`.** A moderation decision without a recorded reason
  is not auditable and not appealable.
- **`notification_deliveries.status = 'invalid_token'`** feeds the token-cleanup job the brief
  requires.
- `reactions` uses a polymorphic `(target_type, target_id)` pair. This is a deliberate exception to
  strict foreign-key discipline, justified because reaction targets will grow (posts, comments,
  media) and the alternative is a table per target type. Referential integrity is enforced in the
  service layer, and this is the **only** polymorphic relationship in the schema.

---

## 12. System tables

```mermaid
erDiagram
    feature_flags {
        uuid id PK
        varchar key UK
        boolean is_enabled
        jsonb platform_targeting "ios|android|web"
        varchar min_app_version
        varchar max_app_version
        int rollout_percentage
        jsonb user_segments
        boolean kill_switch
        uuid updated_by FK
        timestamptz updated_at
    }
    app_configs {
        uuid id PK
        varchar key UK
        jsonb value
        varchar environment
        uuid updated_by FK
        timestamptz updated_at
    }
    home_blocks {
        uuid id PK
        home_block_type type
        int sort_order
        boolean is_enabled
        jsonb config
        jsonb targeting "locale|platform|version|segment"
        timestamptz starts_at
        timestamptz ends_at
        uuid updated_by FK
    }
    audit_logs {
        uuid id PK
        uuid actor_user_id FK
        varchar actor_ip
        varchar action
        varchar entity_type
        uuid entity_id
        jsonb before_state
        jsonb after_state
        text reason
        varchar request_id
        timestamptz created_at
    }
    webhook_events {
        uuid id PK
        varchar provider
        varchar provider_event_id UK
        varchar event_type
        jsonb payload_redacted
        boolean signature_verified
        webhook_status status "received|processed|failed|ignored"
        int retry_count
        text error_message
        timestamptz received_at
        timestamptz processed_at
    }
    idempotency_keys {
        varchar key PK
        uuid user_id FK
        varchar endpoint
        varchar request_hash
        int response_status
        jsonb response_body
        timestamptz expires_at
        timestamptz created_at
    }
    outbox_messages {
        uuid id PK
        varchar topic
        jsonb payload
        outbox_status status "pending|published|failed"
        int retry_count
        timestamptz published_at
        timestamptz created_at
    }
    sync_logs {
        uuid id PK
        varchar source
        varchar entity_type
        int records_processed
        int records_created
        int records_skipped
        int records_failed
        sync_status status
        text error_detail
        timestamptz started_at
        timestamptz finished_at
    }
```

### Design notes

- **`audit_logs` is append-only**, enforced by a trigger that rejects `UPDATE` and `DELETE`, and by
  revoking those permissions from the application role. An audit log the application can rewrite
  is not an audit log.
- **`before_state` / `after_state`** make "what exactly changed" answerable without replaying
  application logic.
- **`outbox_messages`** implements the transactional outbox from ARCHITECTURE §8.4 — written
  inside the business transaction, published by a relay afterwards.
- **`idempotency_keys` stores the response**, so a retried request returns the original result
  rather than re-executing.
- **`sync_logs`** covers the brief's requirement for importer failure logging and alerting.

---

## 13. Index strategy

Beyond primary and foreign keys:

| Table                     | Index                                                         | Serves                                 |
| ------------------------- | ------------------------------------------------------------- | -------------------------------------- |
| `articles`                | `(status, published_at DESC)`                                 | News feed                              |
| `articles`                | `(category_id, status, published_at DESC)`                    | Category filter                        |
| `article_translations`    | GIN full-text on `title`, `body_html`                         | Search                                 |
| `matches`                 | `(season_id, kickoff_at)`                                     | Fixtures list                          |
| `matches`                 | `(status, kickoff_at)` WHERE `status IN ('live','half_time')` | Live match lookup                      |
| `match_events`            | `(match_id, minute)`                                          | Match timeline                         |
| `standings`               | `(season_id, position)`                                       | League table                           |
| `tickets`                 | `(user_id, status)`                                           | "My tickets"                           |
| `tickets`                 | `(match_id, status)`                                          | Match sales reporting                  |
| `tickets`                 | `qr_token_hash`                                               | Scan lookup — must be fast at the gate |
| `inventory_holds`         | `(status, expires_at)` WHERE `status='active'`                | Expiry sweep                           |
| `loyalty_transactions`    | `(user_id, created_at DESC)`                                  | Points history                         |
| `poll_votes`              | `(poll_id, user_id)` UNIQUE                                   | Duplicate prevention                   |
| `notification_deliveries` | `(notification_id, status)`                                   | Delivery reporting                     |
| `audit_logs`              | `(entity_type, entity_id, created_at DESC)`                   | Entity history                         |
| `audit_logs`              | `(actor_user_id, created_at DESC)`                            | Actor history                          |

`tickets.qr_token_hash` deserves emphasis: it is on the critical path of every scan at a turnstile
with a queue behind it. It must be a single index lookup.

---

## 14. Seed data (development only)

Safe, obviously-fake data for local and development environments:

- Roles and permissions (the real ones — these are reference data, not test data).
- One super admin, one club admin, one content editor, one match operator, one ticket scanner,
  one fan. Passwords from environment variables, never literals.
- Competitions and a current season; Bnei Sakhnin plus 13 placeholder opponents.
- 25 placeholder players and 8 staff across all three languages.
- Doha Stadium with a **modelled** stand/section/row/seat structure — clearly marked as
  placeholder until the real topology is supplied (Audit Q17).
- 20 articles across statuses and languages; 10 past and 10 future matches.
- A ticketed match with inventory; a mock payment; a test ticket.
- Feature flags in their default states.

Seeds are **never** run against staging or production. The seed script refuses to execute when
`NODE_ENV=production`.

---

## 15. Open schema questions

| #   | Question                                                           | Blocks                                                |
| --- | ------------------------------------------------------------------ | ----------------------------------------------------- |
| 1   | Real stadium topology — stands, sections, rows, seat counts, gates | Ticketing tables cannot be populated                  |
| 2   | Ticket type and concession catalogue                               | `ticket_types` seed                                   |
| 3   | VAT treatment: inclusive or exclusive; rate                        | `orders.tax_minor` semantics                          |
| 4   | Membership benefit structure                                       | Phase 7 membership tables                             |
| 5   | Retention periods per data category                                | `PRIVACY_AND_RETENTION.md`, deletion jobs             |
| 6   | Whether an external ticketing provider must be integrated          | May require an `external_ticket_ref` column           |
| 7   | Football statistics granularity required                           | `match_statistics` key set, and fantasy scoring later |

---

_Revised each phase. Tables for Phases 4–7 are designed here but created by their own phase's
migrations — the schema is not built all at once._
