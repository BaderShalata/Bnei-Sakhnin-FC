# Design System — Sakhnin FC Official App

**Version:** 0.1 (Phase 0 deliverable)
**Status:** Proposed. Tokens defined; `packages/design-tokens` not yet implemented.
**Consumed by:** `apps/mobile` (Flutter), `apps/admin` (Next.js), `apps/ticket-scanner`

---

## 1. Brand analysis

### 1.1 Sources examined

| Source                                                 | What it provided                                  | Confidence                       |
| ------------------------------------------------------ | ------------------------------------------------- | -------------------------------- |
| Club crest, `SakhninGallery/Sakhnin512.png`            | Authoritative brand colours, sampled per-pixel    | **High** — primary source        |
| `sakhninfc.com/ara/home` CSS bundles (142 KB, 3 files) | Typography stack, surface treatment               | **High** — measured              |
| `sakhninfc.com` markup and rendering                   | Layout patterns, content hierarchy, imagery style | Medium                           |
| Legacy app `Assets.xcassets`                           | Existing in-app colour usage                      | Medium — inconsistent with crest |

### 1.2 The crest

The club crest is a white shield with a heavy charcoal outline, containing a **red horse** above a
**red-and-white football**, over a banner reading **سخنين / סכנין**. Pixel sampling of the 512 px
asset returns a dominant chroma of **`#D80001`**, with adjacent pixels at `#D80000`, `#D70000`, and
`#D60000` — antialiasing around a single flat fill.

**The authoritative brand red is therefore `#D80000`.**

This matters because the legacy app's `RedSakh` asset is `#C3291C` — a desaturated, browner red
that does not match the crest. Any new work must use the crest value, and `#C3291C` should be
retired.

The horse is the club's emblem and the strongest piece of visual equity available. It should be
used as a motif — watermarks, empty-state illustrations, loading indicators, achievement badges —
not merely as a logo in the top corner.

### 1.3 Website findings

The website is a Next.js application styled with Tailwind, using largely default Tailwind palette
values (`#fafafa`, `#f3f4f6`, `#171717`, `#fb2c36`) over dark backgrounds. It does **not** define
custom brand CSS variables — the only `:root` declarations found were
`--background: #fff; --foreground: #171717`.

The genuinely valuable finding is the **typography stack**, which is deliberate and directly
reusable:

| Font          | Script | Role on the website  |
| ------------- | ------ | -------------------- |
| **Tajawal**   | Arabic | Primary Arabic face  |
| **Assistant** | Hebrew | Primary Hebrew face  |
| **Inter**     | Latin  | Primary English face |

This is a correct, well-chosen per-script pairing, and adopting it gives the app visual continuity
with the club's existing web presence at no cost.

### 1.4 What we take, and what we do not

**Adopt:** crest red as primary; the black/white/red triad; the Tajawal / Assistant / Inter
typography stack; dark-surface treatment for match-day and media contexts; the horse motif.

**Do not adopt:** the website's Tailwind-default greys and reds (generic, not brand-derived); its
desktop-first density; its card and table layouts, which are built for pointer input and wide
viewports. This is a mobile-first product and needs its own layout language.

---

## 2. Colour

### 2.1 Primary — Sakhnin Red

Ramp anchored on the crest value at `500`.

| Token     | Hex           | Use                                        |
| --------- | ------------- | ------------------------------------------ |
| `red.50`  | `#FFF1F1`     | Tinted backgrounds, selected rows          |
| `red.100` | `#FFDCDC`     | Subtle fills, badge backgrounds            |
| `red.200` | `#FFB8B8`     | Borders on tinted surfaces                 |
| `red.300` | `#FF7A7A`     | **Dark-theme primary text/icon**           |
| `red.400` | `#FF4D4D`     | **Dark-theme accent, buttons**             |
| `red.500` | **`#D80000`** | **Brand primary — crest red**              |
| `red.600` | `#B00000`     | Light-theme text on white where AAA needed |
| `red.700` | `#8F0000`     | Pressed states, deep gradient stop         |
| `red.800` | `#6B0000`     | High-emphasis dark accents                 |
| `red.900` | `#4A0000`     | Deepest gradient stop                      |

