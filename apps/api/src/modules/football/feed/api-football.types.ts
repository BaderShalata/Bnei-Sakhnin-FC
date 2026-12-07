/**
 * The parts of API-Football's v3 responses the feed reads.
 *
 * Deliberately partial and deliberately loose: every field the provider can leave out is
 * optional or nullable here, because a fixture with no venue yet or a substitute with no
 * shirt number is ordinary, and a type that promised otherwise would turn a gap in the
 * provider's data into a crash in the importer.
 */

export interface ApiEnvelope<T> {
  /** An empty array when the call worked, an object of messages when it did not. */
  errors: unknown[] | Record<string, string>;
  results?: number;
  /** On a list the provider pages, such as a team's players: which page, of how many. */
  paging?: { current?: number; total?: number } | null;
  response: T[];
}

export interface ApiTeamRef {
  id: number;
  name: string;
  logo?: string | null;
}

export interface ApiPlayerRef {
  id: number | null;
  name: string | null;
}

export interface ApiFixture {
  fixture: {
    id: number;
    /** ISO 8601 with offset. */
    date: string;
    /** Seconds since the epoch, UTC. */
    timestamp: number;
    venue?: { name?: string | null } | null;
    status: {
      /** NS, 1H, HT, 2H, ET, BT, P, FT, AET, PEN, PST, CANC, ABD, AWD, WO, SUSP, INT, LIVE, TBD. */
      short: string;
      elapsed: number | null;
      extra?: number | null;
    };
  };
  league: {
    id: number;
    name: string;
    /** The year the season starts in: 2026 for 2026/27. */
    season: number;
    round?: string | null;
  };
  teams: { home: ApiTeamRef; away: ApiTeamRef };
  goals: { home: number | null; away: number | null };
  /** Present on `/fixtures?id=`, absent on lists. */
  events?: ApiEvent[];
  lineups?: ApiLineup[];
  statistics?: ApiTeamStatistics[];
  players?: ApiTeamPlayers[];
}

export interface ApiEvent {
  time: { elapsed: number | null; extra?: number | null };
  team: { id: number | null; name?: string | null };
  player: ApiPlayerRef;
  /** The assist on a goal; on a substitution, the other player in the swap. */
  assist: ApiPlayerRef;
  /** Goal, Card, subst, Var. */
  type: string;
  /** Normal Goal, Own Goal, Penalty, Missed Penalty, Yellow Card, Red Card, Substitution 1… */
  detail: string | null;
  comments?: string | null;
}

export interface ApiLineupPlayer {
  player: {
    id: number | null;
    name: string | null;
    number: number | null;
    /** G, D, M, F. */
    pos: string | null;
    /**
     * Where a starter stands, "row:column": row 1 is the goalkeeper and the rows rise toward
     * the opponent's goal; column 1 is the team's left. Null on substitutes.
     */
    grid?: string | null;
  };
}

export interface ApiLineup {
  team: { id: number };
  /** "4-2-3-1". */
  formation?: string | null;
  startXI: ApiLineupPlayer[];
  substitutes: ApiLineupPlayer[];
}

export interface ApiTeamStatistics {
  team: { id: number };
  statistics: { type: string; value: number | string | null }[];
}

export interface ApiTeamPlayers {
  team: { id: number };
  players: {
    player: { id: number | null };
    statistics: { games?: { captain?: boolean | null } | null }[];
  }[];
}

/** One player on a team's season pages (GET /players?team=&season=); only what is read. */
export interface ApiPlayerProfile {
  player: {
    id: number | null;
    name?: string | null;
    /** A country name, as the provider spells it: "Israel", "Côte d'Ivoire". */
    nationality?: string | null;
  };
}

export interface ApiStandingRow {
  rank: number;
  team: ApiTeamRef;
  points: number;
  form?: string | null;
  all: {
    played: number;
    win: number;
    draw: number;
    lose: number;
    goals: { for: number; against: number };
  };
}

export interface ApiStandingsLeague {
  league: {
    id: number;
    name?: string;
    season: number;
    /** One table per group or stage, in the order the provider lists them. */
    standings: ApiStandingRow[][];
  };
}
