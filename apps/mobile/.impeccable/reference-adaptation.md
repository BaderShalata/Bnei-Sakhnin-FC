# Reference adaptation — the club's first app, redone to this app's standard

**Decided 2026-11-30.** The club's product owner supplied a screen recording of the club's
first app (SwiftUI, in git at commit `a326495`, folder `BneiSakhninApp/BneiSakhninApp/`,
especially `FiveMainPages/`) and asked that it be "the reference of how the design should be,
and the sections". So the **sections, layouts and component vocabulary follow the reference**;
the **execution is this app's**: its tokens, type, lit red (`LitField`), motion, accessibility,
RTL and dark mode. Where the reference and the earlier "Floodlight & Tifo" rules disagree
(e.g. "no white cards", "nothing labelled above a headline"), **the reference wins**.

Reference frames (384×832 PNG, read them with your image viewer):
`C:\Users\pc 0170\AppData\Local\Temp\claude\12fa01864fd0b4a3\4f908c90-bb44-4a87-b6be-445074bbc7ad\scratchpad\ref\`
— `splash, home, home_scrolled, fixtures_header, fixtures, standings, match_overview,
match_overview_cards, match_overview_end, match_stats_bars, match_stats_table, match_events,
match_events_more, videos, shop, item_details, item_details_red, bag, profile,
manage_profile, more_menu`.

## Sections (the shell — owned by the lead, already decided)

Bottom bar, red: **Home · Fixtures · Videos · Shop · More**. More opens a sheet: Settings,
Notifications, Fan Page (the community feed), Tickets, Squad, Membership, Points, Sakhnin
Junior. Header (red): crest + "Bnei Sakhnin" at the start; search, bag (the cart, with a
count) and the profile avatar at the end.
Home = the news feed (`NewsFeedScreen`). Fixtures = `MatchesScreen` (Fixtures | Standings).
Videos = new (`VideosScreen`). Shop = `ShopScreen`. Sections are Scaffold *bodies*: the
shell owns the app bar and the bottom bar, and the body ends above the bar.

## Visual language — the reference, elevated

- **Page**: the theme's page colour (`SakhninColours.of(context).page`): light by day, stand
  black at night. Content sits on it in cards, with `SakhninTokens.space4` side margins.
- **Red panels** (the reference's red gradient cards): `LitField(borderRadius:
  BorderRadius.circular(SakhninTokens.radiusXl))`, with a soft drop shadow by day. Text on
  them: `SakhninColours.of(context).onField` / `onFieldMuted`. Used for the countdown card,
  fixture cards, the match hero.
- **White cards**: the theme's `Card` (already radius + shadow) or an equivalent
  `DecoratedBox` (surface colour, `radiusLg`, soft shadow by day, tonal lift at night). Used
  for news rows, product cards, list rows, stats blocks, event rows.
- **White pills on red**: team names under crests on fixture cards — `radiusFull`, white
  fill, ink text (`labelMedium`, w600), one line, ellipsis.
- **Segmented control**: `ClubSegmentedControl` in `lib/design_system/segmented_tabs.dart`
  (already written) — Fixtures | Standings, Overview | Stats | Events, Male | Female, etc.
- **Digit boxes** (countdown): white rounded boxes (`radiusMd`), the scoreboard numerals in
  club red, a muted unit label beneath (Days / Hrs / Min / Sec).
- **Buttons**: full-width pill `FilledButton` (club red) for the primary action, pill
  `OutlinedButton` for secondary (Log out, Cancel). Size chips: quiet grey fill; selected =
  club red with white text.
- A **small label above a hero title** ("LATEST") is allowed — the reference does it.
  Upper-case it only in Latin scripts (Arabic and Hebrew have no case).
- **The crest** is always the real asset (`Crest`, `BrandAsset.crest`): never recoloured,
  never mirrored.
- **THE HORSE WHEN IT'S EMPTY** — explicit instruction from the club: *"keep the horse thing
  when it's empty"*. `EmptyView` (state_views.dart) shows the `HorseWatermark`; the lead
  story with no photograph shows the horse tifo (`_TifoHorse`, news_feed_screen.dart). Keep
  both. Anywhere an *image* is missing (video thumbnail, product photo, profile picture),
  use the horse / crest treatment (e.g. `HorseWatermark` on a quiet tint, or the horse tifo
  on a `LitField`), never a grey box or a bare spinner.

## Non-negotiables (every task)

- Every screen keeps all four states — loading, empty, error, offline (`state_views.dart`).
- Arabic first (RTL), Hebrew (RTL), English (LTR): Directional insets/alignment only, never
  hard-coded left/right. Keep the existing numerals helpers.
- Dark mode works. Text contrast ≥ 4.5:1 (white on club red passes; white at 70% on red
  does **not**). Touch targets ≥ 48. Reduce Motion (`MediaQuery.disableAnimationsOf`)
  respected.
- Don't change API behaviour or remove features unless your task says so: everything a
  screen can do today stays reachable.
- **Strings**: every new user-visible string goes into all three ARB files in `lib/l10n/`
  — `app_ar.arb` is the TEMPLATE, plus `app_en.arb` and `app_he.arb` — with real Arabic and
  Hebrew, inserted beside your area's existing keys. Then run `flutter gen-l10n` in
  `apps/mobile`. Others edit the same ARB files in parallel: one Edit per file per batch;
  if an Edit fails because the file changed, re-read it and retry.
- Don't edit files you don't own (your task lists them). Need a change in a shared file?
  Say so in your final report.
- Before editing UI, read `.claude/skills/impeccable/reference/craft-floor.md` (repo root).
- Verify: `flutter analyze` clean for your files; run the tests that cover your files and
  update the ones your change legitimately breaks to the new design (never delete a test
  just to pass; if what it tests no longer exists, say so). No emulator runs (the lead does
  the device pass). Don't commit.
- Comments here explain *why*, in full sentences. Match the voice; keep new ones short.
