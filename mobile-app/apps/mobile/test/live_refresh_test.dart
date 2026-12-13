// The framework's bundled Material and its localizations are deprecated in favour of
// package:material_ui. The app moves to it in one change, not a file at a time, so this
// test uses what the app uses.
// ignore_for_file: deprecated_member_use

import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/core/api/api_exception.dart';
import 'package:sakhnin_mobile/design_system/app_theme.dart';
import 'package:sakhnin_mobile/design_system/state_views.dart';
import 'package:sakhnin_mobile/features/matches/data/match.dart';
import 'package:sakhnin_mobile/features/matches/data/match_detail.dart';
import 'package:sakhnin_mobile/features/matches/data/matches_repository.dart';
import 'package:sakhnin_mobile/features/matches/data/standing.dart';
import 'package:sakhnin_mobile/features/matches/presentation/match_detail_screen.dart';
import 'package:sakhnin_mobile/features/matches/presentation/matches_screen.dart';
import 'package:sakhnin_mobile/l10n/app_localizations.dart';

/// A match being played keeps itself current — from the club's API, which the backend
/// fills from the data provider once for everyone.
///
/// What a supporter would notice if this broke: a score frozen at whatever it was when they
/// opened the screen, an error page replacing the match because one request failed in a
/// crowded stadium, or a finished match still being fetched every half minute.

MatchTeam _team(String slug, {required bool isClub}) =>
    MatchTeam(slug: slug, name: slug, shortName: slug, isClub: isClub);

MatchDetail _detail(MatchStatus status, {required int home}) => MatchDetail(
  match: MatchView(
    id: 'm1',
    kickoffAt: DateTime.now().subtract(const Duration(minutes: 30)),
    status: status,
    minute: status == MatchStatus.live ? 30 : null,
    homeTeam: _team('HOME', isClub: true),
    awayTeam: _team('AWAY', isClub: false),
    homeScore: home,
    awayScore: 0,
  ),
  events: const [],
  homeLineup: const [],
  awayLineup: const [],
);

class _Matches implements MatchesRepository {
  _Matches(this.answers);

  /// One per call; the last one repeats.
  final List<Object> answers;
  int calls = 0;

  @override
  Future<MatchDetail> detail(
    String id,
    String locale, {
    bool force = false,
  }) async {
    final answer = answers[calls < answers.length ? calls : answers.length - 1];
    calls += 1;
    if (answer is ApiException) throw answer;
    return answer as MatchDetail;
  }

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

Widget _app(_Matches repo) => ProviderScope(
  overrides: [matchesRepositoryProvider.overrideWithValue(repo)],
  child: MaterialApp(
    locale: const Locale('en'),
    supportedLocales: AppLocalizations.supportedLocales,
    localizationsDelegates: const [
      AppLocalizations.delegate,
      GlobalMaterialLocalizations.delegate,
      GlobalWidgetsLocalizations.delegate,
      GlobalCupertinoLocalizations.delegate,
    ],
    theme: AppTheme.light(const Locale('en')),
    home: const MatchDetailScreen(matchId: 'm1'),
  ),
);

/// Lets the first frame's load land.
Future<void> _settle(WidgetTester tester) async {
  for (var i = 0; i < 5; i++) {
    await tester.pump(const Duration(milliseconds: 100));
  }
}

/// Half a minute on, and the refresh it starts allowed to land.
Future<void> _halfMinute(WidgetTester tester) async {
  await tester.pump(const Duration(seconds: 30));
  await _settle(tester);
}

void main() {
  testWidgets('fetches a live match again every half minute', (tester) async {
    final repo = _Matches([
      _detail(MatchStatus.live, home: 0),
      _detail(MatchStatus.live, home: 1),
    ]);
    await tester.pumpWidget(_app(repo));
    await _settle(tester);
    expect(repo.calls, 1);

    await _halfMinute(tester);
    expect(repo.calls, 2);

    await _halfMinute(tester);
    expect(repo.calls, 3);
  });

  testWidgets('keeps the match on screen when a refresh fails', (tester) async {
    final repo = _Matches([
      _detail(MatchStatus.live, home: 1),
      const ApiException(ApiErrorCode.offline, 'offline'),
    ]);
    await tester.pumpWidget(_app(repo));
    await _settle(tester);

    await _halfMinute(tester);
    expect(repo.calls, 2);
    expect(find.byKey(MatchDetailScreen.heroKey), findsOneWidget);
    expect(find.byType(OfflineView), findsNothing);
  });

  testWidgets('stops once the match is over', (tester) async {
    final repo = _Matches([
      _detail(MatchStatus.live, home: 1),
      _detail(MatchStatus.finished, home: 1),
    ]);
    await tester.pumpWidget(_app(repo));
    await _settle(tester);

    await _halfMinute(tester);
    expect(repo.calls, 2);

    await _halfMinute(tester);
    await _halfMinute(tester);
    expect(repo.calls, 2);
  });

  testWidgets('never refreshes a finished match', (tester) async {
    final repo = _Matches([_detail(MatchStatus.finished, home: 2)]);
    await tester.pumpWidget(_app(repo));
    await _settle(tester);

    await _halfMinute(tester);
    expect(repo.calls, 1);
  });

  testWidgets('waits while the app is in the background', (tester) async {
    final repo = _Matches([_detail(MatchStatus.live, home: 0)]);
    await tester.pumpWidget(_app(repo));
    await _settle(tester);

    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.hidden);
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.paused);
    await _halfMinute(tester);
    expect(repo.calls, 1);

    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.hidden);
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await _halfMinute(tester);
    expect(repo.calls, 2);
  });
}
