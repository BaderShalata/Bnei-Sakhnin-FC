import { describe, expect, it } from 'vitest';
import { PlayerDetailedPosition } from '@prisma/client';

import {
  SITE_FIRST_TEAM,
  appSeasonLabel,
  foldTeamName,
  inLocaleScript,
  recentFormFor,
  seasonStartYear,
  seasonWindow,
  shortNameFits,
  siteHighlight,
  siteKickoff,
  siteLineup,
  siteLogoUrl,
  siteMatchState,
  siteMediaUrl,
  sitePlayer,
  sitePlayerNames,
  siteRef,
  siteRefNumber,
  siteRoundLabel,
  siteSeasonCode,
  siteStanding,
  siteTeamNames,
  siteTeamStats,
  siteText,
  siteVenueName,
  squadAdoptions,
  squadDetailedPosition,
  squadPosition,
  squadShortName,
  squadSlug,
  youtubeVideoId,
  type SiteHighlightRow,
  type SiteLineupRow,
  type SitePlayerRow,
  type SquadPlayer,
} from './club-site.mapping';

describe('refs', () => {
  it('marks rows with the kind and the website id, negative ids included', () => {
    expect(siteRef('match', 310819)).toBe('club-site:match:310819');
    expect(siteRefNumber('club-site:match:-1', 'match')).toBe(-1);
    expect(siteRefNumber('club-site:team:15960', 'match')).toBeNull();
    expect(siteRefNumber('api-football:1555576', 'match')).toBeNull();
    expect(siteRefNumber(null, 'match')).toBeNull();
  });
});

describe('siteText', () => {
  it("maps the website's locale keys to this API's, dropping blanks", () => {
    expect(siteText({ ara: 'بني سخنين', heb: 'בני סכנין', eng: '  Bnei   Sakhnin ' })).toEqual(
      {
        ar: 'بني سخنين',
        he: 'בני סכנין',
        en: 'Bnei Sakhnin',
      },
    );
    expect(siteText({ ara: ' ', heb: null, eng: 'Doha' })).toEqual({ en: 'Doha' });
    expect(siteText(null)).toEqual({});
    expect(siteText('Doha')).toEqual({});
  });
});

describe('seasons', () => {
  it('turns over on 1 August, as the website does', () => {
    expect(siteSeasonCode(new Date('2026-07-31T23:59:59Z'))).toBe('25/26');
    expect(siteSeasonCode(new Date('2026-08-01T00:00:00Z'))).toBe('26/27');
    expect(siteSeasonCode(new Date('2026-12-13T12:00:00Z'))).toBe('26/27');
    expect(siteSeasonCode(new Date('2099-09-01T00:00:00Z'))).toBe('99/00');
  });

  it("labels a season as this API's seasons are labelled", () => {
    expect(seasonStartYear('26/27')).toBe(2026);
    expect(seasonStartYear('26/28')).toBeNull();
    expect(appSeasonLabel('26/27')).toBe('2026/27');
    expect(appSeasonLabel('2026')).toBeNull();
    expect(seasonWindow('26/27')).toEqual({
      from: new Date('2026-08-01T00:00:00Z'),
      to: new Date('2027-08-01T00:00:00Z'),
    });
  });
});

describe('siteMatchState', () => {
  const at = (
    status: string | null,
    homeScore: number | null,
    awayScore: number | null,
    minute: number | null = null,
  ) => siteMatchState({ status, minute, homeScore, awayScore });

  it('stores a result only with both scores', () => {
    expect(at('FINISHED', 0, 0, 100)).toEqual({
      status: 'finished',
      minute: null,
      homeScore: 0,
      awayScore: 0,
    });
    expect(at('FINISHED', 1, null)).toBeNull();
  });

  it('shows a match in play from 0–0, its minute kept within a match', () => {
    expect(at('LIVE', null, null, 12)).toEqual({
      status: 'live',
      minute: 12,
      homeScore: 0,
      awayScore: 0,
    });
    expect(at('LIVE', 2, 1, 400)).toMatchObject({ minute: 130, homeScore: 2, awayScore: 1 });
  });

  it('lists a match not yet timed among the upcoming ones, as the website does', () => {
    expect(at('UNKNOWN', null, null)).toEqual({
      status: 'scheduled',
      minute: null,
      homeScore: null,
      awayScore: null,
    });
    expect(at('SCHEDULED', 3, 0)).toMatchObject({ status: 'scheduled', homeScore: null });
    expect(at('POSTPONED', null, null)).toMatchObject({ status: 'postponed' });
    expect(at('CANCELLED', null, null)).toMatchObject({ status: 'cancelled' });
  });
});

