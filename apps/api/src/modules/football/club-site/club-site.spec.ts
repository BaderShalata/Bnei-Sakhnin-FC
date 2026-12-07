import { describe, expect, it } from 'vitest';

import {
  hostedClubPhotoPath,
  isClubMediaUrl,
  matchSitePlayer,
  parsePlayersPage,
  resizedPhotoSource,
  siteShortName,
  skeleton,
  type SitePlayerNames,
} from './club-site';

/** The page as Next.js ships it: flight data in string chunks, the items JSON-escaped. */
function page(items: unknown[]): string {
  const flight = `6:["$","$L1b",null,${JSON.stringify({ items })}]\n`;
  const half = Math.floor(flight.length / 2);
  const push = (s: string) => `<script>self.__next_f.push([1,${JSON.stringify(s)}])</script>`;
  return `<html><body>${push('0:{"a":1}\n')}${push(flight.slice(0, half))}${push(flight.slice(half))}</body></html>`;
}

const IMG =
  'https://media-1.sakhninfc.com/media/image/2026/10/10/10/47/1791618456704-876122041.png';

describe('parsePlayersPage', () => {
  it('reads every player with names in three languages, number and photo', () => {
    const players = parsePlayersPage(
      page([
        {
          id: 'a0138764-1a5e-4533-b259-47bc025503d8',
          href: '/ara/players/a0138764-1a5e-4533-b259-47bc025503d8',
          name: { ara: 'راؤول بَلبَراو', eng: 'Raul Andrei', heb: 'ראול בלבראו' },
          role: 'GK',
          positionPrimary: 'GK',
          shirtNumber: 1,
          image: IMG,
        },
        {
          id: '6a22f4d5-30ae-4eeb-bd59-5dc88deb0786',
          name: { ara: 'Leroy Owusu', eng: 'Leroy Owusu', heb: 'לירוי אווסו' },
          shirtNumber: 13,
          image: 'https://evil.example.com/media/image/x.png',
        },
        { id: 'not-a-uuid', name: { eng: 'Nobody' }, shirtNumber: 3, image: IMG },
      ]),
    );
    expect(players).toEqual([
      {
        id: 'a0138764-1a5e-4533-b259-47bc025503d8',
        nameAr: 'راؤول بَلبَراو',
        nameEn: 'Raul Andrei',
        nameHe: 'ראול בלבראו',
        shirtNumber: 1,
        image: IMG,
      },
      // A photo anywhere but the club's media host is dropped; the player is kept.
      {
        id: '6a22f4d5-30ae-4eeb-bd59-5dc88deb0786',
        nameAr: 'Leroy Owusu',
        nameEn: 'Leroy Owusu',
        nameHe: 'לירוי אווסו',
        shirtNumber: 13,
        image: null,
      },
    ]);
  });

  it('finds nothing on a page of another shape', () => {
    expect(parsePlayersPage('<html><body>maintenance</body></html>')).toEqual([]);
    expect(parsePlayersPage(page([]))).toEqual([]);
  });
});

describe('photo addresses', () => {
  it('accepts only the club media host over https', () => {
    expect(isClubMediaUrl(IMG)).toBe(true);
    expect(isClubMediaUrl(IMG.replace('https', 'http'))).toBe(false);
    expect(isClubMediaUrl('https://media-1.sakhninfc.com.evil.com/media/image/a.png')).toBe(
      false,
    );
    expect(isClubMediaUrl('https://u:p@media-1.sakhninfc.com/media/image/a.png')).toBe(false);
    expect(isClubMediaUrl('https://media-1.sakhninfc.com/other/a.png')).toBe(false);
  });

  it('asks the website resizer for a phone-sized copy', () => {
    expect(resizedPhotoSource(IMG)).toBe(
      `https://sakhninfc.com/_next/image?url=${encodeURIComponent(IMG)}&w=384&q=75`,
    );
    expect(hostedClubPhotoPath('a0138764-1a5e-4533-b259-47bc025503d8', '0123456789ab')).toBe(
      '/api/v1/football/club-player-photos/a0138764-1a5e-4533-b259-47bc025503d8?v=0123456789ab',
    );
  });
});

describe('skeleton', () => {
  it('folds the usual transliteration differences', () => {
    expect(skeleton('shviro')).toBe(skeleton('shabiro'));
    expect(skeleton('tagi')).toBe(skeleton('taji'));
    expect(skeleton('bushnaq')).toBe(skeleton('boshank'));
    expect(skeleton('hagag')).toBe(skeleton('hajaj'));
    expect(skeleton('zbedat')).toBe(skeleton('zabidat'));
    expect(skeleton('aburiya')).toBe(skeleton('aburia'));
    expect(skeleton('ganayim')).not.toBe(skeleton('ganame'));
  });
});

