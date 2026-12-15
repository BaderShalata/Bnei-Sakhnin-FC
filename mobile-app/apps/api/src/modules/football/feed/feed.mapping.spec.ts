import { describe, expect, it } from 'vitest';

import type { ApiEvent, ApiFixture, ApiStandingRow } from './api-football.types';
import {
  KNOWN_COMPETITIONS,
  PROVIDER_FORM_ORDER,
  TEAM_SLUG_BY_PROVIDER_ID,
  defaultSeason,
  detectFormOrder,
  displayName,
  feedId,
  feedNameAgrees,
  feedRef,
  flattenStandings,
  lineupFormation,
  lineupGrid,
  mapEvents,
  mapFormations,
  mapLineups,
  mapStatus,
  mapTeamStats,
  matchState,
  normaliseTeamName,
  recentForm,
  roundLabel,
  scoreFromEvents,
  seasonLabel,
  sharesSurname,
} from './feed.mapping';

/**
 * The translation from API-Football's shapes to ours.
 *
 * Each rule here was a way for the app to show a supporter something untrue: a shoot-out
 * counted into the score, a substitution the wrong way round, an own goal credited to the
 * scorer's team, a relegation group ranked from 1 on top of the championship group.
 */

const SAKHNIN = 4481;
const HAIFA = 4195;

function fixture(overrides: Partial<ApiFixture> = {}, status = 'NS'): ApiFixture {
  return {
    fixture: {
      id: 1_200_001,
      date: '2026-12-12T18:00:00+00:00',
      timestamp: Date.parse('2026-12-12T18:00:00Z') / 1000,
      venue: { name: 'Doha Stadium' },
      status: { short: status, elapsed: null },
    },
    league: { id: 383, name: "Ligat Ha'al", season: 2026, round: 'Regular Season - 14' },
    teams: {
      home: { id: SAKHNIN, name: 'Bnei Sakhnin' },
      away: { id: HAIFA, name: 'Maccabi Haifa' },
    },
    goals: { home: null, away: null },
    ...overrides,
  };
}

function event(e: Partial<ApiEvent> & Pick<ApiEvent, 'type'>): ApiEvent {
  return {
    time: { elapsed: 10, extra: null },
    team: { id: SAKHNIN },
    player: { id: null, name: null },
    assist: { id: null, name: null },
    detail: null,
    comments: null,
    ...e,
  };
}

const lineups: ApiFixture['lineups'] = [
  {
    team: { id: SAKHNIN },
    startXI: [{ player: { id: 10, name: 'M. Abu Abaid', number: 10, pos: 'M' } }],
    substitutes: [{ player: { id: 20, name: 'K. Khalaila', number: 20, pos: 'F' } }],
  },
  {
    team: { id: HAIFA },
    startXI: [{ player: { id: 30, name: 'D. Haziza', number: 8, pos: 'D' } }],
    substitutes: [],
  },
];

describe('references', () => {
  it('round-trips a provider id and refuses anything else', () => {
    expect(feedRef(4481)).toBe('api-football:4481');
    expect(feedId('api-football:4481')).toBe(4481);
    expect(feedId('seed:bnei-sakhnin:maccabi-haifa:Round 6')).toBeNull();
    expect(feedId(null)).toBeNull();
  });
});

