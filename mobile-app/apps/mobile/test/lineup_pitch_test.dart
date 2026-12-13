// The framework's bundled Material and its localizations are deprecated in favour of
// package:material_ui. The app moves to it in one change, not a file at a time, so this
// test uses what the app uses.
// ignore_for_file: deprecated_member_use

import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/design_system/app_theme.dart';
import 'package:sakhnin_mobile/features/matches/data/match.dart';
import 'package:sakhnin_mobile/features/matches/data/match_detail.dart';
import 'package:sakhnin_mobile/features/matches/data/matches_repository.dart';
import 'package:sakhnin_mobile/features/matches/data/standing.dart';
import 'package:sakhnin_mobile/features/matches/presentation/lineup_pitch.dart';
import 'package:sakhnin_mobile/features/matches/presentation/match_detail_screen.dart';
import 'package:sakhnin_mobile/features/matches/presentation/matches_screen.dart';
import 'package:sakhnin_mobile/l10n/app_localizations.dart';

/// The starting eleven on a pitch, where the live data feed says each player stands.
///
/// The two lineups are the ones the feed sent for Sakhnin 1–0 Maccabi Haifa on 28 November
/// 2026: a 4-4-2 and a 4-2-3-1, each starter placed "row:column" — the goalkeeper's line
/// first, columns from the team's left.

LineupEntry _starter(
  int number,
  String name,
  String position,
  String grid, {
  bool captain = false,
}) => LineupEntry(
  playerName: name,
  squadNumber: number,
  isStarting: true,
  isCaptain: captain,
  position: position,
  grid: LineupGrid.parse(grid),
);

LineupEntry _sub(int number, String name, String position) => LineupEntry(
  playerName: name,
  squadNumber: number,
  isStarting: false,
  isCaptain: false,
  position: position,
);

final _sakhnin = [
  _starter(1, 'R. Bălbărău', 'goalkeeper', '1:1'),
  _starter(13, 'L. Owusu', 'defender', '2:4'),
  _starter(5, 'I. Abu Abaid', 'defender', '2:3', captain: true),
  _starter(4, 'O. Dahan', 'defender', '2:2'),
  _starter(92, 'Saná Gomes', 'defender', '2:1'),
  _starter(10, 'M. Anim Cudjoe', 'midfielder', '3:4'),
  _starter(8, 'M. Vorobjovas', 'midfielder', '3:3'),
  _starter(6, 'A. Taha', 'midfielder', '3:2'),
  _starter(2, 'M. Gantus', 'midfielder', '3:1'),
  _starter(29, 'A. Salman', 'forward', '4:2'),
  _starter(9, 'D. Paraschiv', 'forward', '4:1'),
  _sub(23, 'K. Bench', 'midfielder'),
];

final _haifa = [
  _starter(1, 'Y. Omer', 'goalkeeper', '1:1'),
  _starter(2, 'E. Dasa', 'defender', '2:4'),
  _starter(21, 'N. Lonwijk', 'defender', '2:3'),
  _starter(35, 'N. Sztejfman', 'defender', '2:2'),
  _starter(16, 'K. Saief', 'defender', '2:1'),
  _starter(4, 'A. Muhammad', 'midfielder', '3:2'),
  _starter(8, 'Y. Levi', 'midfielder', '3:1'),
  _starter(30, 'Pedro Brazão', 'midfielder', '4:3'),
  _starter(19, 'E. Azoulay', 'midfielder', '4:2'),
  _starter(10, 'Bruninho', 'midfielder', '4:1'),
  _starter(9, 'A. Novaković', 'forward', '5:1'),
];

/// One player with what they did in the match.
LineupEntry _played(
  LineupEntry e, {
  int? off,
  int? on,
  int goals = 0,
  int yellows = 0,
  bool red = false,
}) => LineupEntry(
  playerName: e.playerName,
  squadNumber: e.squadNumber,
  isStarting: e.isStarting,
  isCaptain: e.isCaptain,
  position: e.position,
  grid: e.grid,
  subOffMinute: off,
  subOnMinute: on,
  goals: goals,
  yellowCards: yellows,
  redCard: red,
);

