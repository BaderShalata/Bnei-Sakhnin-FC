/**
 * The club website's squad page, as a source of photos of the club's players in the club's
 * kit.
 *
 * sakhninfc.com/ara/players lists every first-team player with a studio photo in the kit,
 * cut out on a transparent background. The backend reads the page now and then, keeps a copy
 * of each photo in the club's storage, and every app loads that copy from this API:
 *
 *   /api/v1/football/club-player-photos/<the website's player id>?v=<version>
 *
 * like the provider's photos (player-photos/). The version is the start of the image's
 * SHA-256, so the path changes whenever the photo does and can be cached for a year.
 *
 * A lineup names a player the way the live data feed spells them ("I. Shviro"), and the
 * website its own way ("Itamar Shabiro"), so a lineup player is matched to the website's by
 * initial and a family name folded over the usual transliteration differences, with the
 * shirt number to settle a tie (`matchSitePlayer`). A player the rules cannot place keeps the
 * photo they had: no photo is better than somebody else's.
 */
import { z } from 'zod';

/** The page the squad is read from. Its Arabic edition carries the names in all three languages. */
export const CLUB_SITE_PLAYERS_PAGE = 'https://sakhninfc.com/ara/players';

/** The website's image resizer: the originals are 1,000-pixel PNGs of up to a megabyte. */
const CLUB_SITE_RESIZER = 'https://sakhninfc.com/_next/image';
/** Wide enough for a player's photo on any screen the apps draw one on. */
export const CLUB_SITE_PHOTO_WIDTH = 384;

/** A resized photo is tens of kilobytes. */
export const CLUB_SITE_PHOTO_MAX_BYTES = 512 * 1024;
/** An original, fetched only when the resizer fails. */
export const CLUB_SITE_ORIGINAL_MAX_BYTES = 3 * 1024 * 1024;
/** The page is about 80 KB. */
export const CLUB_SITE_PAGE_MAX_BYTES = 3 * 1024 * 1024;

const MAX_PLAYERS = 80;
const VERSION = /^[0-9a-f]{12}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export interface SitePlayer {
  id: string;
  nameAr: string;
  nameEn: string;
  nameHe: string;
  shirtNumber: number | null;
  /** The photo on the club's media host, or null when the page shows none. */
  image: string | null;
}

/** What the matching needs to know about a website player. */
export interface SitePlayerNames {
  id: string;
  nameAr: string;
  nameEn: string;
  nameHe: string;
  shirtNumber: number | null;
  /** Still on the page. A player who has left is matched by name, never by number alone. */
  listed: boolean;
}

/** What the matching knows about a lineup player. */
export interface LineupPlayerNames {
  squadNumber: number | null;
  /** The feed's name, and the club's own names for a linked squad player, in any language. */
  names: readonly string[];
}

const name = z.string().trim().max(120).catch('');
const ItemSchema = z.object({
  id: z.string().regex(UUID),
  name: z.object({ ara: name.optional(), eng: name.optional(), heb: name.optional() }),
  shirtNumber: z.number().int().min(1).max(99).nullable().optional().catch(null),
  image: z.string().max(500).nullable().optional().catch(null),
});

/**
 * The players on the squad page, from the data the page embeds for its own scripts (Next.js
 * flight data: string chunks pushed to `self.__next_f`). Empty when the page has changed
 * shape: the caller then keeps what it had rather than unlisting everyone.
 */
export function parsePlayersPage(html: string): SitePlayer[] {
  let payload = '';
  for (const m of html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)) {
    try {
      payload += JSON.parse(m[1]!) as string;
    } catch {
      // A chunk that is not a JSON string is not one of ours.
    }
  }
  const start = payload.indexOf('{"items":[');
  if (start < 0) return [];
  const json = balanced(payload, start);
  if (!json) return [];

  let items: unknown;
  try {
    items = (JSON.parse(json) as { items?: unknown }).items;
  } catch {
    return [];
  }
  if (!Array.isArray(items)) return [];

  const players: SitePlayer[] = [];
  const seen = new Set<string>();
  for (const raw of items.slice(0, MAX_PLAYERS)) {
    const parsed = ItemSchema.safeParse(raw);
    if (!parsed.success || seen.has(parsed.data.id)) continue;
    const { id, name: n, shirtNumber, image } = parsed.data;
    const nameEn = n.eng || n.ara || n.heb || '';
    if (!nameEn) continue;
    seen.add(id);
    players.push({
      id,
      nameAr: n.ara || nameEn,
      nameEn,
      nameHe: n.heb || nameEn,
      shirtNumber: shirtNumber ?? null,
      image: image && isClubMediaUrl(image) ? image : null,
    });
  }
  return players;
}

