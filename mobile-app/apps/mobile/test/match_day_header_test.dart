// The framework's bundled Material and its localizations are deprecated in favour of
// package:material_ui. The app moves to it in one change, not a file at a time, so this
// test uses what the app uses.
// ignore_for_file: deprecated_member_use

import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/design_system/app_theme.dart';
import 'package:sakhnin_mobile/design_system/state_views.dart';
import 'package:sakhnin_mobile/features/matches/data/match.dart';
import 'package:sakhnin_mobile/features/matches/data/match_detail.dart';
import 'package:sakhnin_mobile/features/matches/data/matches_repository.dart';
import 'package:sakhnin_mobile/features/matches/data/standing.dart';
import 'package:sakhnin_mobile/features/matches/presentation/match_detail_screen.dart';
import 'package:sakhnin_mobile/features/matches/presentation/matches_screen.dart';
import 'package:sakhnin_mobile/l10n/app_localizations.dart';

/// The match screen: the red hero, then Overview | Stats | Events.
///
/// The hero must obey the same law as every other scoreline: the home score sits beside the
/// home team in both reading directions. It renders the figures as separate Row siblings
/// so they mirror with the names — this asserts on the resulting geometry, because the
/// glyphs "2 : 1" look identical either way and only their positions differ.
///
/// The same pumps stand in for a paint test of the whole screen — the hero, its scorer
/// chips, the timeline with its markers, the lineups, the stat bars and table and the event
/// cards all build here, and an exception on any of their paints fails the pump.
MatchTeam _team(String slug, {required bool isClub}) =>
    MatchTeam(slug: slug, name: slug, shortName: slug, isClub: isClub);

MatchView _match(
  String id, {
  required int home,
  required int away,
  String? competitionSlug = 'israeli-premier-league',
}) => MatchView(
  id: id,
  kickoffAt: DateTime.utc(2026, 8, 20, 18),
  status: MatchStatus.finished,
  homeTeam: _team('HOME', isClub: true),
  awayTeam: _team('AWAY', isClub: false),
  homeScore: home,
  awayScore: away,
  venueName: 'Doha Stadium',
  round: 'Round 4',
  competition: 'Ligat ha\'Al',
  competitionSlug: competitionSlug,
);

MatchDetail _played(String id) => MatchDetail(
  match: _match(id, home: 2, away: 1),
  events: const [
    MatchEvent(
      id: 'e1',
      type: 'goal',
      minute: 12,
      side: 'home',
      playerName: 'Scorer',
      relatedPlayerName: 'Assister',
    ),
    MatchEvent(
      id: 'e2',
      type: 'yellow_card',
      minute: 30,
      side: 'away',
      playerName: 'Fouler',
    ),
    // A period marker belongs to neither side and must render on the spine,
    // not on the away edge with a raw wire string for a label.
    MatchEvent(id: 'e3', type: 'period_end', minute: 45, stoppageMinute: 2),
    MatchEvent(
      id: 'e4',
      type: 'substitution',
      minute: 61,
      side: 'home',
      playerName: 'Off',
      relatedPlayerName: 'On',
    ),
  ],
  homeLineup: const [
    LineupEntry(
      playerName: 'Keeper',
      isStarting: true,
      isCaptain: true,
      squadNumber: 22,
      position: 'GK',
    ),
    LineupEntry(
      playerName: 'Sub',
      isStarting: false,
      isCaptain: false,
      squadNumber: 7,
    ),
  ],
  awayLineup: const [
    LineupEntry(
      playerName: 'Their keeper',
      isStarting: true,
      isCaptain: false,
      squadNumber: 30,
    ),
  ],
  homeStats: const TeamStats(possessionPercent: 60, shots: 13, yellowCards: 0),
  awayStats: const TeamStats(possessionPercent: 40, shots: 7, yellowCards: 1),
);

/// A 1–0 whose only goal went in off an away player.
MatchDetail _ownGoal(String id) => MatchDetail(
  match: _match(id, home: 1, away: 0),
  events: const [
    MatchEvent(
      id: 'o1',
      type: 'own_goal',
      minute: 70,
      side: 'away',
      playerName: 'Unlucky',
    ),
  ],
  homeLineup: const [],
  awayLineup: const [],
);

/// A finished match nobody recorded anything about.
MatchDetail _bare(String id) => MatchDetail(
  match: _match(id, home: 0, away: 0),
  events: const [],
  homeLineup: const [],
  awayLineup: const [],
);

