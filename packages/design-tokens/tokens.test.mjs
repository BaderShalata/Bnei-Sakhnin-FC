#!/usr/bin/env node
/**
 * Token invariants.
 *
 * These check the things a designer or developer could plausibly break without noticing:
 * contrast falling below the accessibility floor, the brand red drifting back to the
 * legacy value, a touch target shrinking, or a platform output going missing.
 *
 * Plain Node, no test framework — the package has no dependencies and this keeps it that
 * way. Run with `npm test -w @sakhnin/design-tokens`.
 */
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const tokens = JSON.parse(readFileSync(join(HERE, 'tokens.json'), 'utf8'));

let failures = 0;
const check = (name, condition, detail = '') => {
  if (condition) {
    console.log(`  ok   ${name}`);
  } else {
    console.error(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`);
    failures += 1;
  }
};

// --- contrast ---------------------------------------------------------------

const srgbToLinear = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

function luminance(hex) {
  const n = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255);
  return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
}

function contrast(a, b) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

console.log('\nBrand integrity');
check(
  "brand red is the club red of the club's first app, RedSakh #C3291C",
  tokens.color.red['500'].$value === '#C3291C',
  `found ${tokens.color.red['500'].$value}`,
);
check(
  'the crest artwork red is kept apart, at the value measured from crest.png',
  tokens.color.crestArt.$value === '#D80000',
  `found ${tokens.color.crestArt.$value}`,
);
/** Every $value in the tree, flattened — documentation excluded. */
function* allValues(node) {
  if (node === null || typeof node !== 'object') return;
  for (const [key, child] of Object.entries(node)) {
    if (key === '$value') {
      yield* typeof child === 'object' ? Object.values(child).map(String) : [String(child)];
    } else if (!key.startsWith('$')) {
      yield* allValues(child);
    }
  }
}

// Scans values only, so a $description may name the crest red to explain it. The crest
// artwork's red is for meeting the crest image and nothing else: anywhere but its own
// token it would be a second brand red beside the club's.
const values = [...allValues({ ...tokens, color: { ...tokens.color, crestArt: null } })]
  .join(' ')
  .toUpperCase();
check(
  'the crest artwork red #D80000 is not used as any other token value',
  !values.includes('D80000'),
  'the brand red is the club red; the crest red only meets the crest image',
);

console.log('\nContrast (WCAG AA body text = 4.5:1)');
const lightBg = tokens.color.surface.bg.light.$value;
const darkBg = tokens.color.surface.bg.dark.$value;

for (const [name, node] of Object.entries(tokens.color.semantic)) {
  if (name.startsWith('$')) continue;
  const l = contrast(node.light.$value, lightBg);
  const d = contrast(node.dark.$value, darkBg);
  check(`semantic.${name} light ${l.toFixed(2)}:1`, l >= 4.5);
  check(`semantic.${name} dark  ${d.toFixed(2)}:1`, d >= 4.5);
}

const bodyLight = contrast(tokens.color.ink['900'].$value, lightBg);
check(`ink.900 on light background ${bodyLight.toFixed(2)}:1`, bodyLight >= 4.5);

const onRed = contrast(tokens.color.white.$value, tokens.color.red['500'].$value);
check(
  `white on brand red ${onRed.toFixed(2)}:1 (large text / 3:1 floor)`,
  onRed >= 3,
  'buttons use label-lg at weight 600, which qualifies as large text',
);

console.log('\nTheme-resolved brand');
{
  const b = tokens.color.brand.primary;
  const on = tokens.color.brand.onPrimary;
  const lightC = contrast(on.light.$value, b.light.$value);
  const darkC = contrast(on.dark.$value, b.dark.$value);
  check(`brand primary light ${lightC.toFixed(2)}:1`, lightC >= 4.5);
  check(`brand primary dark  ${darkC.toFixed(2)}:1`, darkC >= 4.5);

  // The whole reason this token exists: picking a red step by hand is correct in one
  // theme and wrong in the other. The admin login button used red.600 on a dark
  // background until this was added.
  check(
    'brand primary differs between themes',
    b.light.$value !== b.dark.$value,
    'a single brand step cannot be correct in both themes',
  );
  check(
    `brand primary is readable against the dark background`,
    contrast(b.dark.$value, tokens.color.surface.bg.dark.$value) >= 3,
  );
}

console.log('\nDisciplinary cards');
{
  // A card is identified by its fill, but the fill alone cannot be relied on against an
  // arbitrary surface — hence the outline. What must hold is that yellow and red are
  // clearly distinguishable from each other, which is the distinction that carries
  // meaning in a match timeline.
  const y = tokens.color.card.yellow;
  const r = tokens.color.card.red;
  check(
    'yellow and red cards differ in both themes',
    y.light.$value !== r.light.$value && y.dark.$value !== r.dark.$value,
  );
  check(
    `card yellow is not the warning colour ${tokens.color.semantic.warning.light.$value}`,
    y.light.$value !== tokens.color.semantic.warning.light.$value,
    'the darkened warning amber reads as brown, not as a yellow card',
  );
  const outlineOnYellow = contrast(tokens.color.card.outline.light.$value, y.light.$value);
  check(`card outline on yellow ${outlineOnYellow.toFixed(2)}:1`, outlineOnYellow >= 3);
}

console.log('\nAccessibility floors');
check(
  'minimum touch target is at least 48dp',
  tokens.touchTarget.minimum.$value >= 48,
  'Android guidance and the stadium use case both require 48',
);
check(
  'reduced-motion cap is at most 100ms',
  tokens.duration.reducedMotionCap.$value <= 100,
  'anything longer still reads as animation to a motion-sensitive user',
);

console.log('\nScale integrity');
const spaceValues = Object.entries(tokens.space)
  .filter(([k]) => !k.startsWith('$'))
  .map(([, v]) => v.$value);
check(
  'every spacing step is a multiple of 4',
  spaceValues.every((v) => v % 4 === 0),
  `found ${spaceValues.filter((v) => v % 4 !== 0).join(', ')}`,
);

const sizes = Object.entries(tokens.font.scale)
  .filter(([k]) => !k.startsWith('$'))
  .map(([, v]) => v.$value.size);
check('no font size below 11px', Math.min(...sizes) >= 11);

for (const [name, node] of Object.entries(tokens.font.scale)) {
  if (name.startsWith('$')) continue;
  const { size, lineHeight } = node.$value;
  check(`${name} line height (${lineHeight}) exceeds size (${size})`, lineHeight > size);
}

console.log('\nRTL rules');
check(
  'Arabic forbids letter spacing',
  tokens.font.script.arabic.$value.allowLetterSpacing === false,
  'tracking breaks the cursive connections between Arabic letters',
);
check(
  'Arabic line height multiplier is above 1',
  tokens.font.script.arabic.$value.lineHeightMultiplier > 1,
  'Tajawal needs more vertical room than Latin-tuned leading provides',
);

console.log('\nFloodlight & Tifo');
{
  const ramp = Object.entries(tokens.color.red)
    .filter(([k]) => !k.startsWith('$'))
    .map(([, v]) => v.$value);
  const field = tokens.color.field;

  // The world's whole claim on colour is "club red owns whole fields". It holds only while
  // those fields are the club's red: a field built from a red that is not on the ramp is
  // how a second, slightly different brand red gets in.
  for (const role of ['top', 'bottom']) {
    for (const theme of ['light', 'dark']) {
      check(
        `field.${role}.${theme} is a red ramp value`,
        ramp.includes(field[role][theme].$value),
        `${field[role][theme].$value} is not on the red ramp`,
      );
    }
  }
  check(
    'field.hairline.light is a red ramp value',
    ramp.includes(field.hairline.light.$value),
  );
  check(
    'the day field is the contract lacquer, crest red deepening to red.800',
    field.top.light.$value === tokens.color.red['500'].$value &&
      field.bottom.light.$value === tokens.color.red['800'].$value,
  );

  /** `fg` laid over `bg` at `alpha`, as the painter composites it. */
  const over = (fg, alpha, bg) => {
    const ch = (hex, i) => parseInt(hex.replace('#', '').slice(i, i + 2), 16);
    return `#${[0, 2, 4]
      .map((i) => Math.round(ch(fg, i) * alpha + ch(bg, i) * (1 - alpha)))
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')}`;
  };

  // The lightest point of a field is its top, under the sheen at full strength, and at
  // night under the beam as well. Text that clears 4.5:1 there clears it everywhere on the
  // field, so this is the one place the pair has to be measured.
  for (const theme of ['light', 'dark']) {
    let lit = over(
      tokens.color.floodlight.sheen.$value,
      tokens.opacity.sheen[theme].$value,
      field.top[theme].$value,
    );
    if (theme === 'dark') {
      lit = over(tokens.color.floodlight.beam.$value, tokens.opacity.beam.$value, lit);
    }
    for (const role of ['on', 'onMuted']) {
      const fg = field[role][theme].$value;
      const atTop = contrast(fg, lit);
      const atBottom = contrast(fg, field.bottom[theme].$value);
      check(`field.${role} ${theme} under the sheen ${atTop.toFixed(2)}:1`, atTop >= 4.5);
      check(
        `field.${role} ${theme} at the deep end ${atBottom.toFixed(2)}:1`,
        atBottom >= 4.5,
      );
    }
  }

  // The page changes from white to sunlit concrete in the app, so everything that was
  // measured against white is measured again against the colour it now sits on.
  const page = tokens.color.stand.page;
  check(
    'the stand is the contract concrete and stand black',
    page.light.$value === tokens.color.ink['50'].$value &&
      page.dark.$value === tokens.color.surface.bg.dark.$value,
  );
  for (const theme of ['light', 'dark']) {
    for (const [name, node] of Object.entries(tokens.color.semantic)) {
      if (name.startsWith('$')) continue;
      const c = contrast(node[theme].$value, page[theme].$value);
      check(`semantic.${name} on the ${theme} stand ${c.toFixed(2)}:1`, c >= 4.5);
    }
    const p = contrast(tokens.color.brand.primary[theme].$value, page[theme].$value);
    check(`brand primary on the ${theme} stand ${p.toFixed(2)}:1`, p >= 4.5);
  }
  const muted = contrast(tokens.color.ink['500'].$value, page.light.$value);
  check(`ink.500 muted text on concrete ${muted.toFixed(2)}:1`, muted >= 4.5);

  for (const theme of ['light', 'dark']) {
    const s = tokens.opacity.sheen[theme].$value;
    check(
      `sheen ${theme} is a sheen, not a wash (${s})`,
      s > 0 && s <= 0.25,
      'above a quarter it stops reading as light on lacquer and starts reading as pink',
    );
  }

  const { tile, gutter, radius } = Object.fromEntries(
    Object.entries(tokens.tifo)
      .filter(([k]) => !k.startsWith('$'))
      .map(([k, v]) => [k, v.$value]),
  );
  check(
    `tifo gutters are tight (${gutter} of ${tile})`,
    gutter > 0 && gutter <= tile / 4,
    'wide gutters turn a mosaic into a grid of separate tiles',
  );
  check(
    `tifo cards are rounded, never pills (${radius} of ${tile})`,
    radius > 0 && radius < tile / 2,
  );

  const rail = tokens.rail;
  check(
    `the stand rail holds a 48dp seat (${rail.height.$value})`,
    rail.height.$value >= tokens.touchTarget.minimum.$value + 2 * tokens.space['1'].$value,
  );
  check('the lit seat fits inside the rail', rail.seatRadius.$value <= rail.radius.$value);
  check(
    `the rail's elevation is a step on the scale (${rail.elevation.$value})`,
    String(rail.elevation.$value) in tokens.elevation,
  );

  const d = (k) => tokens.duration[k].$value;
  check('the short intro is shorter than the full one', d('introShort') < d('introFull'));
  check(
    `the full intro stays under six seconds (${d('introFull')}ms)`,
    d('introFull') <= 6000,
    // The club asked for a longer show (2026-12-01), and a tap skips it at any moment;
    // past six seconds it is in the way of a supporter who opened the app for the score.
    'it plays on every cold start; past that it is in the way',
  );
  check('a digit roll is press-fast', d('digitRoll') <= d('fast'));
  check('a seat glide is no slower than a normal change', d('seatGlide') <= d('normal'));
  check('one card turns well inside the short intro', d('tileTurn') * 2 < d('introShort'));

  for (const size of ['scoreboard-hero', 'scoreboard-compact']) {
    check(
      `${size} is a weight-800 scoreboard figure`,
      tokens.font.scale[size]?.$value.weight === 800,
    );
  }
}

console.log('\nGenerated output');
// Dart lives in lib/ because a Dart package's public API must sit there for `path:`
// dependencies to resolve; CSS and TS live in dist/.
for (const rel of ['lib/sakhnin_tokens.dart', 'dist/tokens.css', 'dist/tokens.ts']) {
  const path = join(HERE, rel);
  check(`${rel} exists`, existsSync(path));
  if (existsSync(path)) {
    check(
      `${rel} carries the do-not-edit banner`,
      readFileSync(path, 'utf8').includes('DO NOT EDIT'),
    );
  }
}

const css = existsSync(join(HERE, 'dist', 'tokens.css'))
  ? readFileSync(join(HERE, 'dist', 'tokens.css'), 'utf8')
  : '';
check('CSS output uses no left/right physical properties', !/:\s*(left|right)\b/.test(css));

console.log(
  failures === 0 ? '\nAll token invariants hold.\n' : `\n${failures} invariant(s) violated.\n`,
);
process.exit(failures === 0 ? 0 : 1);
