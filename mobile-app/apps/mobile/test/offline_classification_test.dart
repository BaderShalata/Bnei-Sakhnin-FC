import 'dart:io';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/core/api/api_client.dart';
import 'package:sakhnin_mobile/core/api/api_exception.dart';
import 'package:sakhnin_mobile/core/storage/token_storage.dart';

/// Offline against "something went wrong".
///
/// Every screen picks its state from this one distinction — `OfflineView` when the
/// supporter has no usable connection, `ErrorView` otherwise. The screens were all correct;
/// the predicate behind them was not.
///
/// It recognised a refused connection and a connect timeout, and nothing else. **A
/// congested stadium network does not refuse connections — it opens one and then crawls**,
/// which arrives as a receive timeout twenty seconds later and was classified as a server
/// problem. Thirty thousand people on one cell at kick-off is the single most likely
/// failure this app will ever see, and it produced the message that explains least.
///
/// Getting this wrong is invisible in use: an error state still appears, so nothing looks
/// broken. Only the words are wrong, and only for the people least able to do anything
/// about it.
DioException _dio(DioExceptionType type, {Object? error}) => DioException(
  requestOptions: RequestOptions(path: '/content/articles'),
  type: type,
  error: error,
);

class _ThrowingAdapter implements HttpClientAdapter {
  _ThrowingAdapter(this.toThrow);

  final DioException toThrow;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) => Future.error(toThrow);

  @override
  void close({bool force = false}) {}
}

class _NoTokens implements TokenStorage {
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

void main() {
  group('a supporter with no usable connection', () {
    test('a response that never arrives is offline, not a server error', () {
      // The one that matters. The connection opened, so nothing was refused — the network
      // is simply too congested to deliver a response.
      expect(isTransportOffline(_dio(DioExceptionType.receiveTimeout)), isTrue);
    });

    test('a request that cannot be sent is offline too', () {
      expect(isTransportOffline(_dio(DioExceptionType.sendTimeout)), isTrue);
    });

    test('a connection that never opens is offline', () {
      expect(
        isTransportOffline(_dio(DioExceptionType.connectionTimeout)),
        isTrue,
      );
      expect(
        isTransportOffline(_dio(DioExceptionType.connectionError)),
        isTrue,
      );
    });

    test('a captive portal is offline', () {
      // Stadium wifi, a café, a hotel. The portal intercepts TLS, so this surfaces as a
      // certificate problem rather than anything that looks network-shaped — and the
      // supporter's actual problem is that they have not signed in to the wifi.
      expect(isTransportOffline(_dio(DioExceptionType.badCertificate)), isTrue);
      expect(
        isTransportOffline(
          _dio(
            DioExceptionType.unknown,
            error: const HandshakeException('bad cert'),
          ),
        ),
        isTrue,
      );
    });

    test('a socket failure wrapped in unknown is offline', () {
      expect(
        isTransportOffline(
          _dio(
            DioExceptionType.unknown,
            error: const SocketException('no route to host'),
          ),
        ),
        isTrue,
      );
    });
  });

  group('and one that is genuinely not the network', () {
    test('a bad response is not offline', () {
      // A 500 from a reachable server. Telling the supporter to check their connection
      // would send them to restart a router that is working perfectly.
      expect(isTransportOffline(_dio(DioExceptionType.badResponse)), isFalse);
    });

    test('a cancelled request is not offline', () {
      expect(isTransportOffline(_dio(DioExceptionType.cancel)), isFalse);
    });

    test(
      'an unknown failure with nothing network-shaped in it is not offline',
      () {
        expect(
          isTransportOffline(
            _dio(DioExceptionType.unknown, error: FormatException('bad json')),
          ),
          isFalse,
        );
        expect(isTransportOffline(_dio(DioExceptionType.unknown)), isFalse);
      },
    );
  });

  group('the client acts on it', () {
    // The predicate being right is worth nothing if it is not the one wired in.
    Future<ApiErrorCode> codeFor(DioException thrown) async {
      final dio = Dio()..httpClientAdapter = _ThrowingAdapter(thrown);
      final client = ApiClient(
        baseUrl: 'http://api.test',
        storage: _NoTokens(),
        dio: dio,
      );
      try {
        await client.get<dynamic>('/content/articles', authenticated: false);
        fail('expected the request to throw');
      } on ApiException catch (e) {
        return e.code;
      }
    }

    test('a receive timeout reaches the screen as offline', () async {
      expect(
        await codeFor(_dio(DioExceptionType.receiveTimeout)),
        ApiErrorCode.offline,
      );
    });

    test(
      'a bad response still reaches the screen as a server problem',
      () async {
        expect(
          await codeFor(_dio(DioExceptionType.badResponse)),
          ApiErrorCode.internal,
        );
      },
    );
  });
}
