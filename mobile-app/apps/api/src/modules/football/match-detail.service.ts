import { Injectable } from '@nestjs/common';

import { PrismaService } from '@/shared/database/prisma.service';
import { AppError } from '@/shared/errors/error-codes';
import { resolveTranslation } from '../content/locale';
import { MediaService } from '../media/media.service';
import { clubNationalityCode, countryCode } from './feed/countries';
import { lineupFormation, lineupGrid } from './feed/feed.mapping';
import { FootballService, type MatchView } from './football.service';
import { CLUB_SITE_COPY_PREFIX } from './club-site-feed/club-site.mapping';
import { lineupFacts, type LineupFacts } from './lineup-facts';
import { publicPlayerPhotoUrl } from './player-photos/player-photo';
import {
  hostedClubPhotoPath,
  isClubPhotoVersion,
  matchSitePlayer,
  siteShortName,
} from './club-site/club-site';

export interface MatchEventView {
  id: string;
  type: string;
  minute: number;
  stoppageMinute: number | null;
  /** Which side, so the timeline can lay events out on the correct edge. */
  side: 'home' | 'away' | null;
  playerName: string | null;
  relatedPlayerName: string | null;
  note: string | null;
}

export interface LineupEntryView extends LineupFacts {
  playerName: string;
  squadNumber: number | null;
  isStarting: boolean;
  isCaptain: boolean;
  position: string | null;
  /** Where a starter stands, "row:column"; see MatchLineupEntry.grid. */
  grid: string | null;
  /** The club's copy of the player's photo (player-photos/), or the club's own upload. */
  photoUrl: string | null;
  /**
   * The photo is the club's studio shot in the club's kit (club-site/): half-body on a
   * transparent ground, where the feed's is a tight head-and-shoulders. Drawn zoomed.
   */
  kitPhoto: boolean;
  /** ISO 3166-1 alpha-2, or GB-ENG / GB-SCT / GB-WLS / GB-NIR (feed/countries.ts). */
  nationality: string | null;
}

export interface TeamStatsView {
  possessionPercent: number | null;
  shots: number | null;
  shotsOnTarget: number | null;
  corners: number | null;
  fouls: number | null;
  offsides: number | null;
  yellowCards: number | null;
  redCards: number | null;
}

export interface MatchDetailView extends MatchView {
  events: MatchEventView[];
  lineup: {
    home: LineupEntryView[];
    away: LineupEntryView[];
    homeFormation: string | null;
    awayFormation: string | null;
  };
  stats: { home: TeamStatsView; away: TeamStatsView } | null;
}

