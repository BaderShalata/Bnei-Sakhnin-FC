import '../../../core/api/api_exception.dart';

/// Signing in with Google or Apple: the part that knows nothing about Firebase.
///
/// Firebase Auth is only the upstream identity provider here (ARCHITECTURE.md §8.1,
/// ADR-005). It brokers the Google or Apple sign-in and mints an ID token; the API checks
/// that token once at `/auth/social` and answers with its own session, exactly as
/// `/auth/login` does. Everything Firebase-specific lives behind [SocialIdentity], so the
/// exchange, the controller and the screens can be tested without a Firebase project — and
/// so nothing outside that one class can come to depend on Firebase being present.

enum SocialProvider {
  apple,
  google;

  /// The provider's name as its own brand guidelines write it, in every language. Neither
  /// company allows the name to be translated or transliterated.
  String get brandName => switch (this) {
    SocialProvider.apple => 'Apple',
    SocialProvider.google => 'Google',
  };
}

/// Why a social sign-in did not complete, in the terms the screen needs to explain it.
enum SocialSignInFailure {
  /// The supporter closed the Google sheet or the Apple dialog. A choice, not an error, so
  /// nothing is shown.
  cancelled,

  /// This build was compiled without the Firebase settings the provider needs. Retrying
  /// cannot help; only a rebuild with the `--dart-define` values in README.md can.
  notConfigured,

  /// Switched off somewhere other than this build: the API has no Firebase project
  /// (SOCIAL_SIGN_IN_UNAVAILABLE), or the provider rejected the app's configuration.
  unavailable,

  /// Briefly out of reach: the API could not fetch Google's signing keys just now and
  /// answered SERVICE_UNAVAILABLE. Nothing is misconfigured, so telling the supporter the
  /// sign-in "isn't available yet" would be wrong twice over — it is available, and
  /// tapping the button again in a moment is exactly the remedy.
  temporarilyUnavailable,

  /// The API could not verify the token (INVALID_SOCIAL_TOKEN). Signing in again with the
  /// provider is the only remedy, which is also all the supporter can do.
  invalidToken,

  /// A new account would have no email address (SOCIAL_EMAIL_REQUIRED).
  emailRequired,

  /// The account exists but may not sign in: suspended or deleted, answered exactly as
  /// login answers it, or disabled in Firebase.
  accountUnavailable,

  /// Firebase already holds this address under the other provider, and the project allows
  /// one account per address.
  differentMethod,

  offline,
  rateLimited,

  /// Anything else. Shown as "did not work, try again", never as the raw error.
  failed,
}

class SocialSignInException implements Exception {
  const SocialSignInException(this.provider, this.failure, [this.cause]);

  final SocialProvider provider;
  final SocialSignInFailure failure;

  /// What actually went wrong, for logs and debugging. Never shown to a supporter: these
  /// are SDK messages in English, often naming internal configuration.
  final Object? cause;

  @override
  String toString() =>
      'SocialSignInException(${provider.name}, ${failure.name})'
      '${cause == null ? '' : ': $cause'}';
}

/// The upstream identity providers.
///
/// An interface so tests can stand in for Firebase, and so the rule "Firebase is not in the
/// request path after the exchange" has one place to be kept.
abstract interface class SocialIdentity {
  /// Signs in with [provider] and returns the Firebase ID token for that sign-in.
  ///
  /// Throws [SocialSignInException] for every failure, cancellation included, and never
  /// anything else.
  Future<String> signIn(SocialProvider provider);

  /// Signs out of Firebase.
  ///
  /// Called after every exchange, whether or not it succeeded: once the API has the token,
  /// Firebase has done its whole job, and a Firebase session left behind would be a second
  /// sign-in state for nothing to read. Never throws.
  Future<void> endFirebaseSession();

  /// Signs out of the providers as well, when the supporter signs out of the app.
  ///
  /// On a shared phone this is what makes the next person choose an account rather than
  /// be offered the last one. Never throws.
  Future<void> signOut();
}

/// What the API's answer to `/auth/social` means for the supporter.
///
/// Switches on the wire code first: the three social codes are this endpoint's own and the
/// shared taxonomy has no members for them, and SERVICE_UNAVAILABLE has to be told apart
/// from SOCIAL_SIGN_IN_UNAVAILABLE, which the taxonomy folds into the same member. Suspended and deleted accounts arrive as
/// AUTHENTICATION_REQUIRED, the code login uses, so the exchange cannot be used to learn
/// anything login would not tell.
SocialSignInFailure socialFailureFromApi(
  ApiException e,
) => switch (e.wireCode) {
  'SOCIAL_SIGN_IN_UNAVAILABLE' => SocialSignInFailure.unavailable,
  'INVALID_SOCIAL_TOKEN' => SocialSignInFailure.invalidToken,
  'SOCIAL_EMAIL_REQUIRED' => SocialSignInFailure.emailRequired,
  // Shares `ApiErrorCode.unavailable` with SOCIAL_SIGN_IN_UNAVAILABLE in the shared
  // taxonomy, but here the two mean opposite things — an outage that will pass, and a
  // deployment that will not change by itself — so the wire code decides.
  'SERVICE_UNAVAILABLE' => SocialSignInFailure.temporarilyUnavailable,
  _ => switch (e.code) {
    ApiErrorCode.authenticationRequired =>
      SocialSignInFailure.accountUnavailable,
    ApiErrorCode.unavailable => SocialSignInFailure.unavailable,
    ApiErrorCode.offline => SocialSignInFailure.offline,
    ApiErrorCode.rateLimited => SocialSignInFailure.rateLimited,
    _ => SocialSignInFailure.failed,
  },
};