/// The 28 November match as it went: Salman's goal, Bruninho off after 17 minutes for
/// Cedric, Lonwijk booked.
final _sakhninPlayed = [
  for (final e in _sakhnin)
    switch (e.playerName) {
      'A. Salman' => _played(e, goals: 1, off: 88),
      'K. Bench' => _played(e, on: 88),
      _ => e,
    },
];

final _haifaPlayed = [
  for (final e in _haifa)
    switch (e.playerName) {
      'Bruninho' => _played(e, off: 17),
      'N. Lonwijk' => _played(e, yellows: 1),
      _ => e,
    },
];

/// The same players with their places taken away, as an operator might enter them.
List<LineupEntry> _unplaced(List<LineupEntry> lineup) => [
  for (final e in lineup)
    LineupEntry(
      playerName: e.playerName,
      squadNumber: e.squadNumber,
      isStarting: e.isStarting,
      isCaptain: e.isCaptain,
      position: e.position,
    ),
];

List<String> _names(List<LineupEntry> line) => [
  for (final e in line) e.playerName,
];

Widget _localized(Widget child, {Locale locale = const Locale('en')}) =>
    MaterialApp(
      locale: locale,
      theme: AppTheme.light(locale),
      supportedLocales: AppLocalizations.supportedLocales,
      localizationsDelegates: const [
        AppLocalizations.delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      home: Scaffold(body: child),
    );

Future<void> _pumpPitch(
  WidgetTester tester,
  LineupShape shape, {
  Locale locale = const Locale('en'),
  double width = 400,
  double textScale = 1,
}) async {
  tester.view
    ..physicalSize = Size(width, 900)
    ..devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    _localized(
      Builder(
        builder: (context) => MediaQuery(
          data: MediaQuery.of(
            context,
          ).copyWith(textScaler: TextScaler.linear(textScale)),
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(16),
            child: LineupPitch(shape: shape, club: true),
          ),
        ),
      ),
      locale: locale,
    ),
  );
  await tester.pump();
}

