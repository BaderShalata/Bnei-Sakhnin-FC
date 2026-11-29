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
