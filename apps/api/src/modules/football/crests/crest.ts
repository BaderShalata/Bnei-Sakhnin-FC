/**
 * Team crests the club serves itself.
 *
 * The provider's logos live on its own image host. An app that loaded them from there would
 * have every supporter's phone call the provider, which is exactly what the live data feed
 * exists to prevent. Instead the backend downloads each logo once, keeps a copy in the club's
 * storage, and every app loads that copy from this API.
 *
 * `teams.crest_url` therefore holds one of three things:
 *
 *   - nothing;
 *   - an absolute URL someone supplied (the seed, an editor): left exactly as it is;
 *   - the path of the club's own copy, `/api/v1/football/teams/<id>/crest?v=<version>`,
 *     relative to this API's origin. The version is the start of the image's SHA-256, so the
 *     path changes whenever the image does and can be cached for a year.
 *
 * A provider URL is never stored, and never leaves the API in a response.
 */

/**
 * The only hosts a crest is ever downloaded from: API-Football's image host, and the two the
 * club website's data points at — the Israel Football Association's (the logos the website
 * shows) and the website's own media server (a logo its staff uploaded).
 */
export const CREST_SOURCE_HOSTS: readonly string[] = [
  'media.api-sports.io',
  'static.football.co.il',
  'media-1.sakhninfc.com',
];

/** A club crest is a few kilobytes; anything near this is not one. */
export const CREST_MAX_BYTES = 512 * 1024;

export type CrestImageType = 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif';

export const CREST_IMAGE_TYPES: ReadonlySet<string> = new Set<CrestImageType>([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]);

const VERSION = /^[0-9a-f]{12}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isTeamId(value: string): boolean {
  return UUID.test(value);
}

function ascii(bytes: Uint8Array, start: number, length: number): string {
  return String.fromCharCode(...bytes.subarray(start, start + length));
}

/**
 * What the bytes are, read from their signature and never from what the sender claims.
 *
 * Raster formats only. An SVG can carry script, and these are served from the API's own
 * origin, so an SVG or anything else that is not one of these four is refused.
 */
export function sniffCrestType(bytes: Uint8Array): CrestImageType | null {
  const b = bytes;
  if (
    b.length >= 8 &&
    b[0] === 0x89 &&
    ascii(b, 1, 3) === 'PNG' &&
    b[4] === 0x0d &&
    b[5] === 0x0a &&
    b[6] === 0x1a &&
    b[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length >= 12 && ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') {
    return 'image/webp';
  }
  if (b.length >= 6 && (ascii(b, 0, 6) === 'GIF87a' || ascii(b, 0, 6) === 'GIF89a')) {
    return 'image/gif';
  }
  return null;
}

/**
 * A logo URL the backend may download: https, on the provider's image host, and nothing
 * else. The URL arrives inside a provider payload, so this is also what stops a tampered
 * payload from pointing the backend at an internal address.
 */
export function isCrestSource(url: string | null | undefined): url is string {
  if (!url) return false;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  return (
    parsed.protocol === 'https:' &&
    parsed.username === '' &&
    parsed.password === '' &&
    parsed.port === '' &&
    CREST_SOURCE_HOSTS.includes(parsed.hostname.toLowerCase())
  );
}

/** Is this the provider's own address — the kind of crest URL that must never be shown? */
export function isProviderUrl(url: string): boolean {
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return false;
  }
  return (
    host === 'api-sports.io' ||
    host.endsWith('.api-sports.io') ||
    host === 'api-football.com' ||
    host.endsWith('.api-football.com')
  );
}

/** Marks a stored crest_url as the provider's, in a database filter. */
export const PROVIDER_URL_MARK = 'api-sports.io';

/** Does this team still want a crest the club can host — none yet, or the provider's? */
export function wantsHostedCrest(crestUrl: string | null): boolean {
  return !crestUrl || isProviderUrl(crestUrl);
}

export function hostedCrestPath(teamId: string, version: string): string {
  return `/api/v1/football/teams/${teamId}/crest?v=${version}`;
}

/** The version of the club's own copy, or null when the stored value is not one of ours. */
export function hostedCrestVersion(teamId: string, crestUrl: string | null): string | null {
  if (!crestUrl) return null;
  const prefix = `/api/v1/football/teams/${teamId}/crest?v=`;
  if (!crestUrl.startsWith(prefix)) return null;
  const version = crestUrl.slice(prefix.length);
  return VERSION.test(version) ? version : null;
}

export function crestStorageKey(teamId: string, version: string): string {
  return `crests/${teamId}/${version}`;
}

/**
 * What a response says about a team's crest.
 *
 * The club's own copy goes out as its path, relative to this API, for the app to resolve
 * against the API's address. A provider URL never goes out at all: until the club has its own
 * copy, the app shows its placeholder rather than fetch the image from the provider.
 */
export function publicCrestUrl(crestUrl: string | null): string | null {
  if (!crestUrl) return null;
  return isProviderUrl(crestUrl) ? null : crestUrl;
}
