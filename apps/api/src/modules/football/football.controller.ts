import { Controller, Get, Headers, Param, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { Public } from '@/shared/authz/authz.decorators';
import { isLocale, parseAcceptLanguage } from '../content/locale';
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

@ApiTags('football')
@Controller({ path: 'football', version: '1' })
export class FootballController {
  constructor(
    private readonly football: FootballService,
    private readonly squad: SquadService,
    private readonly standings: StandingsService,
    private readonly matchDetail: MatchDetailService,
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
    return this.matchDetail.detail(id, this.locale(locale, accept));
  }
}
