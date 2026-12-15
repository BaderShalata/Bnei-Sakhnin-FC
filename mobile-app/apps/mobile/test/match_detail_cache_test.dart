import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/core/api/api_client.dart';
import 'package:sakhnin_mobile/core/cache/response_store.dart';
import 'package:sakhnin_mobile/core/storage/token_storage.dart';
import 'package:sakhnin_mobile/features/matches/data/match.dart';
import 'package:sakhnin_mobile/features/matches/data/matches_repository.dart';

/// A finished match's page, kept on the phone.
///
/// A match that is over hardly changes, so its page is drawn from the phone rather than
/// asked for again. But a copy saved before the lineup carried photos, countries and each
/// player's match would hide them for as long as it was kept — a month, before — so old
/// copies are left behind with the old shape, and none is kept for more than a week.

class _Adapter implements HttpClientAdapter {
  int requests = 0;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    requests += 1;
    return ResponseBody.fromString(
      jsonEncode(
        _detail(
          photo: '/api/v1/football/player-photos/1?v=abc',
          competitionSlug: 'israeli-premier-league',
        ),
      ),
      200,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

/// The API of today, by path: every match names its competition.
class _ListsAdapter implements HttpClientAdapter {
  final paths = <String>[];

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    final path = options.uri.path;
    paths.add(path);
    final Object? body = switch (path) {
      '/api/v1/football/next-match' => null,
      '/api/v1/football/fixtures' => <Object>[],
      '/api/v1/football/results' => [
        _match(competitionSlug: 'israeli-premier-league'),
      ],
      '/api/v1/football/standings' => {
        'competition': 'Israeli Premier League',
        'competitionSlug': 'israeli-premier-league',
        'season': '2026/27',
        'rows': <Object>[],
      },
      _ => throw StateError('unexpected $path'),
    };
    return ResponseBody.fromString(
      jsonEncode(body),
      200,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

class _Storage implements TokenStorage {
  @override
  Future<String?> readAccessToken() async => null;

  @override
  Future<String?> readRefreshToken() async => null;

  @override
  Future<void> save({
    required String accessToken,
    required String refreshToken,
  }) async {}

  @override
  Future<void> clear() async {}

  @override
  Future<String> deviceIdentifier() async => 'device-under-test';
}

Map<String, dynamic> _detail({String? photo, String? competitionSlug}) => {
  ..._match(competitionSlug: competitionSlug),
  'events': <Object>[],
  'stats': null,
  'lineup': {
    'home': [
      {
        'playerName': 'A. Salman',
        'squadNumber': 29,
        'isStarting': true,
        'isCaptain': false,
        'photoUrl': photo,
      },
    ],
    'away': <Object>[],
  },
};

/// A finished match as the API sends it; earlier APIs sent no [competitionSlug].
Map<String, dynamic> _match({String? competitionSlug}) => {
  'id': 'm1',
  'kickoffAt': '2026-11-28T13:00:00.000Z',
  'status': 'finished',
  'homeScore': 1,
  'awayScore': 0,
  'homeTeam': {
    'slug': 'sakhnin',
    'name': 'Bnei Sakhnin',
    'shortName': 'Sakhnin',
    'isClub': true,
  },
  'awayTeam': {'slug': 'haifa', 'name': 'Maccabi Haifa', 'shortName': 'Haifa'},
  'competition': 'Israeli Premier League',
  'competitionSlug': ?competitionSlug,
};

MatchView _finished(DateTime kickoff) => MatchView(
  id: 'm1',
  kickoffAt: kickoff,
  status: MatchStatus.finished,
  homeTeam: const MatchTeam(
    slug: 'sakhnin',
    name: 'Bnei Sakhnin',
    shortName: 'Sakhnin',
    isClub: true,
  ),
  awayTeam: const MatchTeam(
    slug: 'haifa',
    name: 'Maccabi Haifa',
    shortName: 'Haifa',
    isClub: false,
  ),
  homeScore: 1,
  awayScore: 0,
);

void main() {
  group('matchDetailValidUntil', () {
    final kickoff = DateTime.utc(2026, 11, 28, 13);

    test(
      'keeps a match from more than three days ago for a week, not a month',
      () {
        final fetchedAt = DateTime.utc(2026, 12, 6, 22);
        expect(
          matchDetailValidUntil(
            fetchedAt: fetchedAt,
            match: _finished(kickoff),
          ),
          fetchedAt.add(const Duration(days: 7)),
        );
      },
    );

    test('asks again within hours while the provider may still correct it', () {
      final fetchedAt = DateTime.utc(2026, 11, 29, 9);
      expect(
        matchDetailValidUntil(fetchedAt: fetchedAt, match: _finished(kickoff)),
        fetchedAt.add(const Duration(hours: 3)),
      );
    });

    test('never keeps a match that is not over', () {
      final live = MatchView(
        id: 'm1',
        kickoffAt: kickoff,
        status: MatchStatus.live,
        homeTeam: _finished(kickoff).homeTeam,
        awayTeam: _finished(kickoff).awayTeam,
      );
      expect(matchDetailValidUntil(fetchedAt: kickoff, match: live), isNull);
    });
  });

  group('MatchesRepository.detail', () {
    late Directory folder;
    late ResponseStore store;
    late _Adapter adapter;
    late MatchesRepository repository;
    final now = DateTime.utc(2026, 12, 6, 22);

    setUp(() {
      folder = Directory.systemTemp.createTempSync('match-detail-cache');
      store = ResponseStore(directory: () async => folder);
      adapter = _Adapter();
      repository = MatchesRepository(
        ApiClient(
          baseUrl: 'http://api.test',
          storage: _Storage(),
          dio: Dio()..httpClientAdapter = adapter,
        ),
        store: store,
        now: () => now,
      );
    });

    tearDown(() => folder.deleteSync(recursive: true));

    test('leaves behind copies saved before lineups had kit photos, or before a '
        'match named its competition', () async {
      // What earlier builds kept, under their keys: no photo, then the feed's photos only,
      // then no competition key for the badge over the score.
      for (final key in [
        'match.m1.en',
        'match.v2.m1.en',
        'match.v3.m1.en',
        'match.v4.m1.en',
      ]) {
        await store.write(
          key,
          _detail(),
          fetchedAt: now.subtract(const Duration(days: 1)),
          validUntil: now.add(const Duration(days: 6)),
        );
      }

      final detail = await repository.detail('m1', 'en');

      expect(adapter.requests, 1);
      expect(detail.homeLineup.single.photoUrl, isNotNull);
      expect(detail.match.competitionSlug, 'israeli-premier-league');
    });

    test('draws a finished match from the phone once it has it', () async {
      await repository.detail('m1', 'en');
      final again = await repository.detail('m1', 'en');

      expect(adapter.requests, 1);
      expect(again.homeLineup.single.photoUrl, isNotNull);
    });

    test('a pull to refresh always asks', () async {
      await repository.detail('m1', 'en');
      await repository.detail('m1', 'en', force: true);

      expect(adapter.requests, 2);
    });
  });

  group('copies saved before a match named its competition', () {
    late Directory folder;
    late ResponseStore store;
    late _ListsAdapter adapter;
    late MatchesRepository repository;
    final now = DateTime.utc(2026, 12, 6, 22);

    setUp(() {
      folder = Directory.systemTemp.createTempSync('matches-lists-cache');
      store = ResponseStore(directory: () async => folder);
      adapter = _ListsAdapter();
      repository = MatchesRepository(
        ApiClient(
          baseUrl: 'http://api.test',
          storage: _Storage(),
          dio: Dio()..httpClientAdapter = adapter,
        ),
        store: store,
        now: () => now,
      );
    });

    tearDown(() => folder.deleteSync(recursive: true));

    test('are left behind by the fixtures and results, which would draw the '
        "trophy for the league's badge", () async {
      await store.write(
        'matchday.en',
        {
          'next': null,
          'fixtures': <Object>[],
          'results': [_match()],
        },
        fetchedAt: now.subtract(const Duration(hours: 1)),
        validUntil: now.add(const Duration(hours: 5)),
      );

      final day = await repository.matchday('en');

      expect(adapter.paths, hasLength(3));
      expect(day.results.single.competitionSlug, 'israeli-premier-league');
    });

    test(
      "are left behind by the table, whose header shows the league's badge",
      () async {
        await store.write(
          'standings.en',
          {
            'competition': 'Israeli Premier League',
            'season': '2026/27',
            'rows': <Object>[],
          },
          fetchedAt: now.subtract(const Duration(hours: 1)),
          validUntil: now.add(const Duration(hours: 11)),
        );

        final table = await repository.standings('en');

        expect(adapter.paths, ['/api/v1/football/standings']);
        expect(table.competitionSlug, 'israeli-premier-league');
      },
    );

    test('the copies saved now are used until they are due', () async {
      await repository.matchday('en');
      await repository.standings('en');
      final asked = adapter.paths.length;

      final day = await repository.matchday('en');
      final table = await repository.standings('en');

      expect(adapter.paths, hasLength(asked));
      expect(day.results.single.competitionSlug, 'israeli-premier-league');
      expect(table.competitionSlug, 'israeli-premier-league');
    });
  });
}
