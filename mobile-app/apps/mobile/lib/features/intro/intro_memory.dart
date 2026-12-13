import 'package:flutter/services.dart' show appBuildName, appBuildNumber;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Which rendition of the launch intro plays.
enum IntroCut {
  /// The whole authored moment, about three seconds: the floodlights strike, the stand's
  /// cards turn to form the horse, the horse kicks the ball into the crest. The first launch
  /// after an install or an update.
  full,

  /// The floodlights and the crest settling, about a second. Every later launch: a supporter
  /// opening the app for the score at half-time has already seen the show.
  short,

  /// Nothing moves: the crest crossfades in, and the app crossfades in after it. For Reduce
  /// Motion and Remove animations, on every launch.
  still,
}

/// Which build last played the full intro, kept on the device.
abstract interface class IntroMemory {
  /// The version that last played the full intro, or null if none has.
  Future<String?> readSeenVersion();

  Future<void> writeSeenVersion(String version);
}

/// [IntroMemory] in the secure storage that already holds the session.
///
/// One remembered string is not a secret, but this is the only persistent store the app
/// ships, and a second storage plugin to remember one string would be the wrong trade. It
/// uses the token storage's options, so on iOS both live under the same keychain
/// accessibility.
///
/// iOS keeps keychain items through an uninstall. A supporter who deletes and reinstalls
/// the same version therefore sees the short intro; the next update still brings the full
/// one back.
class SecureIntroMemory implements IntroMemory {
  const SecureIntroMemory([
    this._storage = const FlutterSecureStorage(
      iOptions: IOSOptions(accessibility: KeychainAccessibility.first_unlock),
    ),
  ]);

  final FlutterSecureStorage _storage;

  static const _key = 'sakhnin.intro_seen_version';

  @override
  Future<String?> readSeenVersion() => _storage.read(key: _key);

  @override
  Future<void> writeSeenVersion(String version) =>
      _storage.write(key: _key, value: version);
}

final introMemoryProvider = Provider<IntroMemory>(
  (ref) => const SecureIntroMemory(),
);

/// This build, as the intro's memory knows it: the build name and the build number.
///
/// The number is part of it because the stores refuse an update that does not raise it, so
/// every update a supporter installs counts as one, including a rebuild under the same
/// name. Both come from the compiled app itself (`flutter/services.dart`), which is why no
/// package-info plugin is needed.
final introVersionProvider = Provider<String>(
  (ref) => '${appBuildName ?? '0'}+${appBuildNumber ?? '0'}',
);

/// Whether every cold start plays the full intro.
///
/// True by the club's decision (2026-11-30): the horse kicking the ball is the moment
/// supporters asked to see each time they open the app, not once per install. A tap still
/// skips it, and Reduce Motion still gets the still cut. Set this to false to go back to the
/// full cut once per build and the short cut after, which the memory below still supports.
const introPlaysFullEveryLaunch = true;

/// Picks the cut for this launch.
///
/// [memoryAnswered] is false when the stored version could not be read in time, or at all.
/// That plays the short cut: making a supporter who has seen the show sit through it again
/// because the keychain was slow is worse than holding the show back for one more launch,
/// and nothing is recorded, so the next launch asks again. None of that applies while
/// [everyLaunch] is true.
IntroCut chooseIntroCut({
  required bool reduceMotion,
  required bool memoryAnswered,
  required String? seenVersion,
  required String version,
  bool everyLaunch = introPlaysFullEveryLaunch,
}) {
  if (reduceMotion) return IntroCut.still;
  if (everyLaunch) return IntroCut.full;
  if (!memoryAnswered) return IntroCut.short;
  return seenVersion == version ? IntroCut.short : IntroCut.full;
}
