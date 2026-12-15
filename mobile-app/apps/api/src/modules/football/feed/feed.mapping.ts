import type { MatchEventType, MatchStatus } from '@prisma/client';

import { namesAgree } from '../club-site/club-site';
import type {
  ApiEvent,
  ApiFixture,
  ApiLineupPlayer,
  ApiStandingRow,
  ApiTeamStatistics,
} from './api-football.types';

/**
 * Translating API-Football's shapes into ours.
 *
 * Pure functions only — no database, no clock, no network — so every rule here is asserted
 * directly in feed.mapping.spec.ts rather than discovered on a match day.
 */

/**
 * Prefix on every `external_ref` the feed writes.
 *
 * Teams, competitions, matches and players each keep their reference in their own unique
 * column, so the same number in two tables cannot collide. The prefix is what tells a feed
 * row from a seeded one (`seed:`) or one entered by hand (null).
 */
export const FEED_REF_PREFIX = 'api-football:';

export function feedRef(id: number): string {
  return `${FEED_REF_PREFIX}${id}`;
}

export function feedId(ref: string | null | undefined): number | null {
  if (!ref?.startsWith(FEED_REF_PREFIX)) return null;
  const id = Number(ref.slice(FEED_REF_PREFIX.length));
  return Number.isInteger(id) && id > 0 ? id : null;
}

const STATUS: Record<string, MatchStatus> = {
  TBD: 'scheduled',
  NS: 'scheduled',
  '1H': 'live',
  '2H': 'live',
  ET: 'live',
  P: 'live',
  LIVE: 'live',
  // Interrupted: stopped for minutes (a floodlight, the weather) and expected to resume.
  INT: 'live',
  HT: 'half_time',
  // The break before extra time, or between its halves.
  BT: 'half_time',
  FT: 'finished',
  AET: 'finished',
  PEN: 'finished',
  // Awarded and walkover: there is a result, it just was not played for.
  AWD: 'finished',
  WO: 'finished',
  PST: 'postponed',
  // Suspended: stopped and to be finished another day, which to a supporter is a postponement.
  SUSP: 'postponed',
  CANC: 'cancelled',
  ABD: 'cancelled',
};

/** Null for a code we do not know, so the caller leaves the match as it is. */
export function mapStatus(short: string): MatchStatus | null {
  return STATUS[short.toUpperCase()] ?? null;
}

export interface MatchState {
  status: MatchStatus;
  minute: number | null;
  homeScore: number | null;
  awayScore: number | null;
}

/**
 * Status, minute and score, or null when the fixture cannot be stored as it stands.
 *
 * Null for an unknown status, and for a finished match without a score: the database
 * refuses a finished match with no scoreline (chk_matches_score_consistency), and guessing
 * one would put a result on the home screen that never happened.
 *
 * The score is the provider's, not one counted from the feed's events. Goals and events
 * arrive in the same update but not always together, and a scoreline a supporter can trust
 * matters more than one that waits for the timeline to catch up.
 */
export function matchState(f: ApiFixture): MatchState | null {
  const status = mapStatus(f.fixture.status.short);
  if (!status) return null;

  let home = f.goals.home;
  let away = f.goals.away;
  // Kick-off establishes 0–0; a live match with no score renders as "vs" mid-game.
  if ((status === 'live' || status === 'half_time') && (home === null || away === null)) {
    home = home ?? 0;
    away = away ?? 0;
  }
  // Half a scoreline is how "1 – null" reaches the home screen. Both or neither.
  if (home === null || away === null) {
    if (status === 'finished') return null;
    home = null;
    away = null;
  }

  return {
    status,
    minute: status === 'live' ? (f.fixture.status.elapsed ?? null) : null,
    homeScore: home,
    awayScore: away,
  };
}

/** The provider's season year as our label: 2026 → "2026/27". */
export function seasonLabel(year: number): string {
  return `${year}/${String((year + 1) % 100).padStart(2, '0')}`;
}

/**
 * The season the feed asks for, when FOOTBALL_SEASON does not pin one.
 *
 * The Israeli season runs August to May and the provider names it by the year it starts. The
 * fixture list is published in July, so from July the new season is the one to fetch; before
 * that, the one that started last year.
 */
export function defaultSeason(now: Date): number {
  return now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
}

/** "Regular Season - 14" → "Round 14"; any other round name is kept as the provider says it. */
export function roundLabel(round: string | null | undefined): string | null {
  if (!round) return null;
  const regular = /^regular season\s*-\s*(\d+)$/i.exec(round.trim());
  return (regular ? `Round ${regular[1]}` : round.trim()).slice(0, 40);
}

