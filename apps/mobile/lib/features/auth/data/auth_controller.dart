import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_base_url.dart';
import '../../../core/api/api_client.dart';
import '../../../core/api/api_exception.dart';
import '../../../core/storage/token_storage.dart';
import '../../settings/data/settings_repository.dart';
import '../../shop/data/shop_repository.dart';
import 'auth_repository.dart';

final tokenStorageProvider = Provider<TokenStorage>(
  (ref) => TokenStorage.standard(),
);

// Deliberately knows nothing about auth state. An earlier version wired
// onSessionExpired here, which made the client depend on the controller that depends on
// the repository that depends on the client — a cycle Dart refused to infer types for.
// The controller registers its own callback instead, which is also the correct
// direction: the thing that owns the state owns the reaction to losing it.
final apiClientProvider = Provider<ApiClient>(
  (ref) =>
      ApiClient(baseUrl: apiBaseUrl, storage: ref.watch(tokenStorageProvider)),
);

final authRepositoryProvider = Provider<AuthRepository>(
  (ref) => AuthRepository(
    ref.watch(apiClientProvider),
    ref.watch(tokenStorageProvider),
  ),
);

/// Authentication state.
///
/// `unknown` is a real state, not a placeholder: on cold start we do not yet know whether
/// the stored token is still valid, and showing the sign-in screen before finding out
/// would flash the login form at an already-signed-in supporter every launch.
sealed class AuthState {
  const AuthState();
}

class AuthUnknown extends AuthState {
  const AuthUnknown();
}

class AuthSignedOut extends AuthState {
  const AuthSignedOut({this.message});
  final String? message;
}

class AuthSignedIn extends AuthState {
  const AuthSignedIn(this.user);
  final CurrentUser user;
}

class AuthController extends StateNotifier<AuthState> {
  AuthController(
    this._repository,
    ApiClient client,
    this._storage,
    this._settings,
    this._shop,
  ) : super(const AuthUnknown()) {
    // Refresh failed: reuse detected, or the session was revoked. Either way the only
    // correct response is to sign out and say so.
    client.onSessionExpired = forceSignOut;
    _restore();
  }

  final AuthRepository _repository;
  final TokenStorage _storage;
  final SettingsRepository _settings;
  final ShopRepository _shop;

  Future<void> _restore() async {
    if (!await _repository.hasStoredSession()) {
      state = const AuthSignedOut();
      return;
    }
    try {
      state = AuthSignedIn(await _repository.me());
    } on ApiException {
      // A stored token that no longer works is not an error worth showing anyone; it just
      // means signing in again.
      state = const AuthSignedOut();
    }
  }

  Future<void> signIn({required String email, required String password}) async {
    await _repository.login(email: email, password: password);
    state = AuthSignedIn(await _repository.me());
    // Registering the device is a side effect of signing in, not part of it. A failure
    // here must not undo a successful sign-in — the supporter is in, they simply may not
    // receive notifications yet, and the next launch will try again.
    unawaited(_registerDevice());
    // Same rule for the basket: a shirt put in the basket on the bus should be there after
    // signing in at home. And the same failure handling — losing a basket is bad, but losing
    // a sign-in over it would be worse.
    unawaited(_mergeBasket());
  }

  /// Fold the signed-out basket into the account.
  ///
  /// Swallows every failure deliberately. Nothing to merge is the ordinary case, and a
  /// supporter who has just signed in should not be shown an error about shopping they may
  /// never have done.
  Future<void> _mergeBasket() async {
    try {
      await _shop.mergeOnSignIn('ar');
    } on Object {
      // Left alone. The basket token is still on the device, so the next sign-in tries again.
    }
  }

  Future<void> signOut() async {
    // Detach BEFORE revoking the session, while the token is still valid. On a shared
    // phone, leaving the device attached sends the next person's notifications —
    // including ticket and order alerts — to the account that just signed out.
    await _detachDevice();
    await _repository.logout();
    state = const AuthSignedOut();
  }

  Future<void> _registerDevice() async {
    try {
      final id = await _storage.deviceIdentifier();
      await _settings.registerDevice(deviceIdentifier: id);
    } catch (_) {
      // Deliberately swallowed. Notification registration is not worth failing a sign-in
      // over, and it is retried on every launch.
    }
  }

  Future<void> _detachDevice() async {
    try {
      final id = await _storage.deviceIdentifier();
      await _settings.detachDevice(id);
    } catch (_) {
      // If this fails the local session still ends. The token is also replaced whenever
      // another account registers the same installation.
    }
  }

  /// Called by the API client when refresh fails — reuse detected, or revoked session.
  ///
  /// The state change alone was not enough. This left the dead access and refresh tokens
  /// sitting in secure storage, which is the opposite of what the other sign-out path
  /// argues for twenty lines up: `logout()` clears storage *even when the network call
  /// fails*, because "leaving them because the network was down is how a shared device
  /// leaks a session". Two sign-out paths, and the one that did not clear was the one
  /// reached by **reuse detection** — the server's judgement that the token was probably
  /// stolen.
  ///
  /// They are revoked server-side, so nothing can be done with them against this API. But
  /// keeping credentials from a suspected compromise on the device is the wrong instinct
  /// whichever way it is argued, and it also made every subsequent launch spend a doomed
  /// round trip discovering they no longer work before showing the sign-in screen.
  Future<void> forceSignOut() async {
    state = const AuthSignedOut(
      message: 'Your session has ended. Please sign in again.',
    );
    // After the state change, so a slow or failing write cannot delay the screen the
    // supporter needs to see.
    await _storage.clear();
  }
}

final authControllerProvider = StateNotifierProvider<AuthController, AuthState>(
  (ref) => AuthController(
    ref.watch(authRepositoryProvider),
    ref.watch(apiClientProvider),
    ref.watch(tokenStorageProvider),
    SettingsRepository(ref.watch(apiClientProvider)),
    ref.watch(shopRepositoryProvider),
  ),
);