describe('status and score', () => {
  it('maps every provider status the feed can meet', () => {
    expect(mapStatus('NS')).toBe('scheduled');
    expect(mapStatus('1H')).toBe('live');
    expect(mapStatus('HT')).toBe('half_time');
    expect(mapStatus('ET')).toBe('live');
    expect(mapStatus('PEN')).toBe('finished');
    expect(mapStatus('PST')).toBe('postponed');
    expect(mapStatus('CANC')).toBe('cancelled');
    expect(mapStatus('XYZ')).toBeNull();
  });

  it('starts a live match at 0–0 when the provider has no score yet', () => {
    const state = matchState(fixture({}, '1H'));
    expect(state).toMatchObject({ status: 'live', homeScore: 0, awayScore: 0 });
  });

  it('keeps the minute only while the ball is in play', () => {
    const live = fixture({ goals: { home: 1, away: 0 } }, '2H');
    live.fixture.status.elapsed = 67;
    expect(matchState(live)?.minute).toBe(67);

    const ht = fixture({ goals: { home: 1, away: 0 } }, 'HT');
    ht.fixture.status.elapsed = 45;
    expect(matchState(ht)?.minute).toBeNull();
  });

  it('refuses a finished match without a scoreline rather than inventing one', () => {
    expect(matchState(fixture({ goals: { home: null, away: null } }, 'FT'))).toBeNull();
    expect(matchState(fixture({ goals: { home: 2, away: 1 } }, 'FT'))).toMatchObject({
      status: 'finished',
      homeScore: 2,
      awayScore: 1,
    });
  });

  it('never stores half a scoreline', () => {
    expect(matchState(fixture({ goals: { home: 1, away: null } }, 'PST'))).toMatchObject({
      homeScore: null,
      awayScore: null,
    });
  });
});

describe('seasons and rounds', () => {
  it('labels the season the way the seed and the table do', () => {
    expect(seasonLabel(2026)).toBe('2026/27');
    expect(seasonLabel(2099)).toBe('2099/00');
  });

  it('moves to the new season in July, when the fixture list comes out', () => {
    expect(defaultSeason(new Date('2026-12-06T12:00:00Z'))).toBe(2026);
    expect(defaultSeason(new Date('2027-05-20T12:00:00Z'))).toBe(2026);
    expect(defaultSeason(new Date('2027-07-01T00:00:00Z'))).toBe(2027);
  });

  it('shortens regular-season rounds and keeps the rest', () => {
    expect(roundLabel('Regular Season - 14')).toBe('Round 14');
    expect(roundLabel('Championship Round - 2')).toBe('Championship Round - 2');
    expect(roundLabel(null)).toBeNull();
  });
});

describe('events', () => {
  it('leaves penalty shoot-outs out of the timeline and the count', () => {
    const f = fixture({
      lineups,
      events: [
        event({
          type: 'Goal',
          detail: 'Normal Goal',
          player: { id: 10, name: 'M. Abu Abaid' },
        }),
        event({
          type: 'Goal',
          detail: 'Penalty',
          time: { elapsed: 120, extra: null },
          comments: 'Penalty Shootout',
          player: { id: 20, name: 'K. Khalaila' },
        }),
      ],
    });
    const events = mapEvents(f);
    expect(events.map((e) => e.type)).toEqual(['goal']);
    expect(scoreFromEvents(events, SAKHNIN, HAIFA)).toEqual({ home: 1, away: 0 });
  });

  it('works out which way a substitution went from who was on the pitch', () => {
    // The provider names the player coming on first here; the lineup says 20 was on the
    // bench and 10 was playing, so 10 is the one going off.
    const f = fixture({
      lineups,
      events: [
        event({
          type: 'subst',
          detail: 'Substitution 1',
          time: { elapsed: 60 },
          player: { id: 20, name: 'K. Khalaila' },
          assist: { id: 10, name: 'M. Abu Abaid' },
        }),
      ],
    });
    const [sub] = mapEvents(f);
    expect(sub?.player?.id).toBe(10);
    expect(sub?.related?.id).toBe(20);
  });

  it('keeps the provider order for a substitution when the lineup cannot say', () => {
    const [sub] = mapEvents(
      fixture({
        events: [
          event({
            type: 'subst',
            player: { id: 71, name: 'A' },
            assist: { id: 72, name: 'B' },
          }),
        ],
      }),
    );
    expect(sub?.player?.id).toBe(71);
    expect(sub?.related?.id).toBe(72);
  });

  it("files an own goal under the scorer's own team, whatever the provider filed it under", () => {
    // Haifa's defender turns it in: credited to Sakhnin, recorded against Haifa.
    const f = fixture({
      lineups,
      events: [
        event({
          type: 'Goal',
          detail: 'Own Goal',
          team: { id: SAKHNIN },
          player: { id: 30, name: 'D. Haziza' },
        }),
      ],
    });
    const [og] = mapEvents(f);
    expect(og?.type).toBe('own_goal');
    expect(og?.providerTeamId).toBe(HAIFA);
    expect(scoreFromEvents(mapEvents(f), SAKHNIN, HAIFA)).toEqual({ home: 1, away: 0 });
  });

  it('maps cards, misses and reviews', () => {
    const types = mapEvents(
      fixture({
        events: [
          event({ type: 'Card', detail: 'Yellow Card', time: { elapsed: 1 } }),
          event({ type: 'Card', detail: 'Second Yellow card', time: { elapsed: 2 } }),
          event({ type: 'Card', detail: 'Red Card', time: { elapsed: 3 } }),
          event({ type: 'Goal', detail: 'Missed Penalty', time: { elapsed: 4 } }),
          event({ type: 'Var', detail: 'Goal cancelled', time: { elapsed: 5 } }),
          event({ type: 'Unknown', detail: 'whatever', time: { elapsed: 6 } }),
        ],
      }),
    );
    expect(types.map((e) => e.type)).toEqual([
      'yellow_card',
      'second_yellow',
      'red_card',
      'penalty_missed',
      'var_review',
    ]);
    expect(types[4]?.note).toBe('Goal cancelled');
  });

  it('gives each event an identity that survives the next poll and tells twins apart', () => {
    const events = [
      event({
        type: 'Card',
        detail: 'Yellow Card',
        time: { elapsed: 45, extra: 2 },
        player: { id: 10, name: 'X' },
      }),
      event({
        type: 'Card',
        detail: 'Yellow Card',
        time: { elapsed: 45, extra: 2 },
        player: { id: 10, name: 'X' },
      }),
    ];
    const first = mapEvents(fixture({ events })).map((e) => e.key);
    const again = mapEvents(fixture({ events })).map((e) => e.key);
    expect(first).toEqual(again);
    expect(new Set(first).size).toBe(2);
    expect(mapEvents(fixture({ events }))[0]).toMatchObject({ minute: 45, stoppageMinute: 2 });
  });
});

