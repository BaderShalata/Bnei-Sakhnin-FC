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
        crestUrl: j['crestUrl'] as String?,
      );
}

enum MatchStatus { scheduled, live, halfTime, finished, postponed, cancelled;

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
  final MatchTeam homeTeam;
  final MatchTeam awayTeam;

  bool get hasScore => homeScore != null && awayScore != null;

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
        homeTeam: MatchTeam.fromJson(j['homeTeam'] as Map<String, dynamic>),
        awayTeam: MatchTeam.fromJson(j['awayTeam'] as Map<String, dynamic>),
      );
}
