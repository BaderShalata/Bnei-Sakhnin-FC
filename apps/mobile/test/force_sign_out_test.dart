import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/core/api/api_client.dart';
import 'package:sakhnin_mobile/core/storage/token_storage.dart';
import 'package:sakhnin_mobile/features/auth/data/auth_controller.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:sakhnin_mobile/features/auth/data/auth_repository.dart';
import 'package:sakhnin_mobile/features/shop/data/shop_repository.dart';
import 'package:sakhnin_mobile/features/settings/data/settings_repository.dart';

/// Signing out when the server has revoked the session.
///
/// `forceSignOut` is the path taken when a refresh fails — a revoked session, or **reuse
/// detection**, which is the server concluding the refresh token was probably stolen. It set
/// the state and stopped there, leaving the dead token pair in secure storage.
///
/// That is the opposite of what the deliberate sign-out does: `logout()` clears storage even
/// when the network call fails, on the stated grounds that "leaving them because the network
/// was down is how a shared device leaks a session". Two sign-out paths, and the one that
/// kept the credentials was the one reached by suspected theft.
class _RecordingStorage implements TokenStorage {
  String? access = 'stale-access';
  String? refresh = 'stale-refresh';
  int clears = 0;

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
    clears += 1;
    access = null;
    refresh = null;
  }

  @override
  Future<String> deviceIdentifier() async => 'device-under-test';
}

void main() {
  late _RecordingStorage storage;
  late AuthController controller;

  setUp(() {
    storage = _RecordingStorage();
    final client = ApiClient(baseUrl: 'http://api.test', storage: storage);
    controller = AuthController(
      AuthRepository(client, storage),
      client,
      storage,
      SettingsRepository(client),
      // The basket merge is a side effect of signing in; these tests never sign in, so a
      // repository over the same stub client is enough to construct the controller.
      ShopRepository(client, const BasketToken(FlutterSecureStorage())),
    );
  });

  test('a revoked session clears the stored tokens', () async {
    // The whole finding. Revoked server-side means they cannot be used against this API,
    // but credentials from a suspected compromise must not stay on the device.
    await controller.forceSignOut();

    expect(storage.clears, greaterThanOrEqualTo(1));
    expect(await storage.readAccessToken(), isNull);
    expect(await storage.readRefreshToken(), isNull);
  });

  test(
    'and says so, rather than dropping the supporter on a blank sign-in screen',
    () async {
      await controller.forceSignOut();

      final state = controller.state;
      expect(state, isA<AuthSignedOut>());
      expect((state as AuthSignedOut).message, isNotNull);
    },
  );

  test('the state changes before the storage write, not after', () async {
    // A slow or failing secure-storage write must not delay the screen the supporter needs
    // to see. Asserted by checking the state is already correct without awaiting.
    final pending = controller.forceSignOut();

    expect(controller.state, isA<AuthSignedOut>());
    await pending;
  });
}
