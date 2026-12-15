import { ApiProperty, type ApiPropertyOptions } from '@nestjs/swagger';
import { PlayerDetailedPosition } from '@prisma/client';

/**
 * Response models for the public football endpoints the admin consumes (fixtures and
 * results feed the operator console's match pickers). The remaining public football
 * surface — squad, standings, match detail — follows the same pattern when its consumers
 * are converted.
 */

/** Shared by every response that names a team's crest. */
const CREST_URL_DESCRIPTION =
  "The team's crest. Usually a path relative to this API's origin — " +
  "`/api/v1/football/teams/{id}/crest?v=…`, the club's own copy of the image — so resolve " +
  'it against the API base URL; an absolute URL is also possible. Null when there is no ' +
  'crest to show. Never an address of the data provider: apps never load images from it.';

export class MatchTeamDto {
  @ApiProperty() slug!: string;
  @ApiProperty() name!: string;
  @ApiProperty() shortName!: string;

  @ApiProperty({ nullable: true, type: String, description: CREST_URL_DESCRIPTION })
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

  @ApiProperty({
    description:
      "The competition's stable key (israeli-premier-league, state-cup, toto-cup), the same " +
      'in every language, so a client can show the badge the club website shows for it.',
    example: 'israeli-premier-league',
  })
  competitionSlug!: string;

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

/** Shared by the squad's players and the players a supporter follows. */
export const DETAILED_POSITION_PROPERTY: ApiPropertyOptions = {
  nullable: true,
  type: String,
  enum: Object.values(PlayerDetailedPosition),
  example: 'CB',
  description:
    "The club website's detailed position for the player, which its Players page writes on " +
    "the player's card: one of the website's sixteen codes (GK, RB, RWB, CB, LB, LWB, DM, CM, " +
    'AM, RM, LM, RW, LW, SS, ST, CF). Null when the website has none, or for a player entered ' +
    'in our admin: show the group (`position`) then, as the website does.',
};

/** Shared by the squad's players and the players a supporter follows. */
export const KIT_PHOTO_DESCRIPTION =
  "True when photo is the club's studio photo in the club's kit, from the club website: " +
  'half-body on a transparent ground, to be drawn zoomed on the head and chest, as a ' +
  "lineup entry's kitPhoto. False for any other photo, and when there is none.";

export class PlayerViewDto {
  @ApiProperty() id!: string;
  @ApiProperty() slug!: string;

  @ApiProperty({ nullable: true, type: Number })
  squadNumber!: number | null;

  @ApiProperty() position!: string;

  @ApiProperty(DETAILED_POSITION_PROPERTY)
  detailedPosition!: string | null;

  @ApiProperty() fullName!: string;
  @ApiProperty() shortName!: string;

  @ApiProperty({ nullable: true, type: PhotoDto })
  photo!: PhotoDto | null;

  @ApiProperty({ description: KIT_PHOTO_DESCRIPTION })
  kitPhoto!: boolean;

  @ApiProperty({ nullable: true, type: String })
  nationality!: string | null;

  @ApiProperty({
    nullable: true,
    type: String,
    example: 'رومانيا',
    description:
      'The country of `nationality` by name, as the club website writes it: in the language ' +
      'asked for, else in English, else in Arabic, else in Hebrew, as the website falls back ' +
      '(it has no Hebrew name for most countries, and shows the English one). Null when the ' +
      'club website has no name for the country, as for a code entered in our admin.',
  })
  nationalityName!: string | null;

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

  @ApiProperty({ nullable: true, type: String, description: CREST_URL_DESCRIPTION })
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

  @ApiProperty({
    nullable: true,
    type: String,
    description:
      "The competition's stable key, as on a match (MatchViewDto.competitionSlug). Null with " +
      'no season to show.',
  })
  competitionSlug!: string | null;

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

  @ApiProperty({
    nullable: true,
    type: String,
    example: '2:4',
    description:
      'Where a starter stands, "row:column": row 1 is the goalkeeper and the rows rise toward ' +
      "the opponent's goal; column 1 is the team's left. Null for substitutes, and for a " +
      'lineup entered by club staff.',
  })
  grid!: string | null;

  @ApiProperty({
    nullable: true,
    type: String,
    description:
      "The player's photo. Usually the path of the club's copy, relative to this API like a " +
      'crestUrl (/api/v1/football/player-photos/{id}?v=…); for a squad player with a photo ' +
      'the club uploaded, a signed URL for it instead, as on the squad screen. Never a ' +
      'provider address. Null when the club holds no photo: show the shirt number instead.',
  })
  photoUrl!: string | null;

  @ApiProperty({
    description:
      "True when photoUrl is the club's studio photo in the club's kit, from the club " +
      'website: half-body on a transparent ground, to be drawn zoomed on the head and chest. ' +
      "False for the feed's head-and-shoulders photos.",
  })
  kitPhoto!: boolean;

  @ApiProperty({
    nullable: true,
    type: String,
    example: 'IL',
    description:
      'The country the player plays for, for a flag: ISO 3166-1 alpha-2 in upper case ("IL", ' +
      '"GH"), or one of "GB-ENG", "GB-SCT", "GB-WLS", "GB-NIR" for the home nations, or "XK" ' +
      "for Kosovo. The club's own record for a squad player, the live data feed's for " +
      'everyone else. Null when unknown.',
  })
  nationality!: string | null;

  @ApiProperty({
    nullable: true,
    type: Number,
    example: 17,
    description:
      'The minute the player was replaced, without added time (45+2 is 45). Null if they ' +
      'were not.',
  })
  subOffMinute!: number | null;

  @ApiProperty({
    nullable: true,
    type: Number,
    example: 17,
    description: 'The minute a substitute came on, without added time. Null if they did not.',
  })
  subOnMinute!: number | null;

  @ApiProperty({
    example: 1,
    description: 'Goals scored in this match, penalties included; own goals are not counted.',
  })
  goals!: number;

  @ApiProperty({ example: 0, minimum: 0, maximum: 2, description: 'Yellow cards shown, 0–2.' })
  yellowCards!: number;

  @ApiProperty({ description: 'Sent off: a straight red card, or a second yellow.' })
  redCard!: boolean;
}

export class LineupDto {
  @ApiProperty({ type: [LineupEntryDto] })
  home!: LineupEntryDto[];

  @ApiProperty({ type: [LineupEntryDto] })
  away!: LineupEntryDto[];

  @ApiProperty({
    nullable: true,
    type: String,
    example: '4-2-3-1',
    description:
      "The home side's formation, from the live data feed. Null until lineups are out.",
  })
  homeFormation!: string | null;

  @ApiProperty({ nullable: true, type: String, example: '4-4-2' })
  awayFormation!: string | null;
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
