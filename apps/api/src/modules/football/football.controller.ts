import { Controller, Get, Headers, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { Public } from '@/shared/authz/authz.decorators';
import { isLocale, parseAcceptLanguage } from '../content/locale';
import { FootballService } from './football.service';

@ApiTags('football')
@Controller({ path: 'football', version: '1' })
export class FootballController {
  constructor(private readonly football: FootballService) {}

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
  next(@Query('locale') locale?: string, @Headers('accept-language') accept?: string) {
    return this.football.nextMatch(this.locale(locale, accept));
  }

  @Get('fixtures')
  @Public()
  @ApiOperation({ summary: 'Upcoming matches, soonest first' })
  fixtures(
    @Query('locale') locale?: string,
    @Query('limit') limit?: string,
    @Headers('accept-language') accept?: string,
  ) {
    return this.football.fixtures(this.locale(locale, accept), Math.min(Number(limit) || 20, 50));
  }

  @Get('results')
  @Public()
  @ApiOperation({ summary: 'Finished matches, most recent first' })
  results(
    @Query('locale') locale?: string,
    @Query('limit') limit?: string,
    @Headers('accept-language') accept?: string,
  ) {
    return this.football.results(this.locale(locale, accept), Math.min(Number(limit) || 20, 50));
  }
}