### 2.2 Neutrals

| Token     | Hex       | Use                                      |
| --------- | --------- | ---------------------------------------- |
| `ink.900` | `#121214` | Light-theme primary text                 |
| `ink.700` | `#2E2E36` | Headings on dark surfaces, crest outline |
| `ink.500` | `#5A5A66` | Light-theme secondary text               |
| `ink.300` | `#A1A1AE` | Dark-theme secondary text, disabled      |
| `ink.200` | `#D4D4DC` | Borders, dividers (light)                |
| `ink.100` | `#E9E9EF` | Skeleton base                            |
| `ink.50`  | `#F7F7F8` | Light surface                            |
| `white`   | `#FFFFFF` | Light background, text on red            |

### 2.3 Semantic

| Token     | Light     | Dark      | Verified contrast |
| --------- | --------- | --------- | ----------------- |
| `success` | `#0F7B3F` | `#3FD07E` | 5.35:1 / 9.67:1   |
| `warning` | `#8A5A00` | `#F0B429` | 5.93:1 / 10.35:1  |
| `danger`  | `#C11414` | `#FF6B6B` | 6.22:1 / 6.95:1   |
| `info`    | `#0B5FA5` | `#5BB3F0` | 6.57:1 / 8.40:1   |

`danger` is deliberately distinct from `red.500`. Brand red appears constantly in this app; if
destructive actions used the same colour they would be invisible as warnings.

### 2.4 Surfaces

| Token            | Light                 | Dark               |
| ---------------- | --------------------- | ------------------ |
| `bg`             | `#FFFFFF`             | `#0E0E10`          |
| `surface`        | `#F7F7F8`             | `#1A1A1D`          |
| `surface.raised` | `#FFFFFF`             | `#232328`          |
| `border`         | `#E4E4EA`             | `#2E2E36`          |
| `overlay`        | `rgba(18,18,20,0.55)` | `rgba(0,0,0,0.70)` |

Dark theme uses `#0E0E10` rather than pure black: it avoids OLED smearing during scroll, and lets
elevation be expressed by surface lightness rather than shadow, which is more legible on mobile.

### 2.5 Match-state colours

Semantic and used consistently everywhere match state appears:

| State                    | Light                             | Dark                              |
| ------------------------ | --------------------------------- | --------------------------------- |
| Live                     | `#C11414` + pulsing dot           | `#FF6B6B` + pulsing dot           |
| Half-time                | `#8A5A00`                         | `#F0B429`                         |
| Finished                 | `ink.500`                         | `ink.300`                         |
| Scheduled                | `info`                            | `info` dark                       |
| Postponed / cancelled    | `warning`                         | `warning` dark                    |
| Win / Draw / Loss (form) | `#0F7B3F` / `#8A8A96` / `#C11414` | `#3FD07E` / `#A1A1AE` / `#FF6B6B` |

**Form indicators must never rely on colour alone** — W/D/L glyphs accompany every chip.

### 2.6 Gradients

| Token               | Definition                            | Use                            |
| ------------------- | ------------------------------------- | ------------------------------ |
| `gradient.brand`    | `#D80000` → `#8F0000`, 135°           | Primary buttons, hero overlays |
| `gradient.matchday` | `#4A0000` → `#0E0E10`, 180°           | Match-day hero, countdown      |
| `gradient.scrim`    | `transparent` → `rgba(14,14,16,0.85)` | Text over photography          |

**`gradient.scrim` is mandatory behind any text over an image.** Photography is unpredictable;
without a scrim, contrast is not guaranteed.

### 2.7 Verified accessibility

All values computed with the WCAG 2.1 relative-luminance formula:

