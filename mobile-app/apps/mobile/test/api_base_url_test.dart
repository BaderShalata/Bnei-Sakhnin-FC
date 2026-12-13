import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/core/api/api_base_url.dart';

/// The guard against shipping a build that points at the developer's own machine.
///
/// A release build with no `--dart-define=API_URL` points at loopback, and every request
/// then fails at the network layer — which this app reports as "no connection". That tells
/// supporters to check their own network for a mistake made at build time: silent to
/// whoever built it, actively misleading to everyone else.
void main() {
  group('isLoopbackHost', () {
    test('recognises every address only the build machine can reach', () {
      for (final url in [
        'http://127.0.0.1:3000',
        'http://localhost:3000',
        'https://localhost',
        // The Android emulator's alias for the host. Works perfectly right up until the
        // build leaves the machine, which is what makes it the dangerous one.
        'http://10.0.2.2:3000',
      ]) {
        expect(isLoopbackHost(url), isTrue, reason: url);
      }
    });

    test('does not flag a real address', () {
      // A guard that fires on correct configurations gets disabled, and then it protects
      // nothing.
      for (final url in [
        'https://api.sakhninfc.com',
        'https://api.sakhninfc.com:8443/v1',
        'http://192.168.1.20:3000',
        'https://staging-api.sakhninfc.com',
      ]) {
        expect(isLoopbackHost(url), isFalse, reason: url);
      }
    });

    test('treats an unparseable address as not loopback', () {
      // Deliberate: the guard exists to catch the *default*, which is a valid loopback
      // URL. Blocking a release over a URL this cannot parse would be guessing.
      expect(isLoopbackHost('not a url at all'), isFalse);
    });

    test(
      'the default build points at loopback, which is what the guard is for',
      () {
        // Under `flutter test` there is no --dart-define, so this is exactly the
        // configuration a forgetful release build would have.
        expect(apiBaseUrl, 'http://127.0.0.1:3000');
        expect(isLoopbackApi, isTrue);
      },
    );

    test('does not block a debug build', () {
      // Development is the case where loopback is correct, and `flutter test` runs in
      // debug — so this asserts the guard stays out of the way there.
      //
      // The release half cannot be exercised from here: `kReleaseMode` is a compile-time
      // constant and this suite is never compiled in release mode. What is tested is the
      // decidable part; the composition with kReleaseMode is one operator, in view.
      expect(isMisconfiguredRelease, isFalse);
    });
  });
}
