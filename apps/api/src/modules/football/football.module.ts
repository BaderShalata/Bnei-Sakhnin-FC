import { Module } from '@nestjs/common';
import { FootballController } from './football.controller';
import { FootballService } from './football.service';
import { SquadService } from './squad.service';
import { StandingsService } from './standings.service';

@Module({
  controllers: [FootballController],
  providers: [FootballService, SquadService, StandingsService],
  exports: [FootballService, SquadService, StandingsService],
})
export class FootballModule {}
