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

  /// Exchange a Firebase ID token, once, for this API's own session.
  ///
  /// The token proves a Google or Apple sign-in that Firebase brokered. The API verifies it
  /// and answers exactly as `/auth/login` does, so the pair is stored exactly as [login]
  /// stores it, and nothing downstream can tell which way the supporter came in. [locale]
  /// matters only when this creates the account.
  Future<void> socialSignIn({required String idToken, String? locale}) async {
    final data = await _api.post<Map<String, dynamic>>(
      '/auth/social',
      authenticated: false,
      body: {
        'idToken': idToken,
        // Only the three the API accepts. Anything else would turn a good sign-in into a
        // validation error over a field that only matters for a brand-new account.
        if (_accountLocales.contains(locale)) 'locale': locale,
      },
    );
    await _storage.save(
      accessToken: data['accessToken'] as String,
      refreshToken: data['refreshToken'] as String,
    );
  }

  static const _accountLocales = {'ar', 'he', 'en'};

  /// Ask for a reset link.
  ///
  /// Answers the same way whether or not the address has an account, so there is nothing to
  /// branch on here and nothing worth returning. The screen says the same sentence either way
  /// because the API does.
  Future<void> requestPasswordReset(String email) async {
    await _api.post<Map<String, dynamic>>(
      '/auth/forgot-password',
      body: {'email': email},
      authenticated: false,
    );
  }

  /// Use one. Every device is signed out, including this one, so the app must return to the
  /// sign-in screen afterwards rather than assuming the session survived.
  Future<void> resetPassword({
    required String token,
    required String password,
  }) async {
    await _api.post<Map<String, dynamic>>(
      '/auth/reset-password',
      body: {'token': token, 'password': password},
      authenticated: false,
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
      email: data['email'] as String,
      displayName: data['displayName'] as String?,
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
  const CurrentUser({
    required this.id,
    required this.email,
    required this.displayName,
    required this.permissions,
  });

  final String id;
  final String email;

  /// Null when the supporter skipped the optional name at registration.
  final String? displayName;
  final List<String> permissions;
}