| Pair                   | Ratio   | Grade |
| ---------------------- | ------- | ----- |
| `red.500` on white     | 5.36:1  | AA    |
| `red.500` on `ink.50`  | 5.00:1  | AA    |
| `red.600` on white     | 7.38:1  | AAA   |
| White on `red.500`     | 5.36:1  | AA    |
| White on `red.700`     | 9.69:1  | AAA   |
| `red.400` on dark `bg` | 5.90:1  | AA    |
| `red.300` on dark `bg` | 7.64:1  | AAA   |
| `ink.900` on white     | 18.71:1 | AAA   |
| `ink.500` on white     | 6.80:1  | AA    |
| `ink.300` on dark `bg` | 7.55:1  | AAA   |

**Rules that follow from these numbers:**

- `red.500` on white passes AA but not AAA — fine for buttons and large text, **not** for body
  copy. Use `red.600` for red body text on light backgrounds.
- `red.500` must **never** be used as a foreground on dark backgrounds (3.92:1, fails). Dark theme
  uses `red.400` or `red.300`.
- A high-contrast mode swaps `ink.500` → `ink.900` and `red.500` → `red.600`, reaching AAA
  throughout.

---

## 3. Typography

### 3.1 Families

| Script           | Family        | Fallbacks                         |
| ---------------- | ------------- | --------------------------------- |
| Arabic           | **Tajawal**   | `Noto Sans Arabic`, system Arabic |
| Hebrew           | **Assistant** | `Noto Sans Hebrew`, system Hebrew |
| Latin / numerals | **Inter**     | system sans                       |

All three are open-licensed, available at multiple weights, and pair well — similar x-height and
a shared geometric-humanist character.

**Numerals:** Western Arabic numerals (0–9) everywhere, including Arabic UI. Scores, times, and
league positions must be instantly scannable, and this matches the club website and the
expectations of the local audience. Numerals always render in Inter, even inside Arabic text, via
a font-feature fallback chain.

**Tabular figures are mandatory** for scores, league tables, countdowns, and prices. Proportional
digits cause visible jitter in a live-updating scoreline.

### 3.2 Type scale

Base 16 px, 1.200 (minor third) ratio.

| Token        | Size | Line height | Weight | Use                              |
| ------------ | ---- | ----------- | ------ | -------------------------------- |
| `display.lg` | 40   | 48          | 800    | Match-day hero, countdown digits |
| `display.md` | 33   | 40          | 800    | Scoreline                        |
| `heading.xl` | 28   | 36          | 700    | Screen titles                    |
| `heading.lg` | 23   | 32          | 700    | Section headers                  |
| `heading.md` | 19   | 28          | 600    | Card titles                      |
| `heading.sm` | 17   | 24          | 600    | List item titles                 |
| `body.lg`    | 17   | 26          | 400    | Article body                     |
| `body.md`    | 15   | 22          | 400    | Default UI text                  |
| `body.sm`    | 13   | 20          | 400    | Secondary text                   |
| `label.lg`   | 15   | 20          | 600    | Buttons                          |
| `label.md`   | 13   | 16          | 600    | Tabs, chips                      |
| `label.sm`   | 11   | 14          | 600    | Badges, overlines                |
| `caption`    | 11   | 16          | 400    | Timestamps, metadata             |
| `mono.md`    | 15   | 22          | 500    | Ticket references, codes         |

### 3.3 Script-specific adjustments

Arabic and Hebrew are **not** the Latin scale with different glyphs:

- **Arabic line height ×1.15.** Tajawal's ascenders and descenders need more vertical room;
  Latin-tuned leading makes Arabic feel cramped and harms readability.
- **Arabic font size ×1.05** at body sizes — Tajawal's effective x-height runs smaller than
  Inter's at the same nominal size.
- **Hebrew line height ×1.08.** Assistant is closer to Latin metrics but still benefits.
- **No faux-bold or faux-italic.** Only real weights. Synthetic emphasis is particularly damaging
  to Arabic letterforms.
- **Never letter-space Arabic.** Tracking breaks the cursive connections between letters.

### 3.4 Dynamic type

The scale respects OS text-size settings up to **200%**. Above 130%, layouts reflow: horizontal
rows become vertical stacks, and truncation is replaced by wrapping. Every screen is tested at
maximum size — a supporter who needs large text must still be able to read their ticket.

---

## 4. Spacing, radius, elevation

