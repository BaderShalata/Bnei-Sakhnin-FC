// The framework's bundled Material and its localizations are deprecated in favour of
// package:material_ui. The app moves to it in one change, not a file at a time, so this
// test uses what the app uses.
// ignore_for_file: deprecated_member_use

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/core/api/api_exception.dart';
import 'package:sakhnin_mobile/design_system/app_theme.dart';
import 'package:sakhnin_mobile/design_system/state_views.dart';
import 'package:sakhnin_mobile/features/matches/data/match.dart';
import 'package:sakhnin_mobile/features/matches/data/match_detail.dart';
import 'package:sakhnin_mobile/features/matches/data/match_live_events.dart';
import 'package:sakhnin_mobile/features/matches/data/matches_repository.dart';
import 'package:sakhnin_mobile/features/matches/data/standing.dart';
import 'package:sakhnin_mobile/features/matches/presentation/match_detail_screen.dart';
import 'package:sakhnin_mobile/features/matches/presentation/matches_screen.dart';
import 'package:sakhnin_mobile/l10n/app_localizations.dart';

/// A match being played keeps itself current — from the club's API, which tells the app
/// over a live connection when the match changed, and which the app also asks now and then
/// in case the connection missed something or is not there at all.
///
/// What a supporter would notice if this broke: a score frozen at whatever it was when they
/// opened the screen, a goal arriving half a minute late although the connection was up, an
/// error page replacing the match because one request failed in a crowded stadium, or a
/// finished match still being fetched.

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

  /// While set, a fetch waits for it: a request still in flight.
  Completer<void>? hold;

  @override
  Future<MatchDetail> detail(
    String id,
    String locale, {
    bool force = false,
  }) async {
    final answer = answers[calls < answers.length ? calls : answers.length - 1];
    calls += 1;
    final gate = hold;
    if (gate != null) await gate.future;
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

/// The live connection, played by the test: each watch is one connection, and the test
/// says what comes down it and when it ends.
class _Live implements MatchLiveEvents {
  final connections = <StreamController<MatchLiveSignal>>[];

  /// The connection opened last.
  StreamController<MatchLiveSignal> get latest => connections.last;

  /// How many connections the screen still holds open.
  int get open => connections.where((c) => c.hasListener).length;

  @override
  Stream<MatchLiveSignal> watch(String matchId) {
    final connection = StreamController<MatchLiveSignal>();
    connections.add(connection);
    return connection.stream;
  }
}

Widget _app(_Matches repo, _Live live) => ProviderScope(
  overrides: [
    matchesRepositoryProvider.overrideWithValue(repo),
    matchLiveEventsProvider.overrideWithValue(live),
  ],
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

/// The screen open on a live match, its live connection up.
Future<void> _openConnected(
  WidgetTester tester,
  _Matches repo,
  _Live live,
) async {
  await tester.pumpWidget(_app(repo, live));
  await _settle(tester);
  live.latest.add(MatchLiveSignal.alive);
  await tester.pump();
}

void main() {
  group('told by the live connection', () {
    testWidgets('a change fetches the match at once', (tester) async {
      final repo = _Matches([
        _detail(MatchStatus.live, home: 0),
        _detail(MatchStatus.live, home: 1),
      ]);
      final live = _Live();
      await _openConnected(tester, repo, live);
      expect(repo.calls, 1);
      expect(live.connections, hasLength(1));

      live.latest.add(MatchLiveSignal.changed);
      await _settle(tester);
      expect(repo.calls, 2);
    });

    testWidgets('while it is up, the match is fetched only every two minutes '
        'besides', (tester) async {
      final repo = _Matches([_detail(MatchStatus.live, home: 0)]);
      final live = _Live();
      await _openConnected(tester, repo, live);

      await tester.pump(const Duration(seconds: 119));
      expect(repo.calls, 1);
      await tester.pump(const Duration(seconds: 2));
      await _settle(tester);
      expect(repo.calls, 2);

      // A change in between starts the two minutes again.
      live.latest.add(MatchLiveSignal.changed);
      await _settle(tester);
      expect(repo.calls, 3);
      await tester.pump(const Duration(seconds: 119));
      expect(repo.calls, 3);
      await tester.pump(const Duration(seconds: 2));
      await _settle(tester);
      expect(repo.calls, 4);
    });

    testWidgets('changes during a fetch make one more fetch, not one each', (
      tester,
    ) async {
      final repo = _Matches([_detail(MatchStatus.live, home: 0)]);
      final live = _Live();
      await _openConnected(tester, repo, live);

      repo.hold = Completer<void>();
      live.latest.add(MatchLiveSignal.changed);
      await tester.pump();
      expect(repo.calls, 2);

      live.latest
        ..add(MatchLiveSignal.changed)
        ..add(MatchLiveSignal.changed);
      await tester.pump();
      expect(repo.calls, 2, reason: 'never two requests at once');

      final held = repo.hold!;
      repo.hold = null;
      held.complete();
      await _settle(tester);
      expect(repo.calls, 3);

      await tester.pump(const Duration(minutes: 1));
      expect(repo.calls, 3);
    });

    testWidgets('a dropped connection is opened again, and the match fetched '
        'once it is back', (tester) async {
      final repo = _Matches([_detail(MatchStatus.live, home: 0)]);
      final live = _Live();
      await _openConnected(tester, repo, live);

      unawaited(live.latest.close());
      await tester.pump(const Duration(seconds: 1));
      expect(live.connections, hasLength(1));
      await tester.pump(const Duration(seconds: 1));
      expect(live.connections, hasLength(2));
      expect(repo.calls, 1);

      // What changed while it was down was not heard.
      live.latest.add(MatchLiveSignal.alive);
      await _settle(tester);
      expect(repo.calls, 2);
    });

    testWidgets('a connection that keeps failing is tried less and less often, '
        'and the half-minute fetch carries on', (tester) async {
      final repo = _Matches([_detail(MatchStatus.live, home: 0)]);
      final live = _Live();
      await tester.pumpWidget(_app(repo, live));
      await _settle(tester);

      const refused = ApiException(ApiErrorCode.notFound, 'refused');
      for (final (wait, opened) in [
        (const Duration(seconds: 2), 2),
        (const Duration(seconds: 5), 3),
        (const Duration(seconds: 15), 4),
      ]) {
        live.latest.addError(refused);
        await tester.pump(wait - const Duration(milliseconds: 100));
        expect(live.connections, hasLength(opened - 1));
        await tester.pump(const Duration(milliseconds: 100));
        expect(live.connections, hasLength(opened));
      }
      expect(repo.calls, 1);

      // From here every half minute, alongside the fetch.
      live.latest.addError(refused);
      await tester.pump(const Duration(seconds: 30));
      expect(live.connections, hasLength(5));
      expect(repo.calls, 2);
      live.latest.addError(refused);
      await tester.pump(const Duration(seconds: 30));
      expect(live.connections, hasLength(6));
    });

    testWidgets('the final whistle is fetched once, and then nothing more', (
      tester,
    ) async {
      final repo = _Matches([
        _detail(MatchStatus.live, home: 1),
        _detail(MatchStatus.finished, home: 1),
      ]);
      final live = _Live();
      await _openConnected(tester, repo, live);

      live.latest.add(MatchLiveSignal.end);
      await _settle(tester);
      expect(repo.calls, 2);
      expect(live.open, 0);

      unawaited(live.latest.close());
      await tester.pump(const Duration(minutes: 5));
      expect(repo.calls, 2);
      expect(live.connections, hasLength(1));
    });

    testWidgets('leaving the screen closes the connection', (tester) async {
      final repo = _Matches([_detail(MatchStatus.live, home: 0)]);
      final live = _Live();
      await _openConnected(tester, repo, live);
      expect(live.open, 1);

      await tester.pumpWidget(const SizedBox.shrink());
      expect(live.open, 0);
    });
  });

  group('without a live connection', () {
    testWidgets('fetches a live match again every half minute', (tester) async {
      final repo = _Matches([
        _detail(MatchStatus.live, home: 0),
        _detail(MatchStatus.live, home: 1),
      ]);
      // Opened, but never said it was up: as good as none.
      final live = _Live();
      await tester.pumpWidget(_app(repo, live));
      await _settle(tester);
      expect(repo.calls, 1);

      await _halfMinute(tester);
      expect(repo.calls, 2);

      await _halfMinute(tester);
      expect(repo.calls, 3);
    });

    testWidgets('keeps the match on screen when a refresh fails', (
      tester,
    ) async {
      final repo = _Matches([
        _detail(MatchStatus.live, home: 1),
        const ApiException(ApiErrorCode.offline, 'offline'),
      ]);
      await tester.pumpWidget(_app(repo, _Live()));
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
      final live = _Live();
      await tester.pumpWidget(_app(repo, live));
      await _settle(tester);

      await _halfMinute(tester);
      expect(repo.calls, 2);
      expect(live.open, 0);

      await _halfMinute(tester);
      await _halfMinute(tester);
      expect(repo.calls, 2);
    });
  });

  testWidgets('never refreshes or listens to a finished match', (tester) async {
    final repo = _Matches([_detail(MatchStatus.finished, home: 2)]);
    final live = _Live();
    await tester.pumpWidget(_app(repo, live));
    await _settle(tester);

    await _halfMinute(tester);
    expect(repo.calls, 1);
    expect(live.connections, isEmpty);
  });

  testWidgets('in the background: no connection and no fetch; back in front: '
      'fetched at once and listening again', (tester) async {
    final repo = _Matches([_detail(MatchStatus.live, home: 0)]);
    final live = _Live();
    await _openConnected(tester, repo, live);
    expect(live.open, 1);

    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.hidden);
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.paused);
    await tester.pump();
    expect(live.open, 0);
    for (var i = 0; i < 5; i++) {
      await _halfMinute(tester);
    }
    expect(repo.calls, 1);
    expect(live.connections, hasLength(1));

    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.hidden);
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await _settle(tester);
    expect(repo.calls, 2);
    expect(live.connections, hasLength(2));
    expect(live.open, 1);

    // Until the new connection says it is up, the half-minute fetch stands in.
    await _halfMinute(tester);
    expect(repo.calls, 3);
  });
}