describe('lineups and statistics', () => {
  it("uses the squad's position names and marks the captain", () => {
    const entries = mapLineups(
      fixture({
        lineups,
        players: [
          {
            team: { id: SAKHNIN },
            players: [{ player: { id: 10 }, statistics: [{ games: { captain: true } }] }],
          },
        ],
      }),
    );
    expect(entries.find((e) => e.providerPlayerId === 10)).toMatchObject({
      position: 'midfielder',
      isStarting: true,
      isCaptain: true,
      number: 10,
    });
    expect(entries.find((e) => e.providerPlayerId === 20)).toMatchObject({
      position: 'forward',
      isStarting: false,
      isCaptain: false,
    });
  });

  it('reads possession as a number and tells "no statistics" from zeros', () => {
    expect(
      mapTeamStats([
        { type: 'Ball Possession', value: '55%' },
        { type: 'Total Shots', value: 12 },
        { type: 'Shots on Goal', value: 4 },
        { type: 'Yellow Cards', value: null },
      ]),
    ).toMatchObject({ possessionPercent: 55, shots: 12, shotsOnTarget: 4, yellowCards: null });
    expect(mapTeamStats([{ type: 'Ball Possession', value: null }])).toBeNull();
  });
});

describe('the starting eleven on a pitch', () => {
  it("keeps each starter's place on the grid, and none for the bench", () => {
    const entries = mapLineups(
      fixture({
        lineups: [
          {
            team: { id: SAKHNIN },
            formation: '4-4-2',
            startXI: [
              { player: { id: 1, name: 'R. Balbarau', number: 1, pos: 'G', grid: '1:1' } },
              { player: { id: 2, name: 'S. Gomes', number: 92, pos: 'D', grid: '2:1' } },
              // A place the provider garbled is no place, not a guess.
              { player: { id: 3, name: 'L. Owusu', number: 13, pos: 'D', grid: '2-4' } },
            ],
            substitutes: [
              // The bench has no place, whatever the payload says.
              { player: { id: 4, name: 'K. Khalaila', number: 20, pos: 'F', grid: '4:1' } },
            ],
          },
        ],
      }),
    );
    expect(entries.map((e) => [e.providerPlayerId, e.grid])).toEqual([
      [1, '1:1'],
      [2, '2:1'],
      [3, null],
      [4, null],
    ]);
  });

  it('reads a place as a row and a column, each counted from one', () => {
    expect(lineupGrid('2:4')).toBe('2:4');
    expect(lineupGrid(' 3:1 ')).toBe('3:1');
    expect(lineupGrid('10:2')).toBe('10:2');
    for (const bad of ['0:1', '1:0', '123:1', '2-4', 'a:b', '2:', ':2', '', null, undefined]) {
      expect(lineupGrid(bad), String(bad)).toBeNull();
    }
  });

  it('reads a formation only when its lines make ten outfield players', () => {
    for (const good of ['4-4-2', '4-2-3-1', '3-5-2', '3-4-1-1-1', '5-4-1']) {
      expect(lineupFormation(good), good).toBe(good);
    }
    expect(lineupFormation(' 4-3-3 ')).toBe('4-3-3');
    for (const bad of ['4-4-3', '4-0-6', '442', '4-4-2-', '10', '1-1-1-1-6-0', '', null]) {
      expect(lineupFormation(bad), String(bad)).toBeNull();
    }
  });

  it('gives each team its own formation, and none for a team whose formation is garbled', () => {
    const formations = mapFormations(
      fixture({
        lineups: [
          { team: { id: SAKHNIN }, formation: '4-4-2', startXI: [], substitutes: [] },
          { team: { id: HAIFA }, formation: 'four-four-two', startXI: [], substitutes: [] },
        ],
      }),
    );
    expect([...formations]).toEqual([[SAKHNIN, '4-4-2']]);
    expect(mapFormations(fixture({ lineups: [] })).size).toBe(0);
  });
});

