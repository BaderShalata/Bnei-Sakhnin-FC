import '../../../core/api/media_url.dart';
import 'match.dart';

class StandingRow {
  const StandingRow({
    required this.position,
    required this.teamSlug,
    required this.teamName,
    required this.teamShortName,
    this.crestUrl,
    required this.isClub,
    required this.played,
    required this.won,
    required this.drawn,
    required this.lost,
    required this.goalsFor,
    required this.goalsAgainst,
    required this.goalDifference,
    required this.points,
    required this.pointsDeducted,
    required this.recentForm,
  });

  final int position;
  final String teamSlug;
  final String teamName;
  final String teamShortName;

  /// Resolved against the API's address; null when the team has no crest the club serves.
  final String? crestUrl;
  final bool isClub;
  final int played;
  final int won;
  final int drawn;
  final int lost;
  final int goalsFor;
  final int goalsAgainst;
  final int goalDifference;
  final int points;
  final int pointsDeducted;
  final List<String> recentForm;

  static StandingRow fromJson(Map<String, dynamic> j) => StandingRow(
    position: j['position'] as int,
    teamSlug: j['teamSlug'] as String,
    teamName: j['teamName'] as String,
    teamShortName: j['teamShortName'] as String,
    crestUrl: resolveApiMediaUrl(j['crestUrl'] as String?),
    isClub: j['isClub'] as bool? ?? false,
    played: j['played'] as int,
    won: j['won'] as int,
    drawn: j['drawn'] as int,
    lost: j['lost'] as int,
    goalsFor: j['goalsFor'] as int,
    goalsAgainst: j['goalsAgainst'] as int,
    goalDifference: j['goalDifference'] as int,
    points: j['points'] as int,
    pointsDeducted: j['pointsDeducted'] as int? ?? 0,
    recentForm: (j['recentForm'] as List<dynamic>).cast<String>(),
  );

  /// The row's team in the shape the crest plates take.
  MatchTeam get team => MatchTeam(
    slug: teamSlug,
    name: teamName,
    shortName: teamShortName,
    isClub: isClub,
    crestUrl: crestUrl,
  );
}

class StandingsTable {
  const StandingsTable({
    required this.rows,
    this.competition,
    this.competitionSlug,
    this.season,
  });

  final List<StandingRow> rows;
  final String? competition;

  /// As on a match ([MatchView.competitionSlug]): picks the competition's badge.
  final String? competitionSlug;
  final String? season;

  static StandingsTable fromJson(Map<String, dynamic> j) => StandingsTable(
    competition: j['competition'] as String?,
    competitionSlug: j['competitionSlug'] as String?,
    season: j['season'] as String?,
    rows: (j['rows'] as List<dynamic>)
        .map((e) => StandingRow.fromJson(e as Map<String, dynamic>))
        .toList(),
  );
}
