/**
 * The club website's match data, in this API's terms.
 *
 * The website (sakhninfc.com) keeps the club's football data in its own PostgreSQL database.
 * Fixtures, results, live scores, team and player statistics and the league table are synced
 * there from the Israel Football Association's data service (Bamboo, the source behind
 * football.co.il), and club staff correct matches and add highlights in the website's admin.
 * The app reads those same rows, so a supporter sees in the app what the website shows, and
 * the club keeps one football data source instead of paying for a second one.
 *
 * Everything in this file is pure: rows from the website's database in, plain objects out.
 * club-site-import.service.ts writes them to this API's tables.
 *
 * What the website's data does not record, and so the app cannot show for a match the website
 * provides: the minute of a goal, card or substitution (the source keeps counts per player,
 * not times), each starter's place on the pitch and the formation, and the captain. Lineups are
 * drawn by position lines instead of a grid.
 *
 * The squad comes from the website too: the players its Players page lists, at the end of this
 * file.
 */
import type { MatchStatus, PlayerDetailedPosition } from '@prisma/client';

import {
  isClubMediaUrl,
  matchSitePlayer,
  resizedPhotoSource,
  skeleton,
  type SitePlayerNames,
} from '../club-site/club-site';
import { KNOWN_COMPETITIONS } from '../feed/feed.mapping';
import { cleanSlug, storyText } from './club-site-news';

/** Every row this module writes is marked `club-site:<kind>:<the website's id>`. */
export const CLUB_SITE_REF_PREFIX = 'club-site:';

export type SiteRefKind = 'team' | 'league' | 'match' | 'player' | 'highlight' | 'post';

export function siteRef(kind: SiteRefKind, id: number | string): string {
  return `${CLUB_SITE_REF_PREFIX}${kind}:${id}`;
}

/** The website's numeric id in a ref of that kind, or null for any other ref. */
export function siteRefNumber(
  ref: string | null | undefined,
  kind: SiteRefKind,
): number | null {
  const prefix = `${CLUB_SITE_REF_PREFIX}${kind}:`;
  if (!ref?.startsWith(prefix)) return null;
  const id = Number(ref.slice(prefix.length));
  return Number.isInteger(id) ? id : null;
}

// ---------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------

export type Locale = 'ar' | 'he' | 'en';
export type Localized = Partial<Record<Locale, string>>;

/** The website stores text as jsonb keyed `ara`, `heb`, `eng`. */
const SITE_LOCALES: ReadonlyArray<readonly [string, Locale]> = [
  ['ara', 'ar'],
  ['heb', 'he'],
  ['eng', 'en'],
];

/** A jsonb text column as this API's locales; blank values are left out. */
export function siteText(value: unknown): Localized {
  const out: Localized = {};
  if (!value || typeof value !== 'object') return out;
  for (const [key, locale] of SITE_LOCALES) {
    const raw = (value as Record<string, unknown>)[key];
    if (typeof raw === 'string' && raw.trim()) out[locale] = raw.trim().replace(/\s+/g, ' ');
  }
  return out;
}