describe('siteKickoff', () => {
  it('keeps a timed kick-off as it is', () => {
    const at = new Date('2026-12-19T16:00:00Z');
    expect(siteKickoff(at, true)).toBe(at);
  });

  it("puts an untimed match in the evening of the round's first day, not at 01:59 the next morning", () => {
    // The website's placeholder: 23:59 UTC, no local hour, "09.01.27 - 11.01.27" shown instead.
    expect(siteKickoff(new Date('2027-01-09T23:59:00Z'), false)).toEqual(
      new Date('2027-01-09T18:00:00Z'),
    );
  });
});

describe('rounds and venues', () => {
  it('labels league rounds the way the app always has, and keeps a cup round its name', () => {
    expect(siteRoundLabel('REGULAR_SEASON', 14, '14')).toBe('Round 14');
    expect(siteRoundLabel('CUP', null, 'Round of 16')).toBe('Round of 16');
    expect(siteRoundLabel('CHAMPIONSHIP_ROUND', 3, '3')).toBe('Round 3');
    expect(siteRoundLabel('CUP', null, null)).toBeNull();
  });

  it('names stadiums as venue-names.ts knows them', () => {
    expect(siteVenueName({ eng: 'Sammi Ofer', heb: 'סמי עופר' })).toBe('Sammy Ofer Stadium');
    expect(siteVenueName({ eng: 'Turner Toto' })).toBe('Toto Turner Stadium');
    expect(siteVenueName({ eng: 'Doha' })).toBe('Doha Stadium');
    expect(siteVenueName({ eng: 'Bloomfield Stadium' })).toBe('Bloomfield Stadium');
    expect(siteVenueName({ heb: 'דוחה' })).toBe('דוחה');
    expect(siteVenueName(null)).toBeNull();
  });
});

describe('teams', () => {
  it('names a club in full, keeping the short name for where space is tight', () => {
    expect(
      siteTeamNames(
        { heb: 'הפועל ת"א', eng: 'Hapoel TA' },
        { heb: 'הפועל תל אביב', eng: 'Hapoel Tel Aviv' },
      ),
    ).toEqual({
      names: { he: 'הפועל תל אביב', en: 'Hapoel Tel Aviv' },
      shortNames: { he: 'הפועל ת"א', en: 'Hapoel TA' },
    });
  });

  it('compares names across spellings', () => {
    expect(foldTeamName('Hapoel Petach-Tikva')).toBe(foldTeamName('hapoel petah tikva'));
    expect(foldTeamName('Bnei Sakhnin')).not.toBe(foldTeamName('Bnei Reineh'));
  });
});