@Injectable()
export class MatchDetailService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly football: FootballService,
    private readonly media: MediaService,
  ) {}

  async detail(id: string, locale: string): Promise<MatchDetailView> {
    const match = await this.prisma.match.findUnique({
      where: { id },
      include: {
        homeTeam: { include: { translations: true } },
        awayTeam: { include: { translations: true } },
        season: { include: { competition: { include: { translations: true } } } },
        events: {
          // Deleted events are excluded from the public timeline but retained in the
          // table: a correction must be auditable even though supporters should not see
          // a goal appear and vanish.
          where: { deletedAt: null },
          orderBy: [
            { minute: 'asc' },
            // Stoppage time sorts within its minute: 45' happens before 45+2'.
            // Without this the two are separated only by createdAt, so an operator
            // catching up — entering the 45+2 substitution and then the 45' card —
            // produced a public timeline in the wrong order. `nulls: 'first'` because
            // a null stoppage *is* the start of the minute, and Postgres sorts NULLs
            // last by default, which would put 45' after 45+2'.
            { stoppageMinute: { sort: 'asc', nulls: 'first' } },
            { createdAt: 'asc' },
          ],
        },
        lineup: true,
        teamStats: true,
      },
    });
    if (!match) throw AppError.notFound('Match');

    const base = this.football.toPublicView(match, locale);

    // Player names are resolved in bulk rather than per event — a busy match has thirty
    // events and issuing thirty queries to render one screen is how a match-day page
    // becomes the slowest in the app.
    // Lineup players too: a squad member the live data feed linked is stored by id with no
    // name of their own, and left out of this lookup they rendered as "—" until they scored.
    const playerIds = [
      ...new Set(
        [
          ...match.events.flatMap((e) => [e.playerId, e.relatedPlayerId]),
          ...match.lineup.map((entry) => entry.playerId),
        ].filter((v): v is string => !!v),
      ),
    ];
    const players = playerIds.length
      ? await this.prisma.player.findMany({
          where: { id: { in: playerIds } },
          include: { translations: true },
        })
      : [];
    const nameOf = (playerId: string | null): string | null => {
      if (!playerId) return null;
      const player = players.find((p) => p.id === playerId);
      if (!player) return null;
      return resolveTranslation(player.translations, locale)?.translation.shortName ?? null;
    };

    // Photos, in bulk like the names: the club's own upload for a squad player who has one,
    // otherwise the club's copy of the live data feed's photo.
    const lineupRefs = [
      ...new Set(match.lineup.map((e) => e.externalRef).filter((v): v is string => !!v)),
    ];
    const [feedPhotos, feedProfiles] = lineupRefs.length
      ? await Promise.all([
          this.prisma.feedPlayerPhoto.findMany({
            where: { externalRef: { in: lineupRefs }, version: { not: null } },
            select: { externalRef: true, version: true },
          }),
          this.prisma.feedPlayerProfile.findMany({
            where: { externalRef: { in: lineupRefs }, nationality: { not: null } },
            select: { externalRef: true, nationality: true },
          }),
        ])
      : [[], []];
    const feedPhotoVersion = new Map(feedPhotos.map((p) => [p.externalRef, p.version]));
    const clubTeamId = match.homeTeam.isClub
      ? match.homeTeamId
      : match.awayTeam.isClub
        ? match.awayTeamId
        : null;
    // The squad's own photos are for the club's rows only. The feed still knows a former
    // player by the id he was linked by, so he can turn up in an opponent's lineup, where a
    // studio photo in the club's kit is not him.
    const withPhoto = players.filter(
      (p) =>
        p.photoAssetId &&
        match.lineup.some((e) => e.playerId === p.id && e.teamId === clubTeamId),
    );
    // A squad photo copied from the club website (club-site-feed) is its studio photo in the
    // club's kit, as the kit photos below are, and is drawn like them.
    const sitePhotos = withPhoto.length
      ? await this.prisma.mediaAsset.findMany({
          where: {
            id: { in: withPhoto.map((p) => p.photoAssetId!) },
            storageKey: { startsWith: CLUB_SITE_COPY_PREFIX },
          },
          select: { id: true },
        })
      : [];
    const inKit = new Set(sitePhotos.map((a) => a.id));
    const clubPhotos = new Map<string, { url: string; kit: boolean }>();
    for (const player of withPhoto) {
      const photo = await this.media.resolve(player.photoAssetId!, locale);
      if (photo) {
        clubPhotos.set(player.id, { url: photo.url, kit: inKit.has(player.photoAssetId!) });
      }
    }
    // The club's own players in the club's kit, from the club website's squad page
    // (club-site/), matched by name and shirt number. Resolved here rather than stored, so
    // every past lineup has them too.
    const sitePlayers =
      clubTeamId && match.lineup.some((e) => e.teamId === clubTeamId)
        ? await this.prisma.clubSitePlayer.findMany({
            select: {
              id: true,
              nameAr: true,
              nameEn: true,
              nameHe: true,
              shirtNumber: true,
              listed: true,
              version: true,
            },
          })
        : [];
    type LineupRow = (typeof match.lineup)[number];
    const siteMatches = new Map<string, (typeof sitePlayers)[number] | null>();
    const siteOf = (entry: LineupRow) => {
      if (!clubTeamId || entry.teamId !== clubTeamId || sitePlayers.length === 0) return null;
      const known = siteMatches.get(entry.id);
      if (known !== undefined) return known;
      const player = entry.playerId ? players.find((p) => p.id === entry.playerId) : undefined;
      const names = [
        entry.playerName ?? '',
        ...(player?.translations.flatMap((t) => [t.fullName, t.shortName]) ?? []),
      ];
      const hit = matchSitePlayer(
        { squadNumber: entry.squadNumber ?? player?.squadNumber ?? null, names },
        sitePlayers,
      );
      siteMatches.set(entry.id, hit);
      return hit;
    };
    const kitPhotoOf = (entry: LineupRow): string | null => {
      const hit = siteOf(entry);
      return hit && isClubPhotoVersion(hit.version)
        ? hostedClubPhotoPath(hit.id, hit.version)
        : null;
    };
    // The club's own name for a squad player first; then, for one of the club's players the
    // squad does not list, the club website's name in the supporter's language; the feed's
    // Latin spelling only when neither has one.
    const lineupNameOf = (entry: LineupRow): string => {
      const squad = nameOf(entry.playerId);
      if (squad) return squad;
      const hit = siteOf(entry);
      const site = hit ? siteShortName(hit, locale) : null;
      return site ?? entry.playerName ?? '—';
    };

    // An editor's upload first. Then the photo in the club's kit, matched by name, under its
    // versioned path, which apps can cache for a year. A player whose own photo is the
    // website's copy gets that path too: it is the same picture, and the copy's storage
    // address is signed afresh every 15 minutes, so the copy is used only when the kit photo
    // is missing. Then the feed's.
    const photoOf = (entry: LineupRow): { url: string | null; kit: boolean } => {
      const own =
        entry.playerId && entry.teamId === clubTeamId
          ? clubPhotos.get(entry.playerId)
          : undefined;
      if (own && !own.kit) return own;
      const kit = kitPhotoOf(entry);
      if (kit) return { url: kit, kit: true };
      if (own) return own;
      return {
        url: publicPlayerPhotoUrl(
          entry.externalRef,
          entry.externalRef ? feedPhotoVersion.get(entry.externalRef) : null,
        ),
        kit: false,
      };
    };
    // The club's own record for a squad player; the feed's for everyone else, and for a squad
    // player the club has not given one.
    const feedNationality = new Map(feedProfiles.map((p) => [p.externalRef, p.nationality]));
    const nationalityOf = (entry: { playerId: string | null; externalRef: string | null }) =>
      clubNationalityCode(
        entry.playerId ? players.find((p) => p.id === entry.playerId)?.nationality : null,
      ) ?? countryCode(entry.externalRef ? feedNationality.get(entry.externalRef) : null);

    // Goals, cards and substitutions from the timeline, both teams at once.
    const facts = new Map(
      lineupFacts(match.lineup, match.events).map((f, i) => [match.lineup[i]!.id, f]),
    );
    const none: LineupFacts = {
      subOffMinute: null,
      subOnMinute: null,
      goals: 0,
      yellowCards: 0,
      redCard: false,
    };

    const sideOf = (teamId: string | null): 'home' | 'away' | null => {
      if (!teamId) return null;
      if (teamId === match.homeTeamId) return 'home';
      if (teamId === match.awayTeamId) return 'away';
      return null;
    };

    const lineupFor = (teamId: string): LineupEntryView[] =>
      match.lineup
        .filter((entry) => entry.teamId === teamId)
        .sort((a, b) => {
          if (a.isStarting !== b.isStarting) return a.isStarting ? -1 : 1;
          return (a.squadNumber ?? 99) - (b.squadNumber ?? 99);
        })
        .map((entry) => {
          const photo = photoOf(entry);
          return {
            playerName: lineupNameOf(entry),
            squadNumber: entry.squadNumber,
            isStarting: entry.isStarting,
            isCaptain: entry.isCaptain,
            position: entry.position,
            grid: entry.isStarting ? lineupGrid(entry.grid) : null,
            photoUrl: photo.url,
            kitPhoto: photo.kit,
            nationality: nationalityOf(entry),
            ...(facts.get(entry.id) ?? none),
          };
        });

    const statsFor = (teamId: string): TeamStatsView | null => {
      const row = match.teamStats.find((s) => s.teamId === teamId);
      if (!row) return null;
      return {
        possessionPercent: row.possessionPercent,
        shots: row.shots,
        shotsOnTarget: row.shotsOnTarget,
        corners: row.corners,
        fouls: row.fouls,
        offsides: row.offsides,
        yellowCards: row.yellowCards,
        redCards: row.redCards,
      };
    };

    const homeStats = statsFor(match.homeTeamId);
    const awayStats = statsFor(match.awayTeamId);

    return {
      ...base,
      events: match.events.map((event) => ({
        id: event.id,
        type: event.type,
        minute: event.minute,
        stoppageMinute: event.stoppageMinute,
        side: sideOf(event.teamId),
        // A squad player by id, in the reader's language; anyone else — the opposition, as
        // the live data feed reports them — by the name stored with the event.
        playerName: nameOf(event.playerId) ?? event.playerName,
        relatedPlayerName: nameOf(event.relatedPlayerId) ?? event.relatedPlayerName,
        note: event.note,
      })),
      lineup: {
        home: lineupFor(match.homeTeamId),
        away: lineupFor(match.awayTeamId),
        homeFormation: lineupFormation(match.homeFormation),
        awayFormation: lineupFormation(match.awayFormation),
      },
      // Null rather than a pair of empty objects: "no statistics recorded" and "all
      // statistics were zero" are different, and the UI must be able to tell them apart.
      stats: homeStats && awayStats ? { home: homeStats, away: awayStats } : null,
    };
  }
}
