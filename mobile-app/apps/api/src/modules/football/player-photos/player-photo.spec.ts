import { describe, expect, it } from 'vitest';

import {
  KNOWN_PLACEHOLDERS,
  PLAYER_PHOTO_SOURCE_HOST,
  hostedPlayerPhotoPath,
  isKnownPlaceholder,
  parseProviderPlayerId,
  playerPhotoSource,
  playerPhotoStorageKey,
  publicPlayerPhotoUrl,
} from './player-photo';

/**
 * The rules that keep every app off the provider's image host for player photos: where a
 * photo may be downloaded from, which ids a request may name, and what a response may say.
 */

const VERSION = 'abcdef012345';

describe('parseProviderPlayerId', () => {
  it("reads the provider's id from a request path, and nothing else", () => {
    expect(parseProviderPlayerId('130164')).toBe(130164);
    expect(parseProviderPlayerId('1')).toBe(1);
    for (const bad of [
      '0',
      '-1',
      '01',
      '1e5',
      '12.5',
      '12345678901',
      'abc',
      '',
      ' 12',
      '12/',
    ]) {
      expect(parseProviderPlayerId(bad), bad).toBeNull();
    }
  });
});

describe('playerPhotoSource', () => {
  it("is always the provider's image host, built from the id", () => {
    const url = new URL(playerPhotoSource(130164));
    expect(url.protocol).toBe('https:');
    expect(url.hostname).toBe(PLAYER_PHOTO_SOURCE_HOST);
    expect(url.pathname).toBe('/football/players/130164.png');
    expect(url.search).toBe('');
  });
});

describe('paths', () => {
  it("name the club's copy by the photo's version", () => {
    expect(hostedPlayerPhotoPath(130164, VERSION)).toBe(
      `/api/v1/football/player-photos/130164?v=${VERSION}`,
    );
    expect(playerPhotoStorageKey(130164, VERSION)).toBe(`player-photos/130164/${VERSION}`);
  });
});

describe('publicPlayerPhotoUrl', () => {
  it("gives the club's copy, relative to the API, and never a provider address", () => {
    const url = publicPlayerPhotoUrl('api-football:130164', VERSION);
    expect(url).toBe(`/api/v1/football/player-photos/130164?v=${VERSION}`);
    expect(url).not.toContain('api-sports');
  });

  it('gives nothing without a copy, or for a player the feed does not know', () => {
    expect(publicPlayerPhotoUrl('api-football:130164', null)).toBeNull();
    expect(publicPlayerPhotoUrl('api-football:130164', undefined)).toBeNull();
    expect(publicPlayerPhotoUrl('api-football:130164', 'not-a-version')).toBeNull();
    expect(publicPlayerPhotoUrl(null, VERSION)).toBeNull();
    expect(publicPlayerPhotoUrl('seed:player-7', VERSION)).toBeNull();
    expect(publicPlayerPhotoUrl('https://media.api-sports.io/x.png', VERSION)).toBeNull();
  });
});

describe('placeholders', () => {
  it("knows the provider's silhouette by its hash", () => {
    const [silhouette] = [...KNOWN_PLACEHOLDERS];
    expect(silhouette).toMatch(/^[0-9a-f]{64}$/);
    expect(isKnownPlaceholder(silhouette!)).toBe(true);
    expect(isKnownPlaceholder('0'.repeat(64))).toBe(false);
  });
});