class _FakeMatches implements MatchesRepository {
  _FakeMatches(this.build);

  final MatchDetail Function(String id) build;

  @override
  Future<MatchDetail> detail(
    String id,
    String locale, {
    bool force = false,
  }) async => build(id);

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

Widget _app(
  Locale locale,
  MatchDetail Function(String id) detail,
) => ProviderScope(
  overrides: [
    matchesRepositoryProvider.overrideWithValue(_FakeMatches(detail)),
  ],
  child: MaterialApp(
    locale: locale,
    // The generated list rather than main.dart's, so this file does not compile the
    // whole app to test one screen.
    supportedLocales: AppLocalizations.supportedLocales,
    localizationsDelegates: const [
      AppLocalizations.delegate,
      GlobalMaterialLocalizations.delegate,
      GlobalWidgetsLocalizations.delegate,
      GlobalCupertinoLocalizations.delegate,
    ],
    theme: AppTheme.light(locale),
    home: const MatchDetailScreen(matchId: 'm1'),
  ),
);

Future<void> _pumpLoaded(
  WidgetTester tester,
  Locale locale, {
  MatchDetail Function(String id) detail = _played,
}) async {
  await tester.pumpWidget(_app(locale, detail));
  // Load, then let the entrance animations run out so every row genuinely paints.
  await tester.pump();
  await tester.pump(const Duration(seconds: 1));
  await tester.pump(const Duration(seconds: 1));
}

Future<void> _open(WidgetTester tester, MatchDetailTab tab) async {
  await tester.tap(find.byKey(tab.segmentKey));
  await tester.pump();
  await tester.pump(const Duration(seconds: 1));
}

Finder _inHero(Finder finder) => find.descendant(
  of: find.byKey(MatchDetailScreen.heroKey),
  matching: finder,
);

AppLocalizations _l10n(WidgetTester tester) =>
    AppLocalizations.of(tester.element(find.byType(MatchDetailScreen)))!;

void main() {
  testWidgets(
    "the hero shows the league's badge, as the website's match page does",
    (tester) async {
      await _pumpLoaded(tester, const Locale('ar'));
      expect(
        _inHero(
          find.byKey(
            const ValueKey('competition-badge-israeli-premier-league'),
          ),
        ),
        findsOneWidget,
      );

      // A competition the website has no badge for: its name alone, no red trophy on the
      // red hero.
      await _pumpLoaded(
        tester,
        const Locale('en'),
        detail: (id) => MatchDetail(
          match: _match(id, home: 1, away: 1, competitionSlug: 'toto-cup'),
          events: const [],
          homeLineup: const [],
          awayLineup: const [],
        ),
      );
      expect(_inHero(find.byIcon(Icons.emoji_events_outlined)), findsNothing);
      expect(_inHero(find.textContaining("Ligat ha'Al")), findsOneWidget);
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets(
    'the hero scoreline keeps each score beside its team, LTR and RTL',
    (tester) async {
      for (final (locale, label) in [
        (const Locale('en'), 'LTR'),
        (const Locale('ar'), 'RTL'),
      ]) {
        await _pumpLoaded(tester, locale);

        final homeTeamX = tester.getCenter(_inHero(find.text('HOME'))).dx;
        final awayTeamX = tester.getCenter(_inHero(find.text('AWAY'))).dx;
        final homeScoreX = tester.getCenter(_inHero(find.text('2'))).dx;
        final awayScoreX = tester.getCenter(_inHero(find.text('1'))).dx;

        expect(
          (homeScoreX - homeTeamX).abs() < (awayScoreX - homeTeamX).abs(),
          isTrue,
          reason: '$label: the home score must sit beside the home team',
        );
        expect(
          (awayScoreX - awayTeamX).abs() < (homeScoreX - awayTeamX).abs(),
          isTrue,
          reason: '$label: the away score must sit beside the away team',
        );
        // The home side at the reading start.
        expect(
          homeTeamX > awayTeamX,
          locale.languageCode == 'ar',
          reason: '$label: the home side sits at the reading start',
        );
        expect(tester.takeException(), isNull);
      }
    },
  );

  testWidgets('every view of the redesigned screen paints without throwing', (
    tester,
  ) async {
    await _pumpLoaded(tester, const Locale('ar'));
    final l10n = _l10n(tester);

    // The scorer, on a chip under his team in the hero.
    expect(_inHero(find.text('Scorer')), findsOneWidget);

    // The timeline runs from kick-off to full-time. Neither was recorded, so both are put
    // in; the recorded half-time is used as it is, not doubled.
    expect(find.text(l10n.timelineKickOff), findsOneWidget);
    expect(find.text(l10n.matchHalfTime), findsOneWidget);
    // Twice: the marker at the end of the timeline, and the hero's status pill.
    expect(find.text(l10n.matchFullTime), findsNWidgets(2));

    // The period marker renders its localized label, not the raw wire string.
    expect(find.textContaining('period_end'), findsNothing);
    expect(find.textContaining("45+2'"), findsOneWidget);
    // And it reads "45+2'" on an Arabic screen, not "'45+2": a run of digits and marks
    // has no direction of its own and takes the paragraph's unless it is given one.
    expect(
      tester.widget<Text>(find.text("45+2'")).textDirection,
      TextDirection.ltr,
    );

    // Home events on the home side of the spine, which in Arabic is the right.
    expect(
      tester.getCenter(find.text('On')).dx,
      greaterThan(tester.getCenter(find.text('Fouler')).dx),
    );
    await _open(tester, MatchDetailTab.lineups);
    expect(tester.takeException(), isNull);
    // The club's side first: these lineups came without places and with a position the
    // squad has no name for, so they are listed rather than drawn on a pitch — the eleven,
    // then the bench.
    expect(find.text('Keeper'), findsOneWidget);
    expect(find.text('Sub'), findsOneWidget);
    expect(find.text('Their keeper'), findsNothing);
    await tester.tap(find.byKey(const ValueKey<String>('match.lineup.away')));
    await tester.pump();
    expect(find.text('Their keeper'), findsOneWidget);
    expect(find.text('Keeper'), findsNothing);
    expect(tester.takeException(), isNull);

    await _open(tester, MatchDetailTab.stats);
    expect(tester.takeException(), isNull);
    // Every recorded figure has a row, the cards included; the bars repeat the headline
    // two, possession and shots.
    expect(find.text(l10n.statYellowCards), findsOneWidget);
    expect(find.text(l10n.statPossession), findsNWidgets(2));
    expect(find.text(l10n.statCorners), findsNothing);

    await _open(tester, MatchDetailTab.events);
    expect(tester.takeException(), isNull);
    // One card per event, without the period marker, each with its tag.
    expect(find.text(l10n.eventTagCard), findsOneWidget);
    expect(find.text(l10n.eventTagSub), findsOneWidget);
    expect(find.text(l10n.eventGoal), findsOneWidget);
    expect(find.textContaining("45+2'"), findsNothing);

    await _open(tester, MatchDetailTab.overview);
    expect(tester.takeException(), isNull);
  });

  testWidgets('an own goal is listed under the side it counts for', (
    tester,
  ) async {
    await _pumpLoaded(tester, const Locale('en'), detail: _ownGoal);
    final l10n = _l10n(tester);

    final chip = tester
        .getCenter(_inHero(find.text('Unlucky (${l10n.eventOwnGoal})')))
        .dx;
    final home = tester.getCenter(_inHero(find.text('HOME'))).dx;
    final away = tester.getCenter(_inHero(find.text('AWAY'))).dx;
    expect((chip - home).abs(), lessThan((chip - away).abs()));
    expect(tester.takeException(), isNull);
  });

  testWidgets('a match nobody recorded shows the horse in every view', (
    tester,
  ) async {
    await _pumpLoaded(tester, const Locale('en'), detail: _bare);
    final l10n = _l10n(tester);

    expect(find.byType(EmptyView), findsOneWidget);
    expect(find.text(l10n.timelineEmpty), findsOneWidget);

    await _open(tester, MatchDetailTab.lineups);
    expect(find.byType(EmptyView), findsOneWidget);
    expect(find.text(l10n.lineupsPending), findsOneWidget);

    await _open(tester, MatchDetailTab.stats);
    expect(find.byType(EmptyView), findsOneWidget);
    expect(find.text(l10n.statsEmpty), findsOneWidget);

    await _open(tester, MatchDetailTab.events);
    expect(find.byType(EmptyView), findsOneWidget);
    expect(find.text(l10n.timelineEmpty), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
