// The framework's bundled Material and its localizations are deprecated in favour of
// package:material_ui. The app moves to it in one change, not a file at a time, so this
// test uses what the app uses.
// ignore_for_file: deprecated_member_use

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/design_system/app_theme.dart';
import 'package:sakhnin_mobile/features/matches/data/match.dart';
import 'package:sakhnin_mobile/features/matches/data/match_detail.dart';
import 'package:sakhnin_mobile/features/matches/data/matches_repository.dart';
import 'package:sakhnin_mobile/features/matches/data/standing.dart';
import 'package:sakhnin_mobile/features/matches/presentation/matches_screen.dart';
import 'package:sakhnin_mobile/features/matches/presentation/standings_screen.dart';
import 'package:sakhnin_mobile/l10n/app_localizations.dart';

import 'support/real_type.dart';

/// The league table on a phone: the full grid where it fits — position, team, played,
/// goals, goal difference and points, the club's first app's columns — and where it does
/// not — a 320-point phone, or large text — the figures move under the team's name instead
/// of breaking digit by digit over two lines, which is what fixed-width columns did at
/// double text size.
class _Matches implements MatchesRepository {
  _Matches({this.competition = 'League'});

  final String competition;

  @override
  Future<StandingsTable> standings(String locale, {bool force = false}) async =>
      StandingsTable.fromJson({
        'competition': competition,
        'competitionSlug': 'israeli-premier-league',
        'season': '2026/27',
        'rows': [
          for (final (i, name) in ['Haifa', 'Sakhnin', 'Netanya'].indexed)
            {
              'position': i + 1,
              'teamSlug': 't$i',
              'teamName': name,
              'teamShortName': name,
              'isClub': name == 'Sakhnin',
              'played': 13,
              'won': 9 - i,
              'drawn': 2,
              'lost': 2 + i,
              'goalsFor': 20,
              'goalsAgainst': 10,
              'goalDifference': 10 - 12 * i,
              'points': 29 - 3 * i,
              'recentForm': ['W', 'D', 'L'],
            },
        ],
      });

  @override
  Future<MatchView?> nextMatch(String locale, {bool force = false}) =>
      throw UnimplementedError();

  @override
  Future<Matchday> matchday(String locale, {bool force = false}) =>
      throw UnimplementedError();

  @override
  Future<MatchDetail> detail(String id, String locale, {bool force = false}) =>
      throw UnimplementedError();
}

