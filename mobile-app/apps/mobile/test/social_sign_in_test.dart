import 'dart:convert';
import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:sakhnin_mobile/core/api/api_client.dart';
import 'package:sakhnin_mobile/core/api/api_exception.dart';
import 'package:sakhnin_mobile/core/api/server_events.dart';
import 'package:sakhnin_mobile/core/storage/token_storage.dart';
import 'package:sakhnin_mobile/features/auth/data/auth_controller.dart';
import 'package:sakhnin_mobile/features/auth/data/auth_repository.dart';
import 'package:sakhnin_mobile/features/auth/data/firebase_social_identity.dart';
import 'package:sakhnin_mobile/features/auth/data/social_sign_in.dart';
import 'package:sakhnin_mobile/features/settings/data/settings_repository.dart';
import 'package:sakhnin_mobile/features/shop/data/shop_repository.dart';

/// Signing in with Google or Apple, below the buttons.
///
/// Firebase is kept only as the upstream identity provider (ARCHITECTURE.md §8.1): its ID
/// token is exchanged once at `/auth/social` for the API's own session, and Firebase is not
/// in the request path afterwards. Three properties carry that, and each is easy to lose in
/// a refactor without anything visibly breaking:
///
/// - the exchange stores the pair exactly as login does, and then runs the same steps the
///   email path runs, so a Google supporter does not quietly miss device registration or
///   the basket merge;
/// - Firebase is signed out after the exchange on every path, failures included;
/// - every refusal reaches the screen as a failure it has words for, never as `internal`.
///
/// None of it needs Firebase: the identity is faked, and so is the API client.

/// A shared record of what happened, in order, across the fake API and the fake identity.
typedef _Log = List<String>;

/// Answers like the API and records every request into the shared log.
class _FakeApi implements ApiClient {
  _FakeApi(this._log, this._answer);

  final _Log _log;

  /// The response body for a request, or an [ApiException] to throw instead.
  final Object? Function(String method, String path) _answer;

  final requests =
      <({String method, String path, Object? body, bool authenticated})>[];

  @override
  void Function()? onSessionExpired;

  Future<T> _request<T>(
    String method,
    String path,
    Object? body,
    bool authenticated,
  ) async {
    requests.add((
      method: method,
      path: path,
      body: body,
      authenticated: authenticated,
    ));
    _log.add('$method $path');
    final answer = _answer(method, path);
    if (answer is ApiException) throw answer;
    return answer as T;
  }

  @override
  Future<T> get<T>(
    String path, {
    bool authenticated = true,
    Map<String, String>? headers,
  }) => _request<T>('GET', path, null, authenticated);

  @override
  Future<T> post<T>(
    String path, {
    Object? body,
    bool authenticated = true,
    Map<String, String>? headers,
  }) => _request<T>('POST', path, body, authenticated);

  @override
  Future<T> patch<T>(
    String path, {
    Object? body,
    bool authenticated = true,
    Map<String, String>? headers,
  }) => _request<T>('PATCH', path, body, authenticated);

  @override
  Future<T> put<T>(
    String path, {
    Object? body,
    bool authenticated = true,
    Map<String, String>? headers,
  }) => _request<T>('PUT', path, body, authenticated);

  @override
  Future<T> delete<T>(
    String path, {
    bool authenticated = true,
    Map<String, String>? headers,
  }) => _request<T>('DELETE', path, null, authenticated);

  /// No live connection in these tests.
  @override
  Stream<ServerEvent> events(
    String path, {
    Duration idleTimeout = ApiClient.eventStreamIdleTimeout,
  }) => const Stream.empty();
}

/// The API on a good day.
Object? _happyApi(String method, String path) => switch (path) {
  '/auth/social' => <String, dynamic>{
    'accessToken': 'api-access',
    'refreshToken': 'api-refresh',
    'expiresIn': 900,
  },
  '/auth/me' => <String, dynamic>{
    'id': 'user-1',
    'email': 'fan@example.com',
    'displayName': 'Fan',
    'permissions': <dynamic>[],
  },
  _ => <String, dynamic>{},
};

