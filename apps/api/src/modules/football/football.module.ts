import { Module } from '@nestjs/common';
import { FootballController } from './football.controller';
import { FootballService } from './football.service';
import { MatchDetailService } from './match-detail.service';
import { SquadService } from './squad.service';
import { StandingsService } from './standings.service';

@Module({
  controllers: [FootballController],
  providers: [FootballService, SquadService, StandingsService, MatchDetailService],
  exports: [FootballService, SquadService, StandingsService, MatchDetailService],
})
export class FootballModule {}