/** The JSON value starting at `start`, by bracket depth outside strings. */
function balanced(text: string, start: number): string | null {
  let depth = 0;
  let inString = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inString) {
      if (c === '\\') i++;
      else if (c === '"') inString = false;
    } else if (c === '"') inString = true;
    else if (c === '{' || c === '[') depth++;
    else if (c === '}' || c === ']') {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

/** A photo on the club's own media host, over HTTPS, and nothing else. */
export function isClubMediaUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return (
    url.protocol === 'https:' &&
    /^media-\d+\.sakhninfc\.com$/.test(url.hostname) &&
    url.port === '' &&
    url.username === '' &&
    url.password === '' &&
    url.pathname.startsWith('/media/image/')
  );
}

/** The same photo through the website's resizer, as WebP or PNG at a phone's size. */
export function resizedPhotoSource(image: string): string {
  return `${CLUB_SITE_RESIZER}?url=${encodeURIComponent(image)}&w=${CLUB_SITE_PHOTO_WIDTH}&q=75`;
}

export function isClubSitePlayerId(value: string): boolean {
  return UUID.test(value);
}

export function isClubPhotoVersion(value: string | null | undefined): value is string {
  return !!value && VERSION.test(value);
}

export function clubPhotoStorageKey(id: string, version: string): string {
  return `club-player-photos/${id}/${version}`;
}

export function hostedClubPhotoPath(id: string, version: string): string {
  return `/api/v1/football/club-player-photos/${id}?v=${version}`;
}

// ── Names ───────────────────────────────────────────────────────────────────────────────