// The club website's squad as it stood in December 2026, the parts these cases touch.
let n = 0;
const site = (
  nameEn: string,
  shirtNumber: number,
  nameAr = '',
  listed = true,
): SitePlayerNames => ({
  id: `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`,
  nameEn,
  nameAr: nameAr || nameEn,
  nameHe: nameEn,
  shirtNumber,
  listed,
});
const SITE = [
  site('Raul Andrei', 1, 'راؤول بَلبَراو'),
  site('Ori Dahan', 4, 'أوري دهان'),
  site('Itamar Shabiro', 7, 'إيتمار شفيرو'),
  site('Daniel George Paraschiv', 9),
  site('Mathew Anim Cudjoe', 10, 'ماثيو كودجو'),
  site('Jabier Boshank', 11, 'جابر بشناق'),
  site('Leroy Owusu', 13),
  site('Subhi Abu Yunes', 16, 'صبحي ابو يونس'),
  site('Loei Halaf', 16, 'لؤي  حلف'),
  site('Sahar Taji', 19, 'ساهر تاجي'),
  site('Mohamad Ganame', 20, 'محمد غنامة'),
  site('Muhammad Abu Ria', 21, 'محمد ابوريا'),
  site('Ilay Hajaj', 28),
  site('Ahmad Ebraheim', 29, 'أحمد  سلمان'),
  site('Akram Zabidat', 37, 'اكرم زبيدات'),
  site('Ali Gnameh', 44, 'علي غنامة'),
  site('Bian Abu Raya', 44, 'بيان ابوريا'),
  site('Niv Livnat', 55),
  site('Antonio Sefer', 77),
];
const nameOf = (entry: { squadNumber: number | null; names: string[] }) =>
  matchSitePlayer(entry, SITE)?.nameEn ?? null;

describe('matchSitePlayer', () => {
  it.each([
    [4, 'O. Dahan', 'Ori Dahan'],
    [7, 'I. Shviro', 'Itamar Shabiro'],
    [9, 'D. Paraschiv', 'Daniel George Paraschiv'],
    [11, 'J. Bushnaq', 'Jabier Boshank'],
    [11, 'Jubayer Bushnaq', 'Jabier Boshank'],
    [13, 'L. Owusu', 'Leroy Owusu'],
    [16, 'L. Halaf', 'Loei Halaf'],
    [19, 'S. Tagi', 'Sahar Taji'],
    [20, 'M. Ganame', 'Mohamad Ganame'],
    [21, 'M. Abu Riya', 'Muhammad Abu Ria'],
    [28, 'I. Hagag', 'Ilay Hajaj'],
    [37, 'A. Zbedat', 'Akram Zabidat'],
    [44, 'A. Gnameh', 'Ali Gnameh'],
    [77, 'A. Sefer', 'Antonio Sefer'],
  ])('#%i %s is %s', (squadNumber, feedName, expected) => {
    expect(nameOf({ squadNumber, names: [feedName] })).toBe(expected);
  });

  it('follows the name when the number differs', () => {
    expect(nameOf({ squadNumber: 66, names: ['B. Abu Raya'] })).toBe('Bian Abu Raya');
  });

  it('places a player by number and initial when the website spells him otherwise', () => {
    // The website's English for Ahmad Salman is "Ahmad Ebraheim".
    expect(nameOf({ squadNumber: 29, names: ['A. Salman'] })).toBe('Ahmad Ebraheim');
  });

  it('matches a linked squad player by the club’s Arabic name', () => {
    expect(nameOf({ squadNumber: 11, names: ['', 'جابر بشناق', 'Bushnak'] })).toBe(
      'Jabier Boshank',
    );
    expect(nameOf({ squadNumber: 16, names: ['لؤي حلف'] })).toBe('Loei Halaf');
  });

  it('leaves out anyone it cannot place with confidence', () => {
    expect(nameOf({ squadNumber: 80, names: ['M. Ganayim'] })).toBeNull();
    expect(nameOf({ squadNumber: 4, names: ['N. Abu Yunes'] })).toBeNull();
    expect(nameOf({ squadNumber: 7, names: ['M. Sheikh Yosef'] })).toBeNull();
    expect(nameOf({ squadNumber: 55, names: ['R. Herman'] })).toBeNull();
    expect(nameOf({ squadNumber: 25, names: ['E. E. Abdalla'] })).toBeNull();
    expect(nameOf({ squadNumber: null, names: [] })).toBeNull();
  });

  it('never places a player who has left the page by number alone', () => {
    const gone = [site('Ahmad Ebraheim', 29, '', false)];
    expect(matchSitePlayer({ squadNumber: 29, names: ['A. Salman'] }, gone)).toBeNull();
  });
});

describe('siteShortName', () => {
  const dahan = { nameAr: 'أوري دهان', nameEn: 'Ori Dahan', nameHe: 'אורי דהן' };
  it('gives the family name in the supporter’s language', () => {
    expect(siteShortName(dahan, 'he')).toBe('דהן');
    expect(siteShortName(dahan, 'ar')).toBe('دهان');
    expect(siteShortName(dahan, 'en')).toBe('Dahan');
  });

  it('keeps a family name of several words in Arabic and Hebrew', () => {
    const abuNil = {
      nameAr: 'محمد أبو النيل',
      nameEn: 'Muhamad Abu Nil',
      nameHe: 'מוחמד אבו אל ניל',
    };
    expect(siteShortName(abuNil, 'ar')).toBe('أبو النيل');
    expect(siteShortName(abuNil, 'he')).toBe('אבו אל ניל');
    const paraschiv = {
      nameAr: 'Daniel George Paraschiv',
      nameEn: 'Daniel George Paraschiv',
      nameHe: 'דניאל פרסקיב',
    };
    expect(siteShortName(paraschiv, 'en')).toBe('Paraschiv');
    expect(siteShortName(paraschiv, 'he')).toBe('פרסקיב');
  });

  it('gives nothing when the website has no name in that script', () => {
    const owusu = { nameAr: 'Leroy Owusu', nameEn: 'Leroy Owusu', nameHe: 'לירוי אווסו' };
    expect(siteShortName(owusu, 'ar')).toBeNull();
    expect(siteShortName(owusu, 'he')).toBe('אווסו');
  });
});
