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
 */
import type { MatchStatus } from '@prisma/client';

import { KNOWN_COMPETITIONS } from '../feed/feed.mapping';

/** Every row this module writes is marked `club-site:<kind>:<the website's id>`. */
export const CLUB_SITE_REF_PREFIX = 'club-site:';

export type SiteRefKind = 'team' | 'league' | 'match' | 'player' | 'highlight';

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
  durationSeconds: number;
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
 * A public highlight as a video, or null when it has no YouTube video, no title or no length.
 * This API requires a positive length: the card shows it before anything loads.
 */
export function siteHighlight(row: SiteHighlightRow): Highlight | null {
  const id = youtubeVideoId(row.youtubeUrl);
  if (!id) return null;
  const durationSeconds = count(row.durationSeconds);
  if (!durationSeconds) return null;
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