void main() {
  group('LineupShape', () {
    test(
      'stands each starter where the feed placed them, from the team\'s left',
      () {
        final shape = LineupShape.of(_sakhnin, formation: '4-4-2')!;
        expect(shape.placed, isTrue);
        expect([for (final line in shape.lines) line.length], [1, 4, 4, 2]);
        expect(_names(shape.lines[1]), [
          'Saná Gomes',
          'O. Dahan',
          'I. Abu Abaid',
          'L. Owusu',
        ]);
        expect(_names(shape.lines[3]), ['D. Paraschiv', 'A. Salman']);
        expect(shape.formation, '4-4-2');
        // The bench is not on the pitch.
        expect(shape.lines.expand((l) => l).length, 11);
      },
    );

    test('draws a 4-2-3-1 as four outfield lines, not three', () {
      final shape = LineupShape.of(_haifa, formation: '4-2-3-1')!;
      expect([for (final line in shape.lines) line.length], [1, 4, 2, 3, 1]);
      expect(_names(shape.lines[3]), [
        'Bruninho',
        'E. Azoulay',
        'Pedro Brazão',
      ]);
      expect(shape.formation, '4-2-3-1');
    });

    test('counts the shape from the lines when the feed did not name it', () {
      expect(LineupShape.of(_sakhnin)!.formation, '4-4-2');
      expect(LineupShape.of(_haifa)!.formation, '4-2-3-1');
    });

    test('without places, lines up by position and names what it drew', () {
      final shape = LineupShape.of(_unplaced(_haifa), formation: '4-2-3-1')!;
      expect(shape.placed, isFalse);
      expect([for (final line in shape.lines) line.length], [1, 4, 5, 1]);
      // Not the feed's 4-2-3-1: the label describes the picture above it.
      expect(shape.formation, '4-5-1');
    });

    test('does not trust a feed that put two players on one spot', () {
      final clash = [
        ..._sakhnin.where((e) => e.playerName != 'O. Dahan'),
        _starter(4, 'O. Dahan', 'defender', '2:3'),
      ];
      final shape = LineupShape.of(clash)!;
      expect(shape.placed, isFalse);
      expect([for (final line in shape.lines) line.length], [1, 4, 4, 2]);
    });

    test('has no shape for players it cannot place or position', () {
      final unknown = [
        for (final e in _unplaced(_sakhnin))
          LineupEntry(
            playerName: e.playerName,
            isStarting: e.isStarting,
            isCaptain: false,
          ),
      ];
      expect(LineupShape.of(unknown), isNull);
      expect(LineupShape.of([_sub(7, 'Only sub', 'forward')]), isNull);
      expect(LineupShape.of(const []), isNull);
    });
  });

  group('reading the feed', () {
    test('a place is two small positive numbers', () {
      final grid = LineupGrid.parse('2:4')!;
      expect((grid.row, grid.column), (2, 4));
      expect(LineupGrid.parse(' 10:1 ')?.row, 10);
      expect(LineupGrid.parse('0:1'), isNull);
      expect(LineupGrid.parse('2-4'), isNull);
      expect(LineupGrid.parse('a:b'), isNull);
      expect(LineupGrid.parse(null), isNull);
    });

    test('a lineup answer carries shapes, places, photos and countries', () {
      final detail = MatchDetail.fromJson({
        'id': 'm1',
        'kickoffAt': '2026-11-28T18:00:00.000Z',
        'status': 'finished',
        'homeScore': 1,
        'awayScore': 0,
        'homeTeam': {
          'slug': 'sakhnin',
          'name': 'Bnei Sakhnin',
          'shortName': 'Sakhnin',
          'isClub': true,
        },
        'awayTeam': {
          'slug': 'haifa',
          'name': 'Maccabi Haifa',
          'shortName': 'Haifa',
          'isClub': false,
        },
        'events': <Object>[],
        'stats': null,
        'lineup': {
          'homeFormation': '4-4-2',
          'awayFormation': '442',
          'home': [
            {
              'playerName': 'L. Owusu',
              'squadNumber': 13,
              'isStarting': true,
              'isCaptain': false,
              'position': 'defender',
              'grid': '2:4',
              'photoUrl': '/api/v1/football/players/37224/photo?v=0123456789ab',
              'kitPhoto': true,
              'nationality': 'gh',
            },
          ],
          'away': [
            {
              'playerName': 'E. Dasa',
              'squadNumber': 2,
              'isStarting': true,
              'isCaptain': false,
              'position': 'defender',
              'grid': 'nonsense',
              // A provider address is never loaded, whatever the answer says.
              'photoUrl':
                  'https://media.api-sports.io/football/players/56003.png',
              'nationality': 'Israel',
            },
          ],
        },
      });
      expect(detail.homeFormation, '4-4-2');
      expect(detail.awayFormation, isNull);
      final owusu = detail.homeLineup.single;
      expect((owusu.grid!.row, owusu.grid!.column), (2, 4));
      expect(
        owusu.photoUrl,
        endsWith('/api/v1/football/players/37224/photo?v=0123456789ab'),
      );
      expect(owusu.photoUrl, startsWith('http'));
      expect(owusu.nationality, 'GH');
      expect(owusu.kitPhoto, isTrue);
      final dasa = detail.awayLineup.single;
      expect(dasa.kitPhoto, isFalse);
      expect(dasa.grid, isNull);
      expect(dasa.photoUrl, isNull);
      expect(dasa.nationality, isNull);
    });

    test("each player's match: on and off, goals and cards", () {
      LineupEntry read(Map<String, dynamic> facts) => LineupEntry.fromJson({
        'playerName': 'P',
        'isStarting': true,
        ...facts,
      });

      final salman = read({'goals': 1, 'subOffMinute': 88});
      expect(
        (salman.goals, salman.subOffMinute, salman.subOnMinute),
        (1, 88, null),
      );
      final cedric = read({'subOnMinute': 17, 'yellowCards': 1});
      expect(
        (cedric.subOnMinute, cedric.yellowCards, cedric.redCard),
        (17, 1, false),
      );
      // A second yellow is two yellows and a red.
      final sent = read({'yellowCards': 2, 'redCard': true});
      expect((sent.yellowCards, sent.redCard), (2, true));

      // An answer from before the API sent any of it: a player who did nothing.
      final quiet = read({});
      expect(
        (
          quiet.subOffMinute,
          quiet.subOnMinute,
          quiet.goals,
          quiet.yellowCards,
          quiet.redCard,
        ),
        (null, null, 0, 0, false),
      );

      // Nonsense draws nothing rather than something wrong.
      final odd = read({
        'subOffMinute': -3,
        'subOnMinute': '17',
        'goals': 40,
        'yellowCards': 3,
        'redCard': 'yes',
      });
      expect(
        (
          odd.subOffMinute,
          odd.subOnMinute,
          odd.goals,
          odd.yellowCards,
          odd.redCard,
        ),
        (null, null, 0, 0, false),
      );
    });

    test("a country is a two-letter code or one of the UK's four nations", () {
      String? country(String value) => LineupEntry.fromJson({
        'playerName': 'P',
        'nationality': value,
      }).nationality;
      expect(country(' il '), 'IL');
      expect(country('gb-eng'), 'GB-ENG');
      expect(country('GB-SCT'), 'GB-SCT');
      expect(country('GB-WLS'), 'GB-WLS');
      expect(country('GB-NIR'), 'GB-NIR');
      expect(country('GB-XYZ'), isNull);
      expect(country('England'), isNull);
    });

    test('every country has a flag, the home nations their own', () {
      expect(flagEmoji('IL'), '\u{1F1EE}\u{1F1F1}');
      expect(flagEmoji('GH'), '\u{1F1EC}\u{1F1ED}');
      expect(
        flagEmoji('GB-ENG'),
        '\u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}',
      );
      expect(
        flagEmoji('GB-SCT'),
        '\u{1F3F4}\u{E0067}\u{E0062}\u{E0073}\u{E0063}\u{E0074}\u{E007F}',
      );
      expect(
        flagEmoji('GB-WLS'),
        '\u{1F3F4}\u{E0067}\u{E0062}\u{E0077}\u{E006C}\u{E0073}\u{E007F}',
      );
      // No emoji of its own: the United Kingdom's.
      expect(flagEmoji('GB-NIR'), flagEmoji('GB'));
    });

    test('a name on the pitch drops the initial and keeps the rest', () {
      expect(pitchName('E. Dasa'), 'Dasa');
      expect(pitchName('M. Anim Cudjoe'), 'Anim Cudjoe');
      expect(pitchName('  R. Bălbărău '), 'Bălbărău');
      expect(pitchName('Pedro Brazão'), 'Pedro Brazão');
      expect(pitchName('Bruninho'), 'Bruninho');
      expect(pitchName('א. סלמאן'), 'סלמאן');
    });
  });

  group('LineupPitch', () {
    testWidgets('keeps the left-back on the left and the keeper at the back, '
        'in Arabic too', (tester) async {
      for (final locale in [const Locale('en'), const Locale('ar')]) {
        await _pumpPitch(tester, LineupShape.of(_sakhnin)!, locale: locale);
        final left = tester.getCenter(find.text('Saná Gomes'));
        final right = tester.getCenter(find.text('Owusu'));
        expect(left.dx, lessThan(right.dx), reason: locale.languageCode);
        expect(
          tester.getCenter(find.text('Bălbărău')).dy,
          greaterThan(tester.getCenter(find.text('Salman')).dy),
          reason: '${locale.languageCode}: the team attacks up the screen',
        );
        // Every starter, and the shape in its corner.
        expect(find.text('4-4-2'), findsOneWidget);
        expect(tester.takeException(), isNull);
      }
    });

    testWidgets('a player without a photo wears the number on the disc', (
      tester,
    ) async {
      await _pumpPitch(tester, LineupShape.of(_sakhnin)!);
      expect(find.text('92'), findsOneWidget);
      expect(find.text('Saná Gomes'), findsOneWidget);
      // The armband, in the language's letter.
      expect(find.text('C'), findsOneWidget);
    });

    testWidgets('marks who went off and when, with the minute', (tester) async {
      await _pumpPitch(tester, LineupShape.of(_haifaPlayed)!);
      expect(find.text("17'"), findsOneWidget);
      expect(find.byIcon(Icons.arrow_downward), findsOneWidget);
      // The pill hangs on Bruninho's disc, not on anyone else's.
      final pill = tester.getCenter(find.text("17'"));
      final name = tester.getCenter(find.text('Bruninho'));
      expect((pill.dx - name.dx).abs(), lessThan(40));
      expect(name.dy - pill.dy, inInclusiveRange(0, 40));
    });

    testWidgets("draws a ball beside a scorer's name and a card beside a "
        "booked player's", (tester) async {
      await _pumpPitch(tester, LineupShape.of(_sakhninPlayed)!);
      final ball = find.byIcon(Icons.sports_soccer);
      expect(ball, findsOneWidget);
      // On Salman's name line, after the name.
      expect(
        (tester.getCenter(ball).dy - tester.getCenter(find.text('Salman')).dy)
            .abs(),
        lessThan(4),
      );
      // He went off late on, too.
      expect(find.text("88'"), findsOneWidget);
    });

    testWidgets('a screen reader hears what each player did', (tester) async {
      final handle = tester.ensureSemantics();
      await _pumpPitch(tester, LineupShape.of(_haifaPlayed)!);
      expect(
        find.bySemanticsLabel(
          'No. 10, Bruninho, Midfielder, Substituted in minute 17',
        ),
        findsOneWidget,
      );
      expect(
        find.bySemanticsLabel('No. 21, N. Lonwijk, Defender, Yellow card'),
        findsOneWidget,
      );
      await _pumpPitch(tester, LineupShape.of(_sakhninPlayed)!);
      expect(
        find.bySemanticsLabel(
          'No. 29, A. Salman, Forward, 1 goal, Substituted in minute 88',
        ),
        findsOneWidget,
      );
      handle.dispose();
    });

    testWidgets('fits a 320-point phone in Arabic at double text size', (
      tester,
    ) async {
      // Everything at once on one player: a captain off in extra time with a hat-trick
      // and more, booked and sent off.
      final busiest = [
        for (final e in _sakhnin)
          e.isCaptain
              ? _played(e, off: 105, goals: 4, yellows: 2, red: true)
              : e,
      ];
      // The most a line can hold, with a hat-trick and a booking in it.
      final crowded = [
        _starter(1, 'Keeper', 'goalkeeper', ''),
        for (var i = 0; i < 3; i++) _starter(2 + i, 'Back $i', 'defender', ''),
        for (var i = 0; i < 5; i++)
          _starter(5 + i, 'Midfielder $i', 'midfielder', ''),
        _played(
          _starter(10, 'Abu Rumi Hatrick', 'midfielder', ''),
          goals: 3,
          yellows: 1,
          off: 90,
        ),
        _starter(11, 'Striker', 'forward', ''),
      ];
      expect(
        [for (final line in LineupShape.of(crowded)!.lines) line.length],
        [1, 3, 6, 1],
      );
      for (final lineup in [_sakhnin, _haifa, busiest, _haifaPlayed, crowded]) {
        await _pumpPitch(
          tester,
          LineupShape.of(lineup)!,
          locale: const Locale('ar'),
          width: 320,
          textScale: 2,
        );
        expect(tester.takeException(), isNull);
      }
    });

    testWidgets('a screen reader hears the shape, then each player in order', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await _pumpPitch(tester, LineupShape.of(_sakhnin, formation: '4-4-2')!);
      expect(find.bySemanticsLabel('Formation 4-4-2'), findsOneWidget);
      expect(
        find.bySemanticsLabel('No. 5, I. Abu Abaid, Defender, Captain'),
        findsOneWidget,
      );
      expect(
        find.bySemanticsLabel('No. 1, R. Bălbărău, Goalkeeper'),
        findsOneWidget,
      );
      handle.dispose();
    });
  });

  group('the lineups view', () {
    MatchDetail detail({required bool clubAway, bool played = false}) {
      MatchTeam team(String name, bool club) =>
          MatchTeam(slug: name, name: name, shortName: name, isClub: club);
      return MatchDetail(
        match: MatchView(
          id: 'm1',
          kickoffAt: DateTime.utc(2026, 11, 28, 18),
          status: MatchStatus.finished,
          homeTeam: team(
            clubAway ? 'Maccabi Haifa' : 'Bnei Sakhnin',
            !clubAway,
          ),
          awayTeam: team(clubAway ? 'Bnei Sakhnin' : 'Maccabi Haifa', clubAway),
          homeScore: 1,
          awayScore: 0,
        ),
        events: const [],
        homeLineup: clubAway
            ? (played ? _haifaPlayed : _haifa)
            : (played ? _sakhninPlayed : _sakhnin),
        awayLineup: clubAway
            ? (played ? _sakhninPlayed : _sakhnin)
            : (played ? _haifaPlayed : _haifa),
        homeFormation: clubAway ? '4-2-3-1' : '4-4-2',
        awayFormation: clubAway ? '4-4-2' : '4-2-3-1',
      );
    }

    Future<void> open(WidgetTester tester, MatchDetail detail) async {
      tester.view
        ..physicalSize = const Size(400, 2000)
        ..devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            matchesRepositoryProvider.overrideWithValue(_Matches(detail)),
          ],
          child: _localized(const MatchDetailScreen(matchId: 'm1')),
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(seconds: 1));
      await tester.tap(find.byKey(MatchDetailTab.lineups.segmentKey));
      await tester.pump();
      await tester.pump(const Duration(seconds: 1));
    }

    testWidgets(
      'opens on the club\'s side, away from home too, with its bench',
      (tester) async {
        await open(tester, detail(clubAway: true));
        expect(find.byType(LineupPitch), findsOneWidget);
        expect(find.text('4-4-2'), findsOneWidget);
        expect(find.text('Saná Gomes'), findsOneWidget);
        expect(find.text('K. Bench'), findsOneWidget);

        await tester.tap(
          find.byKey(const ValueKey<String>('match.lineup.home')),
        );
        await tester.pump();
        expect(find.text('4-2-3-1'), findsOneWidget);
        expect(find.text('Saief'), findsOneWidget);
        expect(find.text('Saná Gomes'), findsNothing);
        expect(tester.takeException(), isNull);
      },
    );

    testWidgets('the bench says who came on, and when', (tester) async {
      final handle = tester.ensureSemantics();
      await open(tester, detail(clubAway: false, played: true));
      // Salman off on the pitch, the substitute on in the bench below: the same minute,
      // an arrow each way.
      expect(find.text("88'"), findsNWidgets(2));
      expect(find.byIcon(Icons.arrow_downward), findsOneWidget);
      expect(find.byIcon(Icons.arrow_upward), findsOneWidget);
      expect(
        find.bySemanticsLabel(
          'No. 23, K. Bench, Midfielder, Came on in minute 88',
        ),
        findsOneWidget,
      );
      expect(tester.takeException(), isNull);
      handle.dispose();
    });
  });
}

class _Matches implements MatchesRepository {
  _Matches(this.answer);

  final MatchDetail answer;

  @override
  Future<MatchDetail> detail(
    String id,
    String locale, {
    bool force = false,
  }) async => answer;

  @override
  Future<MatchView?> nextMatch(String locale, {bool force = false}) =>
      throw UnimplementedError();

  @override
  Future<Matchday> matchday(String locale, {bool force = false}) =>
      throw UnimplementedError();

  @override
  Future<StandingsTable> standings(String locale, {bool force = false}) =>
      throw UnimplementedError();
}
