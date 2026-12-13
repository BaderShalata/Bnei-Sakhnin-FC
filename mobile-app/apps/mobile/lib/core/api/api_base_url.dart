import 'package:flutter/foundation.dart';

/// Where the API lives, and a guard against shipping the wrong answer.
///
/// The value is supplied at build time so no code change is needed per environment:
///
///     flutter run   --dart-define=API_URL=http://192.168.1.20:3000
///     flutter build --dart-define=API_URL=https://api.sakhninfc.com
///
/// 127.0.0.1 is right for the iOS simulator, which shares the host network. A real Android
/// device needs the host's LAN address; the Android emulator needs 10.0.2.2.
const apiBaseUrl = String.fromEnvironment(
  'API_URL',
  defaultValue: 'http://127.0.0.1:3000',
);

/// Whether this build is pointed at a machine only the developer can reach.
///
/// A release build without `--dart-define=API_URL` would ship pointing at loopback, and
/// every request would fail at the network layer — which the app reports as **"no
/// connection"**, telling supporters to check their own network for a mistake made at
/// build time. That is the worst possible way for this to fail: it is silent to whoever
/// built it and actively misleading to everyone else.
bool isLoopbackHost(String url) {
  final host = Uri.tryParse(url)?.host ?? '';
  return const {
    'localhost',
    '127.0.0.1',
    '::1',
    // The Android emulator's alias for the host machine. Correct in development,
    // meaningless on a real device — and the one most likely to slip through, because it
    // works perfectly right up until the build leaves the machine.
    '10.0.2.2',
  }.contains(host);
}

/// Whether *this* build points at such a host.
bool get isLoopbackApi => isLoopbackHost(apiBaseUrl);

/// True when this build must not be allowed to run.
///
/// Checked at startup rather than asserted at compile time, because `String.fromEnvironment`
/// has no compile-time hook. The first person to launch the build finds it, rather than
/// the first supporter to install it.
bool get isMisconfiguredRelease => kReleaseMode && isLoopbackApi;
