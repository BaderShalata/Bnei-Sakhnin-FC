import 'dart:async';

// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart' show RenderParagraph, SemanticsAction;
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/design_system/app_theme.dart';
import 'package:sakhnin_mobile/design_system/floodlight.dart';
import 'package:sakhnin_mobile/features/engagement/data/poll.dart';
import 'package:sakhnin_mobile/features/engagement/data/polls_repository.dart';
import 'package:sakhnin_mobile/features/matches/data/match.dart';
import 'package:sakhnin_mobile/features/matches/data/match_detail.dart';
import 'package:sakhnin_mobile/features/matches/data/matches_repository.dart';
import 'package:sakhnin_mobile/features/matches/data/standing.dart';
import 'package:sakhnin_mobile/features/matches/presentation/countdown.dart';
import 'package:sakhnin_mobile/features/matches/presentation/match_detail_screen.dart';
import 'package:sakhnin_mobile/features/matches/presentation/matches_screen.dart';
import 'package:sakhnin_mobile/features/matches/presentation/next_match.dart';
import 'package:sakhnin_mobile/features/news/data/article.dart';
import 'package:sakhnin_mobile/features/news/data/news_repository.dart';
import 'package:sakhnin_mobile/features/news/presentation/article_hero.dart';
import 'package:sakhnin_mobile/features/news/presentation/news_feed_screen.dart';
import 'package:sakhnin_mobile/l10n/app_localizations.dart';

import 'support/real_type.dart';

/// The next match where supporters meet it: the countdown card at the top of Fixtures and
/// at the top of Home, the news feed, which is the screen the app opens on.
///
/// Until this redesign no test put a next match on screen — every fake answered "no next
/// match" — and the board's teams row could not lay itself out at all (an overflow box in a
/// row, given unbounded width). Nobody saw it, because the API's empty "between seasons"
/// answer kept the board off screen everywhere. These put it on screen.
MatchTeam _team(String name, {bool club = false}) =>
    MatchTeam(slug: name, name: name, shortName: name, isClub: club);

MatchView _next({
  MatchStatus status = MatchStatus.scheduled,
  int? homeScore,
  int? awayScore,
  int? minute,
}) => MatchView(
  id: 'next',
  kickoffAt: DateTime.now().add(const Duration(days: 3, hours: 4)),
  status: status,
  homeTeam: _team('HOME', club: true),
  awayTeam: _team('AWAY'),
  homeScore: homeScore,
  awayScore: awayScore,
  minute: minute,
  venueName: 'Doha Stadium',
  round: 'Round 14',
  competition: 'League',
);

class _FakeMatches implements MatchesRepository {
  _FakeMatches({
    this.next,
    this.nextError,
    this.upcoming = const [],
    this.played = const [],
  });

  MatchView? next;
  Object? nextError;
  final List<MatchView> upcoming;
  final List<MatchView> played;

  @override
  Future<MatchView?> nextMatch(String locale, {bool force = false}) async {
    if (nextError != null) throw nextError!;
    return next;
  }

  @override
  Future<Matchday> matchday(
    String locale, {
    bool force = false,
  }) async => Matchday(
    next: await nextMatch(locale),
    fixtures: upcoming,
    results: played,
    // Never stale within a test: the screen's refresh timer is not what these test.
    validUntil: DateTime(2100),
  );

  @override
  Future<StandingsTable> standings(String locale, {bool force = false}) =>
      throw UnimplementedError();

  @override
  Future<MatchDetail> detail(String id, String locale, {bool force = false}) =>
      throw UnimplementedError();
}

class _FakePolls implements PollsRepository {
  @override
  Future<List<Poll>> list(String locale) async => [];

  @override
  noSuchMethod(Invocation invocation) => throw UnimplementedError();
}

class _FakeNews implements NewsRepository {
  @override
  Future<ArticlePage> fetch({
    required String locale,
    String? cursor,
    int limit = 20,
  }) async => ArticlePage(
    items: [
      for (var i = 0; i < 3; i++)
        ArticleSummary(
          id: 'a$i',
          slug: 'story-$i',
          title: 'Story $i',
          summary: i == 0 ? 'The lead story' : null,
          locale: locale,
          isFallbackLocale: false,
          publishedAt: DateTime.now(),
        ),
    ],
  );

