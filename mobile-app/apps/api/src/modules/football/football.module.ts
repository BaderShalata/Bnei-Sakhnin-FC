import { Module } from '@nestjs/common';
import { FootballController } from './football.controller';
import { AdminSquadController } from './admin-squad.controller';
import { FollowsController } from './follows.controller';
import { MatchOperatorController } from './match-operator.controller';
import { FootballService } from './football.service';
import { MatchDetailService } from './match-detail.service';
import { AdminSquadService } from './admin-squad.service';
import { FollowsService } from './follows.service';
import { MatchOperatorService } from './match-operator.service';
import { SquadService } from './squad.service';
import { StandingsService } from './standings.service';
import { ApiFootballClient } from './feed/api-football.client';
import { FeedImportService } from './feed/feed-import.service';
import { FootballFeedScheduler } from './feed/feed.scheduler';
import { TeamCrestService } from './crests/team-crest.service';
import { PlayerPhotoService } from './player-photos/player-photo.service';
import { PlayerProfileService } from './player-profiles/player-profile.service';
import { ClubSitePhotoService } from './club-site/club-site-photo.service';
import { ClubSiteDatabase } from './club-site-feed/club-site-database';
import { ClubSiteSource } from './club-site-feed/club-site.source';
import { ClubSiteImportService } from './club-site-feed/club-site-import.service';
import { ClubSiteFeedScheduler } from './club-site-feed/club-site-feed.scheduler';
import { ClubSiteSignals } from './club-site-feed/club-site-signals';
import { MatchChangesService } from './live/match-changes.service';
import { MatchLiveService } from './live/match-live.service';
import { MatchPageCache } from './live/match-page-cache';

@Module({
  controllers: [
    FootballController,
    MatchOperatorController,
    AdminSquadController,
    FollowsController,
  ],
  providers: [
    FootballService,
    SquadService,
    StandingsService,
    MatchDetailService,
    MatchOperatorService,
    AdminSquadService,
    FollowsService,
    // Live matches: every writer announces a change, which reaches the apps watching on their
    // live connection and drops the cached match page. See MatchChangesService.
    MatchPageCache,
    MatchChangesService,
    MatchLiveService,
    // Match data from the club website's database: fixtures, results, live scores, lineups,
    // statistics, the table and highlights. See ClubSiteFeedScheduler. When it is configured,
    // the API-Football feed below stays off.
    ClubSiteDatabase,
    ClubSiteSource,
    ClubSiteImportService,
    ClubSiteFeedScheduler,
    ClubSiteSignals,
    // The live data feed: the only code that calls API-Football. See FootballFeedScheduler.
    ApiFootballClient,
    FeedImportService,
    FootballFeedScheduler,
    // The club's own copies of team crests, so that no app loads one from the provider.
    TeamCrestService,
    // And of the lineup players' photos, for the same reason.
    PlayerPhotoService,
    // Every lineup player's nationality, from the feed's season squad pages.
    PlayerProfileService,
    // The club's players in the club's kit, from the club website's squad page.
    ClubSitePhotoService,
  ],
  exports: [
    FootballService,
    SquadService,
    StandingsService,
    MatchDetailService,
    FollowsService,
  ],
})
export class FootballModule {}
