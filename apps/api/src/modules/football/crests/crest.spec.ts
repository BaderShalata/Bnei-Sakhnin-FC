import { describe, expect, it } from 'vitest';

import {
  CREST_MAX_BYTES,
  crestStorageKey,
  hostedCrestPath,
  hostedCrestVersion,
  isCrestSource,
  isProviderUrl,
  publicCrestUrl,
  sniffCrestType,
  wantsHostedCrest,
} from './crest';

/**
 * The rules that keep every app off the provider's image host: what may be downloaded, what
 * counts as an image, and what a response may say about a crest.
 */

const TEAM = '01a24cee-f2aa-73b2-9a62-6eb958af23ff';
const bytes = (...values: number[]) => Uint8Array.from(values);
const text = (value: string) => new TextEncoder().encode(value);

describe('sniffCrestType', () => {
  it('reads PNG, JPEG, WebP and GIF from their signatures', () => {
    expect(sniffCrestType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0))).toBe(
      'image/png',
    );
    expect(sniffCrestType(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe('image/jpeg');
    expect(sniffCrestType(text('RIFF\u0000\u0000\u0000\u0000WEBPVP8 '))).toBe('image/webp');
    expect(sniffCrestType(text('GIF89a....'))).toBe('image/gif');
    expect(sniffCrestType(text('GIF87a....'))).toBe('image/gif');
  });

  it('refuses SVG, HTML and anything else, whatever it is called', () => {
    expect(
      sniffCrestType(text('<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>')),
    ).toBeNull();
    expect(sniffCrestType(text('<!doctype html><html></html>'))).toBeNull();
    expect(sniffCrestType(text('{"errors":[]}'))).toBeNull();
    expect(sniffCrestType(bytes())).toBeNull();
    // A truncated PNG signature is not a PNG.
    expect(sniffCrestType(bytes(0x89, 0x50, 0x4e, 0x47))).toBeNull();
  });

  it('caps a crest at half a megabyte', () => {
    expect(CREST_MAX_BYTES).toBe(512 * 1024);
  });
});

describe('isCrestSource', () => {
  it("allows https on the provider's image host only", () => {
    expect(isCrestSource('https://media.api-sports.io/football/teams/4481.png')).toBe(true);
    expect(isCrestSource('HTTPS://MEDIA.API-SPORTS.IO/football/teams/4481.png')).toBe(true);
  });

  it("allows the club website's logo hosts: the IFA's static host and the website's media server", () => {
    expect(
      isCrestSource(
        'https://static.football.co.il/wp-content/themes/kingclub-theme/images/teams/4545.png',
      ),
    ).toBe(true);
    expect(isCrestSource('https://media-1.sakhninfc.com/media/image/2026/10/10/a.png')).toBe(
      true,
    );
    for (const url of [
      // The www host answers with a redirect, which the download refuses; the mapping
      // rewrites it to the static host instead.
      'https://www.football.co.il/wp-content/themes/kingclub-theme/images/teams/4545.png',
      'http://static.football.co.il/x.png',
      'https://static.football.co.il.evil.test/x.png',
      'https://sakhninfc.com/logo.png',
    ]) {
      expect(isCrestSource(url), url).toBe(false);
    }
  });

  it('refuses everything a tampered payload could point the backend at', () => {
    for (const url of [
      'http://media.api-sports.io/football/teams/4481.png',
      'https://media.api-sports.io.evil.test/football/teams/4481.png',
      'https://evil.test/media.api-sports.io/4481.png',
      'https://v3.football.api-sports.io/fixtures',
      'https://media.api-sports.io:8443/football/teams/4481.png',
      'https://user:pass@media.api-sports.io/football/teams/4481.png',
      'https://169.254.169.254/latest/meta-data',
      'file:///etc/passwd',
      'not a url',
      '',
      null,
      undefined,
    ]) {
      expect(isCrestSource(url), String(url)).toBe(false);
    }
  });
});

describe('isProviderUrl and wantsHostedCrest', () => {
  it("recognises the provider's addresses", () => {
    expect(isProviderUrl('https://media.api-sports.io/football/teams/1.png')).toBe(true);
    expect(isProviderUrl('https://media-3.api-sports.io/football/teams/1.png')).toBe(true);
    expect(isProviderUrl('https://www.api-football.com/logo.png')).toBe(true);
    expect(isProviderUrl('https://cdn.sakhnin.test/crest.png')).toBe(false);
    expect(isProviderUrl(hostedCrestPath(TEAM, 'abcdef012345'))).toBe(false);
  });

  it('wants a hosted crest only where there is none or only the provider URL', () => {
    expect(wantsHostedCrest(null)).toBe(true);
    expect(wantsHostedCrest('https://media.api-sports.io/football/teams/1.png')).toBe(true);
    expect(wantsHostedCrest('https://cdn.sakhnin.test/crest.png')).toBe(false);
    expect(wantsHostedCrest(hostedCrestPath(TEAM, 'abcdef012345'))).toBe(false);
  });
});

describe('the hosted path', () => {
  it('round-trips its version, and only for the team it names', () => {
    const path = hostedCrestPath(TEAM, 'abcdef012345');
    expect(path).toBe(`/api/v1/football/teams/${TEAM}/crest?v=abcdef012345`);
    expect(hostedCrestVersion(TEAM, path)).toBe('abcdef012345');
    expect(hostedCrestVersion('01a24cee-f2aa-73b2-9a62-000000000000', path)).toBeNull();
    expect(hostedCrestVersion(TEAM, `${path}&x=1`)).toBeNull();
    expect(hostedCrestVersion(TEAM, path.replace('abcdef012345', 'ABCDEF012345'))).toBeNull();
    expect(hostedCrestVersion(TEAM, 'https://cdn.sakhnin.test/crest.png')).toBeNull();
    expect(hostedCrestVersion(TEAM, null)).toBeNull();
    expect(crestStorageKey(TEAM, 'abcdef012345')).toBe(`crests/${TEAM}/abcdef012345`);
  });
});

describe('publicCrestUrl', () => {
  it('never lets a provider URL into a response', () => {
    expect(publicCrestUrl('https://media.api-sports.io/football/teams/4495.png')).toBeNull();
    expect(publicCrestUrl('https://media-2.api-sports.io/football/teams/4495.png')).toBeNull();
  });

  it("passes the club's own copy and other crests through unchanged", () => {
    const path = hostedCrestPath(TEAM, 'abcdef012345');
    expect(publicCrestUrl(path)).toBe(path);
    expect(publicCrestUrl('https://cdn.sakhnin.test/crest.png')).toBe(
      'https://cdn.sakhnin.test/crest.png',
    );
    expect(publicCrestUrl(null)).toBeNull();
  });
});