Future<void> _pump(
  WidgetTester tester, {
  required double width,
  required double textScale,
  Locale locale = const Locale('en'),
  String competition = 'League',
}) async {
  tester.view.physicalSize = Size(width, 800);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        matchesRepositoryProvider.overrideWithValue(
          _Matches(competition: competition),
        ),
      ],
      child: MaterialApp(
        locale: locale,
        theme: AppTheme.light(locale),
        supportedLocales: AppLocalizations.supportedLocales,
        localizationsDelegates: const [
          AppLocalizations.delegate,
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
        ],
        builder: (context, child) => MediaQuery(
          data: MediaQuery.of(
            context,
          ).copyWith(textScaler: TextScaler.linear(textScale)),
          child: child!,
        ),
        home: const StandingsScreen(),
      ),
    ),
  );
  await tester.pump();
  await tester.pump(const Duration(seconds: 1));
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  // The app's own typefaces: where the league's name breaks depends on how wide its words
  // really are.
  setUpAll(loadBundledFonts);

  testWidgets(
    "the table opens under the league's badge, as the website's does",
    (tester) async {
      await _pump(tester, width: 320, textScale: 2, locale: const Locale('ar'));
      expect(
        find.byKey(const ValueKey('competition-badge-israeli-premier-league')),
        findsOneWidget,
      );
      expect(find.byIcon(Icons.emoji_events_outlined), findsNothing);
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets('a phone at the default text size gets the full grid', (
    tester,
  ) async {
    await _pump(tester, width: 400, textScale: 1);

    for (final head in ['P', 'Goals', '+/-', 'Pts']) {
      expect(find.text(head), findsOneWidget, reason: 'the "$head" column');
    }
    // Goals for and against, laid out left to right like the goal difference.
    expect(find.text('20–10'), findsNWidgets(3));
    expect(
      tester.widget<Text>(find.text('20–10').first).textDirection,
      TextDirection.ltr,
    );
    // The club's form guide keeps its result letters; they no longer head columns.
    for (final result in ['W', 'D', 'L']) {
      expect(find.text(result), findsOneWidget, reason: 'the "$result" card');
    }
    // The club's row is the marked one; the others sit plain on the table's card.
    expect(
      find.ancestor(
        of: find.text('Sakhnin'),
        matching: find.byKey(clubStandingKey),
      ),
      findsOneWidget,
    );
    expect(
      find.ancestor(
        of: find.text('Haifa'),
        matching: find.byKey(clubStandingKey),
      ),
      findsNothing,
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('large text on a narrow phone moves the figures under the name', (
    tester,
  ) async {
    await _pump(tester, width: 320, textScale: 2);

    // Position and points keep their columns; the rest move into each row.
    expect(find.text('Pts'), findsOneWidget);
    expect(find.text('P'), findsNothing);
    expect(find.text('+/-'), findsNothing);
    expect(find.text('P 13'), findsNWidgets(3));
    // The goals under their head, still laid out left to right.
    expect(find.text('Goals'), findsNWidgets(3));
    expect(
      tester.widget<Text>(find.text('20–10').first).textDirection,
      TextDirection.ltr,
    );
    // The goal difference keeps its sign in front, as in its column.
    final negative = tester.widget<Text>(find.text('+/- -14'));
    expect(negative.textDirection, TextDirection.ltr);
    expect(find.text('+/- +10'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('every row still says all of its figures to a screen reader', (
    tester,
  ) async {
    final handle = tester.ensureSemantics();
    await _pump(tester, width: 320, textScale: 2);
    // The first row: at double text the later ones are below the fold, and a lazy list
    // has not built them.
    //
    // Each row is a node of its own, so a screen reader stops on it. Rows used to merge
    // into one node, and the whole table was read as a single label.
    expect(
      find.bySemanticsLabel(
        '1. Haifa. 29 points. Played 13, won 9, drawn 2, lost 2, '
        'goal difference +10.',
      ),
      findsOneWidget,
    );
    handle.dispose();
  });

  group("the league's name over the table on a 320-point phone", () {
    const names = {
      'ar': 'الدوري الإسرائيلي الممتاز',
      'he': 'ליגת העל',
      'en': 'Israeli Premier League',
    };
    const badge = ValueKey('competition-badge-israeli-premier-league');

    for (final MapEntry(key: language, value: name) in names.entries) {
      for (final scale in [1.0, 2.0, 3.1]) {
        testWidgets('in $language at ${scale}x text no word breaks', (
          tester,
        ) async {
          await _pump(
            tester,
            width: 320,
            textScale: scale,
            locale: Locale(language),
            competition: name,
          );
          expect(tester.takeException(), isNull);

          final mark = tester.getRect(find.byKey(badge));
          final title = find.text(name);
          final words = tester.getRect(title);
          final paragraph = tester.renderObject<RenderParagraph>(title);
          expectNoWordBroken(tester, title);
          expectNoWordBroken(tester, find.text('2026/27'));

          // The whole header still fits on the first screen, the table's top under it.
          final header = find.ancestor(
            of: title,
            matching: find.byWidgetPredicate(
              (widget) =>
                  widget is Semantics && widget.properties.header == true,
            ),
          );
          expect(tester.getRect(header.first).bottom, lessThan(800));

          if (scale == 1) {
            // Beside the badge, on its line, as on the website.
            expect(words.center.dy, inInclusiveRange(mark.top, mark.bottom));
            if (language == 'en') {
              expect(words.left, greaterThanOrEqualTo(mark.right));
            } else {
              expect(words.right, lessThanOrEqualTo(mark.left));
            }
          } else if (language != 'he') {
            // Too long a word to sit beside the badge: the badge takes a line of its own
            // and the name has the header's full width under it.
            expect(words.top, greaterThanOrEqualTo(mark.bottom));
            expect(
              paragraph.constraints.maxWidth,
              tester.getSize(header.first).width,
            );
          }

          // Set smaller than the supporter asked only where a word would not fit a line
          // at their size, and then only so much smaller as keeps it whole: the word
          // fills the line.
          final asked = MediaQuery.textScalerOf(tester.element(title));
          if (paragraph.textScaler.scale(10) < asked.scale(10)) {
            expect(scale, 3.1, reason: 'only at the largest size');
            expect(
              widestDrawnWord(tester, title),
              greaterThan(paragraph.constraints.maxWidth - 2),
            );
          }
        });
      }
    }
  });
}
