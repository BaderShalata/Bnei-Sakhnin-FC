import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/design_system/app_theme.dart';
import 'package:sakhnin_mobile/features/matches/data/match.dart';
import 'package:sakhnin_mobile/features/matches/data/match_detail.dart';
import 'package:sakhnin_mobile/features/matches/data/matches_repository.dart';
import 'package:sakhnin_mobile/features/matches/data/standing.dart';
import 'package:sakhnin_mobile/features/matches/presentation/match_detail_screen.dart';
import 'package:sakhnin_mobile/features/matches/presentation/matches_screen.dart';
import 'package:sakhnin_mobile/l10n/app_localizations.dart';
import 'package:sakhnin_mobile/main.dart';

/// The match-day hero must obey the same law as every other scoreline: the home score
/// sits beside the home team in both reading directions. The hero renders the digits as
/// separate Row siblings so they mirror with the names — this asserts on the resulting
/// geometry, because the glyphs "2 - 1" look identical either way and only their
/// positions differ.
///
/// The same pump also stands in for a paint test of the whole redesigned screen — the
/// gradient header, crest plates, timeline spine with its period marker, lineup headings
/// and stat bars all build here, and an exception on any of their paints fails the pump.
class _FakeMatches implements MatchesRepository {
  MatchTeam _team(String slug, {required bool isClub}) =>
      MatchTeam(slug: slug, name: slug, shortName: slug, isClub: isClub);

  @override
  Future<MatchDetail> detail(String id, String locale) async => MatchDetail(
    match: MatchView(
      id: id,
      kickoffAt: DateTime.utc(2026, 8, 20, 18),
      status: MatchStatus.finished,
      homeTeam: _team('HOME', isClub: true),
      awayTeam: _team('AWAY', isClub: false),
      homeScore: 2,
      awayScore: 1,
      venueName: 'Doha Stadium',
      round: 'Round 4',
      competition: 'Ligat ha\'Al',
    ),
    events: const [
      MatchEvent(id: 'e1', type: 'goal', minute: 12, side: 'home',
          playerName: 'Scorer', relatedPlayerName: 'Assister'),
      MatchEvent(id: 'e2', type: 'yellow_card', minute: 30, side: 'away',
          playerName: 'Fouler'),
      // A period marker belongs to neither side and must render on the spine,
      // not on the away edge with a raw wire string for a label.
      MatchEvent(id: 'e3', type: 'period_end', minute: 45, stoppageMinute: 2),
      MatchEvent(id: 'e4', type: 'substitution', minute: 61, side: 'home',
          playerName: 'Off', relatedPlayerName: 'On'),
    ],
    homeLineup: const [
      LineupEntry(playerName: 'Keeper', isStarting: true, isCaptain: true,
          squadNumber: 22, position: 'GK'),
      LineupEntry(playerName: 'Sub', isStarting: false, isCaptain: false,
          squadNumber: 7),
    ],
    awayLineup: const [
      LineupEntry(playerName: 'Their keeper', isStarting: true,
          isCaptain: false, squadNumber: 30),
    ],
    homeStats: const TeamStats(possessionPercent: 60, shots: 13),
    awayStats: const TeamStats(possessionPercent: 40, shots: 7),
  );

  @override
  Future<MatchView?> nextMatch(String locale) => throw UnimplementedError();

  @override
  Future<List<MatchView>> fixtures(String locale) => throw UnimplementedError();

  @override
  Future<List<MatchView>> results(String locale) => throw UnimplementedError();

  @override
  Future<StandingsTable> standings(String locale) =>
      throw UnimplementedError();
}

Widget _app(Locale locale) => ProviderScope(
  overrides: [matchesRepositoryProvider.overrideWithValue(_FakeMatches())],
  child: MaterialApp(
    locale: locale,
    supportedLocales: supportedLocales,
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

Future<void> _pumpLoaded(WidgetTester tester, Locale locale) async {
  await tester.pumpWidget(_app(locale));
  // Load, then let the entrance animations run out so every row genuinely paints.
  await tester.pump();
  await tester.pump(const Duration(seconds: 1));
  await tester.pump(const Duration(seconds: 1));
}

void main() {
  testWidgets('the hero scoreline keeps each score beside its team, LTR and RTL', (
    tester,
  ) async {
    for (final (locale, label) in [
      (const Locale('en'), 'LTR'),
      (const Locale('ar'), 'RTL'),
    ]) {
      await _pumpLoaded(tester, locale);

      final homeTeamX = tester.getCenter(find.text('HOME')).dx;
      final awayTeamX = tester.getCenter(find.text('AWAY')).dx;
      final homeScoreX = tester.getCenter(find.text('2')).dx;
      final awayScoreX = tester.getCenter(find.text('1')).dx;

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
      expect(tester.takeException(), isNull);
    }
  });

  testWidgets('every tab of the redesigned screen paints without throwing', (
    tester,
  ) async {
    await _pumpLoaded(tester, const Locale('ar'));

    // The period marker renders its localized label, not the raw wire string.
    expect(find.textContaining('period_end'), findsNothing);
    expect(find.textContaining("45+2'"), findsOneWidget);

    final tabs = find.byType(Tab);
    expect(tabs, findsNWidgets(3));
    for (var i = 1; i < 3; i++) {
      await tester.tap(tabs.at(i));
      await tester.pump();
      await tester.pump(const Duration(seconds: 1));
      expect(tester.takeException(), isNull);
    }
  });
}
