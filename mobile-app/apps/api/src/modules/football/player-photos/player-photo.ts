/**
 * Player photos the club serves itself: the same arrangement as team crests (crests/crest.ts).
 *
 * The live data feed names every player in a lineup, and the provider keeps a photo of most
 * of them on its image host. An app loading them from there would put every supporter's phone
 * in touch with the provider, so the backend downloads each photo once, keeps a copy in the
 * club's storage, and every app loads that copy from this API:
 *
 *   /api/v1/football/player-photos/<the provider's player id>?v=<version>
 *
 * The version is the start of the image's SHA-256, so the path changes whenever the photo
 * does and can be cached for a year. A provider URL is never stored and never leaves the API.
 *
 * The provider answers for a player it has no photo of with one generic silhouette, the same
 * bytes for everyone. On a pitch, eleven identical silhouettes say nothing a shirt number does
 * not, so the silhouette is recognised and recorded as "no photo" (FeedPlayerPhoto.version
 * null), and the app draws the number instead.
 */
import { feedId } from '../feed/feed.mapping';

/** The only host a player photo is ever downloaded from: the provider's image host. */
export const PLAYER_PHOTO_SOURCE_HOST = 'media.api-sports.io';

/** A head-and-shoulders photo is tens of kilobytes; anything near this is not one. */
export const PLAYER_PHOTO_MAX_BYTES = 512 * 1024;

/**
 * The provider's stand-in for a player it has no photo of, by SHA-256: 5,192 bytes, served
 * for three different players of one lineup when it was recorded (December 2026). A stand-in
 * this list does not know is caught when two players turn out to share it (PlayerPhotoService).
 */
export const KNOWN_PLACEHOLDERS: ReadonlySet<string> = new Set([
  '2ff7d52a628fce5d954c58480dde4e47396db4bb405b7b7d6a6567134bf86422',
]);

const VERSION = /^[0-9a-f]{12}$/;

/** The provider's id for a player: a positive whole number. */
export function isProviderPlayerId(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

/** The id in a request path: digits only, no sign, no leading zero. */
export function parseProviderPlayerId(segment: string): number | null {
  if (!/^[1-9]\d{0,9}$/.test(segment)) return null;
  const id = Number(segment);
  return isProviderPlayerId(id) ? id : null;
}

/**
 * Where the provider keeps a player's photo.
 *
 * Built from the id rather than taken from a payload: the address is the same for every
 * player, and a URL that never came from outside cannot point the backend anywhere else.
 */
export function playerPhotoSource(providerId: number): string {
  return `https://${PLAYER_PHOTO_SOURCE_HOST}/football/players/${providerId}.png`;
}

export function hostedPlayerPhotoPath(providerId: number, version: string): string {
  return `/api/v1/football/player-photos/${providerId}?v=${version}`;
}

export function playerPhotoStorageKey(providerId: number, version: string): string {
  return `player-photos/${providerId}/${version}`;
}

export function isPhotoVersion(value: string | null | undefined): value is string {
  return !!value && VERSION.test(value);
}

export function isKnownPlaceholder(sha256: string): boolean {
  return KNOWN_PLACEHOLDERS.has(sha256);
}

/**
 * What a response says about a lineup player's photo: the path of the club's copy, relative
 * to this API like a hosted crest, or null when the club holds none.
 */
export function publicPlayerPhotoUrl(
  externalRef: string | null,
  version: string | null | undefined,
): string | null {
  const id = feedId(externalRef);
  if (id === null || !isPhotoVersion(version)) return null;
  return hostedPlayerPhotoPath(id, version);
}
