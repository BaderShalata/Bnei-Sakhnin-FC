import {
  Controller,
  Get,
  Headers,
  type MessageEvent,
  Param,
  Query,
  Res,
  Sse,
} from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import type { Observable } from 'rxjs';

import { Public } from '@/shared/authz/authz.decorators';
import { AppError } from '@/shared/errors/error-codes';
import { isLocale, parseAcceptLanguage } from '../content/locale';
import { TeamCrestService } from './crests/team-crest.service';
import { parseProviderPlayerId } from './player-photos/player-photo';
import { PlayerPhotoService } from './player-photos/player-photo.service';
import { ClubSitePhotoService } from './club-site/club-site-photo.service';
import {
  MatchDetailDto,
  MatchViewDto,
  PlayerDetailDto,
  SquadDto,
  StaffViewDto,
  StandingsTableDto,
} from './football.responses';
import { FootballService } from './football.service';
import { SquadService } from './squad.service';
import { StandingsService } from './standings.service';
import { MatchDetailService } from './match-detail.service';
import { MatchLiveService } from './live/match-live.service';
import { MatchPageCache } from './live/match-page-cache';

@ApiTags('football')
@Controller({ path: 'football', version: '1' })
export class FootballController {
  constructor(
    private readonly football: FootballService,
    private readonly squad: SquadService,
    private readonly standings: StandingsService,
    private readonly matchDetail: MatchDetailService,
    private readonly crests: TeamCrestService,
    private readonly playerPhotos: PlayerPhotoService,
    private readonly clubPhotos: ClubSitePhotoService,
    private readonly pages: MatchPageCache,
    private readonly live: MatchLiveService,
  ) {}

  private locale(explicit: string | undefined, accept: string | undefined): string {
    if (explicit && isLocale(explicit)) return explicit;
    return parseAcceptLanguage(accept)[0] ?? 'ar';
  }

  @Get('next-match')
  @Public()
  @ApiOperation({
    summary: 'The match in progress, or the next scheduled one',
    description: 'A live match outranks an upcoming one.',
  })
  @ApiOkResponse({
    type: MatchViewDto,
    description: 'Null between seasons — a legitimate answer, not an error',
  })
  next(
    @Query('locale') locale?: string,
    @Headers('accept-language') accept?: string,
  ): Promise<MatchViewDto | null> {
    return this.football.nextMatch(this.locale(locale, accept));
  }

  @Get('fixtures')
  @Public()
  @ApiOperation({ summary: 'Upcoming matches, soonest first' })
  @ApiOkResponse({ type: [MatchViewDto] })
  fixtures(
    @Query('locale') locale?: string,
    @Query('limit') limit?: string,
    @Headers('accept-language') accept?: string,
  ): Promise<MatchViewDto[]> {
    return this.football.fixtures(
      this.locale(locale, accept),
      Math.min(Number(limit) || 20, 50),
    );
  }

  @Get('results')
  @Public()
  @ApiOperation({ summary: 'Finished matches, most recent first' })
  @ApiOkResponse({ type: [MatchViewDto] })
  results(
    @Query('locale') locale?: string,
    @Query('limit') limit?: string,
    @Headers('accept-language') accept?: string,
  ): Promise<MatchViewDto[]> {
    return this.football.results(
      this.locale(locale, accept),
      Math.min(Number(limit) || 20, 50),
    );
  }

  @Get('squad')
  @Public()
  @ApiOperation({
    summary: 'The current squad, grouped by position',
    description: 'Goalkeepers first, then out from the back. Empty positions are omitted.',
  })
  @ApiOkResponse({ type: SquadDto })
  squadList(
    @Query('locale') locale?: string,
    @Headers('accept-language') accept?: string,
  ): Promise<SquadDto> {
    return this.squad.squad(this.locale(locale, accept));
  }

  @Get('players/:slug')
  @Public()
  @ApiOperation({ summary: 'One player' })
  @ApiOkResponse({ type: PlayerDetailDto })
  player(
    @Param('slug') slug: string,
    @Query('locale') locale?: string,
    @Headers('accept-language') accept?: string,
  ): Promise<PlayerDetailDto> {
    return this.squad.player(slug, this.locale(locale, accept));
  }

  @Get('staff')
  @Public()
  @ApiOperation({ summary: 'Coaching and technical staff' })
  @ApiOkResponse({ type: [StaffViewDto] })
  staffList(
    @Query('locale') locale?: string,
    @Headers('accept-language') accept?: string,
  ): Promise<StaffViewDto[]> {
    return this.squad.staff(this.locale(locale, accept));
  }

  @Get('standings')
  @Public()
  @ApiOperation({
    summary: 'League table for the current season',
    description:
      'Goal difference is derived, not stored, so it cannot disagree with the two columns ' +
      'beside it. Point deductions are reported separately so the table explains itself.',
  })
  @ApiOkResponse({ type: StandingsTableDto })
  standingsTable(
    @Query('locale') locale?: string,
    @Headers('accept-language') accept?: string,
  ): Promise<StandingsTableDto> {
    return this.standings.table(this.locale(locale, accept));
  }

  @Get('matches/:id')
  @Public()
  @ApiOperation({
    summary: 'One match with timeline, lineups and statistics',
    description:
      'Deleted events are excluded. Corrections are made by replacing an event rather ' +
      'than editing it, so a supporter never sees a goal silently vanish.',
  })
  @ApiOkResponse({ type: MatchDetailDto })
  matchDetailById(
    @Param('id') id: string,
    @Query('locale') locale?: string,
    @Headers('accept-language') accept?: string,
  ): Promise<MatchDetailDto> {
    const lang = this.locale(locale, accept);
    // Shared for a few seconds, and dropped the moment the match changes: see MatchPageCache.
    return this.pages.get(id, lang, () => this.matchDetail.detail(id, lang));
  }

