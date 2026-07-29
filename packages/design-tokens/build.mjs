#!/usr/bin/env node
/**
 * Generates platform outputs from tokens.json.
 *
 *   node build.mjs           write dist/
 *   node build.mjs --check   verify dist/ matches tokens.json, exit 1 if not
 *
 * The --check mode is what CI runs. Generated files are committed rather than built on
 * demand, so a reviewer can see a colour change in the diff of the Dart and CSS files, not
 * only in the JSON — and so a stale generator cannot silently ship different values to
 * different platforms.
 *
 * Deliberately dependency-free. A token pipeline that breaks because a build tool had a
 * major release is a bad trade for what is fundamentally a JSON-to-text transform.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const DIST = join(HERE, 'dist');
// Dart output lives in lib/, not dist/, because a Dart package's public API must sit
// under lib/ for `path:` dependencies to resolve. apps/mobile depends on this directly
// rather than having generated files copied into it, which would create a second copy
// that can drift.
const DART_DIR = join(HERE, 'lib');
const tokens = JSON.parse(readFileSync(join(HERE, 'tokens.json'), 'utf8'));

const BANNER_LINES = [
  'GENERATED FILE — DO NOT EDIT.',
  '',
  'Source: packages/design-tokens/tokens.json',
  'Regenerate: npm run build -w @sakhnin/design-tokens',
  '',
  'Edits here are overwritten and will fail CI, which regenerates and diffs.',
];

const banner = (comment) =>
  BANNER_LINES.map((l) => (l ? `${comment} ${l}` : comment)).join('\n');

/** camelCase for Dart/TS identifiers: "display-lg" -> "displayLg", "2xl" -> "s2xl". */
const camel = (key) => {
  const c = key.replace(/[-_](.)/g, (_, ch) => ch.toUpperCase());
  return /^\d/.test(c) ? `s${c}` : c;
};

const hexToDart = (hex) => `0xFF${hex.replace('#', '').toUpperCase()}`;

// ---------------------------------------------------------------------------
// Flatten helpers
// ---------------------------------------------------------------------------

/** Walks a token subtree, yielding [path[], value] for every node carrying $value. */
function* walk(node, path = []) {
  for (const [key, child] of Object.entries(node)) {
    if (key.startsWith('$')) continue;
    if (child && typeof child === 'object') {
      if ('$value' in child) yield [[...path, key], child.$value];
      else yield* walk(child, [...path, key]);
    }
  }
}

const collect = (subtree) => [...walk(subtree ?? {})];

// ---------------------------------------------------------------------------
// Dart (Flutter)
// ---------------------------------------------------------------------------

function buildDart() {
  const lines = [
    banner('//'),
    '',
    '// ignore_for_file: constant_identifier_names',
    '',
    "import 'dart:ui';",
    '',
    'abstract final class SakhninTokens {',
    '  const SakhninTokens._();',
    '',
  ];

  lines.push('  // ---- Colour ----');
  for (const [path, value] of collect(tokens.color)) {
    if (typeof value !== 'string') continue;
    lines.push(`  static const Color ${camel(path.join('-'))} = Color(${hexToDart(value)});`);
  }

  lines.push('', '  // ---- Spacing ----');
  for (const [path, value] of collect(tokens.space)) {
    lines.push(`  static const double space${path.join('')} = ${Number(value)};`);
  }

  lines.push('', '  // ---- Radius ----');
  for (const [path, value] of collect(tokens.radius)) {
    lines.push(
      `  static const double radius${cap(camel(path.join('-')))} = ${Number(value)};`,
    );
  }

  lines.push('', '  // ---- Icon sizes ----');
  for (const [path, value] of collect(tokens.icon)) {
    lines.push(`  static const double icon${cap(camel(path.join('-')))} = ${Number(value)};`);
  }

  lines.push(
    '',
    '  // ---- Touch target ----',
    `  /// ${tokens.touchTarget.minimum.$description}`,
    `  static const double touchTargetMinimum = ${tokens.touchTarget.minimum.$value};`,
  );

  lines.push('', '  // ---- Motion ----');
  for (const [path, value] of collect(tokens.duration)) {
    lines.push(
      `  static const Duration duration${cap(camel(path.join('-')))} = Duration(milliseconds: ${Number(value)});`,
    );
  }

  lines.push('', '  // ---- Breakpoints ----');
  for (const [path, value] of collect(tokens.breakpoint)) {
    lines.push(
      `  static const double breakpoint${cap(camel(path.join('-')))} = ${Number(value)};`,
    );
  }

  lines.push('', '  // ---- Type scale ----');
  for (const [path, value] of collect(tokens.font.scale)) {
    const n = cap(camel(path.join('-')));
    lines.push(`  static const double fontSize${n} = ${value.size};`);
    lines.push(`  static const double lineHeight${n} = ${value.lineHeight};`);
    lines.push(`  static const int fontWeight${n} = ${value.weight};`);
  }

  lines.push('', '  // ---- Per-script adjustments ----');
  for (const [path, value] of collect(tokens.font.script)) {
    const n = cap(camel(path.join('-')));
    lines.push(
      `  static const double ${lower(n)}LineHeightMultiplier = ${value.lineHeightMultiplier};`,
    );
    lines.push(`  static const double ${lower(n)}SizeMultiplier = ${value.sizeMultiplier};`);
    lines.push(
      `  static const bool ${lower(n)}AllowLetterSpacing = ${value.allowLetterSpacing};`,
    );
  }

  lines.push('', '  // ---- Font families ----');
  for (const [path, value] of collect(tokens.font.family)) {
    const n = cap(camel(path.join('-')));
    lines.push(
      `  static const List<String> fontFamily${n} = <String>[${value.map((f) => `'${f}'`).join(', ')}];`,
    );
  }

  lines.push('}', '');
  return lines.join('\n');
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);

