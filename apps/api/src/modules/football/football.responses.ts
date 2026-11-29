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

export class PhotoDto {
  @ApiProperty() url!: string;

  @ApiProperty({ nullable: true, type: String })
  altText!: string | null;
}

export class PlayerViewDto {
  @ApiProperty() id!: string;
  @ApiProperty() slug!: string;

  @ApiProperty({ nullable: true, type: Number })
  squadNumber!: number | null;

  @ApiProperty() position!: string;
  @ApiProperty() fullName!: string;
  @ApiProperty() shortName!: string;

  @ApiProperty({ nullable: true, type: PhotoDto })
  photo!: PhotoDto | null;

  @ApiProperty({ nullable: true, type: String })
  nationality!: string | null;

  @ApiProperty({ nullable: true, type: String })
  dateOfBirth!: string | null;

  @ApiProperty({ nullable: true, type: Number })
  heightCm!: number | null;

  @ApiProperty() appearances!: number;
  @ApiProperty() goals!: number;
  @ApiProperty() assists!: number;
  @ApiProperty() locale!: string;
}

export class PlayerDetailDto extends PlayerViewDto {
  @ApiProperty({ nullable: true, type: String })
  biography!: string | null;

  @ApiProperty({ nullable: true, type: String })
  joinedOn!: string | null;
}

export class SquadPositionDto {
  @ApiProperty() position!: string;

  @ApiProperty({ type: [PlayerViewDto] })
  players!: PlayerViewDto[];
}

export class SquadDto {
  @ApiProperty({ type: [SquadPositionDto] })
  positions!: SquadPositionDto[];
}

export class StaffViewDto {
  @ApiProperty() id!: string;
  @ApiProperty() slug!: string;
  @ApiProperty() role!: string;
  @ApiProperty() fullName!: string;
  @ApiProperty() roleName!: string;

  @ApiProperty({ nullable: true, type: PhotoDto })
  photo!: PhotoDto | null;
}

export class StandingRowDto {
  @ApiProperty() position!: number;
  @ApiProperty() teamSlug!: string;
  @ApiProperty() teamName!: string;
  @ApiProperty() teamShortName!: string;

  @ApiProperty({ nullable: true, type: String })
  crestUrl!: string | null;

  @ApiProperty() isClub!: boolean;
  @ApiProperty() played!: number;
  @ApiProperty() won!: number;
  @ApiProperty() drawn!: number;
  @ApiProperty() lost!: number;
  @ApiProperty() goalsFor!: number;
  @ApiProperty() goalsAgainst!: number;
  @ApiProperty() goalDifference!: number;
  @ApiProperty() points!: number;
  @ApiProperty() pointsDeducted!: number;

  @ApiProperty({ type: [String] })
  recentForm!: string[];
}

export class StandingsTableDto {
  @ApiProperty({ nullable: true, type: String })
  competition!: string | null;

  @ApiProperty({ nullable: true, type: String })
  season!: string | null;

  @ApiProperty({ type: [StandingRowDto] })
  rows!: StandingRowDto[];
}

export class MatchEventDto {
  @ApiProperty() id!: string;
  @ApiProperty() type!: string;
  @ApiProperty() minute!: number;

  @ApiProperty({ nullable: true, type: Number })
  stoppageMinute!: number | null;

  @ApiProperty({ nullable: true, type: String, enum: ['home', 'away'] })
  side!: 'home' | 'away' | null;

  @ApiProperty({ nullable: true, type: String })
  playerName!: string | null;

  @ApiProperty({ nullable: true, type: String })
  relatedPlayerName!: string | null;

  @ApiProperty({ nullable: true, type: String })
  note!: string | null;
}

export class LineupEntryDto {
  @ApiProperty() playerName!: string;

  @ApiProperty({ nullable: true, type: Number })
  squadNumber!: number | null;

  @ApiProperty() isStarting!: boolean;
  @ApiProperty() isCaptain!: boolean;

  @ApiProperty({ nullable: true, type: String })
  position!: string | null;
}

export class LineupDto {
  @ApiProperty({ type: [LineupEntryDto] })
  home!: LineupEntryDto[];

  @ApiProperty({ type: [LineupEntryDto] })
  away!: LineupEntryDto[];
}

export class TeamStatsDto {
  @ApiProperty({ nullable: true, type: Number })
  possessionPercent!: number | null;

  @ApiProperty({ nullable: true, type: Number })
  shots!: number | null;

  @ApiProperty({ nullable: true, type: Number })
  shotsOnTarget!: number | null;

  @ApiProperty({ nullable: true, type: Number })
  corners!: number | null;

  @ApiProperty({ nullable: true, type: Number })
  fouls!: number | null;

  @ApiProperty({ nullable: true, type: Number })
  offsides!: number | null;

  @ApiProperty({ nullable: true, type: Number })
  yellowCards!: number | null;

  @ApiProperty({ nullable: true, type: Number })
  redCards!: number | null;
}

export class MatchStatsDto {
  @ApiProperty({ type: TeamStatsDto })
  home!: TeamStatsDto;

  @ApiProperty({ type: TeamStatsDto })
  away!: TeamStatsDto;
}

export class MatchDetailDto extends MatchViewDto {
  @ApiProperty({ type: [MatchEventDto] })
  events!: MatchEventDto[];

  @ApiProperty({ type: LineupDto })
  lineup!: LineupDto;

  @ApiProperty({ nullable: true, type: MatchStatsDto })
  stats!: MatchStatsDto | null;
}
