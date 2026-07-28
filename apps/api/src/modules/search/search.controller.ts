import { Controller, Get, Headers, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { Public } from '@/shared/authz/authz.decorators';
import { isLocale, parseAcceptLanguage } from '../content/locale';
import { SearchProvider } from './search.provider';

@ApiTags('search')
@Controller({ path: 'search', version: '1' })
export class SearchController {
  constructor(private readonly provider: SearchProvider) {}

  @Get()
  @Public()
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