/// The API refusing the exchange the way ApiClient would surface it.
Object? Function(String, String) _refusingApi(
  String wireCode, {
  ApiErrorCode? code,
}) =>
    (method, path) => path == '/auth/social'
    ? ApiException(
        code ?? ApiErrorCode.fromWire(wireCode),
        'refused',
        wireCode: wireCode,
      )
    : _happyApi(method, path);

class _FakeStorage implements TokenStorage {
  String? access;
  String? refresh;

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
  }

  @override
  Future<void> clear() async {
    access = null;
    refresh = null;
  }

  @override
  Future<String> deviceIdentifier() async => 'device-under-test';
}

/// Stands in for Firebase, Google and Apple.
class _FakeIdentity implements SocialIdentity {
  _FakeIdentity(this._log, {this.failure});

  final _Log _log;
  final SocialSignInFailure? failure;
  int firebaseSignOuts = 0;
  int signOuts = 0;

  @override
  Future<String> signIn(SocialProvider provider) async {
    _log.add('provider ${provider.name}');
    final failure = this.failure;
    if (failure != null) throw SocialSignInException(provider, failure);
    return 'firebase-id-token';
  }

  @override
  Future<void> endFirebaseSession() async {
    firebaseSignOuts += 1;
    _log.add('firebase signed out');
  }

  @override
  Future<void> signOut() async {
    signOuts += 1;
    _log.add('providers signed out');
  }
}

/// Lets the unawaited side effects of signing in — device registration, the basket merge
/// — run to completion.
Future<void> _settle() async {
  for (var i = 0; i < 20; i++) {
    await Future<void>.delayed(Duration.zero);
  }
}

