import { describe, expect, it } from 'vitest';

import {
  appSeasonLabel,
  foldTeamName,
  inLocaleScript,
  recentFormFor,
  seasonStartYear,
  seasonWindow,
  siteHighlight,
  siteKickoff,
  siteLineup,
  siteLogoUrl,
  siteMatchState,
  siteMediaUrl,
  siteRef,
  siteRefNumber,
  siteRoundLabel,
  siteSeasonCode,
  siteStanding,
  siteTeamNames,
  siteTeamStats,
  siteText,
  siteVenueName,
  youtubeVideoId,
  type SiteHighlightRow,
  type SiteLineupRow,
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

  it('leaves out what the app cannot show: no video, no title, no length', () => {
    expect(siteHighlight({ ...row, youtubeUrl: 'https://vimeo.com/1' })).toBeNull();
    expect(siteHighlight({ ...row, title: { ara: ' ' } })).toBeNull();
    expect(siteHighlight({ ...row, durationSeconds: null })).toBeNull();
    expect(siteHighlight({ ...row, durationSeconds: 0 })).toBeNull();
  });
});