describe('standings', () => {
  const row = (teamId: number, rank: number): ApiStandingRow => ({
    rank,
    team: { id: teamId, name: `Team ${teamId}` },
    points: 0,
    form: null,
    all: { played: 0, win: 0, draw: 0, lose: 0, goals: { for: 0, against: 0 } },
  });

  it('continues the relegation group after the championship group instead of restarting at 1', () => {
    const regular = [row(1, 1), row(2, 2), row(3, 3), row(4, 4)];
    const championship = [row(2, 1), row(1, 2)];
    const relegation = [row(4, 1), row(3, 2)];
    const table = flattenStandings([regular, championship, relegation]);
    expect(table.map((r) => [r.team.id, r.position])).toEqual([
      [2, 1],
      [1, 2],
      [4, 3],
      [3, 4],
    ]);
  });

  it('keeps a single table as it is', () => {
    expect(flattenStandings([[row(7, 1), row(8, 2)]]).map((r) => r.position)).toEqual([1, 2]);
  });

  it("works out which way round the provider writes form from the club's own results", () => {
    // Club results newest first: lost the last one, won the two before.
    expect(detectFormOrder('LWW', ['L', 'W', 'W'])).toBe('newest-first');
    expect(detectFormOrder('WWL', ['L', 'W', 'W'])).toBe('oldest-first');
    // Reads the same both ways, or too little to go on.
    expect(detectFormOrder('WDW', ['W', 'D', 'W'])).toBeNull();
    expect(detectFormOrder('W', ['W'])).toBeNull();
  });

  it('stores form newest first, five at most, letters only', () => {
    expect(recentForm('WWDLLW', 'oldest-first')).toEqual(['W', 'L', 'L', 'D', 'W']);
    expect(recentForm('w-d', 'newest-first')).toEqual(['W', 'D']);
    expect(recentForm(null, 'newest-first')).toEqual([]);
  });
});