  @override
  noSuchMethod(Invocation invocation) => throw UnimplementedError();
}

/// A feed whose first page is still on its way, so the skeleton stays up.
class _PendingNews implements NewsRepository {
  @override
  Future<ArticlePage> fetch({
    required String locale,
    String? cursor,
    int limit = 20,
  }) => Completer<ArticlePage>().future;

  @override
  noSuchMethod(Invocation invocation) => throw UnimplementedError();
}

Widget _app(
  Widget home, {
  required _FakeMatches matches,
  Locale locale = const Locale('en'),
  NewsRepository? news,
  double textScale = 1,
}) => ProviderScope(
  overrides: [
    matchesRepositoryProvider.overrideWithValue(matches),
    pollsRepositoryProvider.overrideWithValue(_FakePolls()),
    newsRepositoryProvider.overrideWithValue(news ?? _FakeNews()),
  ],
  child: MaterialApp(
    locale: locale,
    builder: (context, child) => MediaQuery(
      data: MediaQuery.of(
        context,
      ).copyWith(textScaler: TextScaler.linear(textScale)),
      child: child!,
    ),
    // The generated list rather than main.dart's, so this file does not compile the
    // whole app to test two screens.
    supportedLocales: AppLocalizations.supportedLocales,
    localizationsDelegates: const [
      AppLocalizations.delegate,
      // ignore: deprecated_member_use
      GlobalMaterialLocalizations.delegate,
      GlobalWidgetsLocalizations.delegate,
      // ignore: deprecated_member_use
      GlobalCupertinoLocalizations.delegate,
    ],
    theme: AppTheme.light(locale),
    home: Scaffold(body: home),
  ),
);

/// A 320-point phone, the narrowest the app supports.
void _smallPhone(WidgetTester tester) {
  tester.view
    ..physicalSize = const Size(320 * 3, 640 * 3)
    ..devicePixelRatio = 3;
  addTearDown(tester.view.reset);
}

/// Load, then let the entrances run out. Never pumpAndSettle: the countdown's figures and
/// the tifo loaders keep the frame clock busy by design.
Future<void> _settle(WidgetTester tester) async {
  await tester.pump();
  await tester.pump(const Duration(seconds: 1));
  await tester.pump(const Duration(seconds: 1));
}

