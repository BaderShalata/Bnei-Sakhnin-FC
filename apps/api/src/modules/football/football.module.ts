import { Module } from '@nestjs/common';
import { FootballController } from './football.controller';
import { FootballService } from './football.service';
import { SquadService } from './squad.service';

@Module({
  controllers: [FootballController],
  providers: [FootballService, SquadService],
  exports: [FootballService, SquadService],
})
export class FootballModule {}
