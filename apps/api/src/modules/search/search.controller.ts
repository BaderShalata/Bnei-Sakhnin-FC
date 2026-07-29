import { Controller, Get, Headers, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';

import { Public } from '@/shared/authz/authz.decorators';
import { isLocale, parseAcceptLanguage } from '../content/locale';
import { SearchProvider } from './search.provider';

@ApiTags('search')
@Controller({ path: 'search', version: '1' })
export class SearchController {
  constructor(private readonly provider: SearchProvider) {}

  @Get()
  @Public()
  // Tighter than the global limit, because this is the most expensive public endpoint in
  // the API and the only unauthenticated one that does trigram scans across two tables.
  // Thirty a minute is well above a person typing — the client debounces at 300ms, so a
  // supporter searching continuously for a minute sends far fewer than that — while a
  // script pointed at it hits the ceiling in two seconds rather than getting 120 scans.
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Search articles and players',
    description:
      'Searches every language, not only the requested one, and says which language each ' +
      'hit was found in. Hebrew has no stemmer in Postgres, so Hebrew matching is ' +
      'exact-token plus trigram similarity.',
  })
  async search(
    @Query('q') q?: string,
    @Query('locale') locale?: string,
    @Query('limit') limit?: string,
    @Headers('accept-language') accept?: string,
  ) {
    const resolved =
      locale && isLocale(locale) ? locale : (parseAcceptLanguage(accept)[0] ?? 'ar');

    const term = (q ?? '').trim();
    // Below two characters the result set is everything, which is not a search result.
    if (term.length < 2) {
      return { query: term, provider: this.provider.name, results: [], tooShort: true };
    }

    const results = await this.provider.search({
      term,
      locale: resolved,
      limit: Math.min(Number(limit) || 20, 50),
    });

    return { query: term, provider: this.provider.name, results, tooShort: false };
  }
}