void main() {
  group('Matches tab', () {
    testWidgets('a failure that is not an API error shows the error state, not a '
        'skeleton forever', (tester) async {
      // The shape of the original bug: something other than an ApiException escaping the
      // load. It used to leave the tab on its skeleton with no way out.
      final matches = _FakeMatches(
        nextError: const FormatException('unexpected body'),
      );
      await tester.pumpWidget(_app(const MatchesScreen(), matches: matches));
      await _settle(tester);

      expect(find.text('Try again'), findsOneWidget);
      expect(find.byType(NextMatchScoreboard), findsNothing);

      // And the retry works once the answer does.
      matches
        ..nextError = null
        ..next = _next();
      await tester.tap(find.text('Try again'));
      await _settle(tester);
      expect(find.byType(NextMatchScoreboard), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('between seasons the tab says so instead of showing a board', (
      tester,
    ) async {
      await tester.pumpWidget(
        _app(const MatchesScreen(), matches: _FakeMatches()),
      );
      await _settle(tester);
      expect(find.byType(NextMatchScoreboard), findsNothing);
      expect(find.text('No matches scheduled'), findsOneWidget);
    });

    testWidgets('the countdown card counts down to the next match', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await tester.pumpWidget(
        _app(const MatchesScreen(), matches: _FakeMatches(next: _next())),
      );
      await _settle(tester);

      expect(find.byType(NextMatchScoreboard), findsOneWidget);
      expect(find.byType(Countdown), findsOneWidget);
      expect(find.text('Next match'), findsOneWidget);
      expect(find.text('HOME'), findsOneWidget);
      expect(find.text('VS'), findsOneWidget);
      expect(find.text('AWAY'), findsOneWidget);
      expect(find.text('League · Round 14 · Doha Stadium'), findsOneWidget);
      expect(find.text('Buy tickets'), findsOneWidget);
      expect(find.text('Match details'), findsOneWidget);
      // One stop for a screen reader, in the order the card is read: what it is, how long
      // to go, who, when, and where — one part per line.
      expect(
        find.bySemanticsLabel(
          RegExp(
            r'^Next match\nKick-off in 3 days, 4 hours\nHOME vs AWAY\n'
            r'[^\n]+ · \d\d:\d\d\nLeague · Round 14 · Doha Stadium$',
          ),
        ),
        findsOneWidget,
      );
      expect(tester.takeException(), isNull);
      handle.dispose();
    });

    testWidgets('each fixture row is one stop a screen reader can open', (
      tester,
    ) async {
      // The rows replace their words with a spoken summary; that exclusion used to take
      // the ink's tap action with it.
      final handle = tester.ensureSemantics();
      MatchView fixture(String id, String away, int days) => MatchView(
        id: id,
        kickoffAt: DateTime(2026, 12, 9, 20).add(Duration(days: days)),
        status: MatchStatus.scheduled,
        homeTeam: _team('HOME', club: true),
        awayTeam: _team(away),
      );
      await tester.pumpWidget(
        _app(
          const MatchesScreen(),
          matches: _FakeMatches(
            upcoming: [fixture('f1', 'FIRST', 0), fixture('f2', 'SECOND', 7)],
          ),
        ),
      );
      await _settle(tester);

      final first = tester.getSemantics(find.text('FIRST'));
      final second = tester.getSemantics(find.text('SECOND'));
      expect(first.id, isNot(second.id));
      expect(first.label, startsWith('HOME vs FIRST'));
      expect(first.getSemanticsData().hasAction(SemanticsAction.tap), isTrue);
      handle.dispose();
    });

    testWidgets('the results view lists finished matches newest first, each with '
        "the club's outcome", (tester) async {
      MatchView result(
        String id,
        String away,
        int day,
        int home,
        int against,
      ) => MatchView(
        id: id,
        kickoffAt: DateTime(2026, 11, day, 20),
        status: MatchStatus.finished,
        homeTeam: _team('HOME', club: true),
        awayTeam: _team(away),
        homeScore: home,
        awayScore: against,
        round: 'Round 9',
        competition: 'League',
      );
      await tester.pumpWidget(
        _app(
          const MatchesScreen(),
          matches: _FakeMatches(
            // Oldest first on the wire: the view puts the latest at the top itself.
            played: [
              result('r1', 'OLDER', 1, 0, 2),
              result('r2', 'NEWER', 21, 3, 1),
            ],
          ),
        ),
      );
      await _settle(tester);
      // Not on the fixtures view.
      expect(find.text('NEWER'), findsNothing);

      await tester.tap(find.byKey(MatchesView.results.segmentKey));
      await _settle(tester);
      expect(
        tester.getTopLeft(find.text('NEWER')).dy,
        lessThan(tester.getTopLeft(find.text('OLDER')).dy),
      );
      expect(find.text('Won'), findsOneWidget);
      expect(find.text('Lost'), findsOneWidget);
      // The feed's "Round 9", in the app's words (which in English are the same).
      expect(find.text('Round 9'), findsNWidgets(2));
      expect(tester.takeException(), isNull);
    });

    testWidgets(
      "a card boxes its competition's badge, as the website does, and a trophy for "
      'a competition the website has none for',
      (tester) async {
        tester.view
          ..physicalSize = const Size(400, 2400)
          ..devicePixelRatio = 1;
        addTearDown(tester.view.reset);
        MatchView result(String id, String slug, int day) => MatchView(
          id: id,
          kickoffAt: DateTime(2026, 11, day, 20),
          status: MatchStatus.finished,
          homeTeam: _team('HOME', club: true),
          awayTeam: _team('AWAY $id'),
          homeScore: 1,
          awayScore: 0,
          round: 'Round 9',
          competition: slug,
          competitionSlug: slug,
        );
        await tester.pumpWidget(
          _app(
            const MatchesScreen(),
            matches: _FakeMatches(
              played: [
                result('r1', 'israeli-premier-league', 1),
                result('r2', 'state-cup', 8),
                result('r3', 'toto-cup', 15),
              ],
            ),
          ),
        );
        await _settle(tester);
        await tester.tap(find.byKey(MatchesView.results.segmentKey));
        await _settle(tester);

        for (final slug in ['israeli-premier-league', 'state-cup']) {
          expect(
            find.byKey(ValueKey('competition-badge-$slug')),
            findsOneWidget,
            reason: slug,
          );
        }
        expect(find.byIcon(Icons.emoji_events_outlined), findsOneWidget);
        expect(tester.takeException(), isNull);
      },
    );

    // Every state a card's top line can show, under the longest name the app gives the
    // league, a badge of each shape, and a competition with none.
    List<MatchView> everyState() {
      const league = 'israeli-premier-league';
      const name = 'الدوري الإسرائيلي الممتاز';
      MatchView card(
        String id,
        MatchStatus status, {
        int? home,
        int? away,
        int? minute,
        bool club = true,
        String slug = league,
      }) => MatchView(
        id: id,
        kickoffAt: DateTime(2026, 11, 2, 20),
        status: status,
        homeTeam: _team('HOME', club: club),
        awayTeam: _team('AWAY'),
        homeScore: home,
        awayScore: away,
        minute: minute,
        round: 'Round 9',
        competition: name,
        competitionSlug: slug,
      );
      return [
        card('won', MatchStatus.finished, home: 2, away: 1),
        card('drawn', MatchStatus.finished, home: 2, away: 2),
        card('lost', MatchStatus.finished, home: 0, away: 1),
        // Not the club's match: no result of its own, so the line says full time.
        card('neutral', MatchStatus.finished, home: 1, away: 1, club: false),
        card('live', MatchStatus.live, home: 1, away: 0, minute: 90),
        card('half', MatchStatus.halfTime, home: 0, away: 0),
        card('postponed', MatchStatus.postponed),
        card('cancelled', MatchStatus.cancelled),
        card('scheduled', MatchStatus.scheduled),
        card('cup', MatchStatus.finished, home: 3, away: 0, slug: 'state-cup'),
        card('toto', MatchStatus.finished, home: 1, away: 2, slug: 'toto-cup'),
      ];
    }

    testWidgets(
      "a card's top line holds on a 320-point phone at any text size, in any "
      "language, whatever the match's state",
      (tester) async {
        // Tall enough that the list builds every card.
        tester.view
          ..physicalSize = const Size(320 * 3, 9000 * 3)
          ..devicePixelRatio = 3;
        addTearDown(tester.view.reset);
        final matches = everyState();
        for (final locale in const [Locale('ar'), Locale('he'), Locale('en')]) {
          for (final scale in const [1.0, 1.3, 1.5, 2.0, 3.1]) {
            await tester.pumpWidget(
              _app(
                const MatchesScreen(),
                locale: locale,
                textScale: scale,
                matches: _FakeMatches(played: matches),
              ),
            );
            await _settle(tester);
            await tester.tap(find.byKey(MatchesView.results.segmentKey));
            await _settle(tester);
            final reason = '$locale at ${scale}x';
            expect(tester.takeException(), isNull, reason: reason);
            expect(
              find.byKey(
                const ValueKey('competition-badge-israeli-premier-league'),
              ),
              findsNWidgets(9),
              reason: reason,
            );
            expect(
              find.byKey(const ValueKey('competition-badge-state-cup')),
              findsOneWidget,
              reason: reason,
            );
          }
        }
      },
    );

    testWidgets(
      'at double text size on a 320-point phone the badge takes a line of its own, '
      "with the result at its end, and the name runs the card's width under them",
      (tester) async {
        _smallPhone(tester);
        await tester.pumpWidget(
          _app(
            const MatchesScreen(),
            locale: const Locale('ar'),
            textScale: 2,
            matches: _FakeMatches(played: [everyState()[1]]),
          ),
        );
        await _settle(tester);
        await tester.tap(find.byKey(MatchesView.results.segmentKey));
        await _settle(tester);
        expect(tester.takeException(), isNull);

        final badge = tester.getRect(
          find.byKey(
            const ValueKey('competition-badge-israeli-premier-league'),
          ),
        );
        final name = tester.getRect(find.text('الدوري الإسرائيلي الممتاز'));
        final result = tester.getRect(find.text('تعادل'));
        expect(name.top, greaterThanOrEqualTo(badge.bottom));
        expect(result.bottom, lessThanOrEqualTo(name.top));
        // The name has the width the badge would have taken beside it.
        expect(name.width, greaterThan(320 - badge.width));
      },
    );

    testWidgets(
      "at the default text size the result sits at the far end of the badge's line, "
      'as on the website',
      (tester) async {
        tester.view
          ..physicalSize = const Size(402 * 3, 874 * 3)
          ..devicePixelRatio = 3;
        addTearDown(tester.view.reset);
        // The league's Hebrew name, short enough beside the badge in the test's font,
        // whose every letter is a full square.
        final drawn = MatchView(
          id: 'drawn',
          kickoffAt: DateTime(2026, 11, 2, 20),
          status: MatchStatus.finished,
          homeTeam: _team('HOME', club: true),
          awayTeam: _team('AWAY'),
          homeScore: 2,
          awayScore: 2,
          round: 'Round 9',
          competition: 'ליגת העל',
          competitionSlug: 'israeli-premier-league',
        );
        await tester.pumpWidget(
          _app(
            const MatchesScreen(),
            locale: const Locale('he'),
            matches: _FakeMatches(played: [drawn]),
          ),
        );
        await _settle(tester);
        await tester.tap(find.byKey(MatchesView.results.segmentKey));
        await _settle(tester);
        expect(tester.takeException(), isNull);

        final badge = tester.getRect(
          find.byKey(
            const ValueKey('competition-badge-israeli-premier-league'),
          ),
        );
        final name = tester.getRect(find.text('ליגת העל'));
        final result = tester.getRect(find.text('תיקו'));
        // Right to left: the badge at the start, the name after it, the result at the end.
        expect(name.right, lessThan(badge.left));
        expect(result.right, lessThan(name.left));
        expect(result.center.dy, inInclusiveRange(badge.top, badge.bottom));
        expect(name.center.dy, inInclusiveRange(badge.top, badge.bottom));
      },
    );

    testWidgets('each view keeps its own place in its list', (tester) async {
      // Two long lists side by side in one stack. Scrolling one must not scroll, or set
      // the starting place of, the other.
      MatchView match(String id, int day, {required bool played}) => MatchView(
        id: id,
        kickoffAt: played
            ? DateTime(2026, 10, 30).subtract(Duration(days: day * 7))
            : DateTime(2027, 1, 1).add(Duration(days: day * 7)),
        status: played ? MatchStatus.finished : MatchStatus.scheduled,
        homeTeam: _team('HOME', club: true),
        awayTeam: _team(played ? 'PLAYED$day' : 'COMING$day'),
        homeScore: played ? 1 : null,
        awayScore: played ? 0 : null,
      );
      await tester.pumpWidget(
        _app(
          const MatchesScreen(),
          matches: _FakeMatches(
            upcoming: [
              for (var i = 0; i < 12; i++) match('f$i', i, played: false),
            ],
            played: [
              for (var i = 0; i < 12; i++) match('r$i', i, played: true),
            ],
          ),
        ),
      );
      await _settle(tester);
      await tester.drag(find.text('COMING0'), const Offset(0, -2400));
      await _settle(tester);
      expect(find.text('COMING0'), findsNothing);

      await tester.tap(find.byKey(MatchesView.results.segmentKey));
      await _settle(tester);
      // The latest result is at the top of its list, where it started.
      expect(find.text('PLAYED0'), findsOneWidget);

      // And the fixtures are where they were left.
      await tester.tap(find.byKey(MatchesView.fixtures.segmentKey));
      await _settle(tester);
      expect(find.text('COMING0'), findsNothing);
      expect(tester.takeException(), isNull);
    });

    testWidgets(
      'a live board keeps each score beside its own team, LTR and RTL',
      (tester) async {
        for (final locale in [const Locale('en'), const Locale('ar')]) {
          await tester.pumpWidget(
            _app(
              const MatchesScreen(),
              locale: locale,
              matches: _FakeMatches(
                next: _next(
                  status: MatchStatus.live,
                  homeScore: 2,
                  awayScore: 1,
                  minute: 67,
                ),
              ),
            ),
          );
          await _settle(tester);

          final home = tester.getCenter(find.text('HOME')).dx;
          final away = tester.getCenter(find.text('AWAY')).dx;
          final homeScore = tester.getCenter(find.text('2')).dx;
          final awayScore = tester.getCenter(find.text('1')).dx;
          expect(
            (homeScore - home).abs() < (awayScore - home).abs(),
            isTrue,
            reason: '${locale.languageCode}: home score beside the home team',
          );
          if (locale.languageCode == 'ar') {
            expect(
              home,
              greaterThan(away),
              reason: 'home on the right in Arabic',
            );
          }
          // The minute replaces the countdown while the match is on.
          expect(find.byType(Countdown), findsNothing);
          expect(find.text("67'"), findsOneWidget);
          expect(tester.takeException(), isNull);
        }
      },
    );

    testWidgets(
      'the card fits a 320-point phone in Arabic at double text size',
      (tester) async {
        _smallPhone(tester);
        for (final next in [
          _next(),
          _next(
            status: MatchStatus.live,
            homeScore: 2,
            awayScore: 1,
            minute: 67,
          ),
        ]) {
          await tester.pumpWidget(
            _app(
              const MatchesScreen(),
              locale: const Locale('ar'),
              textScale: 2,
              matches: _FakeMatches(next: next),
            ),
          );
          await _settle(tester);
          expect(find.byType(NextMatchScoreboard), findsOneWidget);
          expect(tester.takeException(), isNull, reason: '${next.status}');
        }
      },
    );
  });

  group('Kickoff', () {
    test('folds Arabic-Indic and Persian digits to Western ones', () {
      expect(Kickoff.westernDigits('١٢:٤٨'), '12:48');
      expect(Kickoff.westernDigits('۰۸:۳۶'), '08:36');
      expect(Kickoff.westernDigits('الخميس، ٣ ديسمبر'), 'الخميس، 3 ديسمبر');
      expect(Kickoff.westernDigits('Thu, Dec 3'), 'Thu, Dec 3');
    });

    testWidgets('writes Western digits in every language', (tester) async {
      // intl's Arabic data writes "٢٠:٠٥"; the app's rule is Western numerals everywhere,
      // as the club's own posters print them.
      final at = DateTime(2026, 12, 3, 20, 5);
      for (final locale in AppLocalizations.supportedLocales) {
        late BuildContext captured;
        await tester.pumpWidget(
          MaterialApp(
            locale: locale,
            supportedLocales: AppLocalizations.supportedLocales,
            localizationsDelegates: const [
              AppLocalizations.delegate,
              // ignore: deprecated_member_use
              GlobalMaterialLocalizations.delegate,
              GlobalWidgetsLocalizations.delegate,
              // ignore: deprecated_member_use
              GlobalCupertinoLocalizations.delegate,
            ],
            home: Builder(
              builder: (context) {
                captured = context;
                return const SizedBox();
              },
            ),
          ),
        );
        expect(Kickoff.time(captured, at), '20:05');
        expect(
          Kickoff.day(captured, at),
          contains('3'),
          reason:
              '${locale.languageCode}: the day of the month in Western digits',
        );
        expect(Kickoff.day(captured, at), isNot(matches(RegExp('[٠-٩۰-۹]'))));
      }
    });
  });

  group('News feed', () {
    testWidgets('opens with the next-match strip, which opens the match', (
      tester,
    ) async {
      await tester.pumpWidget(
        _app(const NewsFeedScreen(), matches: _FakeMatches(next: _next())),
      );
      await _settle(tester);

      expect(find.byType(NextMatchStrip), findsOneWidget);
      // The reference card: the title, the boxes, and the two clubs either side of "VS".
      expect(find.text('Next match'), findsOneWidget);
      expect(find.text('HOME'), findsOneWidget);
      expect(find.text('VS'), findsOneWidget);
      expect(find.text('AWAY'), findsOneWidget);
      expect(find.byType(Countdown), findsOneWidget);
      // Above the lead story.
      expect(
        tester.getTopLeft(find.byType(NextMatchStrip)).dy,
        lessThan(tester.getTopLeft(find.text('Story 0')).dy),
      );

      await tester.tap(find.byType(NextMatchStrip));
      await tester.pump();
      await tester.pump(const Duration(seconds: 1));
      expect(find.byType(MatchDetailScreen), findsOneWidget);
    });

    testWidgets('a screen reader can open the strip, not only read it', (
      tester,
    ) async {
      // The ink once sat outside the strip's merged node, so the node a screen reader
      // stopped on carried the words but no tap.
      final handle = tester.ensureSemantics();
      await tester.pumpWidget(
        _app(const NewsFeedScreen(), matches: _FakeMatches(next: _next())),
      );
      await _settle(tester);

      final strip = tester.getSemantics(find.text('HOME'));
      expect(strip.label, startsWith('Next match'));
      expect(strip.label, contains('HOME vs AWAY'));
      expect(strip.getSemanticsData().hasAction(SemanticsAction.tap), isTrue);
      expect(strip.getSemanticsData().flagsCollection.isButton, isTrue);
      handle.dispose();
    });

    testWidgets(
      'has no strip, and no gap for one, when there is no next match',
      (tester) async {
        await tester.pumpWidget(
          _app(const NewsFeedScreen(), matches: _FakeMatches()),
        );
        await _settle(tester);

        expect(find.byType(NextMatchStrip), findsNothing);
        expect(find.byType(Countdown), findsNothing);
        expect(find.text('Story 0'), findsOneWidget);
        expect(find.text('LATEST'), findsOneWidget);
      },
    );

    testWidgets(
      'says "Latest" over the lead, in capitals only in Latin script',
      (tester) async {
        for (final locale in AppLocalizations.supportedLocales) {
          await tester.pumpWidget(
            _app(
              const NewsFeedScreen(),
              locale: locale,
              matches: _FakeMatches(),
            ),
          );
          await _settle(tester);
          final word = lookupAppLocalizations(locale).newsLatest;
          final shown = locale.languageCode == 'en' ? word.toUpperCase() : word;
          expect(find.text(shown), findsOneWidget, reason: locale.languageCode);
          // Above the headline it belongs to.
          expect(
            tester.getTopLeft(find.text(shown)).dy,
            lessThan(tester.getTopLeft(find.text('Story 0')).dy),
          );
        }
      },
    );

    testWidgets(
      'sets each story in a card, its picture at the start of the line',
      (tester) async {
        // A phone, so the first story card is on screen under the lead.
        _smallPhone(tester);
        for (final locale in [const Locale('en'), const Locale('ar')]) {
          await tester.pumpWidget(
            _app(
              const NewsFeedScreen(),
              locale: locale,
              matches: _FakeMatches(),
            ),
          );
          await _settle(tester);

          final picture = tester.getCenter(
            find.byWidgetPredicate((w) => w is ArticleCover && w.id == 'a1'),
          );
          final headline = tester.getCenter(find.text('Story 1'));
          if (locale.languageCode == 'ar') {
            expect(
              picture.dx,
              greaterThan(headline.dx),
              reason: 'start is right',
            );
          } else {
            expect(picture.dx, lessThan(headline.dx), reason: 'start is left');
          }
          expect(
            find.ancestor(
              of: find.text('Story 1'),
              matching: find.byType(Card),
            ),
            findsOneWidget,
          );
          // The cards separate the stories now; no hairline runs between them.
          expect(find.byType(SeatRowDivider), findsNothing);
        }
      },
    );

    testWidgets(
      'fits a 320-point phone in Arabic at double text size, skeleton too',
      (tester) async {
        _smallPhone(tester);

        await tester.pumpWidget(
          _app(
            const NewsFeedScreen(),
            locale: const Locale('ar'),
            textScale: 2,
            news: _PendingNews(),
            matches: _FakeMatches(next: _next()),
          ),
        );
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 500));
        expect(find.byType(NextMatchCardSkeleton), findsOneWidget);
        expect(tester.takeException(), isNull, reason: 'the skeleton');

        // A fresh screen, so the second one loads rather than waiting on the first.
        await tester.pumpWidget(const SizedBox());
        await tester.pumpWidget(
          _app(
            const NewsFeedScreen(),
            locale: const Locale('ar'),
            textScale: 2,
            matches: _FakeMatches(next: _next()),
          ),
        );
        await _settle(tester);
        expect(find.byType(NextMatchStrip), findsOneWidget);
        expect(tester.takeException(), isNull, reason: 'the feed');
      },
    );

    testWidgets('keeps the stories when the football service fails', (
      tester,
    ) async {
      // The strip is allowed to fail on its own; the feed must never be lost to it.
      await tester.pumpWidget(
        _app(
          const NewsFeedScreen(),
          matches: _FakeMatches(nextError: StateError('football is down')),
        ),
      );
      await _settle(tester);

      expect(find.byType(NextMatchStrip), findsNothing);
      expect(find.text('Story 0'), findsOneWidget);
      expect(find.text('Try again'), findsNothing);
      expect(tester.takeException(), isNull);
    });
  });

  // Last in the file: once loaded, the app's own typefaces serve every test after them.
  group("a card's competition line in the app's own typefaces", () {
    setUpAll(loadBundledFonts);

    const names = {
      'ar': 'الدوري الإسرائيلي الممتاز',
      'he': 'ליגת העל',
      'en': 'Israeli Premier League',
    };
    const badge = ValueKey('competition-badge-israeli-premier-league');

    for (final MapEntry(key: language, value: name) in names.entries) {
      for (final scale in [1.0, 2.0, 3.1]) {
        testWidgets(
          'in $language at ${scale}x on a 320-point phone no word of the name breaks',
          (tester) async {
            _smallPhone(tester);
            final drawn = MatchView(
              id: 'drawn',
              kickoffAt: DateTime(2026, 11, 2, 20),
              status: MatchStatus.finished,
              homeTeam: _team('HOME', club: true),
              awayTeam: _team('AWAY'),
              homeScore: 2,
              awayScore: 2,
              round: 'Round 9',
              competition: name,
              competitionSlug: 'israeli-premier-league',
            );
            await tester.pumpWidget(
              _app(
                const MatchesScreen(),
                locale: Locale(language),
                textScale: scale,
                matches: _FakeMatches(played: [drawn]),
              ),
            );
            await _settle(tester);
            await tester.tap(find.byKey(MatchesView.results.segmentKey));
            await _settle(tester);
            expect(tester.takeException(), isNull);

            final title = find.text(name);
            expectNoWordBroken(tester, title);
            final mark = tester.getRect(find.byKey(badge));
            final words = tester.getRect(title);
            if (scale == 1) {
              // Beside the badge, on its line, as on the website: level with it, though
              // the badge centres on the name and round when the result goes under them.
              expect(words.top, lessThan(mark.bottom));
              expect(words.bottom, greaterThan(mark.top));
              if (language == 'en') {
                expect(words.left, greaterThanOrEqualTo(mark.right));
              } else {
                expect(words.right, lessThanOrEqualTo(mark.left));
              }
            }

            // Smaller than the supporter asked only so much as keeps a word whole.
            final paragraph = tester.renderObject<RenderParagraph>(title);
            final asked = MediaQuery.textScalerOf(tester.element(title));
            if (paragraph.textScaler.scale(10) < asked.scale(10)) {
              expect(
                widestDrawnWord(tester, title),
                greaterThan(paragraph.constraints.maxWidth - 2),
              );
            }
          },
        );
      }
    }

    testWidgets(
      'a word wider than the card at the largest text size is set only so much '
      'smaller as keeps it whole',
      (tester) async {
        _smallPhone(tester);
        // "Championship" at 3.1x is wider than a 320-point card.
        const name = 'Championship Round';
        final drawn = MatchView(
          id: 'drawn',
          kickoffAt: DateTime(2026, 11, 2, 20),
          status: MatchStatus.finished,
          homeTeam: _team('HOME', club: true),
          awayTeam: _team('AWAY'),
          homeScore: 2,
          awayScore: 2,
          round: 'Round 9',
          competition: name,
          competitionSlug: 'israeli-premier-league',
        );
        await tester.pumpWidget(
          _app(
            const MatchesScreen(),
            textScale: 3.1,
            matches: _FakeMatches(played: [drawn]),
          ),
        );
        await _settle(tester);
        await tester.tap(find.byKey(MatchesView.results.segmentKey));
        await _settle(tester);
        expect(tester.takeException(), isNull);

        final title = find.text(name);
        expectNoWordBroken(tester, title);
        final paragraph = tester.renderObject<RenderParagraph>(title);
        expect(paragraph.textScaler.scale(10), lessThan(31));
        expect(
          widestDrawnWord(tester, title),
          greaterThan(paragraph.constraints.maxWidth - 2),
        );
        // Still far larger than the app's own size.
        expect(paragraph.textScaler.scale(10), greaterThan(20));
      },
    );
  });
}
