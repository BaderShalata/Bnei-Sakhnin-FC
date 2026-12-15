import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/core/api/api_client.dart';
import 'package:sakhnin_mobile/core/api/api_exception.dart';
import 'package:sakhnin_mobile/core/storage/token_storage.dart';
import 'package:sakhnin_mobile/features/matches/data/matches_repository.dart';

/// The next-match answer between seasons.
///
/// GET /football/next-match returns null when there is no next match, and NestJS sends a
/// null as a 200 with no body and no content type. Dio does not treat that as JSON and hands
/// the client an empty string — and the repository, which only checked for null, cast that
/// string to a Map and threw. The Matches tab sat on its skeleton for good and the countdown
/// appeared nowhere. These run the answer through the real client and a fake transport, so
/// they fail if either the repository or the client's decoding regresses.
class _Adapter implements HttpClientAdapter {
  _Adapter(this.respond);

  final ResponseBody Function() respond;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async => respond();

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

MatchesRepository _repository(ResponseBody Function() respond) {
  final dio = Dio()..httpClientAdapter = _Adapter(respond);
  return MatchesRepository(
    ApiClient(baseUrl: 'http://api.test', storage: _Storage(), dio: dio),
  );
}

const _match = {
  'id': 'm1',
  'kickoffAt': '2026-12-12T18:00:00.000Z',
  'status': 'scheduled',
  'competition': "Ligat ha'Al",
  'competitionSlug': 'israeli-premier-league',
  'round': 'Round 14',
  'venueName': 'Doha Stadium',
  'homeTeam': {
    'slug': 'sakhnin',
    'name': 'Bnei Sakhnin',
    'shortName': 'Sakhnin',
    'isClub': true,
  },
  'awayTeam': {'slug': 'visitors', 'name': 'Visitors', 'shortName': 'Visitors'},
};

void main() {
  group('MatchesRepository.nextMatch', () {
    test('an empty 200 is "no next match", not a crash', () async {
      // Exactly what NestJS sends for a null: no body, no content type.
      final repo = _repository(() => ResponseBody.fromString('', 200));
      expect(await repo.nextMatch('ar'), isNull);
    });

    test('the client really does hand over an empty string for it', () async {
      // Why a null check alone was not enough. If this ever starts returning null, the
      // transport changed, and the repository's string handling is merely belt and braces.
      final dio = Dio()
        ..httpClientAdapter = _Adapter(() => ResponseBody.fromString('', 200));
      final client = ApiClient(
        baseUrl: 'http://api.test',
        storage: _Storage(),
        dio: dio,
      );
      expect(
        await client.get<dynamic>('/football/next-match', authenticated: false),
        '',
      );
    });

    test('a JSON null is also no next match', () async {
      final repo = _repository(
        () => ResponseBody.fromString(
          'null',
          200,
          headers: {
            Headers.contentTypeHeader: [Headers.jsonContentType],
          },
        ),
      );
      expect(await repo.nextMatch('ar'), isNull);
    });

    test('a match is read as a match', () async {
      final repo = _repository(
        () => ResponseBody.fromString(
          jsonEncode(_match),
          200,
          headers: {
            Headers.contentTypeHeader: [Headers.jsonContentType],
          },
        ),
      );
      final match = await repo.nextMatch('ar');
      expect(match, isNotNull);
      expect(match!.homeTeam.shortName, 'Sakhnin');
      expect(match.awayTeam.shortName, 'Visitors');
      expect(match.venueName, 'Doha Stadium');
      expect(match.competitionSlug, 'israeli-premier-league');
    });
  });

  group('MatchesRepository.nextMatchFrom', () {
    test('reads blank text as null', () {
      expect(MatchesRepository.nextMatchFrom(null), isNull);
      expect(MatchesRepository.nextMatchFrom(''), isNull);
      expect(MatchesRepository.nextMatchFrom('  \n'), isNull);
    });

    test('decodes JSON the transport left as text', () {
      final match = MatchesRepository.nextMatchFrom(jsonEncode(_match));
      expect(match?.id, 'm1');
    });

    test('turns anything else into an API error the screen can show', () {
      expect(
        () => MatchesRepository.nextMatchFrom('<html>gateway</html>'),
        throwsA(isA<ApiException>()),
      );
      expect(
        () => MatchesRepository.nextMatchFrom(const [1, 2]),
        throwsA(isA<ApiException>()),
      );
    });
  });
}