describe('siteLineup', () => {
  const player = (
    teamExt: number,
    n: number,
    position: string,
    minutesPlayed: number,
    subIn = 0,
  ): SiteLineupRow => ({
    teamExt,
    playerExt: teamExt * 100 + n,
    name: { eng: `Player ${teamExt}-${n}` },
    shirtNumber: n,
    position,
    minutesPlayed,
    subIn,
    subOut: 0,
  });
  const eleven = (teamExt: number) => [
    player(teamExt, 1, 'GK', 90),
    ...[2, 3, 4, 5].map((n) => player(teamExt, n, 'CB', 90)),
    ...[6, 7, 8].map((n) => player(teamExt, n, 'CM', 90)),
    ...[9, 10, 11].map((n) => player(teamExt, n, 'ST', 90)),
  ];

  it('starts those who played without coming on, benches the rest, and names the lines', () => {
    const lineup = siteLineup([
      ...eleven(15960),
      player(15960, 28, 'CM', 30, 1),
      player(15960, 24, 'ST', 0),
    ]);
    const starters = lineup.filter((e) => e.isStarting);
    expect(starters).toHaveLength(11);
    expect(starters[0]).toMatchObject({
      number: 1,
      position: 'goalkeeper',
      name: 'Player 15960-1',
    });
    expect(starters.map((e) => e.position)).toEqual([
      'goalkeeper',
      'defender',
      'defender',
      'defender',
      'defender',
      'midfielder',
      'midfielder',
      'midfielder',
      'forward',
      'forward',
      'forward',
    ]);
    // The bench: who came on first, then who did not.
    expect(lineup.filter((e) => !e.isStarting).map((e) => e.number)).toEqual([28, 24]);
  });

  it('leaves out a side without eleven starters rather than draw it wrong', () => {
    const lineup = siteLineup([...eleven(15960), ...eleven(4545).slice(0, 10)]);
    expect(new Set(lineup.map((e) => e.teamExt))).toEqual(new Set([15960]));
    // Before kick-off nobody has played: no lineup at all.
    expect(siteLineup(eleven(4545).map((p) => ({ ...p, minutesPlayed: 0 })))).toEqual([]);
  });
});

describe('statistics and the table', () => {
  it("maps a team's statistics to the app's columns", () => {
    expect(
      siteTeamStats({
        teamExt: 15960,
        ballPossessionPct: 34.4,
        totalScoringAtt: 10,
        shotsOnTarget: 1,
        corners: 4,
        foulsCommitted: 8,
        offsides: 0,
        yellowCards: 1,
        redCards: null,
      }),
    ).toEqual({
      possessionPercent: 34,
      shots: 10,
      shotsOnTarget: 1,
      corners: 4,
      fouls: 8,
      offsides: 0,
      yellowCards: 1,
      redCards: null,
    });
  });

  it("works out a team's form from the league's results, newest first", () => {
    const r = (
      homeExt: number,
      awayExt: number,
      homeScore: number,
      awayScore: number,
      day: number,
    ) => ({
      homeExt,
      awayExt,
      homeScore,
      awayScore,
      kickoffAt: new Date(Date.UTC(2026, 9, day)),
    });
    const results = [
      r(15960, 1, 1, 0, 1),
      r(2, 15960, 3, 1, 2),
      r(15960, 3, 0, 0, 3),
      r(4, 5, 2, 2, 4),
      r(15960, 6, 2, 1, 5),
      r(7, 15960, 0, 1, 6),
      r(15960, 8, 0, 2, 7),
    ];
    expect(recentFormFor(15960, results)).toEqual(['L', 'W', 'W', 'D', 'L']);
    expect(recentFormFor(99, results)).toEqual([]);
  });

  it('stores what a deduction took off, so the row explains its own arithmetic', () => {
    const row = {
      teamExt: 12039,
      position: 14,
      points: 5,
      gamesCount: 14,
      wins: 3,
      draws: 5,
      losses: 6,
      goalsFor: 12,
      goalsAgainst: 20,
    };
    expect(siteStanding(row, ['L'])).toMatchObject({
      played: 14,
      points: 5,
      pointsDeducted: 9,
    });
    expect(siteStanding({ ...row, points: 14 }, [])).toMatchObject({ pointsDeducted: 0 });
  });
});

