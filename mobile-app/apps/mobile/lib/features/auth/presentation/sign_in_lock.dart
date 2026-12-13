import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../data/social_sign_in.dart';

/// A way in that goes to the network, and so can be in flight.
enum SignInAttempt {
  password,
  registration,
  apple,
  google;

  static SignInAttempt social(SocialProvider provider) => switch (provider) {
    SocialProvider.apple => apple,
    SocialProvider.google => google,
  };
}

/// The sign-in in flight, if any: one at a time, across every auth screen.
///
/// The lock used to work one way only. The email form disabled the Apple and Google buttons
/// while it signed in, but a social exchange left Sign in, Create account and Continue as
/// guest tappable, so two sign-ins could race and the last one to land would decide which
/// account the phone ended up in. Each screen kept its own `busy` flag, and the buttons
/// beneath kept another, and neither could see the other's.
///
/// One value now answers "is anybody signing in?" for every control that can start a
/// sign-in or take the supporter past signing in. It is app-wide rather than per screen on
/// purpose: a register screen pushed over the sign-in screen can be swiped back from on iOS
/// while its sign-in is still running, and the screen it reveals must still wait.
class SignInInFlight extends StateNotifier<SignInAttempt?> {
  SignInInFlight() : super(null);

  /// Whether any sign-in holds the slot.
  bool get busy => state != null;

  /// Runs [body] as [attempt], or returns false at once, running nothing, when another
  /// attempt already holds the slot.
  ///
  /// Checked and taken in the same synchronous step, so two taps landing in one frame —
  /// before either rebuild has disabled the other button — cannot both get through. The
  /// slot is freed however [body] ends, and also when the screen that started it is gone
  /// by then: the notifier outlives every screen.
  Future<bool> run(SignInAttempt attempt, Future<void> Function() body) async {
    if (state != null) return false;
    state = attempt;
    try {
      await body();
    } finally {
      // The notifier lives as long as the app's ProviderScope; a test's scope can be torn
      // down while a sign-in it started is still in flight.
      if (mounted) state = null;
    }
    return true;
  }
}

final signInInFlightProvider =
    StateNotifierProvider<SignInInFlight, SignInAttempt?>(
      (ref) => SignInInFlight(),
    );