/** The first locale that has a value, in the order given. */
export function firstText(
  text: Localized,
  order: readonly Locale[] = ['en', 'he', 'ar'],
): string | null {
  for (const locale of order) {
    const value = text[locale];
    if (value) return value;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Seasons
// ---------------------------------------------------------------------------

/**
 * The website's season code for a date: "26/27" from August 2026 to July 2027.
 *
 * The website's own rule (src/config/apiConfigs.ts, SEASON_START_MONTH defaulting to August),
 * so both read the same season on the same day.
 */
export function siteSeasonCode(now: Date, startMonth = 8): string {
  const year = now.getUTCFullYear();
  const start = now.getUTCMonth() + 1 >= startMonth ? year : year - 1;
  const yy = (n: number) => String(n % 100).padStart(2, '0');
  return `${yy(start)}/${yy(start + 1)}`;
}

/** 2026 for "26/27"; null for anything that is not a two-year code. */
export function seasonStartYear(code: string): number | null {
  const m = /^(\d{2})\/(\d{2})$/.exec(code.trim());
  if (!m) return null;
  const start = 2000 + Number(m[1]);
  return (start + 1) % 100 === Number(m[2]) ? start : null;
}

/** "26/27" → "2026/27", the label this API's seasons carry. */
export function appSeasonLabel(code: string): string | null {
  const start = seasonStartYear(code);
  return start === null ? null : `${start}/${String((start + 1) % 100).padStart(2, '0')}`;
}

/** The season's span, for competitions the website's admin creates without a season row. */
export function seasonWindow(code: string, startMonth = 8): { from: Date; to: Date } | null {
  const start = seasonStartYear(code);
  if (start === null) return null;
  return {
    from: new Date(Date.UTC(start, startMonth - 1, 1)),
    to: new Date(Date.UTC(start + 1, startMonth - 1, 1)),
  };
}

// ---------------------------------------------------------------------------
// Matches
// ---------------------------------------------------------------------------

export interface MatchState {
  status: MatchStatus;
  minute: number | null;
  homeScore: number | null;
  awayScore: number | null;
}

const isScore = (n: unknown): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= 0;

/**
 * The website's status, minute and score as a match state, or null when there is no state to
 * store yet.
 *
 * - FINISHED needs both scores: this API refuses a finished match without them, and so it
 *   should — a result without a score is not a result yet.
 * - LIVE shows 0–0 until the source sends a score.
 * - UNKNOWN is what the source says before a match is scheduled to the minute; the website
 *   lists it among the upcoming matches, so it is scheduled here too.
 * - POSTPONED and CANCELLED are only ever set by the website's staff.
 */
export function siteMatchState(m: {
  status: string | null;
  minute: number | null;
  homeScore: number | null;
  awayScore: number | null;
}): MatchState | null {
  switch (m.status) {
    case 'FINISHED':
      if (!isScore(m.homeScore) || !isScore(m.awayScore)) return null;
      return {
        status: 'finished',
        minute: null,
        homeScore: m.homeScore,
        awayScore: m.awayScore,
      };
    case 'LIVE': {
      const minute =
        typeof m.minute === 'number' && Number.isFinite(m.minute)
          ? Math.min(Math.max(Math.trunc(m.minute), 0), 130)
          : null;
      return {
        status: 'live',
        minute,
        homeScore: isScore(m.homeScore) ? m.homeScore : 0,
        awayScore: isScore(m.awayScore) ? m.awayScore : 0,
      };
    }
    case 'POSTPONED':
      return { status: 'postponed', minute: null, homeScore: null, awayScore: null };
    case 'CANCELLED':
      return { status: 'cancelled', minute: null, homeScore: null, awayScore: null };
    // No status, UNKNOWN and NOT_STARTED alike: on the website's list of upcoming matches.
    case null:
    default:
      return { status: 'scheduled', minute: null, homeScore: null, awayScore: null };
  }
}

/**
 * The kick-off to store.
 *
 * Until the league times a round, the website keeps the round's first day with 23:59 UTC as a
 * placeholder, no local hour, and the round's dates ("09.01.27 - 11.01.27") where the time
 * would be. Stored as it is, that placeholder would read as 01:59 the next morning in Israel.
 * This API has no "time to be confirmed" yet, so such a match is stored at 18:00 UTC on that
 * day, the evening slot the API-Football feed gave untimed matches too — what the app showed
 * for them before.
 */
export function siteKickoff(dateUtc: Date, timeSet: boolean): Date {
  if (timeSet) return dateUtc;
  return new Date(
    Date.UTC(dateUtc.getUTCFullYear(), dateUtc.getUTCMonth(), dateUtc.getUTCDate(), 18, 0),
  );
}

/** "Round 14" for a league round, as the API-Football feed labelled them; a cup tie keeps its name. */
export function siteRoundLabel(
  stage: string | null,
  roundNumber: number | null,
  name: string | null,
): string | null {
  const n = typeof roundNumber === 'number' && roundNumber > 0 ? roundNumber : null;
  if (stage === 'REGULAR_SEASON' && n) return `Round ${n}`;
  const text = name?.trim();
  if (text && !/^\d+$/.test(text)) return text.slice(0, 40);
  return n ? `Round ${n}` : null;
}

/**
 * The website's English stadium names that differ from the ones venue-names.ts translates.
 * Anything else gets " Stadium" added unless it already ends with it ("Doha" → "Doha Stadium").
 */
const SITE_VENUES: Readonly<Record<string, string>> = {
  'sammi ofer': 'Sammy Ofer Stadium',
  teddi: 'Teddy Stadium',
  'turner toto': 'Toto Turner Stadium',
};

export function siteVenueName(stadium: unknown): string | null {
  const text = siteText(stadium);
  const en = text.en ?? null;
  if (!en) return text.he?.slice(0, 120) ?? null;
  const known = SITE_VENUES[en.toLowerCase()];
  if (known) return known;
  return (/\bstadium$/i.test(en) ? en : `${en} Stadium`).slice(0, 120);
}

// ---------------------------------------------------------------------------
// Teams and competitions
// ---------------------------------------------------------------------------

/**
 * The league's clubs by the website's (Bamboo) team id, with the slug this API already uses
 * for them. Names differ between the two (Tveria/Tiberias, Petach/Petah, SC/FC Ashdod), so the
 * clubs are matched by id rather than guessed from their names. A club not listed here — one
 * promoted next season — is matched by name, or created from the website's names.
 */
export const SITE_TEAM_SLUGS: Readonly<Record<number, string>> = {
  15960: 'bnei-sakhnin',
  4524: 'beitar-jerusalem',
  4548: 'fc-ashdod',
  4554: 'hapoel-beer-sheva',
  14316: 'hapoel-haifa',
  7020: 'hapoel-jerusalem',
  4542: 'hapoel-petah-tikva',
  4551: 'hapoel-ramat-gan',
  4530: 'hapoel-tel-aviv',
  4563: 'ironi-kiryat-shmona',
  12039: 'ironi-tiberias',
  30249: 'maccabi-bnei-reineh',
  4539: 'maccabi-haifa',
  4545: 'maccabi-netanya',
  15006: 'maccabi-petah-tikva',
  4536: 'maccabi-tel-aviv',
};

/**
 * A team's names for a new row. The website's `name` is often an abbreviation in Hebrew
 * ('הפועל ת"א'), so its `fullName` wins where there is one: the app shows clubs by their full
 * names. Short names come from `name`.
 */
export function siteTeamNames(
  name: unknown,
  fullName: unknown,
): { names: Localized; shortNames: Localized } {
  const short = siteText(name);
  const full = siteText(fullName);
  const names: Localized = {};
  const shortNames: Localized = {};
  for (const locale of ['ar', 'he', 'en'] as const) {
    const long = full[locale] ?? short[locale];
    if (long) names[locale] = long.slice(0, 120);
    const brief = short[locale] ?? full[locale];
    if (brief) shortNames[locale] = brief.slice(0, 30);
  }
  return { names, shortNames };
}

/** Folded for comparing club names across spellings: lower case, letters and digits only. */
export function foldTeamName(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/petach/g, 'petah')
    .replace(/[^\p{L}\p{N}]+/gu, '');
}

/** The competitions the website has for the club, with the slug and names this API uses. */
export const SITE_COMPETITIONS: Readonly<
  Record<number, { slug: string; names: { ar: string; he: string; en: string } }>
> = {
  // Ligat Ha'Al, in the source's numbering.
  902: KNOWN_COMPETITIONS[383]!,
  // The website's admin creates cup matches by hand, in competitions with negative ids.
  [-1]: KNOWN_COMPETITIONS[384]!,
};

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
}