### 4.1 Spacing — 4 px base

`space.0` 0 · `space.1` 4 · `space.2` 8 · `space.3` 12 · `space.4` 16 · `space.5` 20 ·
`space.6` 24 · `space.8` 32 · `space.10` 40 · `space.12` 48 · `space.16` 64 · `space.20` 80

Screen gutter is `space.4` (16). Section separation is `space.6` (24). Related items sit at
`space.2` (8).

### 4.2 Radius

`radius.none` 0 · `radius.sm` 6 · `radius.md` 10 · `radius.lg` 14 · `radius.xl` 20 ·
`radius.2xl` 28 · `radius.full` 9999

Cards use `radius.lg`. Buttons use `radius.md`. Avatars and chips use `radius.full`. Ticket cards
use `radius.xl` with a notched edge (§6.4).

### 4.3 Elevation

Dark theme expresses elevation through surface lightness, not shadow — shadows are nearly
invisible on dark backgrounds and cost performance.

| Token         | Light                             | Dark                        |
| ------------- | --------------------------------- | --------------------------- |
| `elevation.0` | none                              | `surface`                   |
| `elevation.1` | `0 1px 2px rgba(18,18,20,0.06)`   | `surface.raised`            |
| `elevation.2` | `0 2px 8px rgba(18,18,20,0.08)`   | `surface.raised` + `border` |
| `elevation.3` | `0 8px 24px rgba(18,18,20,0.12)`  | `#2A2A30`                   |
| `elevation.4` | `0 16px 40px rgba(18,18,20,0.16)` | `#32323A`                   |

### 4.4 Icons and touch targets

Icon sizes: 16 / 20 / 24 / 32 / 48.

**Minimum touch target is 48 × 48 dp**, regardless of the visual size of the icon inside it. This
exceeds Apple's 44 pt guidance and matches Android's, and it is not negotiable — a large share of
usage will be one-handed, in a crowd, at a stadium.

### 4.5 Motion

| Token                  | Duration | Curve         | Use                |
| ---------------------- | -------- | ------------- | ------------------ |
| `duration.instant`     | 100 ms   | `easeOut`     | Ripples, toggles   |
| `duration.fast`        | 180 ms   | `easeOut`     | Chips, tooltips    |
| `duration.normal`      | 250 ms   | `easeInOut`   | Sheets, dialogs    |
| `duration.slow`        | 400 ms   | `easeInOut`   | Page transitions   |
| `duration.celebration` | 900 ms   | `easeOutBack` | Goal, badge earned |

**Reduced motion:** when the OS flag is set, all durations collapse to ≤ 100 ms, and looping,
parallax, and celebration animations are replaced by static states. Goal celebrations become an
instant state change — the information still arrives, the animation does not.

### 4.6 Breakpoints

`xs` 0 · `sm` 360 · `md` 600 (tablet) · `lg` 905 · `xl` 1240 (admin) · `2xl` 1440

Mobile is designed at 360 dp. The admin dashboard targets `xl`.

---

## 5. RTL — the layout requirement

Arabic is the primary language. RTL is treated as the default case in design and code, with LTR as
the variant — not the reverse.

### 5.1 Rules

1. **Never `left` / `right` in layout code.** Only `start` / `end`. This is a lint-enforced rule,
   not a convention.
2. **Mirror:** navigation direction, back arrows, chevrons, progress direction, sliders, carousel
   order, drawer side, swipe-to-action direction, list disclosure, tab order.
3. **Never mirror:** the club crest, player photographs, video playback controls, media scrubbers
   (time always flows left→right), phone numbers, and Western numerals.
4. **Football-specific:** the scoreline is always `home – away` regardless of direction; the league
   table always reads position → team → stats in reading order; the match timeline flows in the
   reading direction.
5. **Mixed content** (an Arabic sentence containing a Latin player name or a score) requires
   explicit bidirectional isolation. Without it, punctuation jumps to the wrong end of the line —
   the single most common Arabic UI bug.
6. **Icons with inherent direction** (share, reply, next) mirror. Icons with real-world
   orientation (clock, ball, whistle, camera) do not.