void main() {
  late _Log log;
  late _FakeStorage storage;

  setUp(() {
    log = [];
    storage = _FakeStorage();
    // The basket token lives in secure storage; an in-memory one lets the merge run.
    FlutterSecureStorage.setMockInitialValues({});
  });

  Future<AuthController> controllerWith(
    _FakeApi api, {
    SocialIdentity? social,
  }) async {
    final controller = AuthController(
      AuthRepository(api, storage),
      api,
      storage,
      SettingsRepository(api),
      ShopRepository(api, const BasketToken(FlutterSecureStorage())),
      social: social,
    );
    // Let the cold-start restore settle first, so it cannot land on top of the test.
    await _settle();
    log.clear();
    return controller;
  }

  group('the exchange', () {
    test(
      'sends the Firebase token to /auth/social unauthenticated and stores the pair',
      () async {
        final api = _FakeApi(log, _happyApi);

        await AuthRepository(
          api,
          storage,
        ).socialSignIn(idToken: 'firebase-id-token', locale: 'he');

        final request = api.requests.single;
        expect(request.method, 'POST');
        expect(request.path, '/auth/social');
        // There is no session yet, and sending a stale one would be worse than none.
        expect(request.authenticated, isFalse);
        expect(request.body, {'idToken': 'firebase-id-token', 'locale': 'he'});
        // Stored exactly as login stores it, so nothing downstream can tell the difference.
        expect(storage.access, 'api-access');
        expect(storage.refresh, 'api-refresh');
      },
    );

    test('leaves out a locale the API would reject', () async {
      // The locale only matters for a brand-new account. Sending one the API refuses
      // would turn a good sign-in into a validation error over it.
      final api = _FakeApi(log, _happyApi);
      final repository = AuthRepository(api, storage);

      await repository.socialSignIn(idToken: 't', locale: 'fr');
      await repository.socialSignIn(idToken: 't');

      expect(api.requests.map((r) => r.body), [
        {'idToken': 't'},
        {'idToken': 't'},
      ]);
    });
  });

  group('signing in with a provider', () {
    test('runs the steps the email path runs, after Firebase has gone', () async {
      final api = _FakeApi(log, _happyApi);
      final identity = _FakeIdentity(log);
      final controller = await controllerWith(api, social: identity);

      await controller.signInWithSocial(SocialProvider.google, locale: 'en');
      await _settle();

      final state = controller.state;
      expect(state, isA<AuthSignedIn>());
      expect((state as AuthSignedIn).user.id, 'user-1');
      expect(storage.access, 'api-access');
      // Firebase is signed out straight after the exchange and before anything else asks
      // the API for anything: after that it is in nobody's request path.
      expect(log.take(4), [
        'provider google',
        'POST /auth/social',
        'firebase signed out',
        'GET /auth/me',
      ]);
      expect(identity.firebaseSignOuts, 1);
      // The same side effects an email sign-in has.
      expect(log, contains('POST /me/devices'));
      expect(log, contains('POST /shop/cart/merge?locale=ar'));
    });

    const refusals = {
      'SOCIAL_SIGN_IN_UNAVAILABLE': SocialSignInFailure.unavailable,
      // Google's key server out of reach for a moment: the same 503 and the same member
      // of the shared taxonomy as the line above, and the opposite advice.
      'SERVICE_UNAVAILABLE': SocialSignInFailure.temporarilyUnavailable,
      'INVALID_SOCIAL_TOKEN': SocialSignInFailure.invalidToken,
      'SOCIAL_EMAIL_REQUIRED': SocialSignInFailure.emailRequired,
      // A suspended or deleted account answers exactly as login does.
      'AUTHENTICATION_REQUIRED': SocialSignInFailure.accountUnavailable,
      'RATE_LIMITED': SocialSignInFailure.rateLimited,
      'INTERNAL_ERROR': SocialSignInFailure.failed,
    };

    for (final MapEntry(key: wireCode, value: failure) in refusals.entries) {
      test(
        '$wireCode becomes ${failure.name}, and Firebase still signs out',
        () async {
          final api = _FakeApi(log, _refusingApi(wireCode));
          final identity = _FakeIdentity(log);
          final controller = await controllerWith(api, social: identity);

          await expectLater(
            controller.signInWithSocial(SocialProvider.apple),
            throwsA(
              isA<SocialSignInException>()
                  .having((e) => e.failure, 'failure', failure)
                  .having((e) => e.provider, 'provider', SocialProvider.apple),
            ),
          );

          expect(identity.firebaseSignOuts, 1);
          expect(controller.state, isA<AuthSignedOut>());
          expect(storage.access, isNull);
          expect(log, isNot(contains('GET /auth/me')));
        },
      );
    }

    test('no connection is said as such, not as a failure', () async {
      final api = _FakeApi(
        log,
        (method, path) => path == '/auth/social'
            ? const ApiException(ApiErrorCode.offline, 'No connection.')
            : _happyApi(method, path),
      );
      final controller = await controllerWith(api, social: _FakeIdentity(log));

      await expectLater(
        controller.signInWithSocial(SocialProvider.google),
        throwsA(
          isA<SocialSignInException>().having(
            (e) => e.failure,
            'failure',
            SocialSignInFailure.offline,
          ),
        ),
      );
    });

    test('cancelling at the provider asks nothing of the API', () async {
      final api = _FakeApi(log, _happyApi);
      final controller = await controllerWith(
        api,
        social: _FakeIdentity(log, failure: SocialSignInFailure.cancelled),
      );

      await expectLater(
        controller.signInWithSocial(SocialProvider.google),
        throwsA(
          isA<SocialSignInException>().having(
            (e) => e.failure,
            'failure',
            SocialSignInFailure.cancelled,
          ),
        ),
      );
      expect(api.requests, isEmpty);
      expect(controller.state, isA<AuthSignedOut>());
    });

    test('with no identity at all, it explains instead of crashing', () async {
      final controller = await controllerWith(_FakeApi(log, _happyApi));

      await expectLater(
        controller.signInWithSocial(SocialProvider.apple),
        throwsA(
          isA<SocialSignInException>().having(
            (e) => e.failure,
            'failure',
            SocialSignInFailure.notConfigured,
          ),
        ),
      );
    });

    test('signing out of the app signs out of the providers last', () async {
      final api = _FakeApi(log, _happyApi);
      final identity = _FakeIdentity(log);
      final controller = await controllerWith(api, social: identity);
      await controller.signInWithSocial(SocialProvider.google);
      await _settle();
      log.clear();

      await controller.signOut();

      expect(controller.state, isA<AuthSignedOut>());
      expect(identity.signOuts, 1);
      // After the API session is revoked: the provider is the less important of the two.
      expect(log.last, 'providers signed out');
      expect(
        log.indexOf('POST /auth/logout'),
        lessThan(log.indexOf('providers signed out')),
      );
    });

    test('a session the server ended signs out of the providers too', () async {
      final identity = _FakeIdentity(log);
      final controller = await controllerWith(
        _FakeApi(log, _happyApi),
        social: identity,
      );

      await controller.forceSignOut();

      expect(identity.signOuts, 1);
    });
  });

  group('the client keeps the API\'s own code', () {
    test('a refused token is reported without refreshing or signing out', () async {
      // The exchange is unauthenticated, so a 401 from it is about the Firebase token, not
      // about a session — refreshing would burn a rotation, and signing out would end a
      // session the supporter may not even have.
      final adapter = _ScriptedAdapter(
        (options) => _json(401, {
          'error': {'code': 'INVALID_SOCIAL_TOKEN', 'message': 'bad token'},
        }),
      );
      final client = ApiClient(
        baseUrl: 'http://api.test',
        storage: _FakeStorage()..refresh = 'refresh-1',
        dio: Dio()..httpClientAdapter = adapter,
      );
      var expired = 0;
      client.onSessionExpired = () => expired += 1;

      await expectLater(
        client.post<Map<String, dynamic>>(
          '/auth/social',
          authenticated: false,
          body: {'idToken': 't'},
        ),
        throwsA(
          isA<ApiException>().having(
            (e) => e.wireCode,
            'wireCode',
            'INVALID_SOCIAL_TOKEN',
          ),
        ),
      );
      expect(adapter.paths, ['/auth/social']);
      expect(expired, 0);
    });

    test(
      'social sign-in switched off server-side is "not available", not a retry',
      () async {
        final client = ApiClient(
          baseUrl: 'http://api.test',
          storage: _FakeStorage(),
          dio: Dio()
            ..httpClientAdapter = _ScriptedAdapter(
              (options) => _json(503, {
                'error': {
                  'code': 'SOCIAL_SIGN_IN_UNAVAILABLE',
                  'message': 'not configured',
                },
              }),
            ),
        );

        await expectLater(
          client.post<Map<String, dynamic>>(
            '/auth/social',
            authenticated: false,
          ),
          throwsA(
            isA<ApiException>()
                .having((e) => e.code, 'code', ApiErrorCode.unavailable)
                .having((e) => e.isRetryable, 'isRetryable', isFalse),
          ),
        );
      },
    );
  });

  group('configuration', () {
    const firebaseOnly = SocialSignInConfig(
      projectId: 'bnei-sakhnin',
      messagingSenderId: '1234',
      apiKey: 'shared-key',
      androidAppId: '1:1234:android:abc',
      iosAppId: '1:1234:ios:abc',
    );

    test('a build without the defines offers neither provider', () {
      const empty = SocialSignInConfig();
      for (final platform in [TargetPlatform.android, TargetPlatform.iOS]) {
        expect(empty.firebaseOptionsFor(platform), isNull);
        for (final provider in SocialProvider.values) {
          expect(empty.supports(provider, platform), isFalse);
        }
      }
    });

    test('Apple needs only Firebase; Google also needs its own client', () {
      expect(
        firebaseOnly.supports(SocialProvider.apple, TargetPlatform.android),
        isTrue,
      );
      expect(
        firebaseOnly.supports(SocialProvider.apple, TargetPlatform.iOS),
        isTrue,
      );
      expect(
        firebaseOnly.supports(SocialProvider.google, TargetPlatform.android),
        isFalse,
      );
      expect(
        firebaseOnly.supports(SocialProvider.google, TargetPlatform.iOS),
        isFalse,
      );

      const withServerClient = SocialSignInConfig(
        projectId: 'bnei-sakhnin',
        messagingSenderId: '1234',
        apiKey: 'shared-key',
        androidAppId: '1:1234:android:abc',
        iosAppId: '1:1234:ios:abc',
        googleServerClientId: 'web.apps.googleusercontent.com',
      );
      expect(
        withServerClient.supports(
          SocialProvider.google,
          TargetPlatform.android,
        ),
        isTrue,
      );
      // iOS asks for its own client by name, and the web one is not it.
      expect(
        withServerClient.supports(SocialProvider.google, TargetPlatform.iOS),
        isFalse,
      );
    });

    test('a per-platform key wins over the shared one', () {
      const config = SocialSignInConfig(
        projectId: 'bnei-sakhnin',
        messagingSenderId: '1234',
        apiKey: 'shared-key',
        androidApiKey: 'android-key',
        androidAppId: '1:1234:android:abc',
        iosAppId: '1:1234:ios:abc',
      );
      expect(
        config.firebaseOptionsFor(TargetPlatform.android)!.apiKey,
        'android-key',
      );
      expect(
        config.firebaseOptionsFor(TargetPlatform.iOS)!.apiKey,
        'shared-key',
      );
    });

    test('an unconfigured build never touches Firebase', () async {
      // Nothing here is mocked. If the identity reached for a plugin before checking its
      // settings, this would fail with a missing-plugin error, not the failure below.
      const identity = FirebaseSocialIdentity(SocialSignInConfig());

      for (final provider in SocialProvider.values) {
        await expectLater(
          identity.signIn(provider),
          throwsA(
            isA<SocialSignInException>().having(
              (e) => e.failure,
              'failure',
              SocialSignInFailure.notConfigured,
            ),
          ),
        );
      }
      // Signing out of an app that never started Firebase is a no-op, not an error.
      await identity.endFirebaseSession();
      await identity.signOut();
    });
  });

  group('a half-configured iOS build', () {
    // Everything Google on iOS needs from the defines, so only the URL scheme can be wrong.
    const iosGoogle = SocialSignInConfig(
      projectId: 'bnei-sakhnin',
      messagingSenderId: '1234',
      apiKey: 'shared-key',
      iosAppId: '1:1234:ios:abc',
      iosClientId: '1234-abc.apps.googleusercontent.com',
    );

    setUp(() => debugDefaultTargetPlatformOverride = TargetPlatform.iOS);
    tearDown(() => debugDefaultTargetPlatformOverride = null);

    test('derives the URL scheme the way Google does', () {
      expect(
        iosGoogle.googleIosUrlScheme,
        'com.googleusercontent.apps.1234-abc',
      );
      expect(const SocialSignInConfig().googleIosUrlScheme, isNull);
    });

    test(
      'without the URL scheme in Info.plist, Google is unavailable rather than a crash',
      () async {
        final asked = <String>[];
        // Nothing else is mocked: had the identity gone on to the plugin, this would end
        // in a missing-plugin failure, not in notConfigured.
        final identity = FirebaseSocialIdentity(
          iosGoogle,
          urlSchemeRegistered: (scheme) async {
            asked.add(scheme);
            return false;
          },
        );

        await expectLater(
          identity.signIn(SocialProvider.google),
          throwsA(
            isA<SocialSignInException>().having(
              (e) => e.failure,
              'failure',
              SocialSignInFailure.notConfigured,
            ),
          ),
        );
        expect(asked, ['com.googleusercontent.apps.1234-abc']);
        // Signing out does not reach for the plugin either.
        await identity.signOut();
      },
    );

    test('a check that cannot answer counts as missing', () async {
      final identity = FirebaseSocialIdentity(
        iosGoogle,
        urlSchemeRegistered: (_) async => throw const FileSystemException(),
      );
      await expectLater(
        identity.signIn(SocialProvider.google),
        throwsA(
          isA<SocialSignInException>().having(
            (e) => e.failure,
            'failure',
            SocialSignInFailure.notConfigured,
          ),
        ),
      );
    });

    test('with the scheme registered, the check lets Google through', () async {
      final identity = FirebaseSocialIdentity(
        iosGoogle,
        urlSchemeRegistered: (_) async => true,
      );
      // It goes on to start Firebase, which has no platform side in a test and fails in
      // its own way — anything but notConfigured shows the check passed.
      await expectLater(
        identity.signIn(SocialProvider.google),
        throwsA(
          isA<SocialSignInException>().having(
            (e) => e.failure,
            'failure',
            isNot(SocialSignInFailure.notConfigured),
          ),
        ),
      );
    });

    test("Apple on iOS never asks about Google's scheme", () async {
      var asked = false;
      final identity = FirebaseSocialIdentity(
        iosGoogle,
        urlSchemeRegistered: (_) async => asked = true,
      );
      await expectLater(
        identity.signIn(SocialProvider.apple),
        throwsA(isA<SocialSignInException>()),
      );
      expect(asked, isFalse);
    });

    test('finds the scheme in an XML or a binary Info.plist, in any case', () {
      const scheme = 'com.googleusercontent.apps.1234-abc';
      final xml = utf8.encode(
        '<key>CFBundleURLTypes</key><array><dict><key>CFBundleURLSchemes</key>'
        '<array><string>com.googleusercontent.apps.1234-ABC</string></array>'
        '</dict></array>',
      );
      // A binary plist stores an ASCII string as a marker byte and then its plain bytes.
      final binary = [
        0x62, 0x70, 0x6C, 0x69, 0x73, 0x74, 0x30, 0x30, // bplist00
        0x5F, 0x10, scheme.length,
        ...ascii.encode(scheme),
        0x08, 0x00,
      ];
      expect(infoPlistMentionsUrlScheme(xml, scheme), isTrue);
      expect(infoPlistMentionsUrlScheme(binary, scheme), isTrue);
      expect(
        infoPlistMentionsUrlScheme(
          utf8.encode(
            '<key>GIDClientID</key><string>1234-abc.apps.googleusercontent.com</string>',
          ),
          scheme,
        ),
        isFalse,
      );
      expect(infoPlistMentionsUrlScheme(const [], scheme), isFalse);
    });
  });

  group('provider errors', () {
    test('Firebase codes become what the supporter can do about them', () {
      const cases = {
        'canceled': SocialSignInFailure.cancelled, // Apple sheet, iOS
        'web-context-canceled':
            SocialSignInFailure.cancelled, // web flow, Android
        'web-context-cancelled': SocialSignInFailure.cancelled, // web flow, iOS
        'network-request-failed': SocialSignInFailure.offline,
        'too-many-requests': SocialSignInFailure.rateLimited,
        'user-disabled': SocialSignInFailure.accountUnavailable,
        'account-exists-with-different-credential':
            SocialSignInFailure.differentMethod,
        'operation-not-allowed': SocialSignInFailure.unavailable,
        'internal-error': SocialSignInFailure.failed,
      };
      for (final MapEntry(key: code, value: failure) in cases.entries) {
        expect(socialFailureFromFirebaseAuth(code), failure, reason: code);
      }
    });

    test('Google codes too', () {
      expect(
        socialFailureFromGoogle(GoogleSignInExceptionCode.canceled),
        SocialSignInFailure.cancelled,
      );
      expect(
        socialFailureFromGoogle(
          GoogleSignInExceptionCode.clientConfigurationError,
        ),
        SocialSignInFailure.unavailable,
      );
      expect(
        socialFailureFromGoogle(GoogleSignInExceptionCode.interrupted),
        SocialSignInFailure.failed,
      );
    });
  });
}

/// Answers every request from a script and records the paths, as api_client_test does.
class _ScriptedAdapter implements HttpClientAdapter {
  _ScriptedAdapter(this._handler);

  final ResponseBody Function(RequestOptions options) _handler;
  final paths = <String>[];

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    paths.add(options.path);
    return _handler(options);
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