// ---------------------------------------------------------------------------
// Lineups
// ---------------------------------------------------------------------------

export type PositionLine = 'G' | 'D' | 'M' | 'F';

/** The source's detailed positions, folded into the four lines the lineup pitch draws. */
const LINES: Readonly<Record<string, PositionLine>> = {
  GK: 'G',
  RB: 'D',
  RWB: 'D',
  CB: 'D',
  LB: 'D',
  LWB: 'D',
  DM: 'M',
  CM: 'M',
  AM: 'M',
  RM: 'M',
  LM: 'M',
  RW: 'F',
  LW: 'F',
  SS: 'F',
  ST: 'F',
  CF: 'F',
};

export function positionLine(position: string | null | undefined): PositionLine | null {
  return position ? (LINES[position.toUpperCase()] ?? null) : null;
}

/**
 * A line by the squad's position names, which is what a lineup entry stores: the app reads
 * the same words on the squad screen, and draws a lineup without places on the pitch by them
 * (lineup_pitch.dart).
 */
export type LineupPosition = 'goalkeeper' | 'defender' | 'midfielder' | 'forward';

const LINE_NAMES: Readonly<Record<PositionLine, LineupPosition>> = {
  G: 'goalkeeper',
  D: 'defender',
  M: 'midfielder',
  F: 'forward',
};

/** One player's row in the website's match statistics. */
export interface SiteLineupRow {
  teamExt: number;
  playerExt: number | null;
  name: unknown;
  shirtNumber: number | null;
  position: string | null;
  minutesPlayed: number | null;
  subIn: number | null;
  subOut: number | null;
}

export interface LineupEntry {
  teamExt: number;
  playerExt: number | null;
  name: string;
  number: number | null;
  isStarting: boolean;
  position: LineupPosition | null;
}

const LINE_ORDER: Readonly<Record<PositionLine, number>> = { G: 0, D: 1, M: 2, F: 3 };

/**
 * The lineups the website's statistics imply.
 *
 * The source keeps no lineup as such: a player who played without coming on as a substitute
 * started, one who came on did not, and the rest of the matchday squad sat on the bench. The
 * website draws a team's lineup only when that yields exactly eleven starters
 * (MatchLineups.tsx) — before kick-off nobody has played, and a half-synced match can be
 * short — and so does this. A team without eleven is left out, not drawn wrong.
 */
export function siteLineup(rows: readonly SiteLineupRow[]): LineupEntry[] {
  const byTeam = new Map<number, SiteLineupRow[]>();
  for (const row of rows) {
    const list = byTeam.get(row.teamExt) ?? [];
    list.push(row);
    byTeam.set(row.teamExt, list);
  }

  const out: LineupEntry[] = [];
  for (const [teamExt, list] of byTeam) {
    const named = list.filter((r) => firstText(siteText(r.name)) !== null);
    const started = (r: SiteLineupRow) => (r.subIn ?? 0) === 0 && (r.minutesPlayed ?? 0) > 0;
    const starters = named.filter(started);
    if (starters.length !== 11) continue;

    const entry = (r: SiteLineupRow, isStarting: boolean): LineupEntry => {
      const line = positionLine(r.position);
      return {
        teamExt,
        playerExt: r.playerExt,
        name: firstText(siteText(r.name))!.slice(0, 120),
        number: typeof r.shirtNumber === 'number' ? r.shirtNumber : null,
        isStarting,
        position: line ? LINE_NAMES[line] : null,
      };
    };
    const byLine = (a: SiteLineupRow, b: SiteLineupRow) =>
      (LINE_ORDER[positionLine(a.position) ?? 'F'] ?? 3) -
        (LINE_ORDER[positionLine(b.position) ?? 'F'] ?? 3) ||
      (a.shirtNumber ?? 999) - (b.shirtNumber ?? 999);

    out.push(...[...starters].sort(byLine).map((r) => entry(r, true)));
    // The bench: those who came on first, then the rest.
    const cameOn = named.filter((r) => (r.subIn ?? 0) > 0).sort(byLine);
    const unused = named.filter((r) => !started(r) && (r.subIn ?? 0) === 0).sort(byLine);
    out.push(...cameOn.map((r) => entry(r, false)), ...unused.map((r) => entry(r, false)));
  }
  return out;
}

// ---------------------------------------------------------------------------
// Statistics and the table
// ---------------------------------------------------------------------------

const count = (n: unknown): number | null =>
  typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.round(n) : null;

export interface SiteTeamStatsRow {
  teamExt: number;
  ballPossessionPct: number | null;
  totalScoringAtt: number | null;
  shotsOnTarget: number | null;
  corners: number | null;
  foulsCommitted: number | null;
  offsides: number | null;
  yellowCards: number | null;
  redCards: number | null;
}

export interface TeamStats {
  possessionPercent: number | null;
  shots: number | null;
  shotsOnTarget: number | null;
  corners: number | null;
  fouls: number | null;
  offsides: number | null;
  yellowCards: number | null;
  redCards: number | null;
}