const SCRIPT_OF: Record<string, RegExp> = {
  ar: /^[\p{Script=Arabic}\s.'’-]+$/u,
  he: /^[\p{Script=Hebrew}\s.'’"״׳-]+$/u,
  en: /^[\p{Script=Latin}\s.'’`-]+$/u,
};

/**
 * A website player's name for a lineup, in the supporter's language, the way the squad's
 * short names are written: without the given name ("أوري دهان" is "دهان", "דניאל פרסקיב"
 * is "פרסקיב", "محمد أبو النيل" is "أبو النيل"). Null when the website has no name in that
 * language's script — its Arabic for a few players is the Latin name — so the caller keeps
 * the name it had.
 */
export function siteShortName(
  player: { nameAr: string; nameEn: string; nameHe: string },
  locale: string,
): string | null {
  const lang = locale.slice(0, 2);
  const full = (lang === 'ar' ? player.nameAr : lang === 'he' ? player.nameHe : player.nameEn)
    .replace(/\s+/g, ' ')
    .trim();
  const script = SCRIPT_OF[lang];
  if (!full || !script?.test(full)) return null;
  const parts = full.split(' ');
  if (parts.length === 1) return full;
  // In Latin the family name is the last part ("Daniel George Paraschiv"); in Arabic and
  // Hebrew it can be several ("ابو يونس", "אבו ריא"), so only the given name goes.
  return lang === 'en' ? parts[parts.length - 1]! : parts.slice(1).join(' ');
}

// ── Matching ────────────────────────────────────────────────────────────────────────────

const LATIN = /^[\p{Script=Latin}\s.'’`-]+$/u;

/** Lower-case Latin letters and spaces, accents dropped. */
function fold(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z\s.]/g, '')
    .trim();
}

/**
 * A name's consonant outline, so that two spellings of one Arabic or Hebrew name agree:
 * vowels and h dropped, b/p/v/w, c/k/q, g/j and s/z each one letter, doubles collapsed.
 * "Shviro" and "Shabiro" are both "sbr"; "Tagi" and "Taji" both "tg"; "Bushnaq" and
 * "Boshank" both "bsnk". Y is kept, except in "iy" ("Riya" is "Ria"), so that "Ganayim"
 * stays apart from "Ganame".
 */
export function skeleton(word: string): string {
  const out = word
    .replace(/ph/g, 'f')
    .replace(/iy/g, 'i')
    .replace(/[aeiouh]/g, '')
    .replace(/[pvw]/g, 'b')
    .replace(/[cq]/g, 'k')
    .replace(/j/g, 'g')
    .replace(/z/g, 's');
  return out.replace(/(.)\1+/g, '$1');
}

function letter(c: string | undefined): string {
  if (!c) return '';
  return skeleton(c) || c; // a vowel initial stays itself
}

interface LatinName {
  /** The first letter of the first name, when the name has more than one part. */
  initial: string | null;
  family: string;
}

function latinName(value: string): LatinName | null {
  const parts = fold(value)
    .split(/[\s.]+/)
    .filter((p) => p.length > 0);
  if (parts.length === 0) return null;
  if (parts.length === 1) return { initial: null, family: skeleton(parts[0]!) };
  return { initial: letter(parts[0]![0]), family: skeleton(parts.slice(1).join('')) };
}

function familiesAgree(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  // "D. Paraschiv" against "Daniel George Paraschiv": the feed drops middle names.
  return short.length >= 3 && long.endsWith(short);
}

function latinAgree(a: string, b: string): boolean {
  const x = latinName(a);
  const y = latinName(b);
  if (!x || !y) return false;
  if (x.initial && y.initial && x.initial !== y.initial) return false;
  if (!x.initial || !y.initial) return x.family === y.family && x.family.length >= 3;
  return familiesAgree(x.family, y.family);
}

/** Arabic or Hebrew, compared whole: marks, tatweel and spaces dropped, letter forms unified. */
function scriptKey(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/ـ/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\s.'’-]+/g, '');
}

/**
 * Whether two names can be one person's: two Latin names by initial and family name, two
 * Arabic or Hebrew names whole, and a Latin name never with one in another script.
 */
export function namesAgree(a: string, b: string): boolean {
  const x = a.trim();
  const y = b.trim();
  if (!x || !y) return false;
  const latinX = LATIN.test(x);
  const latinY = LATIN.test(y);
  if (latinX && latinY) return latinAgree(x, y);
  if (latinX || latinY) return false;
  const kx = scriptKey(x);
  return kx.length >= 2 && kx === scriptKey(y);
}

function initialsAgree(names: readonly string[], site: SitePlayerNames): boolean {
  const siteInitial = latinName(site.nameEn)?.initial;
  if (!siteInitial) return false;
  return names.some((n) => {
    const initial = LATIN.test(n.trim()) ? latinName(n)?.initial : null;
    return !!initial && initial === siteInitial;
  });
}

/**
 * The website's player for a player in one of the club's lineups, or null when it cannot be
 * told with confidence.
 *
 *   1. One website player whose name agrees: them, whatever the number.
 *   2. Several: the one wearing the same number, if exactly one does.
 *   3. None: the one player still on the page with the same number, if their initial agrees.
 *      (The website's English spelling can be wrong outright, e.g. its "Ahmad Ebraheim"
 *      for Ahmad Salman; the number and initial still place him.)
 */
export function matchSitePlayer<T extends SitePlayerNames>(
  entry: LineupPlayerNames,
  site: readonly T[],
): T | null {
  const names = entry.names.filter((n) => n.trim().length > 0);
  const hits = site.filter((s) =>
    names.some((n) => [s.nameEn, s.nameAr, s.nameHe].some((m) => namesAgree(n, m))),
  );
  if (hits.length === 1) return hits[0]!;
  if (hits.length > 1) {
    const sameNumber = hits.filter(
      (s) => entry.squadNumber !== null && s.shirtNumber === entry.squadNumber,
    );
    return sameNumber.length === 1 ? sameNumber[0]! : null;
  }
  if (entry.squadNumber === null) return null;
  const byNumber = site.filter((s) => s.listed && s.shirtNumber === entry.squadNumber);
  if (byNumber.length === 1 && initialsAgree(names, byNumber[0]!)) return byNumber[0]!;
  return null;
}