// ---------------------------------------------------------------------------
// CSS (admin dashboard)
// ---------------------------------------------------------------------------

function buildCss() {
  const light = [];
  const dark = [];

  for (const [path, value] of collect(tokens.color)) {
    const name = `--color-${path.join('-')}`;
    if (typeof value === 'string') light.push(`  ${name}: ${value};`);
  }

  // Theme-varying colours resolve per theme rather than being duplicated at call sites.
  for (const group of ['semantic', 'surface', 'form', 'brand', 'card']) {
    for (const [key, node] of Object.entries(tokens.color[group] ?? {})) {
      if (key.startsWith('$')) continue;
      if (node.light?.$value) {
        light.push(`  --color-${group}-${key}: ${node.light.$value};`);
        dark.push(`    --color-${group}-${key}: ${node.dark.$value};`);
      }
    }
  }

  for (const [path, value] of collect(tokens.space))
    light.push(`  --space-${path.join('-')}: ${value}px;`);
  for (const [path, value] of collect(tokens.radius))
    light.push(`  --radius-${path.join('-')}: ${value}px;`);
  for (const [path, value] of collect(tokens.icon))
    light.push(`  --icon-${path.join('-')}: ${value}px;`);
  for (const [path, value] of collect(tokens.breakpoint))
    light.push(`  --breakpoint-${path.join('-')}: ${value}px;`);
  for (const [path, value] of collect(tokens.duration))
    light.push(`  --duration-${path.join('-')}: ${value}ms;`);

  light.push(`  --touch-target-minimum: ${tokens.touchTarget.minimum.$value}px;`);

  for (const [path, value] of collect(tokens.font.scale)) {
    const n = path.join('-');
    light.push(`  --font-size-${n}: ${value.size}px;`);
    light.push(`  --line-height-${n}: ${value.lineHeight}px;`);
    light.push(`  --font-weight-${n}: ${value.weight};`);
  }

  for (const [path, value] of collect(tokens.font.family)) {
    light.push(
      `  --font-family-${path.join('-')}: ${value.map((f) => (f.includes(' ') ? `'${f}'` : f)).join(', ')};`,
    );
  }

  for (const [name, node] of Object.entries(tokens.gradient)) {
    if (name.startsWith('$')) continue;
    const g = node.$value;
    light.push(`  --gradient-${name}: linear-gradient(${g.angle}deg, ${g.from}, ${g.to});`);
  }

  for (const [key, node] of Object.entries(tokens.elevation)) {
    if (key.startsWith('$')) continue;
    light.push(`  --elevation-${key}: ${node.$value.light};`);
  }

  return [
    banner('/*') + ' */',
    '',
    ':root {',
    ...light,
    '}',
    '',
    '/* Dark theme. Elevation is expressed through surface lightness, not shadow. */',
    '@media (prefers-color-scheme: dark) {',
    '  :root {',
    ...dark,
    '  }',
    '}',
    '',
    ':root[data-theme="dark"] {',
    ...dark.map((l) => l.replace(/^ {4}/, '  ')),
    '}',
    '',
    ':root[data-theme="light"] {',
    ...Object.entries(tokens.color.surface)
      .filter(([k]) => !k.startsWith('$'))
      .map(([k, n]) => `  --color-surface-${k}: ${n.light.$value};`),
    '}',
    '',
    '/* Reduced motion: durations collapse; celebration animations become state changes. */',
    '@media (prefers-reduced-motion: reduce) {',
    '  :root {',
    ...collect(tokens.duration).map(
      ([path]) =>
        `    --duration-${path.join('-')}: ${tokens.duration.reducedMotionCap.$value}ms;`,
    ),
    '  }',
    '}',
    '',
  ].join('\n');
}

// ---------------------------------------------------------------------------
// TypeScript (admin dashboard, API email templates)
// ---------------------------------------------------------------------------

function buildTs() {
  return [
    banner('//'),
    '',
    `export const tokens = ${JSON.stringify(toPlainObject(tokens), null, 2)} as const;`,
    '',
    'export type Tokens = typeof tokens;',
    '',
  ].join('\n');
}

/** Strips $-metadata, collapsing {$value: x} to x. */
function toPlainObject(node) {
  if (node === null || typeof node !== 'object') return node;
  if ('$value' in node) return toPlainObject(node.$value);
  const out = {};
  for (const [key, child] of Object.entries(node)) {
    if (key.startsWith('$')) continue;
    out[camel(key)] = toPlainObject(child);
  }
  return out;
}

// ---------------------------------------------------------------------------

const OUTPUTS = [
  [join(DART_DIR, 'sakhnin_tokens.dart'), buildDart()],
  [join(DIST, 'tokens.css'), buildCss()],
  [join(DIST, 'tokens.ts'), buildTs()],
];

const checkOnly = process.argv.includes('--check');

if (checkOnly) {
  let stale = [];
  for (const [path, content] of OUTPUTS) {
    if (!existsSync(path) || readFileSync(path, 'utf8') !== content) {
      stale.push(path.replace(HERE + '/', ''));
    }
  }
  if (stale.length > 0) {
    console.error('Design token output is out of date:');
    for (const name of stale) console.error(`  - ${name}`);
    console.error('\nRun: npm run build -w @sakhnin/design-tokens');
    process.exit(1);
  }
  console.log(`Design tokens up to date (${OUTPUTS.length} outputs).`);
} else {
  mkdirSync(DIST, { recursive: true });
  mkdirSync(DART_DIR, { recursive: true });
  for (const [path, content] of OUTPUTS) {
    writeFileSync(path, content);
    console.log(`  ${path.replace(HERE + '/', '')}`);
  }
}