export function siteTeamStats(row: SiteTeamStatsRow): TeamStats {
  const possession = count(row.ballPossessionPct);
  return {
    possessionPercent: possession === null ? null : Math.min(possession, 100),
    shots: count(row.totalScoringAtt),
    shotsOnTarget: count(row.shotsOnTarget),
    corners: count(row.corners),
    fouls: count(row.foulsCommitted),
    offsides: count(row.offsides),
    yellowCards: count(row.yellowCards),
    redCards: count(row.redCards),
  };
}

export interface FinishedResult {
  homeExt: number;
  awayExt: number;
  homeScore: number;
  awayScore: number;
  kickoffAt: Date;
}

/**
 * A team's last five league results, newest first, as `standing_rows.recent_form` stores
 * them. The website's table has no form column; its database has every league result, so the
 * form is worked out from those.
 */
export function recentFormFor(teamExt: number, results: readonly FinishedResult[]): string[] {
  return results
    .filter((r) => r.homeExt === teamExt || r.awayExt === teamExt)
    .sort((a, b) => b.kickoffAt.getTime() - a.kickoffAt.getTime())
    .slice(0, 5)
    .map((r) => {
      const ours = r.homeExt === teamExt ? r.homeScore : r.awayScore;
      const theirs = r.homeExt === teamExt ? r.awayScore : r.homeScore;
      return ours > theirs ? 'W' : ours < theirs ? 'L' : 'D';
    });
}

export interface SiteStandingRow {
  teamExt: number;
  position: number;
  points: number;
  gamesCount: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
}

export function siteStanding(row: SiteStandingRow, form: string[]) {
  return {
    position: row.position,
    played: row.gamesCount,
    won: row.wins,
    drawn: row.draws,
    lost: row.losses,
    goalsFor: row.goalsFor,
    goalsAgainst: row.goalsAgainst,
    points: row.points,
    // What the results earned minus what the table gives: the deduction, as the feed
    // stored it, so the row can explain its own arithmetic.
    pointsDeducted: Math.max(0, row.wins * 3 + row.draws - row.points),
    recentForm: form,
  };
}

// ---------------------------------------------------------------------------
// Media and highlights
// ---------------------------------------------------------------------------

/** Hosts the backend downloads the website's pictures from: its media server, and YouTube's. */
export const CLUB_SITE_IMAGE_HOSTS: readonly string[] = [
  'media-1.sakhninfc.com',
  'i.ytimg.com',
];

/**
 * Where the club's copies of the website's pictures are stored (club-site-import.service.ts).
 * Only a copy is ever replaced by the importer, and a lineup tells a player's photo copied from
 * the website from one an editor uploaded by it.
 */
export const CLUB_SITE_COPY_PREFIX = 'media/club-site/';

