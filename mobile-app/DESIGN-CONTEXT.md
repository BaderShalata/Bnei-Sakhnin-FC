# DESIGN-CONTEXT.md — Sakhnin FC platform

Quick orientation for any design/UI work. The authoritative style guide is
[docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) (511 lines); this file is the
working summary plus corrections where that doc is stale.

## Apps and stacks

| App                                | Path                  | Stack                           | Styling                                                                         |
| ---------------------------------- | --------------------- | ------------------------------- | ------------------------------------------------------------------------------- |
| Mobile (supporter app, primary UI) | `apps/mobile`         | Flutter, Riverpod, go_router    | `ThemeData` built from tokens in `apps/mobile/lib/design_system/app_theme.dart` |
| Admin dashboard                    | `apps/admin`          | Next.js 16 App Router, React 19 | CSS Modules per route + `src/app/globals.css` importing token CSS               |
| Ticket scanner                     | `apps/ticket-scanner` | Flutter (separate pubspec)      | **Not** wired to the token package                                              |
| API                                | `apps/api`            | NestJS                          | no UI                                                                           |

**No Tailwind anywhere.** Do not introduce it or reference `tailwind.config`.

## Design tokens — single source of truth

`packages/design-tokens/tokens.json` (W3C format). `npm run build -w @sakhnin/design-tokens`
generates three committed, CI-verified outputs (all carry DO-NOT-EDIT headers):

- `packages/design-tokens/dist/tokens.css` — CSS custom properties (admin)
- `packages/design-tokens/dist/tokens.ts` — typed access
- `packages/design-tokens/lib/sakhnin_tokens.dart` — `SakhninTokens` (mobile)

Never hardcode a color/spacing literal in app code — change `tokens.json` and rebuild.

### Color

Brand crest red is `#D80000` (`red.500`), sampled from the crest. Legacy `#C3291C` is retired.

- Red ramp: `50 #FFF1F1 · 100 #FFDCDC · 200 #FFB8B8 · 300 #FF7A7A · 400 #FF4D4D · 500 #D80000 · 600 #B00000 · 700 #8F0000 · 800 #6B0000 · 900 #4A0000`
- Ink neutrals: `50 #F7F7F8 · 100 #E9E9EF · 200 #D4D4DC · 300 #A1A1AE · 500 #5A5A66 · 700 #2E2E36 · 900 #121214` (no 400/600/800)
- Theme-resolved (light / dark): `brand.primary #B00000 / #FF4D4D`, `brand.onPrimary #FFFFFF / #4A0000`,
  `surface.bg #FFFFFF / #0E0E10`, `surface.base #F7F7F8 / #1A1A1D`, `surface.raised #FFFFFF / #232328`,
  `surface.border #E4E4EA / #2E2E36`, `success #0F7B3F / #3FD07E`, `warning #8A5A00 / #F0B429`,
  `danger #C11414 / #FF6B6B`, `info #0B5FA5 / #5BB3F0`
- Match form: `win/draw/loss` tokens; disciplinary `card.yellow #F5C518`, `card.red #D32020`
  are deliberately NOT the semantic warning/danger colors (a card is a physical object).

Rules: interactive elements use `brand.primary`, never a fixed red step (a fixed step is
wrong in one theme). `red.500` is never a foreground on dark (3.92:1, fails contrast).
Dark theme ships as both `@media (prefers-color-scheme: dark)` and `[data-theme="dark"]`.

Gradients: `gradient.brand` `#D80000 → #8F0000` at 135° (primary buttons, hero overlays);
`gradient.matchday` `#4A0000 → #0E0E10` at 180°. A scrim gradient
(`transparent → rgba(14,14,16,0.85)`) is mandatory behind text over imagery — documented
in DESIGN_SYSTEM.md §2.6 but not yet in `tokens.json`.

### Typography

Per-script families (numerals always render in Inter, even inside Arabic text):

- Arabic: `Tajawal, 'Noto Sans Arabic'` · Hebrew: `Assistant, 'Noto Sans Hebrew'` ·
  Latin: `Inter, system-ui` · Mono: `'JetBrains Mono'`