describe('names', () => {
  it('matches two spellings of the same club and not two clubs from one city', () => {
    expect(normaliseTeamName('FC Ashdod')).toBe(normaliseTeamName('Ashdod'));
    expect(normaliseTeamName('Ironi Kiryat Shmona')).toBe(normaliseTeamName('Kiryat Shmona'));
    expect(normaliseTeamName('Maccabi Haifa')).not.toBe(normaliseTeamName('Hapoel Haifa'));
  });

  it("links a squad player on a real surname, not on 'Abu'", () => {
    expect(sharesSurname('M. Abu Abaid', 'Mohammad Abu Abaid')).toBe(true);
    expect(sharesSurname('A. Abu Hamid', 'Mohammad Abu Abaid')).toBe(false);
  });

  // The squad as the club website spells it in December 2026, against the feed's lineups and
  // timelines of the same weeks.
  it.each([
    ['J. Bushnaq', 'Jabier Boshank'],
    ['Jubayer Bushnak', 'Jabier Boshank'],
    ['I. Shviro', 'Itamar Shabiro'],
    ['itamar shviro', 'Itamar Shabiro'],
    ['M. Abu Riya', 'Muhammad Abu Ria'],
    ['I. Hagag', 'Ilay Hajaj'],
    ['S. Tagi', 'Sahar Taji'],
    ['A. Zbedat', 'Akram Zabidat'],
    ['A. Ebraheim', 'Ahmad Ebraheim'],
    ['D. Paraschiv', 'Daniel George Paraschiv'],
    ['M. Abu Abaid', 'Mohammad Abu Abaid'],
  ])('knows the feed’s %s as the squad’s %s', (feedName, ourName) => {
    expect(feedNameAgrees(feedName, ourName)).toBe(true);
  });

  it.each([
    // A given name in common: two players in one shirt are often both Mohammad.
    ['Mohammad Abu Yunes', 'Mohammad Halaf'],
    ['M. Abu Yunes', 'Mohammad Halaf'],
    // The family name, under another initial.
    ['M. Ganame', 'Ali Ganame'],
    ['A. Abu Hamid', 'Mohammad Abu Abaid'],
    // Close, but another family name: Abu Raya is not Abu Ria.
    ['M. Abu Raya', 'Muhammad Abu Ria'],
    // The feed writes in Latin letters only, and a name in another script is not compared.
    ['J. Bushnaq', 'جابر بشناق'],
  ])('does not take the feed’s %s for the squad’s %s', (feedName, ourName) => {
    expect(feedNameAgrees(feedName, ourName)).toBe(false);
  });

  it('capitalises a name the provider sent all in lower case, and leaves any other alone', () => {
    expect(displayName('itamar shviro')).toBe('Itamar Shviro');
    expect(displayName("ra'ed abu-saleh")).toBe("Ra'ed Abu-Saleh");
    expect(displayName('Djibril diop')).toBe('Djibril diop');
    expect(displayName('  ')).toBeNull();
    expect(displayName(null)).toBeNull();
  });
});

/**
 * Shapes taken from real API-Football responses for the club's 2026/27 season (the 3 December
 * match at Hapoel Beer Sheva, fixture 1555558, and the table of that week), trimmed to what
 * each rule needs. These are the provider's facts the rules above were written to expect.
 */
