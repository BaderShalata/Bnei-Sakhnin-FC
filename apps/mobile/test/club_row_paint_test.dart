// The framework's bundled Material and its localizations are deprecated in favour of
// package:material_ui. The app moves to it in one change, not a file at a time, so this
// test uses what the app uses.
// ignore_for_file: deprecated_member_use

import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/features/engagement/data/poll.dart';
import 'package:sakhnin_mobile/features/engagement/data/polls_repository.dart';
import 'package:sakhnin_mobile/features/matches/data/match.dart';
import 'package:sakhnin_mobile/features/matches/data/match_detail.dart';
import 'package:sakhnin_mobile/features/matches/data/matches_repository.dart';
import 'package:sakhnin_mobile/features/matches/data/standing.dart';
import 'package:sakhnin_mobile/design_system/app_theme.dart';
import 'package:sakhnin_mobile/features/matches/presentation/matches_screen.dart';
import 'package:sakhnin_mobile/design_system/floodlight.dart';
import 'package:sakhnin_mobile/l10n/app_localizations.dart';

/// A club row must survive being painted.
///
/// The row marks the club's own fixtures with a red edge on the leading side. Its first
/// implementation put that edge in the BoxDecoration's border — and a borderRadius is only
/// legal on a border whose four sides match, so **every paint of a club row threw**. The
/// drive run that signed the restyle off never saw it, because the man-of-the-match poll
/// happened to hold every row below the fold, where a lazy ListView never builds and what
/// is never built is never painted.
///
/// So this test exists to do the one thing that run did not: put a club row on screen. The
/// screen is pumped with fake repositories, the rows are asserted visible — an exception
/// on paint fails the pump, and a row that silently failed to appear fails the finder.
class _FakeMatches implements MatchesRepository {
  MatchTeam _team(String slug, {required bool isClub}) => MatchTeam(
    slug: slug,
    name: slug,
    shortName: slug,
    isClub: isClub,
  );

  MatchView _match(String id, {required bool ours, bool played = false}) =>
      MatchView(
        id: id,
        kickoffAt: DateTime.utc(2026, 8, 20, 18),
        status: played ? MatchStatus.finished : MatchStatus.scheduled,
        homeTeam: _team('sakhnin', isClub: ours),
        awayTeam: _team('visitors', isClub: false),
        homeScore: played ? 2 : null,
        awayScore: played ? 1 : null,
      );

  @override
  Future<MatchView?> nextMatch(String locale, {bool force = false}) async =>
      null;

  @override
  Future<Matchday> matchday(String locale, {bool force = false}) async =>
      Matchday(
        next: null,
        fixtures: [_match('f1', ours: true), _match('f2', ours: false)],
        results: [_match('r1', ours: true, played: true)],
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
  Future<Poll> vote(String pollId, List<String> optionIds, String locale) =>
      throw UnimplementedError();
}

void main() {
  testWidgets('a club-marked fixture row paints without throwing', (
    tester,
  ) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          matchesRepositoryProvider.overrideWithValue(_FakeMatches()),
          pollsRepositoryProvider.overrideWithValue(_FakePolls()),
        ],
        child: MaterialApp(
          locale: const Locale('ar'),
          // The generated list rather than main.dart's, so this file does not compile the
          // whole app to test one screen.
          supportedLocales: AppLocalizations.supportedLocales,
          localizationsDelegates: const [
            AppLocalizations.delegate,
            GlobalMaterialLocalizations.delegate,
            GlobalWidgetsLocalizations.delegate,
            GlobalCupertinoLocalizations.delegate,
          ],
          // The real theme, because the row reads SakhninColours from it — and because a
          // paint test against a default theme would not be painting what ships.
          theme: AppTheme.light(const Locale('ar')),
          home: const Scaffold(body: MatchesScreen()),
        ),
      ),
    );

    // Load, then let the entrance animations finish so the rows genuinely paint.
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));
    await tester.pump(const Duration(seconds: 1));

    // Every fixture card on screen — the club-marked one and the plain one — and no paint
    // exception pending. `takeException` is the assertion that actually guards the
    // border-versus-radius rule; the finders guard against passing vacuously.
    //
    // A card puts each team's name under its own crest, never one "sakhnin — visitors"
    // string: two cards put each name on screen twice.
    expect(find.text('sakhnin'), findsNWidgets(2));
    expect(find.text('visitors'), findsNWidgets(2));
    expect(tester.takeException(), isNull);

    // The result is on the results view, and paints there too.
    await tester.tap(find.byKey(MatchesView.results.segmentKey));
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));
    await tester.pump(const Duration(seconds: 1));
    expect(find.text('sakhnin'), findsOneWidget);
    // It keeps its score, as two figures beside their teams.
    Finder figure(String value) => find.descendant(
      of: find.byType(ScoreboardFigure),
      matching: find.text(value),
    );
    expect(figure('2'), findsOneWidget);
    expect(figure('1'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
