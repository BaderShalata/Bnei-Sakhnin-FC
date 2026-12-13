import '../../../core/api/media_url.dart';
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
    this.grid,
    this.photoUrl,
    this.kitPhoto = false,
    this.nationality,
    this.subOffMinute,
    this.subOnMinute,
    this.goals = 0,
    this.yellowCards = 0,
    this.redCard = false,
  });

  final String playerName;
  final int? squadNumber;
  final bool isStarting;
  final bool isCaptain;

  /// The squad's position name: goalkeeper, defender, midfielder or forward.
  final String? position;

  /// Where a starter stands, as the live data feed places them: the line counted from the
  /// goalkeeper's (1) towards the opponents' goal, and the place in it counted from the
  /// team's left. Null on the bench, and for a lineup that came without places.
  final LineupGrid? grid;

  /// The player's photo, as an address this build can load; null when there is none.
  final String? photoUrl;

  /// The photo is the club's studio shot in the club's kit: half-body on a transparent
  /// ground rather than a tight head-and-shoulders, so it is drawn zoomed on head and chest.
  final bool kitPhoto;

  /// The country the player plays for: ISO 3166-1 alpha-2 ("IL"), or one of the United
  /// Kingdom's four nations, which play as countries of their own ("GB-ENG", "GB-SCT",
  /// "GB-WLS", "GB-NIR"). Null when it is not known.
  final String? nationality;

  /// The minute a starter was replaced; null for one who played on.
  final int? subOffMinute;

  /// The minute a substitute came on; null for one who stayed on the bench.
  final int? subOnMinute;

  /// Goals the player scored in the match. Own goals are not counted.
  final int goals;

  /// Yellow cards shown to the player: none, one, or two (a second yellow is also a red).
  final int yellowCards;

  /// Sent off, with a straight red or a second yellow.
  final bool redCard;

  static LineupEntry fromJson(Map<String, dynamic> j) => LineupEntry(
    playerName: j['playerName'] as String,
    squadNumber: j['squadNumber'] as int?,
    isStarting: j['isStarting'] as bool? ?? true,
    isCaptain: j['isCaptain'] as bool? ?? false,
    position: j['position'] as String?,
    grid: LineupGrid.parse(j['grid'] as String?),
    photoUrl: resolveApiMediaUrl(j['photoUrl'] as String?),
    kitPhoto: j['kitPhoto'] == true,
    nationality: _countryCode(j['nationality'] as String?),
    subOffMinute: _minute(j['subOffMinute']),
    subOnMinute: _minute(j['subOnMinute']),
    goals: _count(j['goals'], most: 9),
    yellowCards: _count(j['yellowCards'], most: 2),
    redCard: j['redCard'] == true,
  );

  static final _country = RegExp(r'^(?:[A-Z]{2}|GB-(?:ENG|SCT|WLS|NIR))$');

  static String? _countryCode(String? value) {
    final code = value?.trim().toUpperCase();
    return code != null && _country.hasMatch(code) ? code : null;
  }

  /// A minute of the match, extra time included. Anything else draws no badge rather than
  /// a wrong one.
  static int? _minute(Object? value) =>
      value is int && value >= 1 && value <= 130 ? value : null;

  /// A small count. A figure no match could produce reads as none, not as a row of marks.
  static int _count(Object? value, {required int most}) =>
      value is int && value > 0 && value <= most ? value : 0;
}

/// A starter's place on the pitch: "row:column" in the live data feed's terms.
class LineupGrid {
  const LineupGrid(this.row, this.column);

  /// 1 is the goalkeeper's line; each line after it is one further up the pitch.
  final int row;

  /// 1 is the team's left as it attacks; the last is its right.
  final int column;

  /// Null for anything that is not two small positive whole numbers: a malformed place
  /// puts the player in the position-based layout, never in a wrong spot.
  static LineupGrid? parse(String? value) {
    final match = RegExp(
      r'^\s*(\d{1,2}):(\d{1,2})\s*$',
    ).firstMatch(value ?? '');
    if (match == null) return null;
    final row = int.parse(match.group(1)!);
    final column = int.parse(match.group(2)!);
    return row < 1 || column < 1 ? null : LineupGrid(row, column);
  }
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
    this.homeFormation,
    this.awayFormation,
    this.homeStats,
    this.awayStats,
  });

  final MatchView match;
  final List<MatchEvent> events;
  final List<LineupEntry> homeLineup;
  final List<LineupEntry> awayLineup;

  /// "4-2-3-1", as the live data feed names each side's shape; null when it did not.
  final String? homeFormation;
  final String? awayFormation;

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
      homeFormation: _formation(lineup['homeFormation']),
      awayFormation: _formation(lineup['awayFormation']),
      homeStats: stats != null
          ? TeamStats.fromJson(stats['home'] as Map<String, dynamic>)
          : null,
      awayStats: stats != null
          ? TeamStats.fromJson(stats['away'] as Map<String, dynamic>)
          : null,
    );
  }

  /// Two to five lines of outfield players, written "4-2-3-1"; anything else is no shape.
  static String? _formation(Object? value) {
    if (value is! String) return null;
    final trimmed = value.trim();
    return RegExp(r'^\d(-\d){1,4}$').hasMatch(trimmed) ? trimmed : null;
  }
}