describe('as the provider really sends it', () => {
  const BEER_SHEVA = 563;
  const real = fixture(
    {
      lineups: [
        {
          team: { id: SAKHNIN },
          startXI: [
            { player: { id: 42754, name: 'D. Paraschiv', number: 9, pos: 'F' } },
            { player: { id: 303464, name: 'M. Anim Cudjoe', number: 10, pos: 'M' } },
          ],
          substitutes: [
            { player: { id: 263356, name: 'L. Halaf', number: 16, pos: 'F' } },
            { player: { id: 110540, name: 'I. Shviro', number: 7, pos: 'F' } },
          ],
        },
        {
          team: { id: BEER_SHEVA },
          startXI: [{ player: { id: 335770, name: 'D. Diop', number: 4, pos: 'D' } }],
          substitutes: [{ player: { id: 111288, name: 'I. Nachmias', number: 5, pos: 'D' } }],
        },
      ],
      events: [
        // The head coach sent off: a card with a name and no player id.
        event({
          time: { elapsed: 9, extra: null },
          type: 'Card',
          detail: 'Red Card',
          player: { id: null, name: 'Yossi Abukasis' },
          comments: 'Abusive Language',
        }),
        event({
          time: { elapsed: 37, extra: null },
          team: { id: BEER_SHEVA },
          type: 'subst',
          detail: 'Substitution 1',
          player: { id: 335770, name: 'Djibril diop' },
          assist: { id: 111288, name: 'Idan Nachmias' },
        }),
        event({
          time: { elapsed: 68, extra: null },
          type: 'subst',
          detail: 'Substitution 1',
          player: { id: 42754, name: 'Daniel Paraschiv' },
          assist: { id: 263356, name: 'Loai Halaf' },
        }),
        event({
          time: { elapsed: 81, extra: null },
          type: 'subst',
          detail: 'Substitution 3',
          player: { id: 303464, name: 'Mathew Anim Cudjoe' },
          assist: { id: 110540, name: 'itamar shviro' },
        }),
        event({
          time: { elapsed: 90, extra: 5 },
          team: { id: BEER_SHEVA },
          type: 'Card',
          detail: 'Yellow Card',
          player: { id: 41967, name: 'Pedro Miguel Santos Amador' },
          comments: 'Dissent',
        }),
      ],
    },
    'FT',
  );

  it('names the player going off as `player` in a substitution, as the lineups confirm', () => {
    const subs = mapEvents(real).filter((e) => e.type === 'substitution');
    expect(subs.map((e) => [e.minute, e.player?.name, e.related?.name])).toEqual([
      [37, 'Djibril diop', 'Idan Nachmias'],
      [68, 'Daniel Paraschiv', 'Loai Halaf'],
      [81, 'Mathew Anim Cudjoe', 'Itamar Shviro'],
    ]);
  });

  it("keeps the coach's red card, by name, and stoppage time on its own", () => {
    const [red, ...rest] = mapEvents(real);
    expect(red).toMatchObject({
      type: 'red_card',
      minute: 9,
      providerTeamId: SAKHNIN,
      player: { id: null, name: 'Yossi Abukasis' },
    });
    expect(rest.at(-1)).toMatchObject({ type: 'yellow_card', minute: 90, stoppageMinute: 5 });
  });

  it('reads the statistics under the names and formats the provider uses', () => {
    expect(
      mapTeamStats([
        { type: 'expected_goals', value: '0.79' },
        { type: 'Shots on Goal', value: 2 },
        { type: 'Total Shots', value: 11 },
        { type: 'Fouls', value: 8 },
        { type: 'Corner Kicks', value: 4 },
        { type: 'Offsides', value: 2 },
        { type: 'Ball Possession', value: '27%' },
        { type: 'Yellow Cards', value: 4 },
        { type: 'Red Cards', value: 0 },
      ]),
    ).toEqual({
      possessionPercent: 27,
      shots: 11,
      shotsOnTarget: 2,
      corners: 4,
      fouls: 8,
      offsides: 2,
      yellowCards: 4,
      redCards: 0,
    });
  });

  it('reads form newest first: the club\'s "DWDDW" against its last five league results', () => {
    expect(PROVIDER_FORM_ORDER).toBe('newest-first');
    // 0–0, 1–0, 1–1, 1–1, 0–1 away: newest first.
    expect(detectFormOrder('DWDDW', ['D', 'W', 'D', 'D', 'W'])).toBe('newest-first');
    expect(recentForm('DWDDW', PROVIDER_FORM_ORDER)).toEqual(['D', 'W', 'D', 'D', 'W']);
  });

  it("knows the club's competitions and the club the provider calls by a former name", () => {
    expect(KNOWN_COMPETITIONS[383]?.slug).toBe('israeli-premier-league');
    // "Toto Cup Ligat Al" to the provider; the app's Toto Cup.
    expect(KNOWN_COMPETITIONS[385]?.slug).toBe('toto-cup');
    expect(KNOWN_COMPETITIONS[384]?.names.en).toBe('State Cup');
    // "Hapoel Katamon" to the provider.
    expect(TEAM_SLUG_BY_PROVIDER_ID[4486]).toBe('hapoel-jerusalem');
  });
});