// ---------------------------------------------------------------------------
// The club's competitions and opponents, as the provider numbers them
// ---------------------------------------------------------------------------

export interface KnownCompetition {
  slug: string;
  names: { ar: string; he: string; en: string };
}

/**
 * The competitions the club plays in, by API-Football league id (as seen in the club's
 * 2026/27 fixture list), with the slug and names the app already uses for them. The provider
 * names the Toto Cup "Toto Cup Ligat Al", which would otherwise become a second, English-only
 * Toto Cup beside the one the app knows. A competition not listed here is created under the
 * provider's English name.
 */
export const KNOWN_COMPETITIONS: Readonly<Record<number, KnownCompetition>> = {
  383: {
    slug: 'israeli-premier-league',
    names: { ar: 'الدوري الإسرائيلي الممتاز', he: 'ליגת העל', en: 'Israeli Premier League' },
  },
  384: { slug: 'state-cup', names: { ar: 'كأس الدولة', he: 'גביע המדינה', en: 'State Cup' } },
  385: { slug: 'toto-cup', names: { ar: 'كأس التوتو', he: 'גביע הטוטו', en: 'Toto Cup' } },
};

/**
 * Clubs the provider names differently from the club's own records, by API-Football team id.
 * The provider still calls Hapoel Jerusalem by its former name, "Hapoel Katamon", which no
 * spelling rule could match.
 */
export const TEAM_SLUG_BY_PROVIDER_ID: Readonly<Record<number, string>> = {
  4486: 'hapoel-jerusalem',
};

// ---------------------------------------------------------------------------
// Names
// ---------------------------------------------------------------------------

/** Words that differ between how two sources write the same club: "FC Ashdod" and "Ashdod". */
const NOISE_WORDS = new Set(['fc', 'f', 'c', 'cf', 'sc', 'ac', 'fk', 'ironi']);

function words(name: string): string[] {
  return name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
}

/** A club name reduced to what two spellings of it share. */
export function normaliseTeamName(name: string): string {
  return words(name)
    .filter((w) => !NOISE_WORDS.has(w))
    .join(' ');
}

export function slugify(name: string): string {
  return words(name).join('-').slice(0, 60);
}

/** Name parts too common to tell two players apart. */
const COMMON_NAME_PARTS = new Set(['abu', 'bin', 'ben', 'ibn', 'al', 'el', 'de', 'da', 'van']);

/**
 * Whether the feed's "M. Abu Abaid" and our "Mohammad Abu Abaid" can be the same player.
 *
 * Used only together with a matching shirt number, never alone. The number does most of the
 * work; the surname is there so a stale number in our squad table — a player who changed
 * shirts, a new signing given an old number — does not credit a goal to the wrong person.
 */
export function sharesSurname(feedName: string, ourName: string): boolean {
  const meaningful = (s: string) =>
    words(s).filter((w) => w.length >= 3 && !COMMON_NAME_PARTS.has(w));
  const ours = new Set(meaningful(ourName));
  return meaningful(feedName).some((w) => ours.has(w));
}

/**
 * Whether a name the feed gives a player ("J. Bushnaq", "Jubayer Bushnak") can be one of our
 * full names for a squad player ("Jabier Boshank"), by the rules the club website's players
 * are matched with (club-site/club-site.ts): the initials, where both names have one, and the
 * family names folded over the usual differences in transliteration. The squad is stored
 * under the website's spellings; the feed keeps its own.
 *
 * Stricter than sharesSurname on purpose, because two players can wear one shirt and the
 * number cannot then tell them apart: a shared given name is not enough ("Mohammad Abu
 * Yunes" is not "Mohammad Halaf"), and nor is a family name under another initial ("M.
 * Ganame" is not "Ali Ganame").
 */