describe('media', () => {
  it('builds a media server URL, https only', () => {
    expect(
      siteMediaUrl(
        'https://media-1.sakhninfc.com',
        '/media/image/2026/12/08/22/05',
        '1796760353383-165332737.jpg',
      ),
    ).toBe(
      'https://media-1.sakhninfc.com/media/image/2026/12/08/22/05/1796760353383-165332737.jpg',
    );
    expect(siteMediaUrl('http://media-1.sakhninfc.com', '/a', 'b.jpg')).toBeNull();
    expect(siteMediaUrl(null, '/a', 'b.jpg')).toBeNull();
  });

  it("points at football.co.il's static host over https, which needs no redirect", () => {
    expect(
      siteLogoUrl(
        'https://www.football.co.il/wp-content/themes/kingclub-theme/images/teams/4545.png',
        null,
      ),
    ).toBe(
      'https://static.football.co.il/wp-content/themes/kingclub-theme/images/teams/4545.png',
    );
    expect(
      siteLogoUrl(
        'http://www.football.co.il/wp-content/themes/kingclub-theme/images/teams/14316.png',
        null,
      ),
    ).toBe(
      'https://static.football.co.il/wp-content/themes/kingclub-theme/images/teams/14316.png',
    );
    expect(siteLogoUrl('http://elsewhere.test/logo.png', null)).toBeNull();
    expect(
      siteLogoUrl('https://www.football.co.il/x.png', 'https://media-1.sakhninfc.com/m/a.png'),
    ).toBe('https://media-1.sakhninfc.com/m/a.png');
  });

  it('finds the video in every shape of YouTube link', () => {
    expect(youtubeVideoId('https://www.youtube.com/watch?v=Rpm1pksvWzA')).toBe('Rpm1pksvWzA');
    expect(youtubeVideoId('https://youtu.be/Rpm1pksvWzA?t=10')).toBe('Rpm1pksvWzA');
    expect(youtubeVideoId('https://m.youtube.com/shorts/Rpm1pksvWzA')).toBe('Rpm1pksvWzA');
    expect(youtubeVideoId('https://www.youtube.com/embed/Rpm1pksvWzA')).toBe('Rpm1pksvWzA');
    expect(youtubeVideoId('https://evil.test/watch?v=Rpm1pksvWzA')).toBeNull();
    expect(youtubeVideoId('not a url')).toBeNull();
  });
});

describe('highlights', () => {
  const HEBREW = 'מחזור 13 | תקציר: בני סכנין - הפועל ת"א 0-0';
  const row: SiteHighlightRow = {
    id: '35a396fd-06fc-4f73-b3c6-37b72f8185a1',
    title: { ara: HEBREW, heb: HEBREW, eng: HEBREW },
    youtubeUrl: 'https://www.youtube.com/watch?v=Rpm1pksvWzA',
    durationSeconds: 155,
    isFeatured: false,
    publishedAt: null,
    createdAt: new Date('2026-12-08T20:05:25Z'),
    coverUrl:
      'https://media-1.sakhninfc.com/media/image/2026/12/08/22/05/1796760353383-165332737.jpg',
  };

  it('keeps a title only in the language it is written in', () => {
    expect(inLocaleScript('ar', HEBREW)).toBe(false);
    expect(inLocaleScript('he', HEBREW)).toBe(true);
    expect(inLocaleScript('en', HEBREW)).toBe(false);
    expect(inLocaleScript('ar', 'ملخص المباراة')).toBe(true);
    expect(inLocaleScript('en', 'Round 13 | Highlights')).toBe(true);
  });

  it('turns a public highlight into a published video with its cover, then YouTube’s picture', () => {
    expect(siteHighlight(row)).toEqual({
      ref: 'club-site:highlight:35a396fd-06fc-4f73-b3c6-37b72f8185a1',
      sourceUrl: 'https://www.youtube.com/watch?v=Rpm1pksvWzA',
      titles: { he: HEBREW },
      durationSeconds: 155,
      isFeatured: false,
      publishedAt: new Date('2026-12-08T20:05:25Z'),
      thumbnailSources: [row.coverUrl, 'https://i.ytimg.com/vi/Rpm1pksvWzA/hqdefault.jpg'],
    });
  });

  it('leaves out what the app cannot show: no YouTube video, no title', () => {
    expect(siteHighlight({ ...row, youtubeUrl: 'https://vimeo.com/1' })).toBeNull();
    expect(siteHighlight({ ...row, title: { ara: ' ' } })).toBeNull();
  });

  it('keeps a highlight without a length, as the website shows it, and stores none', () => {
    expect(siteHighlight({ ...row, durationSeconds: null })).toMatchObject({
      ref: 'club-site:highlight:35a396fd-06fc-4f73-b3c6-37b72f8185a1',
      durationSeconds: null,
    });
    // Zero is a blank on the website's form; this API stores only a positive length.
    expect(siteHighlight({ ...row, durationSeconds: 0 })?.durationSeconds).toBeNull();
  });
});

