import 'match.dart';

class MatchEvent {
  const MatchEvent({
    required this.id,
    required this.type,
    required this.minute,
    this.stoppageMinute,
    this.side,
    this.playerName,
    this.relatedPlayerName,
    this.note,
  });

  final String id;
  final String type;
  final int minute;
  final int? stoppageMinute;

  /// Which half of the timeline this belongs on. Null for events that belong to neither
  /// team, such as a period marker.
  final String? side;

  final String? playerName;
  final String? relatedPlayerName;
  final String? note;

  bool get isHome => side == 'home';
  String get displayMinute =>
      stoppageMinute != null ? "$minute+$stoppageMinute'" : "$minute'";

  static MatchEvent fromJson(Map<String, dynamic> j) => MatchEvent(
        id: j['id'] as String,
        type: j['type'] as String,
        minute: j['minute'] as int,
        stoppageMinute: j['stoppageMinute'] as int?,
        side: j['side'] as String?,
        playerName: j['playerName'] as String?,
        relatedPlayerName: j['relatedPlayerName'] as String?,
        note: j['note'] as String?,
      );
}

class LineupEntry {
  const LineupEntry({
    required this.playerName,
    required this.isStarting,
    required this.isCaptain,
    this.squadNumber,
    this.position,
  });

  final String playerName;
  final int? squadNumber;
  final bool isStarting;
  final bool isCaptain;
  final String? position;

  static LineupEntry fromJson(Map<String, dynamic> j) => LineupEntry(
        playerName: j['playerName'] as String,
        squadNumber: j['squadNumber'] as int?,
        isStarting: j['isStarting'] as bool? ?? true,
        isCaptain: j['isCaptain'] as bool? ?? false,
        position: j['position'] as String?,
      );
}

class TeamStats {
  const TeamStats({
    this.possessionPercent,
    this.shots,
    this.shotsOnTarget,
    this.corners,
    this.fouls,
    this.offsides,
    this.yellowCards,
    this.redCards,
  });

  final int? possessionPercent;
  final int? shots;
  final int? shotsOnTarget;
  final int? corners;
  final int? fouls;
  final int? offsides;
  final int? yellowCards;
  final int? redCards;

  static TeamStats fromJson(Map<String, dynamic> j) => TeamStats(
        possessionPercent: j['possessionPercent'] as int?,
        shots: j['shots'] as int?,
        shotsOnTarget: j['shotsOnTarget'] as int?,
        corners: j['corners'] as int?,
        fouls: j['fouls'] as int?,
        offsides: j['offsides'] as int?,
        yellowCards: j['yellowCards'] as int?,
        redCards: j['redCards'] as int?,
      );
}

class MatchDetail {
  const MatchDetail({
    required this.match,
    required this.events,
    required this.homeLineup,
    required this.awayLineup,
    this.homeStats,
    this.awayStats,
  });

  final MatchView match;
  final List<MatchEvent> events;
  final List<LineupEntry> homeLineup;
  final List<LineupEntry> awayLineup;

  /// Null when no statistics were recorded at all. Distinct from every figure being zero,
  /// which is a real result.
  final TeamStats? homeStats;
  final TeamStats? awayStats;

  bool get hasStats => homeStats != null && awayStats != null;
  bool get hasLineups => homeLineup.isNotEmpty || awayLineup.isNotEmpty;

  static MatchDetail fromJson(Map<String, dynamic> j) {
    final stats = j['stats'] as Map<String, dynamic>?;
    final lineup = j['lineup'] as Map<String, dynamic>;
    return MatchDetail(
      match: MatchView.fromJson(j),
      events: (j['events'] as List<dynamic>)
          .map((e) => MatchEvent.fromJson(e as Map<String, dynamic>))
          .toList(),
      homeLineup: (lineup['home'] as List<dynamic>)
          .map((e) => LineupEntry.fromJson(e as Map<String, dynamic>))
          .toList(),
      awayLineup: (lineup['away'] as List<dynamic>)
          .map((e) => LineupEntry.fromJson(e as Map<String, dynamic>))
          .toList(),
      homeStats: stats != null
          ? TeamStats.fromJson(stats['home'] as Map<String, dynamic>)
          : null,
      awayStats: stats != null
          ? TeamStats.fromJson(stats['away'] as Map<String, dynamic>)
          : null,
    );
  }
}
