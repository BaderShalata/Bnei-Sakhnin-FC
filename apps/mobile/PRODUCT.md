# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

## Users

Supporters of Bnei Sakhnin FC, the Israeli Premier League club from Sakhnin. Arabic-speaking
first, then Hebrew and English. Between match days they open the app for the club's news; on
match day they use it on a phone, often inside Doha Stadium on a congested network, for the
next match, the league table, their tickets and the squad. Guests can browse without an
account; signing in unlocks tickets, membership, points and the fans' community.

## Product Purpose

The club's official supporter app: news, fixtures, results and the league table, the squad
and staff, a fans' community, the club shop (pickup), memberships and season tickets, match
tickets held in an offline-capable wallet, and loyalty points, predictions and polls.
Success is supporters choosing it as their first source for the club and relying on it at
the stadium.

## Positioning

The official one: the club's own voice, its real tickets and memberships, and content written
for the club's own app in Arabic first. Unofficial fan pages and generic score apps cannot sell
a ticket, admit someone at the gate, or speak for the club.

## Operating Context

- Match day at Doha Stadium, Sakhnin's home ground: direct sun or floodlights, a crowded
  network, often one-handed.
- Between match days: reading news at home or on the move.
- At the gate, the supporter shows a ticket from the wallet; scanning happens in the separate
  ticket-scanner app.

## Capabilities and Constraints

- Flutter app for iOS and Android with one brand design language, themed from the shared token
  package (`packages/design-tokens` → `SakhninTokens`); OS conventions are honoured where a
  platform rule binds (Sign in with Apple on iOS, system back, safe areas).
- Backend: NestJS API under `/api/v1` — content, football, ticketing, commerce, community
  (behind a flag), membership and engagement.
- Locales: Arabic (default and fallback), Hebrew, English. Full right-to-left support; Western
  numerals everywhere, including Arabic UI.
- Fonts are bundled, never fetched: Tajawal (Arabic), Assistant (Hebrew), Inter (Latin and all
  numerals).
- Sign-in today is email and password. Continue with Apple and Continue with Google on both
  platforms were requested on 2026-11-29. Per `docs/ARCHITECTURE.md` §8.1, Firebase Auth is
  kept only as the upstream identity provider for social sign-in, exchanged once at
  `/auth/social` for the API's own tokens.
- The payment provider is a mock; push notifications are blocked on Firebase credentials.

## Brand Commitments

- The crest — a white shield with a heavy charcoal outline, a red horse above a red-and-white
  football, over a banner reading سخنين / סכנין (`assets/brand/crest.png`). Never recoloured,
  never mirrored.
- The horse silhouette (`assets/brand/horse.png`), the club's strongest visual equity.
- Club red `#D80000`, sampled from the crest, stays the main colour (confirmed 2026-11-29).
- A light theme stays alongside the dark one (confirmed 2026-11-29).
- Requested direction, 2026-11-29: the app should feel luxurious, with an animated intro built
  on the horse and the ball — ideally the horse kicking the ball.
- Voice: the club's own media voice — warm and direct, never wire copy.

## Evidence on Hand

- Crest, horse silhouette and real photography of Sakhnin supporters and Doha Stadium in
  `apps/mobile/assets/brand/` (`fans_tifo.jpg`, `fans_stand.jpg`, `fans_crowd.jpg`,
  `stadium.jpg`).
- Development seed data in `apps/api/prisma/seed-*.ts`: real, sourced fixtures and results
  (2025/26, 2026/27 rounds 1–6), the squad (23 players, 4 staff), and articles written for the
  app from facts checked against the Israeli sports press. Kick-off times are placeholders at
  the league's standard slot.
- No testimonials, sponsor deals, attendance figures or metrics exist; none may be invented.

## Product Principles

1. Arabic first: the Arabic layout is the template; Hebrew and English are adaptations of it.
2. Built for the stadium: legible in sun, usable one-handed, and tolerant of a weak network.
3. Real over plausible: real club data and imagery; a placeholder is obvious, never disguised
   as knowledge.
4. Unmistakably the club's own: the crest, the horse and the red make every screen Bnei
   Sakhnin's.

## Accessibility & Inclusion

WCAG AA contrast (verified pairs in `docs/DESIGN_SYSTEM.md` §2.7), 48dp minimum touch targets,
dynamic type, reduced motion collapsing animation to 100ms, screen-reader labels (the crest is
announced; decorative imagery is excluded), and colour never the only signal.