describe('the squad', () => {
  const PHOTO =
    'https://media-1.sakhninfc.com/media/image/2026/10/10/10/48/1791618512056-108717041.png';
  const row: SitePlayerRow = {
    id: '6c142f02-02e0-4894-a5cd-cae360cb0c15',
    name: { ara: 'محمد  أبو النيل', heb: 'מוחמד אבו ניל', eng: 'Muhamad Abu Nil' },
    biography: {
      ara: '<p>حارس المرمى</p>',
      heb: '',
      eng: '<p>Goalkeeper since <strong>2015</strong>.</p>',
    },
    role: 'GK',
    positionPrimary: 'GK',
    shirtNumber: 22,
    dateOfBirth: new Date('1996-01-01T00:00:00Z'),
    heightCm: 185,
    nationality: 'il',
    // As the website's countries are: most have no Hebrew name.
    nationalityName: { ara: 'إسرائيل', eng: ' Israel ' },
    photoMediaUrl: PHOTO,
    photoUrl: null,
  };

  it('follows the website file the first team is configured in', () => {
    // src/config/firstTeamRoster.ts in the website's code: change both together.
    expect(SITE_FIRST_TEAM.season).toMatch(/^\d{2}\/\d{2}$/);
    expect(SITE_FIRST_TEAM.excludedPlayerIds).toHaveLength(3);
    for (const id of SITE_FIRST_TEAM.excludedPlayerIds) {
      expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    }
  });

  it('places a player in the group the website shows them in', () => {
    expect(squadPosition('GK', 'GK')).toBe('goalkeeper');
    expect(squadPosition('DF', 'CB')).toBe('defender');
    expect(squadPosition('MF', 'LWB')).toBe('defender'); // the detailed position decides
    expect(squadPosition('FW', 'DM')).toBe('midfielder');
    expect(squadPosition('MF', 'SS')).toBe('forward');
    // Without a detailed position the website places, the broad role.
    expect(squadPosition('FW', null)).toBe('forward');
    expect(squadPosition('DF', 'SW')).toBe('defender');
    // "Other players" on the website: a group the app does not have.
    expect(squadPosition(null, null)).toBeNull();
    expect(squadPosition('COACH', 'XX')).toBeNull();
    expect(squadPosition(null, 'cb')).toBeNull(); // the website compares exactly
  });

  it('keeps the detailed position the website writes on the card, one of its sixteen', () => {
    // The website's PlayerPosition enum, which this API's own copy must follow.
    expect(Object.values(PlayerDetailedPosition).sort()).toEqual(
      [
        'GK',
        'RB',
        'RWB',
        'CB',
        'LB',
        'LWB',
        'DM',
        'CM',
        'AM',
        'RM',
        'LM',
        'RW',
        'LW',
        'SS',
        'ST',
        'CF',
      ].sort(),
    );
    for (const code of Object.values(PlayerDetailedPosition)) {
      expect(squadDetailedPosition(code)).toBe(code);
      expect(squadPosition(null, code)).not.toBeNull(); // and each has a group
    }
    expect(squadDetailedPosition(null)).toBeNull();
    expect(squadDetailedPosition('cb')).toBeNull(); // compared exactly, as the website does
    expect(squadDetailedPosition('SW')).toBeNull();
    expect(sitePlayer({ ...row, role: 'DF', positionPrimary: 'RWB' })).toMatchObject({
      position: 'defender',
      detailedPosition: 'RWB',
    });
  });

  it('names a player as the website shows them, in each language written in its script', () => {
    expect(sitePlayerNames(row.name)).toEqual({
      ar: 'محمد أبو النيل',
      he: 'מוחמד אבו ניל',
      en: 'Muhamad Abu Nil',
    });
    // The website's Arabic for a few players is their Latin name; its pages show the spelling
    // it keeps for them, found by the English name.
    expect(
      sitePlayerNames({ ara: 'Leroy Owusu', heb: 'לירוי אווסו', eng: 'Leroy Owusu' }),
    ).toEqual({ ar: 'ليروي أووسو', he: 'לירוי אווסו', en: 'Leroy Owusu' });
    expect(
      sitePlayerNames({ ara: 'Daniel Paraschiv', eng: 'Daniel George Paraschiv' }).ar,
    ).toBe('دانييل جورج باراشكيف');
    expect(sitePlayerNames({ ara: 'Ilay Hajaj' })).toEqual({ ar: 'إيلاي حجاج' });
    // One the website keeps no spelling for is left out: the reader is served another
    // language, marked as a fallback, rather than Latin letters labelled Arabic.
    expect(sitePlayerNames({ ara: 'John Smith', eng: 'John Smith' })).toEqual({
      en: 'John Smith',
    });
    expect(sitePlayerNames(null)).toEqual({});
  });

  it('makes a short name of the family name, particles included', () => {
    expect(squadShortName('محمد أبو النيل', 'ar')).toBe('أبو النيل');
    expect(squadShortName("מת'יו קדג'ו אנים", 'he')).toBe("קדג'ו אנים");
    expect(squadShortName('Muhamad Abu Nil', 'en')).toBe('Abu Nil');
    expect(squadShortName('Daniel George Paraschiv', 'en')).toBe('Paraschiv');
    expect(squadShortName('Luan de Campos Cristiano da Silva', 'en')).toBe('da Silva');
    expect(squadShortName('Abu Nil', 'en')).toBe('Nil'); // never the first name
    expect(squadShortName('Carlitos', 'en')).toBe('Carlitos');
  });

  it('keeps a short name the club chose while it still belongs to the full name', () => {
    expect(shortNameFits('Saná Gomes', 'Saná')).toBe(true);
    expect(shortNameFits('Mathew Anim Cudjoe', 'anim cudjoe')).toBe(true);
    expect(shortNameFits('Jabier Boshank', 'Bushnak')).toBe(false);
    expect(shortNameFits('Saná Gomes', 'Gom')).toBe(false);
    expect(shortNameFits('Saná Gomes', ' ')).toBe(false);
  });

  it('turns a listed player into a squad player, with the season as the website counts it', () => {
    expect(sitePlayer(row, { appearances: 14, goals: 0, assists: 1 })).toEqual({
      clubSiteId: '6c142f02-02e0-4894-a5cd-cae360cb0c15',
      names: {
        ar: { fullName: 'محمد أبو النيل', shortName: 'أبو النيل' },
        he: { fullName: 'מוחמד אבו ניל', shortName: 'אבו ניל' },
        en: { fullName: 'Muhamad Abu Nil', shortName: 'Abu Nil' },
      },
      fullNames: { ar: 'محمد أبو النيل', he: 'מוחמד אבו ניל', en: 'Muhamad Abu Nil' },
      biographies: { ar: 'حارس المرمى', en: 'Goalkeeper since 2015.' },
      position: 'goalkeeper',
      detailedPosition: 'GK',
      squadNumber: 22,
      dateOfBirth: new Date('1996-01-01T00:00:00Z'),
      heightCm: 185,
      nationality: 'IL',
      nationalityNames: { ar: 'إسرائيل', en: 'Israel' },
      appearances: 14,
      goals: 0,
      assists: 1,
      // Through the website's resizer first: the original is a PNG of up to a megabyte.
      photoSources: [
        `https://sakhninfc.com/_next/image?url=${encodeURIComponent(PHOTO)}&w=384&q=75`,
        PHOTO,
      ],
      slug: 'muhamad-abu-nil',
    } satisfies SquadPlayer);
  });

  it('leaves out what the website does not have, so the importer stores it as not had', () => {
    const bare = sitePlayer({
      ...row,
      biography: null,
      positionPrimary: null,
      shirtNumber: 0,
      dateOfBirth: null,
      heightCm: 90,
      nationality: 'ISR',
      photoMediaUrl: null,
      photoUrl: 'http://example.com/photo.png',
    });
    expect(bare).toMatchObject({
      biographies: {},
      position: 'goalkeeper', // by the broad role
      detailedPosition: null,
      squadNumber: null,
      dateOfBirth: null,
      heightCm: null,
      nationality: null,
      // A name is no use without the code it names.
      nationalityNames: {},
      appearances: 0,
      goals: 0,
      assists: 0,
      photoSources: [],
    });
    expect(sitePlayer({ ...row, shirtNumber: 100 })?.squadNumber).toBeNull();
  });

  it('skips a player the app cannot show: in "Other players", or without a name', () => {
    expect(sitePlayer({ ...row, role: null, positionPrimary: null })).toBeNull();
    expect(sitePlayer({ ...row, name: { ara: 'Unknown Player' } })).toBeNull();
  });

  it("slugs a new player by their English name, else by the website's id", () => {
    expect(
      sitePlayer({ ...row, name: { ...(row.name as object), eng: 'Saná Gomes' } })?.slug,
    ).toBe('sana-gomes');
    expect(squadSlug('6c142f02-02e0-4894-a5cd-cae360cb0c15', undefined)).toBe(
      'player-6c142f0202e0',
    );
  });

  describe('matching the players already here', () => {
    const site = (id: string, eng: string, ara: string, shirtNumber: number | null) =>
      sitePlayer({ ...row, id, name: { ara, eng }, shirtNumber })!;
    const boshank = site('a', 'Jabier Boshank', 'جابر بشناق', 11);
    const gnameh = site('b', 'Ali Gnameh', 'علي غنامة', 44);
    const ganame = site('c', 'Mohamad Ganame', 'محمد غنامة', 20);
    const abuRia = site('d', 'Muhammad Abu Ria', 'محمد ابوريا', 21);

    it('by name, over the usual differences in spelling, never by shirt number alone', () => {
      const adopted = squadAdoptions(
        [boshank, gnameh, ganame, abuRia],
        [
          // Wears 21, which the website gives Abu Ria, and is the website's #11.
          { id: 'bushnak', isActive: true, squadNumber: 21, fullNames: ['Jubayer Bushnak'] },
          // Wears 44, which the website gives Gnameh: another player.
          { id: 'zbedat', isActive: true, squadNumber: 44, fullNames: ['Akram Zbedat'] },
          { id: 'ganame', isActive: false, squadNumber: null, fullNames: ['محمد غنامة'] },
        ],
      );
      expect(Object.fromEntries(adopted)).toEqual({ a: 'bushnak', c: 'ganame' });
    });

    it('one to one: the active player of two that agree, else neither', () => {
      const ours = [
        { id: 'old', isActive: false, squadNumber: null, fullNames: ['Mohamad Ganame'] },
        { id: 'new', isActive: true, squadNumber: null, fullNames: ['Mohammad Ganame'] },
      ];
      expect(Object.fromEntries(squadAdoptions([ganame], ours))).toEqual({ c: 'new' });
      expect(
        squadAdoptions(
          [ganame],
          ours.map((o) => ({ ...o, isActive: true })),
        ).size,
      ).toBe(0);
      // Their shirt settles it.
      expect(
        Object.fromEntries(
          squadAdoptions(
            [ganame],
            ours.map((o) => ({ ...o, isActive: true, squadNumber: o.id === 'old' ? 20 : 5 })),
          ),
        ),
      ).toEqual({ c: 'old' });
    });

    it('never hands a former player to a new signing with the same initial and family name', () => {
      // The development seed's former players, in their own words in every language, against
      // new signings whose Latin names share an initial and a family name with theirs.
      const legacy = [
        {
          id: 'majid',
          isActive: false,
          squadNumber: 32,
          fullNames: ['مجد سليمان', "מג'ד סלימאן", 'Majid Suleiman'],
        },
        {
          id: 'rani',
          isActive: false,
          squadNumber: null,
          fullNames: ['راني سيف', 'ראני סיף', 'Rani Sif'],
        },
        {
          id: 'shaker',
          isActive: false,
          squadNumber: 16,
          fullNames: ['شاكر أبو حسين', 'שאקר אבו חוסיין', 'Shaker Abu Husein'],
        },
      ];
      const signings = [
        site('e', 'Mahmoud Suleiman', 'محمود سليمان', 32),
        site('f', 'Rami Saif', 'رامي سيف', 8),
        site('g', 'Shadi Abu Hussein', 'شادي أبو حسين', 16),
      ];
      expect(squadAdoptions(signings, legacy).size).toBe(0);
      // Not even while still in the squad: their Arabic names disagree.
      expect(
        squadAdoptions(
          signings,
          legacy.map((o) => ({ ...o, isActive: true })),
        ).size,
      ).toBe(0);
    });

    it('takes no Latin spelling over a disagreeing name in Arabic or Hebrew letters', () => {
      // The same Latin name, two people by their Arabic names.
      expect(
        squadAdoptions(
          [gnameh],
          [
            {
              id: 'other',
              isActive: true,
              squadNumber: 44,
              fullNames: ['Ali Gnameh', 'علي غنيم'],
            },
          ],
        ).size,
      ).toBe(0);
      // A name agreeing in one script is enough where the other is spelled differently.
      const ali = sitePlayer({
        ...row,
        id: 'h',
        name: { ara: 'علي غنامة', heb: 'עלי גנאמה', eng: 'Ali Gnameh' },
      })!;
      for (const fullNames of [
        ['علي غنامة', 'עלי גנאימה'],
        ['علي غنايمة', 'עלי גנאמה'],
      ]) {
        expect(
          Object.fromEntries(
            squadAdoptions(
              [ali],
              [{ id: 'same', isActive: false, squadNumber: null, fullNames }],
            ),
          ),
        ).toEqual({ h: 'same' });
      }
    });

    it('on Latin letters alone, only by the whole given name, and only for an active player', () => {
      const mahmoud = site('e', 'Mahmoud Suleiman', '', 32);
      const ours = (fullName: string, isActive = true) => [
        { id: 'ours', isActive, squadNumber: null, fullNames: [fullName] },
      ];
      // The initial and the family name agree; the given name does not.
      expect(squadAdoptions([mahmoud], ours('Majid Suleiman')).size).toBe(0);
      expect(squadAdoptions([mahmoud], ours('M. Suleiman')).size).toBe(0);
      expect(squadAdoptions([mahmoud], ours('Suleiman')).size).toBe(0);
      // Spelled another way, the same given name.
      for (const spelling of ['Mahmud Suleiman', 'Mahmoud Sulaiman']) {
        expect(Object.fromEntries(squadAdoptions([mahmoud], ours(spelling)))).toEqual({
          e: 'ours',
        });
      }
      expect(
        Object.fromEntries(
          squadAdoptions([site('i', 'Fady Kassimov', '', 87)], ours('Fadi Qasimov')),
        ),
      ).toEqual({ i: 'ours' });
      // A former player is never taken back on Latin letters alone.
      expect(squadAdoptions([mahmoud], ours('Mahmud Suleiman', false)).size).toBe(0);
    });
  });
});
