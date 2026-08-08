import { ApiProperty } from '@nestjs/swagger';

/**
 * Response models for the public football endpoints the admin consumes (fixtures and
 * results feed the operator console's match pickers). The remaining public football
 * surface — squad, standings, match detail — follows the same pattern when its consumers
 * are converted.
 */

export class MatchTeamDto {
  @ApiProperty() slug!: string;
  @ApiProperty() name!: string;
  @ApiProperty() shortName!: string;

  @ApiProperty({ nullable: true, type: String })
  crestUrl!: string | null;

  @ApiProperty() isClub!: boolean;
}

export class MatchViewDto {
  @ApiProperty() id!: string;
  @ApiProperty() kickoffAt!: string;
  @ApiProperty() status!: string;

  @ApiProperty({ nullable: true, type: Number })
  minute!: number | null;

  @ApiProperty({ nullable: true, type: Number })
  homeScore!: number | null;

  @ApiProperty({ nullable: true, type: Number })
  awayScore!: number | null;

  @ApiProperty({ nullable: true, type: String })
  venueName!: string | null;

  @ApiProperty({ nullable: true, type: String })
  round!: string | null;

  @ApiProperty({ nullable: true, type: String })
  competition!: string | null;

  @ApiProperty({ type: MatchTeamDto })
  homeTeam!: MatchTeamDto;

  @ApiProperty({ type: MatchTeamDto })
  awayTeam!: MatchTeamDto;
}