### 5.2 Verification

Every screen is reviewed in Arabic RTL, Hebrew RTL, and English LTR before it is considered done.
Golden tests cover all three for every shared component. Screenshots in all three directions are
attached to the pull request that introduces a screen.

---

## 6. Core components

Each component specifies every state it must implement. A component is not complete until all
listed states exist.

### 6.1 Universal states

Every interactive component: **default · hover** (admin only) **· pressed · focused · disabled ·
loading · error**.

Every data-driven surface: **loading (skeleton) · empty · error + retry · offline · populated**.

The offline state is distinct from error: it shows cached content with a "last updated" timestamp
and a persistent indicator, rather than an error message. Directly remedies Audit §5.3.

### 6.2 Buttons

| Variant     | Light                          | Dark                                |
| ----------- | ------------------------------ | ----------------------------------- |
| Primary     | `gradient.brand`, white label  | `red.400`, `ink.900` label          |
| Secondary   | `red.50` fill, `red.600` label | `#2A1516` fill, `red.300` label     |
| Tertiary    | transparent, `red.600` label   | transparent, `red.300` label        |
| Destructive | `danger` fill, white label     | `danger` dark fill, `ink.900` label |

Height 48 dp. Radius `radius.md`. Loading replaces the label with a spinner **at the same width**
so the layout does not shift.

### 6.3 News card

Cover image 16:9 with `gradient.scrim`, category chip overlaid at the start edge, `heading.md`
title (max 3 lines), `body.sm` excerpt (max 2 lines), `caption` relative timestamp. Breaking news
adds a `danger` bar at the start edge and a pulsing dot. Featured variant is full-bleed with the
title over the image.

Skeleton mirrors the exact layout — image block, two title lines, one excerpt line — so nothing
shifts when content arrives.

### 6.4 Ticket card

The highest-stakes component in the product. It is what a supporter holds up at a turnstile.

- `radius.xl` with a **notched edge** (semicircular cut-outs at the perforation line) — the
  physical-ticket metaphor makes its function immediately legible.
- Crest watermark at 6% opacity.
- Match, date, time, stadium, **gate**, stand, section, row, seat.
- QR code on a **pure white** background at ≥ 200 dp with a quiet zone — never on a tinted or
  gradient surface, and never below full contrast, because scanner reliability depends on it.
- **Screen brightness is forced to maximum while displayed.**
- Status badge using §2.5 colours.
- Apple Wallet and Google Wallet buttons in their official, unmodified styling.
- Ticket reference in `mono.md`, long-press to copy.
- **Cached offline and readable with no network.**

### 6.5 Match card

Compact: competition, date/time or live minute, home crest + name, score or "vs", away crest +
name, status chip. Live variant adds a pulsing `danger` dot and animated minute. Scores use
`display.md` with tabular figures. Team names truncate; **crests never scale below 32 dp**.

### 6.6 League table row

Position · crest · name · P · W · D · L · GD · Pts, with the five-match form strip. All numeric
columns tabular. **Bnei Sakhnin's row is highlighted** with a `red.50` (light) / `#1F1416` (dark)
background and a `red.500` start-edge bar. Qualification and relegation zones are indicated by a
start-edge colour bar **plus a legend** — never colour alone.

### 6.7 Player card

Portrait 3:4 with `gradient.scrim`, shirt number in `display.md` at the end edge, name in
`heading.sm`, position chip. Photographs are never mirrored in RTL.

### 6.8 Additional components

Bottom navigation (5 items, 48 dp targets, badge support) · app bar · tabs · chips · input fields
with accessible inline validation · select · date/time picker (Gregorian, RTL-aware) · toast ·
banner · dialog · bottom sheet · avatar · badge · skeleton · empty state (horse motif + message +
action) · error state (message + retry) · offline banner · pull-to-refresh · countdown · poll
option with result bar · loyalty points display · progress ring · leaderboard row · product card ·
cart line item · price display (agorot → shekel formatting, locale-aware).

---

## 7. Iconography and imagery

