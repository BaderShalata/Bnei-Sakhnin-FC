import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/core/api/api_client.dart';
import 'package:sakhnin_mobile/core/api/api_exception.dart';
import 'package:sakhnin_mobile/core/storage/token_storage.dart';

/// The session refresh path.
///
/// This is the most consequential client-side logic in the app and it had no tests. The
/// property that matters is not "a 401 refreshes" — it is that **five simultaneous 401s
/// cause exactly one refresh**. The API rotates refresh tokens and revokes the whole
/// family when an already-rotated one is presented, so a client that fires five refreshes
/// looks exactly like token theft and signs the supporter out of every device they own.
///
/// The single-flight lock that prevents that is four lines and easy to lose in a refactor,
/// which is why it is asserted here rather than only described in a comment.

/// Records every request and answers from a script.
class _FakeAdapter implements HttpClientAdapter {
  _FakeAdapter(this.handler);

  final Future<ResponseBody> Function(RequestOptions options) handler;
  final List<String> requests = [];

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) {
    requests.add(options.path);
    return handler(options);
  }

  @override
  void close({bool force = false}) {}
}

ResponseBody _json(int status, Map<String, dynamic> body) =>
    ResponseBody.fromString(
      jsonEncode(body),
      status,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );

class _FakeStorage implements TokenStorage {
  String? access = 'stale-access';
  String? refresh = 'refresh-1';
  int saves = 0;

  @override
  Future<String?> readAccessToken() async => access;

  @override
  Future<String?> readRefreshToken() async => refresh;

  @override
  Future<void> save({
    required String accessToken,
    required String refreshToken,
  }) async {
    access = accessToken;
    refresh = refreshToken;
    saves += 1;
  }

  @override
  Future<void> clear() async {
    access = null;
    refresh = null;
  }

  @override
  Future<String> deviceIdentifier() async => 'device-under-test';
}

({ApiClient client, _FakeAdapter adapter, _FakeStorage storage}) _build(
  Future<ResponseBody> Function(RequestOptions, _FakeStorage) handler,
) {
  final storage = _FakeStorage();
  final dio = Dio();
  late _FakeAdapter adapter;
  adapter = _FakeAdapter((options) => handler(options, storage));
  dio.httpClientAdapter = adapter;
  final client = ApiClient(
    baseUrl: 'http://api.test',
    storage: storage,
    dio: dio,
  );
  return (client: client, adapter: adapter, storage: storage);
}

