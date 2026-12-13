# @sakhnin/design-tokens

Single source of truth for colour, typography, spacing, radius, elevation, and motion.

`tokens.json` (W3C Design Tokens format) is the only file you edit. Everything in `dist/`
is generated. See `docs/DESIGN_SYSTEM.md`.

```bash
npm run build -w @sakhnin/design-tokens   # regenerate dist/
npm run check -w @sakhnin/design-tokens   # verify dist/ matches (what CI runs)
npm test  -w @sakhnin/design-tokens       # check + invariants
```

## Outputs

| File                       | Consumer                | Shape                                               |
| -------------------------- | ----------------------- | --------------------------------------------------- |
| `dist/sakhnin_tokens.dart` | Flutter (`apps/mobile`) | `abstract final class SakhninTokens`                |
| `dist/tokens.css`          | Admin (`apps/admin`)    | CSS custom properties — light, dark, reduced-motion |
| `dist/tokens.ts`           | TypeScript consumers    | `as const` object                                   |

## Why generated files are committed

So a colour change appears in the diff of the Dart _and_ the CSS, not only in the JSON —
and so a stale generator cannot ship different values to different platforms unnoticed. CI
regenerates and diffs; a mismatch fails the build.

Editing a file in `dist/` by hand will be overwritten and will fail CI. Edit `tokens.json`.

Hard-coded colour or spacing literals in application code are a lint error. The one
sanctioned exception is `apps/api/src/shared/mail/mail.templates.ts`: email clients strip
CSS custom properties, so the brand red has to appear inline. A test asserts that literal
still equals `color.red.500`.

## Invariants

`tokens.test.mjs` asserts the things that break without anyone noticing:

- **Brand red is `#D80000`** — sampled from the crest. The legacy app's `RedSakh`
  (`#C3291C`) is a desaturated, browner red that does not match, and is rejected as a token
  value.
- **Contrast** — every semantic colour clears 4.5:1 against its own theme background;
  white on brand red clears the 3:1 large-text floor.
- **Touch target ≥ 48dp** — exceeds Apple's 44pt guidance, matches Android's. Not
  negotiable: much of the usage is one-handed, in a crowd, at a stadium.
- **Spacing is a multiple of 4**, no font size below 11px, every line height exceeds its
  font size.
- **Arabic forbids letter spacing** — tracking breaks the cursive connections between
  letters — and carries a line-height multiplier above 1, because Tajawal needs more
  vertical room than Latin-tuned leading gives it.
- **No `left`/`right` in generated CSS.** Physical properties are the classic RTL bug: they
  look correct in English and wrong in Arabic.

## Adding a token

1. Add it to `tokens.json` with a `$description` saying what it is _for_, not what it is.
2. `npm run build -w @sakhnin/design-tokens`
3. Commit `tokens.json` and the regenerated `dist/` together.

If the token has an accessibility dimension — a colour pair, a size, a duration — add an
invariant for it. A token nobody checks is a token that drifts.
