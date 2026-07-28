import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Token storage.
///
/// Keychain on iOS, EncryptedSharedPreferences on Android — never SharedPreferences
/// plain, which is world-readable on a rooted device. A refresh token is a long-lived
/// credential; it gets the same protection a password would.
class TokenStorage {
  const TokenStorage(this._storage);

  final FlutterSecureStorage _storage;

  static const _access = 'sakhnin.access_token';
  static const _refresh = 'sakhnin.refresh_token';

  factory TokenStorage.standard() => const TokenStorage(
        FlutterSecureStorage(
          // Android encrypts via the plugin's own ciphers now; the old
          // encryptedSharedPreferences flag is deprecated and ignored.
          iOptions: IOSOptions(accessibility: KeychainAccessibility.first_unlock),
        ),
      );

  Future<String?> readAccessToken() => _storage.read(key: _access);
  Future<String?> readRefreshToken() => _storage.read(key: _refresh);

  Future<void> save({required String accessToken, required String refreshToken}) async {
    await _storage.write(key: _access, value: accessToken);
    await _storage.write(key: _refresh, value: refreshToken);
  }

  Future<void> clear() async {
    await _storage.delete(key: _access);
    await _storage.delete(key: _refresh);
  }
}
