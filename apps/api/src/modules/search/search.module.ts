import { Module } from '@nestjs/common';

import { PostgresSearchProvider } from './postgres-search.provider';
import { SearchController } from './search.controller';
import { SearchProvider } from './search.provider';

/**
 * The provider is bound to the interface, not imported directly by consumers, so swapping
 * Postgres for a real search engine later touches this file and nothing else.
 */
@Module({
  controllers: [SearchController],
  providers: [{ provide: SearchProvider, useClass: PostgresSearchProvider }],
  exports: [SearchProvider],
})
export class SearchModule {}
