import '../../../core/api/api_client.dart';
import '../../../core/storage/token_storage.dart';

class AuthRepository {
  const AuthRepository(this._api, this._storage);

  final ApiClient _api;
  final TokenStorage _storage;

  /// Register.
  ///
  /// Returns nothing on success, and cannot fail differently for an address that already
  /// exists — the API returns an identical 202 either way, deliberately, so the supporter
  /// base cannot be enumerated. The user is told to check their email in both cases,
  /// which is true in both cases.
  Future<void> register({
    required String email,
    required String password,
    String? displayName,
    String locale = 'ar',
  }) async {
    await _api.post<dynamic>(
      '/auth/register',
      authenticated: false,
      body: {
        'email': email,
        'password': password,
        if (displayName != null && displayName.isNotEmpty)
          'displayName': displayName,
        'locale': locale,
      },
    );
  }

  Future<void> login({required String email, required String password}) async {
    final data = await _api.post<Map<String, dynamic>>(
      '/auth/login',
      authenticated: false,
      body: {'email': email, 'password': password},
    );
    await _storage.save(
      accessToken: data['accessToken'] as String,
      refreshToken: data['refreshToken'] as String,
    );
  }

  Future<void> verifyEmail(String token) async {
    final data = await _api.post<Map<String, dynamic>>(
      '/auth/verify-email',
      authenticated: false,
      body: {'token': token},
    );
    await _storage.save(
      accessToken: data['accessToken'] as String,
      refreshToken: data['refreshToken'] as String,
    );
  }

  Future<CurrentUser> me() async {
    final data = await _api.get<Map<String, dynamic>>('/auth/me');
    return CurrentUser(
      id: data['id'] as String,
      permissions: (data['permissions'] as List<dynamic>).cast<String>(),
    );
  }

  Future<void> logout() async {
    // Revoke server-side first; clearing local tokens alone would leave a live session.
    try {
      await _api.post<dynamic>('/auth/logout');
    } catch (_) {
      // Even if the call fails — offline, expired — the local tokens must still go.
      // Leaving them because the network was down is how a shared device leaks a session.
    }
    await _storage.clear();
  }

  Future<bool> hasStoredSession() async =>
      await _storage.readAccessToken() != null;
}

class CurrentUser {
  const CurrentUser({required this.id, required this.permissions});

  final String id;
  final List<String> permissions;
}
