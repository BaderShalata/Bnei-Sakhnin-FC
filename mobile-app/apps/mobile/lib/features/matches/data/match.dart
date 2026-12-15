import '../../../core/api/media_url.dart';

class MatchTeam {
  const MatchTeam({
    required this.slug,
    required this.name,
    required this.shortName,
    required this.isClub,
    this.crestUrl,
  });

  final String slug;
  final String name;
  final String shortName;
  final bool isClub;
  final String? crestUrl;

  static MatchTeam fromJson(Map<String, dynamic> j) => MatchTeam(
    slug: j['slug'] as String,
    name: j['name'] as String,
    shortName: j['shortName'] as String,
    isClub: j['isClub'] as bool? ?? false,
    crestUrl: resolveApiMediaUrl(j['crestUrl'] as String?),
  );
}

enum MatchStatus {
  scheduled,
  live,
  halfTime,
  finished,
  postponed,
  cancelled;

  static MatchStatus fromWire(String v) => switch (v) {
    'live' => MatchStatus.live,
    'half_time' => MatchStatus.halfTime,
    'finished' => MatchStatus.finished,
    'postponed' => MatchStatus.postponed,
    'cancelled' => MatchStatus.cancelled,
    _ => MatchStatus.scheduled,
  };

  bool get isInPlay => this == MatchStatus.live || this == MatchStatus.halfTime;
}

class MatchView {
  const MatchView({
    required this.id,
    required this.kickoffAt,
    required this.status,
    required this.homeTeam,
    required this.awayTeam,
    this.minute,
    this.homeScore,
    this.awayScore,
    this.venueName,
    this.round,
    this.competition,
    this.competitionSlug,
  });

  final String id;

  /// Parsed from a UTC ISO string and converted to the device's zone. A match at 20:00
  /// in Sakhnin must read as 18:00 to a supporter watching from London.
  final DateTime kickoffAt;

  final MatchStatus status;
  final int? minute;
  final int? homeScore;
  final int? awayScore;
  final String? venueName;
  final String? round;
  final String? competition;

  /// The competition's key, the same in every language (`israeli-premier-league`), which
  /// picks the badge the club website shows for it. Null from an API older than the field.
  final String? competitionSlug;
  final MatchTeam homeTeam;
  final MatchTeam awayTeam;

  bool get hasScore => homeScore != null && awayScore != null;

  /// On now, or about to be: in play, or due within a quarter of an hour, or past kick-off
  /// by less than three hours without having started — the gap between the advertised
  /// time and the feed reporting the first whistle. Screens showing such a match keep it
  /// current (see LiveMatchRefresh).
  bool isUnderway(DateTime now) =>
      status.isInPlay ||
      (status == MatchStatus.scheduled &&
          kickoffAt.isBefore(now.add(const Duration(minutes: 15))) &&
          kickoffAt.isAfter(now.subtract(const Duration(hours: 3))));

  static MatchView fromJson(Map<String, dynamic> j) => MatchView(
    id: j['id'] as String,
    kickoffAt: DateTime.parse(j['kickoffAt'] as String).toLocal(),
    status: MatchStatus.fromWire(j['status'] as String),
    minute: j['minute'] as int?,
    homeScore: j['homeScore'] as int?,
    awayScore: j['awayScore'] as int?,
    venueName: j['venueName'] as String?,
    round: j['round'] as String?,
    competition: j['competition'] as String?,
    competitionSlug: j['competitionSlug'] as String?,
    homeTeam: MatchTeam.fromJson(j['homeTeam'] as Map<String, dynamic>),
    awayTeam: MatchTeam.fromJson(j['awayTeam'] as Map<String, dynamic>),
  );
}