export function feedNameAgrees(feedName: string, ourFullName: string): boolean {
  return namesAgree(feedName, ourFullName);
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

export interface FeedPlayer {
  id: number | null;
  name: string | null;
}

export interface FeedEvent {
  /** Stable identity across polls; see MatchEvent.externalRef. */
  key: string;
  type: MatchEventType;
  minute: number;
  stoppageMinute: number | null;
  providerTeamId: number | null;
  /** The scorer, the carded player, or the player going off. */
  player: FeedPlayer | null;
  /** The assist, or the player coming on. */
  related: FeedPlayer | null;
  note: string | null;
}

function eventType(e: ApiEvent): MatchEventType | null {
  const type = e.type.toLowerCase();
  const detail = (e.detail ?? '').toLowerCase();
  if (type === 'goal') {
    if (detail.includes('own goal')) return 'own_goal';
    if (detail.includes('missed penalty')) return 'penalty_missed';
    if (detail.includes('penalty')) return 'penalty_scored';
    return 'goal';
  }
  if (type === 'card') {
    if (detail.includes('second yellow')) return 'second_yellow';
    if (detail.includes('yellow')) return 'yellow_card';
    if (detail.includes('red')) return 'red_card';
    return null;
  }
  if (type === 'subst') return 'substitution';
  if (type === 'var') return 'var_review';
  return null;
}

/**
 * A provider name as it should be shown.
 *
 * The provider types some names all in lower case — "itamar shviro", "zahi ahmed" in the
 * 2026/27 timelines — while the same players' lineup entries are capitalised. A name that is
 * entirely lower case is capitalised word by word; any other name is kept exactly as sent,
 * so "Djibril diop" or "van Dijk" are not second-guessed.
 */
export function displayName(name: string | null | undefined): string | null {
  const trimmed = name?.trim();
  if (!trimmed) return null;
  if (trimmed !== trimmed.toLowerCase()) return trimmed;
  // After a space or hyphen only: "ra'ed" is Ra'ed, not Ra'Ed.
  return trimmed.replace(
    /(^|[\s-])(\p{Ll})/gu,
    (_, lead: string, c: string) => lead + c.toUpperCase(),
  );
}

function person(ref: ApiEvent['player'] | null | undefined): FeedPlayer | null {
  if (!ref || (ref.id === null && !ref.name)) return null;
  return { id: ref.id ?? null, name: displayName(ref.name) };
}

/**
 * The feed's events as timeline entries, oldest first.
 *
 * Three things the provider leaves for the reader to work out:
 *
 *   - **Penalty shoot-outs** arrive as goals and misses at 120'. They are not part of the
 *     match's score and the timeline has no shoot-out to put them in, so they are left out.
 *   - **Substitutions** carry two players without saying which way each one went. Who was on
 *     the pitch settles it: the lineup's starting eleven, updated by every earlier swap.
 *   - **Own goals** are filed under one of the two teams, and the scoreline depends on
 *     knowing which. The scorer's own lineup settles it: an own goal is recorded against
 *     the team the player plays for, as the match console records it.
 */
export function mapEvents(f: ApiFixture): FeedEvent[] {
  const lineupTeam = new Map<number, number>();
  const onPitch = new Set<number>();
  for (const lineup of f.lineups ?? []) {
    for (const entry of lineup.startXI ?? []) {
      if (entry.player.id === null) continue;
      lineupTeam.set(entry.player.id, lineup.team.id);
      onPitch.add(entry.player.id);
    }
    for (const entry of lineup.substitutes ?? []) {
      if (entry.player.id !== null) lineupTeam.set(entry.player.id, lineup.team.id);
    }
  }

  const ordered = (f.events ?? [])
    .map((event, index) => ({ event, index }))
    .sort(
      (a, b) =>
        (a.event.time.elapsed ?? 0) - (b.event.time.elapsed ?? 0) ||
        (a.event.time.extra ?? 0) - (b.event.time.extra ?? 0) ||
        a.index - b.index,
    );

  const seen = new Map<string, number>();
  const out: FeedEvent[] = [];

  for (const { event } of ordered) {
    if ((event.comments ?? '').toLowerCase().includes('shootout')) continue;
    const type = eventType(event);
    if (!type) continue;

    let player = person(event.player);
    let related = person(event.assist);
    let providerTeamId = event.team?.id ?? null;

    if (type === 'substitution') {
      const playerOn = player?.id != null && onPitch.has(player.id);
      const relatedOn = related?.id != null && onPitch.has(related.id);
      // Only swap when the lineup says so unambiguously; otherwise keep the provider's order.
      if (relatedOn && !playerOn) [player, related] = [related, player];
      if (player?.id != null) onPitch.delete(player.id);
      if (related?.id != null) onPitch.add(related.id);
    }

    if (type === 'own_goal' && player?.id != null) {
      providerTeamId = lineupTeam.get(player.id) ?? providerTeamId;
    }

    const minute = Math.max(0, event.time.elapsed ?? 0);
    const extra = event.time.extra ?? null;
    const stoppageMinute = extra !== null && extra > 0 ? extra : null;

    const who = (p: FeedPlayer | null) => (p ? (p.id ?? words(p.name ?? '').join('.')) : '');
    const base = [
      type,
      minute,
      stoppageMinute ?? '',
      providerTeamId ?? '',
      who(player),
      who(related),
    ].join(':');
    // Two identical events — the same player booked twice in the same minute is a second
    // yellow, but a feed can repeat itself — stay distinct rather than collapsing into one.
    const occurrence = (seen.get(base) ?? 0) + 1;
    seen.set(base, occurrence);

    out.push({
      key: `${base}#${occurrence}`.slice(0, 160),
      type,
      minute,
      stoppageMinute,
      providerTeamId,
      player,
      related,
      note: type === 'var_review' ? (event.detail?.trim().slice(0, 200) ?? null) : null,
    });
  }
  return out;
}

/**
 * The score the feed's own events add up to, shoot-outs excluded.
 *
 * Not used as the score — see matchState — but compared with it, so a feed whose timeline
 * has fallen behind its scoreline is visible in the logs instead of only on a phone.
 */
export function scoreFromEvents(
  events: readonly FeedEvent[],
  homeTeamId: number,
  awayTeamId: number,
): { home: number; away: number } {
  let home = 0;
  let away = 0;
  for (const e of events) {
    if (e.providerTeamId === null) continue;
    const scoring = e.type === 'goal' || e.type === 'penalty_scored';
    const own = e.type === 'own_goal';
    if (!scoring && !own) continue;
    const forTeam = own
      ? e.providerTeamId === homeTeamId
        ? awayTeamId
        : homeTeamId
      : e.providerTeamId;
    if (forTeam === homeTeamId) home += 1;
    else if (forTeam === awayTeamId) away += 1;
  }
  return { home, away };
}

// ---------------------------------------------------------------------------
// Lineups and statistics
// ---------------------------------------------------------------------------

export interface FeedLineupEntry {
  providerTeamId: number;
  providerPlayerId: number | null;
  name: string | null;
  number: number | null;
  isStarting: boolean;
  isCaptain: boolean;
  /** Our squad's position names, so the lineup reads the same as the squad screen. */
  position: string | null;
  /** Where a starter stands, "row:column" (see lineupGrid); null for a substitute. */
  grid: string | null;
}

/** A row and a column, each counted from 1 and at most two digits. */
const GRID = /^[1-9]\d?:[1-9]\d?$/;

/**
 * A starter's place on the provider's grid, or null when what it sent is not one.
 *
 * "row:column": row 1 is the goalkeeper and the rows rise toward the opponent's goal; column
 * 1 is the team's left (Haifa's left-sided Saief stood at 2:1 and their right-back at 2:4).
 * The app stands each starter on a pitch by it.
 */
export function lineupGrid(grid: string | null | undefined): string | null {
  const trimmed = grid?.trim();
  return trimmed && GRID.test(trimmed) ? trimmed : null;
}

/** Two to five lines of outfield players: "4-4-2", "4-2-3-1", "3-4-1-1-1". */
const FORMATION = /^[1-9](-[1-9]){1,4}$/;

/**
 * A team's formation as the provider names it, or null when what it sent is not one.
 *
 * The lines must add up to the ten outfield players of a starting eleven: anything else
 * would put the wrong number of players on the pitch the app draws.
 */
export function lineupFormation(formation: string | null | undefined): string | null {
  const trimmed = formation?.trim();
  if (!trimmed || !FORMATION.test(trimmed)) return null;
  const outfield = trimmed.split('-').reduce((sum, line) => sum + Number(line), 0);
  return outfield === 10 ? trimmed : null;
}

/** Each team's formation, by the provider's team id, where the lineups carry a valid one. */
export function mapFormations(f: ApiFixture): Map<number, string> {
  const formations = new Map<number, string>();
  for (const lineup of f.lineups ?? []) {
    const formation = lineupFormation(lineup.formation);
    if (formation) formations.set(lineup.team.id, formation);
  }
  return formations;
}

const POSITIONS: Record<string, string> = {
  G: 'goalkeeper',
  D: 'defender',
  M: 'midfielder',
  F: 'forward',
};

export function mapLineups(f: ApiFixture): FeedLineupEntry[] {
  const captains = new Set<number>();
  for (const team of f.players ?? []) {
    for (const p of team.players ?? []) {
      if (p.player.id !== null && p.statistics?.some((s) => s.games?.captain === true)) {
        captains.add(p.player.id);
      }
    }
  }

  const entry = (teamId: number, isStarting: boolean) => (e: ApiLineupPlayer) => ({
    providerTeamId: teamId,
    providerPlayerId: e.player.id ?? null,
    name: displayName(e.player.name)?.slice(0, 120) ?? null,
    number: e.player.number ?? null,
    isStarting,
    isCaptain: e.player.id !== null && captains.has(e.player.id),
    position: e.player.pos ? (POSITIONS[e.player.pos.toUpperCase()] ?? null) : null,
    // Only a starter has a place on the pitch; the provider sends none for the bench.
    grid: isStarting ? lineupGrid(e.player.grid) : null,
  });

  return (f.lineups ?? []).flatMap((lineup) => [
    ...(lineup.startXI ?? []).map(entry(lineup.team.id, true)),
    ...(lineup.substitutes ?? []).map(entry(lineup.team.id, false)),
  ]);
}

export interface FeedTeamStats {
  possessionPercent: number | null;
  shots: number | null;
  shotsOnTarget: number | null;
  corners: number | null;
  fouls: number | null;
  offsides: number | null;
  yellowCards: number | null;
  redCards: number | null;
}

function count(value: number | string | null | undefined): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? Math.round(value) : null;
  if (typeof value === 'string') {
    // "55%" for possession.
    const n = Number.parseInt(value, 10);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/** Null when the provider sent nothing usable: "no statistics" is not "all zeros". */
export function mapTeamStats(stats: ApiTeamStatistics['statistics']): FeedTeamStats | null {
  const value = (type: string) =>
    count(stats.find((s) => s.type.toLowerCase() === type.toLowerCase())?.value);
  const row: FeedTeamStats = {
    possessionPercent: value('Ball Possession'),
    shots: value('Total Shots'),
    shotsOnTarget: value('Shots on Goal'),
    corners: value('Corner Kicks'),
    fouls: value('Fouls'),
    offsides: value('Offsides'),
    yellowCards: value('Yellow Cards'),
    redCards: value('Red Cards'),
  };
  return Object.values(row).every((v) => v === null) ? null : row;
}

// ---------------------------------------------------------------------------
// Standings
// ---------------------------------------------------------------------------

/**
 * One table out of the provider's groups.
 *
 * After 26 rounds Ligat Ha'Al splits into a championship and a relegation group, and the
 * provider then lists several tables: the regular season, then each group, each ranked from
 * one. Our table has one row per team. Each team keeps its row from the last table it
 * appears in — its current stage — and positions run through the groups in order, so the
 * relegation group continues from where the championship group ends rather than restarting
 * at 1.
 */
export function flattenStandings(
  groups: readonly (readonly ApiStandingRow[])[],
): (ApiStandingRow & { position: number })[] {
  const latest = new Map<number, { row: ApiStandingRow; group: number }>();
  groups.forEach((rows, group) => {
    for (const row of rows) latest.set(row.team.id, { row, group });
  });
  return [...latest.values()]
    .sort((a, b) => a.group - b.group || a.row.rank - b.row.rank)
    .map(({ row }, index) => ({ ...row, position: index + 1 }));
}

export type FormOrder = 'newest-first' | 'oldest-first';

/**
 * How the provider writes form strings: newest result first. Seen in the real 2026/27 table,
 * where the club's "DWDDW" is its last five league results read from the latest backwards.
 * Used whenever the club's own results cannot settle it (see detectFormOrder).
 */
export const PROVIDER_FORM_ORDER: FormOrder = 'newest-first';

function formLetters(form: string | null | undefined): string[] {
  return (form ?? '')
    .toUpperCase()
    .split('')
    .filter((c) => c === 'W' || c === 'D' || c === 'L');
}

/** Recent form, newest first and at most five, as `standing_rows.recent_form` stores it. */
export function recentForm(form: string | null | undefined, order: FormOrder): string[] {
  const letters = formLetters(form);
  return (order === 'newest-first' ? letters : letters.reverse()).slice(0, 5);
}

/**
 * Which way round the provider writes its form strings, judged from the club's own results.
 *
 * The provider writes them newest first (PROVIDER_FORM_ORDER), but getting it backwards would
 * show every team's last match as its oldest, so each import checks: the club's recent
 * results are in our database, and the club's own form string can be read both ways and kept
 * the way that matches. Null when it cannot tell — too few matches, or results that read the
 * same both ways (WDW).
 */
export function detectFormOrder(
  clubForm: string | null | undefined,
  clubResultsNewestFirst: readonly string[],
): FormOrder | null {
  const letters = formLetters(clubForm);
  const n = Math.min(letters.length, clubResultsNewestFirst.length);
  if (n < 2) return null;
  const agrees = (candidate: string[]) =>
    candidate.slice(0, n).every((c, i) => c === clubResultsNewestFirst[i]);
  const asWritten = agrees(letters);
  const reversed = agrees([...letters].reverse());
  if (asWritten && !reversed) return 'newest-first';
  if (reversed && !asWritten) return 'oldest-first';
  return null;
}