  @Sse('matches/:id/live')
  @Public()
  @ApiOperation({
    summary: 'Tells the app when a match changes, while it is on screen',
    description:
      'Server-sent events, carrying no match data. `changed`: the match page ' +
      '(GET /football/matches/:id) has something new, so fetch it again. `ping`, every 25 ' +
      'seconds: the connection is alive (proxies keep it open, and an app that stops hearing ' +
      'it knows the connection died). `end`: the match is over and the stream closes. The ' +
      'server also closes it after two hours or when it restarts; connect again if the match ' +
      'is still on.',
  })
  @ApiProduces('text/event-stream')
  @ApiOkResponse({ description: 'An event stream' })
  @ApiNotFoundResponse({ description: 'No such match' })
  matchLive(@Param('id') id: string): Promise<Observable<MessageEvent>> {
    return this.live.events(id);
  }

  @Get('teams/:id/crest')
  @Public()
  @ApiOperation({
    summary: "A team's crest, from the club's own storage",
    description:
      'The image behind a crestUrl of the form /api/v1/football/teams/{id}/crest?v=…. The ' +
      "backend downloads each provider logo once and keeps the club's copy, so no app ever " +
      'loads a crest from the provider. With the current `v` the response may be cached for ' +
      'a year: `v` changes whenever the image does.',
  })
  @ApiQuery({
    name: 'v',
    required: false,
    type: String,
    description:
      'The version from the crestUrl. Use the crestUrl exactly as given rather than building ' +
      'one: it already carries the current `v`.',
  })
  @ApiProduces('image/png', 'image/jpeg', 'image/webp', 'image/gif')
  @ApiOkResponse({ description: 'The crest', schema: { type: 'string', format: 'binary' } })
  @ApiNotFoundResponse({ description: 'The club holds no crest for this team' })
  async crest(
    @Param('id') id: string,
    @Query('v') version: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    const crest = await this.crests.read(id);
    if (!crest) throw AppError.notFound('Crest');

    res.set({
      'Content-Type': crest.contentType,
      // An old `v` still gets the current image, just not for long.
      'Cache-Control':
        version === crest.version
          ? 'public, max-age=31536000, immutable'
          : 'public, max-age=300',
      ETag: `"${crest.version}"`,
      'X-Content-Type-Options': 'nosniff',
      // Helmet's default, same-origin, would stop a page on another origin from showing it.
      'Cross-Origin-Resource-Policy': 'cross-origin',
    });
    // Express answers 304 by itself when If-None-Match carries this ETag.
    res.send(crest.body);
  }

  @Get('player-photos/:id')
  @Public()
  @ApiOperation({
    summary: "A lineup player's photo, from the club's own storage",
    description:
      'The image behind a lineup photoUrl of the form /api/v1/football/player-photos/{id}?v=…, ' +
      "where {id} is the live data feed's id for the player. The backend downloads each photo " +
      "once and keeps the club's copy, so no app ever loads one from the provider. With the " +
      'current `v` the response may be cached for a year: `v` changes whenever the photo does.',
  })
  @ApiQuery({
    name: 'v',
    required: false,
    type: String,
    description:
      'The version from the photoUrl. Use the photoUrl exactly as given rather than building ' +
      'one: it already carries the current `v`.',
  })
  @ApiProduces('image/png', 'image/jpeg', 'image/webp', 'image/gif')
  @ApiOkResponse({ description: 'The photo', schema: { type: 'string', format: 'binary' } })
  @ApiNotFoundResponse({ description: 'The club holds no photo of this player' })
  async playerPhoto(
    @Param('id') id: string,
    @Query('v') version: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    const providerId = parseProviderPlayerId(id);
    const photo = providerId === null ? null : await this.playerPhotos.read(providerId);
    if (!photo) throw AppError.notFound('Player photo');

    res.set({
      'Content-Type': photo.contentType,
      // An old `v` still gets the current photo, just not for long.
      'Cache-Control':
        version === photo.version
          ? 'public, max-age=31536000, immutable'
          : 'public, max-age=300',
      ETag: `"${photo.version}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cross-Origin-Resource-Policy': 'cross-origin',
    });
    // Express answers 304 by itself when If-None-Match carries this ETag.
    res.send(photo.body);
  }

  @Get('club-player-photos/:id')
  @Public()
  @ApiOperation({
    summary: "A club player's photo in the club's kit, from the club's own storage",
    description:
      'The image behind a lineup photoUrl of the form /api/v1/football/club-player-photos/{id}?v=…, ' +
      "where {id} is the club website's id for the player. With the current `v` the response " +
      'may be cached for a year: `v` changes whenever the photo does.',
  })
  @ApiQuery({ name: 'v', required: false, type: String })
  @ApiProduces('image/png', 'image/jpeg', 'image/webp', 'image/gif')
  @ApiOkResponse({ description: 'The photo', schema: { type: 'string', format: 'binary' } })
  @ApiNotFoundResponse({ description: 'The club holds no photo of this player' })
  async clubPlayerPhoto(
    @Param('id') id: string,
    @Query('v') version: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    const photo = await this.clubPhotos.read(id);
    if (!photo) throw AppError.notFound('Player photo');

    res.set({
      'Content-Type': photo.contentType,
      'Cache-Control':
        version === photo.version
          ? 'public, max-age=31536000, immutable'
          : 'public, max-age=300',
      ETag: `"${photo.version}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cross-Origin-Resource-Policy': 'cross-origin',
    });
    res.send(photo.body);
  }
}