void main() {
  group('ApiClient session refresh', () {
    test('a 401 refreshes once and replays the original request', () async {
      var refreshed = false;
      final h = _build((options, storage) async {
        if (options.path == '/auth/refresh') {
          refreshed = true;
          return _json(200, {
            'accessToken': 'fresh-access',
            'refreshToken': 'refresh-2',
          });
        }
        return refreshed
            ? _json(200, {'ok': true})
            : _json(401, {
                'error': {
                  'code': 'AUTHENTICATION_REQUIRED',
                  'message': 'expired',
                },
              });
      });

      final result = await h.client.get<Map<String, dynamic>>('/me');

      expect(result['ok'], true);
      expect(h.adapter.requests, ['/me', '/auth/refresh', '/me']);
      // The rotated token is kept. Keeping the old one would present an already-rotated
      // token on the next refresh, which the API treats as theft.
      expect(h.storage.refresh, 'refresh-2');
    });

    test('five simultaneous 401s cause exactly one refresh', () async {
      // The property the whole design exists for. Without the lock this is five
      // refreshes, four of which present an already-rotated token — indistinguishable
      // from theft, and the API revokes the family and signs the supporter out
      // everywhere.
      final refreshGate = Completer<void>();
      var refreshCount = 0;
      var refreshDone = false;

      final h = _build((options, storage) async {
        if (options.path == '/auth/refresh') {
          refreshCount += 1;
          await refreshGate.future;
          refreshDone = true;
          return _json(200, {
            'accessToken': 'fresh-access',
            'refreshToken': 'refresh-2',
          });
        }
        return refreshDone
            ? _json(200, {'ok': true})
            : _json(401, {
                'error': {
                  'code': 'AUTHENTICATION_REQUIRED',
                  'message': 'expired',
                },
              });
      });

      final calls = List.generate(
        5,
        (i) => h.client.get<Map<String, dynamic>>('/thing/$i'),
      );
      // Let all five reach their 401 and queue behind the lock before releasing it.
      await Future<void>.delayed(Duration.zero);
      refreshGate.complete();
      final results = await Future.wait(calls);

      expect(refreshCount, 1);
      expect(results.every((r) => r['ok'] == true), isTrue);
      expect(h.storage.saves, 1);
    });

    test('a failed refresh ends the session once, and says so', () async {
      var expiredCalls = 0;
      final h = _build((options, storage) async {
        if (options.path == '/auth/refresh') {
          return _json(401, {
            'error': {'code': 'AUTHENTICATION_REQUIRED', 'message': 'revoked'},
          });
        }
        return _json(401, {
          'error': {'code': 'AUTHENTICATION_REQUIRED', 'message': 'expired'},
        });
      });
      h.client.onSessionExpired = () => expiredCalls += 1;

      await expectLater(
        h.client.get<Map<String, dynamic>>('/me'),
        throwsA(
          isA<ApiException>().having(
            (e) => e.code,
            'code',
            ApiErrorCode.authenticationRequired,
          ),
        ),
      );
      expect(expiredCalls, 1);
    });

    test('a 401 on the replay does not loop', () async {
      // A server that keeps returning 401 after a successful refresh must end the request,
      // not spin. The retry flag is what stops it, and nothing else would.
      final h = _build((options, storage) async {
        if (options.path == '/auth/refresh') {
          return _json(200, {
            'accessToken': 'fresh-access',
            'refreshToken': 'refresh-2',
          });
        }
        return _json(401, {
          'error': {'code': 'AUTHENTICATION_REQUIRED', 'message': 'still no'},
        });
      });

      await expectLater(
        h.client.get<Map<String, dynamic>>('/me'),
        throwsA(isA<ApiException>()),
      );
      // Original, refresh, replay. A fourth entry would mean it was looping.
      expect(h.adapter.requests, ['/me', '/auth/refresh', '/me']);
    });

    test('an unauthenticated request is never refreshed', () async {
      // The public feed 401ing would mean something else is wrong; burning a refresh on
      // it would be a wasted rotation and, if it failed, would sign out a reader who was
      // never signed in.
      final h = _build(
        (options, storage) async => _json(401, {
          'error': {'code': 'AUTHENTICATION_REQUIRED', 'message': 'nope'},
        }),
      );

      await expectLater(
        h.client.get<Map<String, dynamic>>(
          '/content/articles',
          authenticated: false,
        ),
        throwsA(isA<ApiException>()),
      );
      expect(h.adapter.requests, ['/content/articles']);
    });

    test('no refresh token means no refresh attempt', () async {
      final h = _build(
        (options, storage) async => _json(401, {
          'error': {'code': 'AUTHENTICATION_REQUIRED', 'message': 'expired'},
        }),
      );
      h.storage.refresh = null;

      await expectLater(
        h.client.get<Map<String, dynamic>>('/me'),
        throwsA(isA<ApiException>()),
      );
      expect(h.adapter.requests, ['/me']);
    });

    test('a connection failure is offline, not an error', () async {
      // Distinct on purpose: "no connection" is actionable by the supporter and
      // "something went wrong" is not, and telling them the wrong one wastes their time.
      final h = _build(
        (options, storage) async => throw DioException(
          requestOptions: options,
          type: DioExceptionType.connectionError,
        ),
      );

      await expectLater(
        h.client.get<Map<String, dynamic>>('/me'),
        throwsA(
          isA<ApiException>().having(
            (e) => e.code,
            'code',
            ApiErrorCode.offline,
          ),
        ),
      );
    });
  });
}