/** A file on the website's media server: `<Server.endpoint><Media.url>/<Media.filename>`. */
export function siteMediaUrl(
  endpoint: string | null,
  path: string | null,
  filename: string | null,
): string | null {
  if (!endpoint || !path || !filename) return null;
  try {
    const url = new URL(endpoint);
    url.pathname = `${path.replace(/\/+$/, '')}/${filename}`;
    return url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

/**
 * A team logo the crest service can download. The website stores football.co.il's address,
 * some of them over plain http, and www.football.co.il answers with a redirect to its static
 * host; the crest service refuses redirects (one could lead anywhere) and anything but https,
 * so the static host's https address is used directly.
 */
export function siteLogoUrl(logoUrl: string | null, mediaUrl: string | null): string | null {
  if (mediaUrl) return mediaUrl;
  if (!logoUrl) return null;
  try {
    const url = new URL(logoUrl);
    const host = url.hostname.toLowerCase();
    if (host === 'www.football.co.il' || host === 'static.football.co.il') {
      url.hostname = 'static.football.co.il';
      url.protocol = 'https:';
    }
    return url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

export function youtubeVideoId(url: string | null | undefined): string | null {
  if (!url) return null;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  const host = parsed.hostname.toLowerCase().replace(/^(www|m)\./, '');
  let id: string | null = null;
  if (host === 'youtu.be') {
    id = parsed.pathname.slice(1).split('/')[0] ?? null;
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (parsed.pathname === '/watch') id = parsed.searchParams.get('v');
    else id = /^\/(?:embed|shorts|live|v)\/([^/?#]+)/.exec(parsed.pathname)?.[1] ?? null;
  }
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

export interface SiteHighlightRow {
  id: string;
  title: unknown;
  youtubeUrl: string | null;
  durationSeconds: number | null;
  isFeatured: boolean;
  publishedAt: Date | null;
  createdAt: Date;
  coverUrl: string | null;
}

export interface Highlight {
  ref: string;
  sourceUrl: string;
  titles: Localized;
  /** Null when the website records no length; the card then shows none. */
  durationSeconds: number | null;
  isFeatured: boolean;
  publishedAt: Date;
  /** Where its picture can be fetched, best first: the cover staff chose, then YouTube's. */
  thumbnailSources: string[];
}

const ARABIC = /\p{Script=Arabic}/u;
const HEBREW = /\p{Script=Hebrew}/u;

/**
 * Whether a text is written in its locale's script.
 *
 * The website's editors often fill all three languages of a highlight's title with the Hebrew
 * one. Kept as Arabic, it would reach an Arabic reader as if it were an Arabic title; left out,
 * the reader still sees the Hebrew title, marked by the API as a fallback, which is the truth.
 */
export function inLocaleScript(locale: Locale, text: string): boolean {
  if (locale === 'ar') return ARABIC.test(text);
  if (locale === 'he') return HEBREW.test(text);
  return !ARABIC.test(text) && !HEBREW.test(text);
}

/**
 * A public highlight as a video, or null when it has no YouTube video or no title.
 *
 * A highlight without a length is kept, as the website shows it: its editors often leave the
 * length blank. It is stored without one, and the card shows none. A length of zero is taken
 * for a blank, since this API stores only a positive one.
 */
export function siteHighlight(row: SiteHighlightRow): Highlight | null {
  const id = youtubeVideoId(row.youtubeUrl);
  if (!id) return null;
  const length = count(row.durationSeconds);
  const durationSeconds = length !== null && length > 0 ? length : null;
  const titles: Localized = {};
  for (const [locale, title] of Object.entries(siteText(row.title)) as [Locale, string][]) {
    if (inLocaleScript(locale, title)) titles[locale] = title.slice(0, 200);
  }
  if (!firstText(titles)) return null;
  return {
    ref: siteRef('highlight', row.id),
    sourceUrl: `https://www.youtube.com/watch?v=${id}`,
    titles,
    durationSeconds,
    isFeatured: row.isFeatured === true,
    publishedAt: row.publishedAt ?? row.createdAt,
    thumbnailSources: [row.coverUrl, `https://i.ytimg.com/vi/${id}/hqdefault.jpg`].filter(
      (u): u is string => typeof u === 'string' && u.startsWith('https://'),
    ),
  };
}

// ---------------------------------------------------------------------------
// The squad
// ---------------------------------------------------------------------------

/**
 * The website's first team as its Players page lists it, from src/config/firstTeamRoster.ts in
 * the website's code: the season whose verified roster the page shows, and the players the
 * club's administration took off that list while keeping their statistics.
 *
 * **This must follow that file.** When the website moves to a new season or leaves out another
 * player, change both together, or the app's squad and the website's part ways. The season is
 * also the one a player's statistics are counted for, as the website's player page counts them
 * (its PlayerDetailsServer.tsx names the same season). The club itself is the website's
 * FIRST_TEAM_EXTERNAL_ID, CLUB_SITE_TEAM_ID here.
 */
export const SITE_FIRST_TEAM: {
  readonly season: string;
  readonly excludedPlayerIds: readonly string[];
} = {
  season: '26/27',
  excludedPlayerIds: [
    'b9e9416b-50a3-46e2-b6bb-7b95b5accae5',
    '099b067e-ad37-453d-a421-6615bf1e20d0',
    'd96821f5-ed77-42cd-83e4-ab2ff5f67056',
  ],
};

/** A player the website's Players page lists, as club-site.source.ts reads them. */
export interface SitePlayerRow {
  id: string;
  /** jsonb keyed `ara`, `heb`, `eng`, as all the website's text. */
  name: unknown;
  /** HTML in each language, as the website's player page sets it. */
  biography: unknown;
  /** The broad role: GK, DF, MF or FW. */
  role: string | null;
  /** The detailed position: GK, CB, CM, ST and so on. */
  positionPrimary: string | null;
  shirtNumber: number | null;
  /** The day of birth, at midnight UTC. */
  dateOfBirth: Date | null;
  heightCm: number | null;
  /** The player's country on the website, as ISO 3166-1 alpha-2. */
  nationality: string | null;
  /** That country's name, jsonb keyed `ara`, `heb`, `eng`, as the website's player page shows it. */
  nationalityName: unknown;
  /** The photo uploaded to the website's media server, if any. */
  photoMediaUrl: string | null;
  /** The address the website's editors gave for the photo instead, if any. */
  photoUrl: string | null;
}

/** A player's figures for the season, counted the way the website's player page counts them. */
export interface SiteSeasonStats {
  appearances: number;
  goals: number;
  assists: number;
}

export interface SquadName {
  fullName: string;
  shortName: string;
}

/** A website player as this API's squad stores them. */
export interface SquadPlayer {
  /** The website's id for the player: players.club_site_id. */
  clubSiteId: string;
  /** Each language the website names the player in, in that language's own script. */
  names: Partial<Record<Locale, SquadName>>;
  /** The full names alone: what a player already here is matched by, and the photo's alt text. */
  fullNames: Localized;
  /** The website's biography as plain paragraphs, in each language it has one in. */
  biographies: Localized;
  position: LineupPosition;
  /** What the website's Players page writes on the player's card; see squadDetailedPosition. */
  detailedPosition: PlayerDetailedPosition | null;
  squadNumber: number | null;
  dateOfBirth: Date | null;
  heightCm: number | null;
  nationality: string | null;
  /** The name of `nationality` in each language the website has one in; empty without it. */
  nationalityNames: Localized;
  appearances: number;
  goals: number;
  assists: number;
  /** Where the photo can be fetched, best first: see playerPhotoSources. */
  photoSources: string[];
  /** The slug a new player is given; a player keeps the slug they have. */
  slug: string;
}

/** This API's limits: player_translations.full_name and .short_name. */
const FULL_NAME_MAX = 120;
const SHORT_NAME_MAX = 60;
/** players.slug holds 80; a slug is kept to 60, so the suffix a taken one is given still fits. */
const PLAYER_SLUG_MAX = 60;

/** The website's broad roles, for a player whose detailed position is not one it groups. */
const ROLE_LINES: Readonly<Record<string, PositionLine>> = {
  GK: 'G',
  DF: 'D',
  MF: 'M',
  FW: 'F',
};

/**
 * The group the website's squad page shows a player in (SquadPage.tsx, `group()`), as this
 * API's position: by the detailed position when it is one of the sixteen the website places,
 * which fall into the same four lines as a lineup's, else by the broad role. Null for a player
 * the website lists under "Other players", a group the app does not have.
 */
export function squadPosition(
  role: string | null,
  positionPrimary: string | null,
): LineupPosition | null {
  const line =
    (positionPrimary && Object.hasOwn(LINES, positionPrimary)
      ? LINES[positionPrimary]
      : undefined) ?? (role && Object.hasOwn(ROLE_LINES, role) ? ROLE_LINES[role] : undefined);
  return line ? LINE_NAMES[line] : null;
}

/**
 * The detailed position the website's Players page writes on a player's card (SquadPage.tsx,
 * its PLAYER_POSITION_LABELS): one of the sixteen its PlayerPosition enum has, which are the
 * ones LINES places, compared exactly as the website does. Null for anything else; the card
 * then shows the broad role or the group, as the app does from `position`.
 */
export function squadDetailedPosition(
  positionPrimary: string | null,
): PlayerDetailedPosition | null {
  return positionPrimary && Object.hasOwn(LINES, positionPrimary)
    ? (positionPrimary as PlayerDetailedPosition)
    : null;
}

/**
 * The Arabic spellings the website's pages show in place of an "Arabic" name written in Latin
 * letters, by the English name (`arabicNames` in
 * src/custom_components/website/redesign/localizedText.ts in the website's code). The website's
 * data feed fills some players' Arabic with their English name, and its pages put these in
 * place of the known ones. Must follow that file, as SITE_FIRST_TEAM follows its own.
 */
const SITE_ARABIC_NAMES: ReadonlyMap<string, string> = new Map([
  ['Leroy Owusu', 'ليروي أووسو'],
  ['Modestas Vorobjovas', 'موديستاس فوروبيوفاس'],
  ['Saná Gomes', 'سانا غوميش'],
  ['Raul Andrei Bălbărău', 'راؤول أندري بالباراو'],
  ['Antonio Sefer', 'أنطونيو سيفر'],
  ['Ilay Hajaj', 'إيلاي حجاج'],
  ['Muhammad Abu Ria', 'محمد أبو ريا'],
  ['Amit Kredi', 'عميت كردي'],
  ['Srdan Mijailovič', 'سردان مييايلوفيتش'],
  ['Fard Ibrahim', 'فارد إبراهيم'],
  ['Amit Rife', 'عميت رايف'],
  ['Luan de Campos Cristiano da Silva', 'لوان دي كامبوس كريستيانو دا سيلفا'],
  ['David Asanka', 'دافيد أسانكا'],
  ['João Paulo Marques Gonçalves', 'جواو باولو ماركيش غونسالفيس'],
  ['Ido Oli', 'عيدو عولي'],
  ['Moshe Semel', 'موشيه سميل'],
  ['Idan Baranes', 'عيدان بارانيس'],
  ['Daniel Tishler', 'دانييل تيشلر'],
  ['Omer Yizhak', 'عومر يتسحاق'],
  ['Márcio Gleyson Leite da Silva', 'مارسيو غليسون ليتي دا سيلفا'],
  ['Marius Noubissi', 'ماريوس نوبيسي'],
  ['Noam Schwartz', 'نوعام شفارتس'],
  ['Christopher Boniface', 'كريستوفر بونيفاس'],
  ['Roei Herman', 'روعي هيرمان'],
  ['Daniel George Paraschiv', 'دانييل جورج باراشكيف'],
  ['Subhi Abu Yunes', 'صبحي أبو يونس'],
]);

/** The website's test for an Arabic name (localizedText.ts): a letter of the Arabic block. */
const ARABIC_BLOCK = /[\u0600-\u06ff]/;

/**
 * A player's full name in each language, as the website's pages show it (localizedText.ts):
 * spaces tidied, and an Arabic name without an Arabic letter in it replaced by the spelling the
 * website keeps for that player, looked up by the English name.
 *
 * A name is kept only in a language whose script it is written in. A Latin "Arabic" name the
 * website has no spelling for is left out, as a story's wrong-script title is: an Arabic reader
 * is then served the name in another language, marked by the API as a fallback.
 */
export function sitePlayerNames(value: unknown): Localized {
  const names = siteText(value);
  const raw = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const trimmed = (key: string): string => {
    const text = raw[key];
    return typeof text === 'string' ? text.trim() : '';
  };
  const arabic = trimmed('ara');
  if (!ARABIC_BLOCK.test(arabic)) {
    const spelled = SITE_ARABIC_NAMES.get(trimmed('eng') || arabic);
    if (spelled) names.ar = spelled;
  }
  const out: Localized = {};
  for (const [locale, name] of Object.entries(names) as [Locale, string][]) {
    if (inLocaleScript(locale, name)) out[locale] = name.slice(0, FULL_NAME_MAX);
  }
  return out;
}

/** Words in front of a family name written in Latin letters that belong to it: "Abu Nil". */
const NAME_PARTICLES: ReadonlySet<string> = new Set([
  'abu',
  'abo',
  'al',
  'el',
  'bin',
  'ben',
  'ibn',
  'da',
  'de',
  'di',
  'do',
  'dos',
  'das',
  'del',
  'van',
  'von',
]);

/**
 * The short name the app shows in a lineup and over a player's page, made from the website's
 * full name, the only one it has: the name without the first. In Arabic and Hebrew a family
 * name can be several words ("أبو النيل", "אבו ריא"), so all the rest stays, as on the lineup
 * photos (club-site/club-site.ts); in Latin letters the last word stays, with a particle in front
 * of it ("Abu Nil") but not a middle name ("Paraschiv"). A one-word name is its own short name.
 */
export function squadShortName(fullName: string, locale: Locale): string {
  const words = fullName.split(' ').filter((w) => w.length > 0);
  if (words.length < 2) return fullName.slice(0, SHORT_NAME_MAX);
  let from = locale === 'en' ? words.length - 1 : 1;
  while (from > 1 && NAME_PARTICLES.has(words[from - 1]!.toLowerCase())) from -= 1;
  return words.slice(from).join(' ').slice(0, SHORT_NAME_MAX);
}

/**
 * Whether a short name a player already has still belongs to the website's full name, word for
 * word. One the club chose ("Saná" for Saná Gomes) is then kept; one the website's spelling has
 * moved away from ("Bushnak", once the website writes "Boshank") is made again.
 */
export function shortNameFits(fullName: string, shortName: string): boolean {
  const words = (text: string) => ` ${text.replace(/\s+/g, ' ').trim().toLocaleLowerCase()} `;
  return shortName.trim().length > 0 && words(fullName).includes(words(shortName));
}

/** The website's biographies, HTML, as plain paragraphs in each language written in its script. */
function siteBiographies(value: unknown): Localized {
  const out: Localized = {};
  if (!value || typeof value !== 'object') return out;
  for (const [key, locale] of SITE_LOCALES) {
    const raw = (value as Record<string, unknown>)[key];
    if (typeof raw !== 'string') continue;
    const text = storyText(raw);
    if (text && inLocaleScript(locale, text)) out[locale] = text;
  }
  return out;
}

/** A new player's slug: from the English name, else from the website's id. */
export function squadSlug(clubSiteId: string, englishName: string | undefined): string {
  return (
    cleanSlug(englishName ?? '', PLAYER_SLUG_MAX) ||
    `player-${clubSiteId
      .replace(/[^a-z0-9]/gi, '')
      .toLowerCase()
      .slice(0, 12)}`
  );
}

const shirtNumber = (n: number | null): number | null =>
  typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 99 ? n : null;

const height = (n: number | null): number | null =>
  typeof n === 'number' && Number.isInteger(n) && n >= 140 && n <= 230 ? n : null;

/** This API's limit: countries.name_ar, .name_he and .name_en. */
const COUNTRY_NAME_MAX = 100;

/**
 * A country's names as the website's player page shows them (its localizedText): each language
 * it has one in, as written, whatever the script; the API falls back for the others as the
 * website does (squad.service.ts).
 */
function countryNames(value: unknown): Localized {
  const out: Localized = {};
  for (const [locale, name] of Object.entries(siteText(value)) as [Locale, string][]) {
    out[locale] = name.slice(0, COUNTRY_NAME_MAX);
  }
  return out;
}

/**
 * A player the website's Players page lists, as this API's squad stores them; null when the app
 * cannot show them: no name in any language's own script, or a position the website files under
 * "Other players".
 *
 * What the website does not have is null here, and the importer stores it as not had: a number,
 * height or nationality outside what this API's admin accepts (a shirt from 1 to 99, a height
 * from 140 to 230 cm, a two-letter country) counts as not had. `stats` are the player's figures
 * for the season; a player with none has none, as on the website.
 */
export function sitePlayer(row: SitePlayerRow, stats?: SiteSeasonStats): SquadPlayer | null {
  const position = squadPosition(row.role, row.positionPrimary);
  const fullNames = sitePlayerNames(row.name);
  if (!position || !firstText(fullNames)) return null;

  const names: Partial<Record<Locale, SquadName>> = {};
  for (const [locale, fullName] of Object.entries(fullNames) as [Locale, string][]) {
    names[locale] = { fullName, shortName: squadShortName(fullName, locale) };
  }
  const code = row.nationality?.trim().toUpperCase() ?? '';
  const nationality = /^[A-Z]{2}$/.test(code) ? code : null;
  const born =
    row.dateOfBirth instanceof Date && !Number.isNaN(row.dateOfBirth.getTime())
      ? row.dateOfBirth
      : null;

  return {
    clubSiteId: row.id,
    names,
    fullNames,
    biographies: siteBiographies(row.biography),
    position,
    detailedPosition: squadDetailedPosition(row.positionPrimary),
    squadNumber: shirtNumber(row.shirtNumber),
    dateOfBirth: born,
    heightCm: height(row.heightCm),
    nationality,
    nationalityNames: nationality ? countryNames(row.nationalityName) : {},
    appearances: count(stats?.appearances) ?? 0,
    goals: count(stats?.goals) ?? 0,
    assists: count(stats?.assists) ?? 0,
    photoSources: playerPhotoSources([row.photoMediaUrl, row.photoUrl]),
    slug: squadSlug(row.id, fullNames.en),
  };
}

/**
 * Where a player's photo is fetched from, best first: each photo the website has for them, in
 * the order its Players page picks them, through the website's resizer when it is on the
 * club's media server and then as it is. The originals are 1,000-pixel PNGs of up to a
 * megabyte; the resizer's copy at a phone's size is a few dozen kilobytes, and is what the
 * lineups' photos are read from too (club-site/club-site.ts).
 */
function playerPhotoSources(photos: readonly (string | null)[]): string[] {
  const sources = new Set<string>();
  for (const photo of photos) {
    if (typeof photo !== 'string' || !photo.startsWith('https://')) continue;
    if (isClubMediaUrl(photo)) sources.add(resizedPhotoSource(photo));
    sources.add(photo);
  }
  return [...sources];
}

/** A player already in this API's squad, as far as matching them to the website's needs. */
export interface SquadCandidate {
  id: string;
  isActive: boolean;
  squadNumber: number | null;
  /** Their full name in each language they have one in. */
  fullNames: readonly string[];
}

const onlyOne = <T>(list: readonly T[]): T | undefined =>
  list.length === 1 ? list[0] : undefined;

/**
 * Whether one of `names` agrees with the website player's name in one language alone, by the
 * rules matchSitePlayer compares names with. Without a shirt number to go on, it finds the
 * player only by a name that agrees.
 */
function agreesIn(names: readonly string[], site: SitePlayerNames, locale: Locale): boolean {
  const alone: SitePlayerNames = {
    ...site,
    nameAr: locale === 'ar' ? site.nameAr : '',
    nameHe: locale === 'he' ? site.nameHe : '',
    nameEn: locale === 'en' ? site.nameEn : '',
  };
  return matchSitePlayer({ squadNumber: null, names }, [alone]) !== null;
}

/** A Latin name's given name, folded as matchSitePlayer folds Latin names; null for one word. */
function latinGivenName(name: string): string | null {
  const words = name
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z\s.]/g, '')
    .split(/[\s.]+/)
    .filter((w) => w.length > 0);
  return words.length > 1 ? words[0]! : null;
}

/**
 * Whether two Latin names give the player the same given name, in full rather than by its
 * initial as a lineup's abbreviated names are compared: spelled alike, y read as i ("Fady",
 * "Fadi"), or with the same consonants as skeleton() reads them, two at least ("Mohamad",
 * "Muhammad"; "Jubayer", "Jabier"). "Majid" and "Mahmoud" are two people. Two one-word names
 * have none, and agree.
 */
function givenNamesAgree(a: string, b: string): boolean {
  const x = latinGivenName(a);
  const y = latinGivenName(b);
  if (x === null || y === null) return x === y;
  const spelled = (w: string) => w.replace(/y/g, 'i');
  const consonants = (w: string) => skeleton(spelled(w));
  return (
    spelled(x) === spelled(y) || (consonants(x).length >= 2 && consonants(x) === consonants(y))
  );
}

/**
 * How one of ours agrees with the website player their names led matchSitePlayer to:
 * 'script' when a name of theirs in Arabic or Hebrew letters agrees with the website's in the
 * same letters, 'latin' when only a name in Latin letters does. Null when they cannot be the
 * same person after all: both have names in Arabic or Hebrew letters and none of those agree
 * ("مجد سليمان", "محمود سليمان"), or, with nothing but Latin letters to go on, their given names
 * differ ("Majid Suleiman", "Mahmoud Suleiman").
 */
function nameAgreement(
  candidate: SquadCandidate,
  site: SitePlayerNames,
): 'script' | 'latin' | null {
  let compared = false;
  for (const [locale, letters, theirs] of [
    ['ar', ARABIC, site.nameAr],
    ['he', HEBREW, site.nameHe],
  ] as const) {
    const ours = candidate.fullNames.filter((n) => letters.test(n));
    if (!theirs || ours.length === 0) continue;
    if (agreesIn(ours, site, locale)) return 'script';
    compared = true;
  }
  if (compared) return null;
  const latin = candidate.fullNames.filter((n) => agreesIn([n], site, 'en'));
  return latin.some((n) => givenNamesAgree(n, site.nameEn)) ? 'latin' : null;
}

/**
 * Which of the players already here the website's players are, by the website's id: how a
 * player the club's staff or the development seed entered goes on as the website's, with the
 * slug, followers and poll history they have, rather than being listed twice.
 *
 * Only by name, starting from the rules the lineup photos use (matchSitePlayer): one of ours is
 * the website player a full name of theirs agrees with, in any language, over the usual
 * differences in transliteration ("Bushnak" and "Boshank"); a shirt number only settles a tie
 * between names that agree. Never by number alone: the website and older rows disagree about
 * who wears 44, 21 and 16. Short names are not compared, since a family name alone ("Ganame")
 * can be two players'.
 *
 * Stricter than a lineup's photo, since taking a row over hands one person's page, followers
 * and poll history to another for good (`nameAgreement`): names in the same Arabic or Hebrew
 * letters must agree where both have them, and Latin names must agree on the whole given name,
 * not only its initial. A player who is no longer active is taken over only on a name in Arabic
 * or Hebrew letters: a Latin spelling alone would too easily give a former player's page to a
 * new signing with the same family name.
 *
 * One to one. A website player two of ours agree with takes the active one, else the one in
 * their shirt, else neither, and is then stored as a new player, leaving both of ours as they
 * are for the club's staff to sort out.
 */
export function squadAdoptions(
  site: readonly SquadPlayer[],
  ours: readonly SquadCandidate[],
): Map<string, string> {
  const named = site.map((p) => ({
    id: p.clubSiteId,
    nameAr: p.fullNames.ar ?? '',
    nameEn: p.fullNames.en ?? '',
    nameHe: p.fullNames.he ?? '',
    shirtNumber: p.squadNumber,
    // Not "still on the page": matchSitePlayer places such a player by number and initial
    // when no name agrees, which is the guess this must not make.
    listed: false,
  }));
  const claims = new Map<string, SquadCandidate[]>();
  for (const candidate of ours) {
    const hit = matchSitePlayer(
      { squadNumber: candidate.squadNumber, names: candidate.fullNames },
      named,
    );
    if (!hit) continue;
    const agreement = nameAgreement(candidate, hit);
    if (agreement === null || (agreement === 'latin' && !candidate.isActive)) continue;
    claims.set(hit.id, [...(claims.get(hit.id) ?? []), candidate]);
  }

  const adopted = new Map<string, string>();
  for (const player of site) {
    const claimants = claims.get(player.clubSiteId) ?? [];
    const pick =
      onlyOne(claimants) ??
      onlyOne(claimants.filter((c) => c.isActive)) ??
      onlyOne(
        claimants.filter(
          (c) => player.squadNumber !== null && c.squadNumber === player.squadNumber,
        ),
      );
    if (pick) adopted.set(player.clubSiteId, pick.id);
  }
  return adopted;
}
