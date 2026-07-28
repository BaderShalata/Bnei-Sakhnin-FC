import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:uuid/uuid.dart';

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
  static const _deviceId = 'sakhnin.device_id';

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
    // The device identifier deliberately survives sign-out. It identifies the
    // installation, not the person, so regenerating it on every sign-out would create a
    // new device row each time and leave a trail of orphans that notifications are still
    // addressed to.
  }

  /// A stable identifier for this installation.
  ///
  /// Generated once and kept in the keychain. Not a hardware identifier: those are
  /// restricted, change across reinstalls anyway, and would let the same physical device
  /// be correlated across accounts, which is more than notification delivery needs.
  Future<String> deviceIdentifier() async {
    final existing = await _storage.read(key: _deviceId);
    if (existing != null) return existing;

    final generated = const Uuid().v4();
    await _storage.write(key: _deviceId, value: generated);
    return generated;
  }
}