**Icons:** one family, 24 dp grid, 2 dp stroke, rounded caps. Football-specific icons (ball,
whistle, card, substitution, stadium, scarf, drum) are drawn to match. The horse motif is reserved
for brand moments — empty states, achievements, loading — never as a generic icon.

**Photography:** high-contrast, saturated, action-forward. Supporter atmosphere — crowds, scarves,
drums, colour — is as important as player action; it is the emotional core of the club's identity.
A scrim is applied under any overlaid text. Aspect ratios are fixed at 16:9 (news, video), 3:4
(player portraits), 1:1 (avatars, products) so layouts never shift as images load.

**Every image has translated alternative text.** For player photographs this is generated from
structured data (name, position, number) rather than hand-written per image.

---

## 8. Accessibility commitments

| Requirement         | Commitment                                                                                            |
| ------------------- | ----------------------------------------------------------------------------------------------------- |
| Contrast            | AA minimum throughout; AAA for body text where achievable. All values in §2.7 verified, not estimated |
| Touch targets       | 48 × 48 dp minimum                                                                                    |
| Dynamic type        | To 200%, with reflow above 130%                                                                       |
| Screen readers      | Semantic labels on every interactive element; VoiceOver and TalkBack tested in all three languages    |
| Focus               | Visible 2 dp focus ring; logical order; full keyboard navigation in admin                             |
| Colour independence | No information conveyed by colour alone — every status carries an icon or text label                  |
| Reduced motion      | Honoured; celebrations become static                                                                  |
| High contrast       | Dedicated token overrides reaching AAA                                                                |
| Captions            | Supported on video where available                                                                    |
| Errors              | Announced to screen readers, associated with their field, never colour-only                           |
| Live regions        | Score changes announced politely, not assertively — a goal should not interrupt what is being read    |

---

## 9. Token implementation

Single source of truth in `packages/design-tokens/tokens.json` (W3C Design Tokens format),
generating:

- `apps/mobile/lib/core/design/tokens.dart` — Dart constants + `ThemeData`
- `apps/admin/styles/tokens.css` — CSS custom properties + Tailwind config
- `packages/design-tokens/dist/tokens.d.ts` — typed access

**Generated files are committed and CI-verified** — a build fails if the generated output does not
match the source, so the platforms cannot silently drift apart.

```json
{
  "color": {
    "brand": {
      "500": {
        "$value": "#D80000",
        "$type": "color",
        "$description": "Crest red, sampled from official club crest"
      }
    }
  },
  "space": { "4": { "$value": "16px", "$type": "dimension" } }
}
```

Hard-coded colour or spacing literals in application code are a **lint error**.

---

## 10. The showcase screen

Per the brief, a design-system showcase screen is built **before any feature UI**, and is a Phase 1
deliverable. It renders every token and component in every state, with runtime switches for:

- Language: Arabic · Hebrew · English
- Direction: automatic from locale, with a manual override for testing
- Theme: light · dark · high contrast
- Text scale: 100% · 130% · 200%
- Motion: normal · reduced
- Component state: default · loading · empty · error · offline

It ships in debug builds only and is the artefact used for design review. **Design sign-off happens
against this screen, not against feature screens** — because fixing the system after twenty screens
are built is how design systems die.

---

## 11. Open design questions

| #   | Question                                                                                | Needed by                     |
| --- | --------------------------------------------------------------------------------------- | ----------------------------- |
| 1   | Does the club hold official brand guidelines (Pantone values, crest clear-space rules)? | Would supersede §1.2 sampling |
| 2   | Is there an approved secondary colour beyond red/black/white?                           | Phase 1                       |
| 3   | Are licensed player photographs available at consistent quality and crop?               | Phase 2                       |
| 4   | Does the club have an official Arabic wordmark for use alongside the crest?             | Phase 1                       |
| 5   | Confirm Western numerals in Arabic UI is the club's preference                          | Phase 1                       |
| 6   | Sponsor placement rules — where sponsor blocks may and may not appear                   | Phase 2                       |

---

_Revised at each phase boundary. Token changes require regenerating all platform outputs in the
same commit._