- Fonts are bundled assets (never fetched), real weights only.
- Scale: 16px base, 1.2 minor third — `display-lg 40/48/800` down through
  `heading-md 19/28/600`, `body-md 15/22/400`, `label-md 13/16/600`, `caption 11/16/400`.
- Per-script multipliers: Arabic lineHeight ×1.15, size ×1.05, letter-spacing forbidden;
  Hebrew lineHeight ×1.08. Implemented in `AppTheme.textScaleFor` — the Flutter theme is a
  function of locale.
- Tabular figures are mandatory for scores, tables, countdowns, prices.

### Spacing, radius, elevation, motion

- Spacing (4px base): `1:4 · 2:8 · 3:12 · 4:16 · 5:20 · 6:24 · 8:32 · 10:40 · 12:48 · 16:64 · 20:80`.
  Screen gutter = 16, section separation = 24, related items = 8.
- Radius: `sm 6 · md 10 (buttons) · lg 14 (cards) · xl 20 (ticket cards) · 2xl 28 · full (avatars/chips)`.
- Elevation: light uses shadows (`elevation.1` = `0 1px 2px rgba(18,18,20,0.06)` …);
  **dark expresses elevation through surface lightness, not shadow.**
- Motion: `instant 100 · fast 180 · normal 250 · slow 400 · celebration 900 (easeOutBack)`;
  reduced-motion collapses everything to 100ms (emitted in tokens.css).
- Touch target minimum 48dp — not negotiable. Icon sizes 16/20/24/32/48.
- Breakpoints: `sm 360 · md 600 · lg 905 · xl 1240 · 2xl 1440`. Mobile designed at 360dp;
  admin targets `xl`.

## Component structure

**Mobile** (`apps/mobile/lib/design_system/`): `app_theme.dart` (component themes wired to
tokens; `SakhninColours` ThemeExtension), `brand.dart` (`Crest`, `HorseWatermark`,
`brandGradient` using `AlignmentDirectional` so it lands correctly in RTL),
`state_views.dart` (`LoadingView/EmptyView/ErrorView/OfflineView`), `motion.dart`
(`Pressable` scale 0.97, `Shimmer`, `SkeletonCard/List`, 40ms stagger capped at 400ms),
`avatar.dart`, `form_error.dart`, and `showcase_screen.dart` (design-system showcase).
There is intentionally no custom `Button`/`Card` widget — Material themed via `ThemeData`.
Feature UI lives in `lib/features/<domain>/presentation/`.

**Admin** (`apps/admin/src/`): no shared components directory — per-route server components
with co-located client components named by role (`*-controls.tsx`, `*-editor.tsx`), CSS
Module beside each route, kebab-case filenames. `globals.css` layers admin-only aliases on
the tokens (`--admin-text`, `--admin-text-muted`, `--admin-field-border`). Focus ring:
`2px solid var(--color-brand-primary)` with 2px offset.

## RTL / localization — Arabic is the default, not the variant

- Supported locales in order: **ar, he, en** — Arabic is the template
  (`l10n.yaml` → `app_ar.arb`) and the fallback.
- Never `left`/`right` — only `start`/`end` / logical CSS properties (admin already complies).
- Mirror navigation, chevrons, drawers, swipes, progress. Never mirror the crest, photos,
  media scrubbers, phone numbers, or numerals. Scoreline is always `home – away`.
- Western numerals 0–9 everywhere, including Arabic UI.
- RTL behavior is test-enforced: `apps/mobile/test/rtl_*.dart`,
  `integration_test/rtl_sweep_test.dart`, `screenshot_test.dart`.

## Known discrepancies (trust the code, not the doc)

1. `docs/DESIGN_SYSTEM.md` header says the token package is "not yet implemented" — stale; it exists and CI verifies it.
2. Doc §9 names old output paths and mentions a Tailwind config — actual outputs are the three files listed above; there is no Tailwind.
3. `gradient.scrim`, overlay surface colors, and high-contrast overrides are documented but missing from `tokens.json`.
4. The "hardcoded literals are a lint error" claim is aspirational — `analysis_options.yaml` is stock `flutter_lints`.
5. `apps/ticket-scanner` does not consume the token package despite being listed as a consumer.
