import 'dart:io';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/foundation.dart';
import 'package:google_sign_in/google_sign_in.dart';

import 'social_sign_in.dart';

/// Firebase settings for social sign-in, supplied when the app is built.
///
/// Through `--dart-define` rather than `google-services.json` and
/// `GoogleService-Info.plist`. Those files are blocked on the club (OVERNIGHT_LOG.md § Needs
/// you 3), and the google-services Gradle plugin refuses to build without its file, so
/// applying it would break every build until they arrive. Supplied this way, a build
/// without the values still builds and runs: the buttons are there and explain that this
/// sign-in is not available yet. README.md § Social sign-in lists every name.
@immutable
class SocialSignInConfig {
  const SocialSignInConfig({
    this.projectId = '',
    this.messagingSenderId = '',
    this.apiKey = '',
    this.androidApiKey = '',
    this.iosApiKey = '',
    this.androidAppId = '',
    this.iosAppId = '',
    this.iosClientId = '',
    this.googleServerClientId = '',
  });

  /// What this build was compiled with: an empty string for every define not passed.
  ///
  /// `String.fromEnvironment` is read in a constant on purpose; outside one, it is not
  /// guaranteed to see the defines at all.
  static const fromEnvironment = SocialSignInConfig(
    projectId: String.fromEnvironment('FIREBASE_PROJECT_ID'),
    messagingSenderId: String.fromEnvironment('FIREBASE_MESSAGING_SENDER_ID'),
    apiKey: String.fromEnvironment('FIREBASE_API_KEY'),
    androidApiKey: String.fromEnvironment('FIREBASE_ANDROID_API_KEY'),
    iosApiKey: String.fromEnvironment('FIREBASE_IOS_API_KEY'),
    androidAppId: String.fromEnvironment('FIREBASE_ANDROID_APP_ID'),
    iosAppId: String.fromEnvironment('FIREBASE_IOS_APP_ID'),
    iosClientId: String.fromEnvironment('FIREBASE_IOS_CLIENT_ID'),
    googleServerClientId: String.fromEnvironment('GOOGLE_SERVER_CLIENT_ID'),
  );

  final String projectId;
  final String messagingSenderId;

  /// One key for both platforms. Firebase normally issues one per platform, each
  /// restricted to its own app, so the per-platform keys below win when they are set.
  final String apiKey;
  final String androidApiKey;
  final String iosApiKey;

  final String androidAppId;
  final String iosAppId;

  /// The iOS OAuth client. Google's iOS SDK cannot start without it, and with no
  /// GoogleService-Info.plist in the bundle there is nowhere else for it to come from.
  final String iosClientId;

  /// The web OAuth client. On Android, Credential Manager issues an ID token only for this
  /// client, and that token is what Firebase verifies.
  final String googleServerClientId;

  /// The URL scheme Google's iOS sheet returns to the app through: [iosClientId] with its
  /// dot-separated parts reversed, which is how Google derives `REVERSED_CLIENT_ID`
  /// (`123-abc.apps.googleusercontent.com` becomes `com.googleusercontent.apps.123-abc`).
  /// Null when this build has no iOS client.
  String? get googleIosUrlScheme =>
      iosClientId.isEmpty ? null : iosClientId.split('.').reversed.join('.');

  /// The Firebase app for [platform], or null when this build has none for it.
  FirebaseOptions? firebaseOptionsFor(TargetPlatform platform) {
    final (appId, platformKey) = switch (platform) {
      TargetPlatform.android => (androidAppId, androidApiKey),
      TargetPlatform.iOS => (iosAppId, iosApiKey),
      // The app ships for Android and iOS. Anything else has no Firebase app to offer.
      _ => ('', ''),
    };
    final key = platformKey.isNotEmpty ? platformKey : apiKey;
    if ([projectId, messagingSenderId, appId, key].any((v) => v.isEmpty)) {
      return null;
    }
    return FirebaseOptions(
      apiKey: key,
      appId: appId,
      messagingSenderId: messagingSenderId,
      projectId: projectId,
      iosClientId: platform == TargetPlatform.iOS && iosClientId.isNotEmpty
          ? iosClientId
          : null,
    );
  }

  /// Whether [provider] can really be offered on [platform].
  ///
  /// Apple needs only the Firebase app: the native sheet on iOS, Firebase's own web flow
  /// on Android. Google also needs the OAuth client its SDK asks for by name.
  bool supports(SocialProvider provider, TargetPlatform platform) {
    if (firebaseOptionsFor(platform) == null) return false;
    return switch (provider) {
      SocialProvider.apple => true,
      SocialProvider.google => switch (platform) {
        TargetPlatform.android => googleServerClientId.isNotEmpty,
        TargetPlatform.iOS => iosClientId.isNotEmpty,
        _ => false,
      },
    };
  }
}

/// Google and Apple through Firebase Auth.
///
/// Firebase starts lazily, the first time a social button is tapped, and never at launch.
/// Most supporters will never tap one, a build without the settings must not start it at
/// all, and an app that cannot start because an optional sign-in is misconfigured would be
/// a far worse failure than one button that says it is unavailable.
class FirebaseSocialIdentity implements SocialIdentity {
  const FirebaseSocialIdentity(
    this._config, {
    this.urlSchemeRegistered = appRegistersUrlScheme,
  });

  final SocialSignInConfig _config;

  /// Whether the app's Info.plist registers a URL scheme. A parameter so a test can answer
  /// for an iOS bundle it does not have.
  final Future<bool> Function(String scheme) urlSchemeRegistered;

  // Process-wide rather than per instance, because what they guard is: there is one
  // default Firebase app and one GoogleSignIn, which must be initialised exactly once.
  static Future<FirebaseApp>? _firebaseApp;
  static Future<void>? _googleReady;

  @override
  Future<String> signIn(SocialProvider provider) async {
    final platform = defaultTargetPlatform;
    final options = _config.firebaseOptionsFor(platform);
    // Before anything touches a plugin. A build without the values has to say so, not
    // crash, and must not start Firebase merely to discover that it cannot.
    if (options == null || !_config.supports(provider, platform)) {
      throw SocialSignInException(provider, SocialSignInFailure.notConfigured);
    }
    // A half-configured iOS build — FIREBASE_IOS_CLIENT_ID passed, the URL type never added
    // to Info.plist — does not fail politely. Google's SDK raises an Objective-C exception
    // when it finds the scheme missing, the plugin's Swift cannot catch it, and the app
    // closes in the supporter's hand. So it is checked here, before the plugin is touched,
    // and such a build says Google is not available in it, which is the truth.
    if (provider == SocialProvider.google &&
        platform == TargetPlatform.iOS &&
        !await _googleCanReturnToApp()) {
      throw SocialSignInException(
        provider,
        SocialSignInFailure.notConfigured,
        'Info.plist does not register ${_config.googleIosUrlScheme}; '
        'see README.md § Social sign-in, iOS',
      );
    }

    try {
      final auth = FirebaseAuth.instanceFor(app: await _startFirebase(options));
      final credential = switch (provider) {
        SocialProvider.google => await _signInWithGoogle(auth, platform),
        // The nonce the legacy app generated and hashed by hand (SignInView.swift) is
        // handled inside firebase_auth on iOS, which runs the native Apple sheet itself.
        // On Android the same call opens Firebase's web flow for Apple.
        SocialProvider.apple => await auth.signInWithProvider(
          AppleAuthProvider()
            ..addScope('email')
            ..addScope('name'),
        ),
      };
      final idToken = await credential.user?.getIdToken();
      if (idToken == null || idToken.isEmpty) {
        throw SocialSignInException(
          provider,
          SocialSignInFailure.failed,
          'Firebase signed in but returned no ID token',
        );
      }
      return idToken;
    } on SocialSignInException {
      rethrow;
    } on GoogleSignInException catch (e) {
      throw SocialSignInException(provider, socialFailureFromGoogle(e.code), e);
    } on FirebaseAuthException catch (e) {
      throw SocialSignInException(
        provider,
        socialFailureFromFirebaseAuth(e.code),
        e,
      );
    } on FirebaseException catch (e) {
      // Firebase itself would not start with these settings. That is configuration, which
      // a retry cannot fix, so it is "not available" rather than "try again".
      throw SocialSignInException(provider, SocialSignInFailure.unavailable, e);
    } catch (e) {
      // Whatever is left — a plugin missing from a hot-reloaded build, a platform error
      // nobody anticipated — still reaches the supporter as a sentence, never as itself.
      throw SocialSignInException(provider, SocialSignInFailure.failed, e);
    }
  }

  Future<UserCredential> _signInWithGoogle(
    FirebaseAuth auth,
    TargetPlatform platform,
  ) async {
    await _startGoogle(platform);
    final account = await GoogleSignIn.instance.authenticate();
    final idToken = account.authentication.idToken;
    if (idToken == null) {
      // Google issues one whenever the client ids are right, so its absence is a
      // configuration problem rather than something the supporter can retry past.
      throw SocialSignInException(
        SocialProvider.google,
        SocialSignInFailure.unavailable,
        'Google returned no ID token; check GOOGLE_SERVER_CLIENT_ID',
      );
    }
    return auth.signInWithCredential(
      GoogleAuthProvider.credential(idToken: idToken),
    );
  }

  @override
  Future<void> endFirebaseSession() async {
    final app = _firebaseApp;
    // Never started in this process, so there is no session to end. Starting Firebase in
    // order to sign out of it would be absurd.
    if (app == null) return;
    try {
      await FirebaseAuth.instanceFor(app: await app).signOut();
    } catch (_) {
      // Deliberately swallowed. The exchange has already happened or already failed, and a
      // leftover Firebase session is in nobody's request path; the next social sign-in
      // replaces it.
    }
  }

  @override
  Future<void> signOut() async {
    final platform = defaultTargetPlatform;
    // Only when Google could have been used at all, so a build without the settings never
    // touches the plugin, not even on the way out. A build whose Google sign-in was
    // refused for a missing URL scheme never signed anybody in with it either.
    if (_config.supports(SocialProvider.google, platform) &&
        (platform != TargetPlatform.iOS || await _googleCanReturnToApp())) {
      try {
        await _startGoogle(platform);
        await GoogleSignIn.instance.signOut();
      } catch (_) {
        // Deliberately swallowed. The app's own session has already ended, which is the
        // sign-out that matters; this only stops the next person being offered the account.
      }
    }
    await endFirebaseSession();
  }

  /// Whether Google's iOS sheet will find its way back: the reversed client id is
  /// registered as a URL scheme in the bundle's Info.plist.
  Future<bool> _googleCanReturnToApp() async {
    final scheme = _config.googleIosUrlScheme;
    if (scheme == null) return false;
    try {
      return await urlSchemeRegistered(scheme);
    } catch (_) {
      // Unanswerable counts as no: a button that says Google is unavailable is a far
      // smaller failure than a native crash.
      return false;
    }
  }

  Future<FirebaseApp> _startFirebase(FirebaseOptions options) =>
      _firebaseApp ??= _initialiseFirebase(options);

  static Future<FirebaseApp> _initialiseFirebase(
    FirebaseOptions options,
  ) async {
    try {
      return await Firebase.initializeApp(options: options);
    } on FirebaseException catch (e) {
      // Once messaging arrives with its configuration files, the default app may already
      // exist natively by the time anyone taps a button. That app is the one to use.
      if (e.code == 'duplicate-app') return Firebase.app();
      _firebaseApp = null;
      rethrow;
    } catch (_) {
      // Forgotten, so the next tap tries again rather than replaying this failure forever.
      _firebaseApp = null;
      rethrow;
    }
  }

  Future<void> _startGoogle(TargetPlatform platform) =>
      _googleReady ??= _initialiseGoogle(platform);

  Future<void> _initialiseGoogle(TargetPlatform platform) async {
    try {
      await GoogleSignIn.instance.initialize(
        clientId: platform == TargetPlatform.iOS ? _config.iosClientId : null,
        serverClientId: _config.googleServerClientId.isEmpty
            ? null
            : _config.googleServerClientId,
      );
    } catch (_) {
      _googleReady = null;
      rethrow;
    }
  }
}

/// What a Firebase Auth error code means for the supporter.
SocialSignInFailure socialFailureFromFirebaseAuth(
  String code,
) => switch (code) {
  // Closing the Apple sheet on iOS, or leaving Firebase's web flow: Android spells it the
  // American way, iOS the British way.
  'canceled' ||
  'cancelled' ||
  'web-context-canceled' ||
  'web-context-cancelled' ||
  'user-cancelled' => SocialSignInFailure.cancelled,
  'network-request-failed' => SocialSignInFailure.offline,
  'too-many-requests' => SocialSignInFailure.rateLimited,
  'user-disabled' => SocialSignInFailure.accountUnavailable,
  'account-exists-with-different-credential' ||
  'credential-already-in-use' => SocialSignInFailure.differentMethod,
  // The provider is switched off in the Firebase console, the key or app registration is
  // wrong, or the phone has no Google Play services. All configuration of one kind or
  // another, and none of it fixed by trying again.
  'operation-not-allowed' ||
  'invalid-api-key' ||
  'app-not-authorized' ||
  'unauthorized-domain' ||
  'api-not-available' => SocialSignInFailure.unavailable,
  _ => SocialSignInFailure.failed,
};

/// What a Google Sign-In error means for the supporter.
///
/// Android cannot tell every misconfiguration apart from the supporter closing the sheet —
/// Credential Manager reports some of them as `canceled` (google_sign_in_android README,
/// Troubleshooting) — so a sheet that closes itself straight after an account is chosen
/// points at the SHA-1 fingerprints and client ids in README.md, not at this mapping.
SocialSignInFailure socialFailureFromGoogle(GoogleSignInExceptionCode code) =>
    switch (code) {
      GoogleSignInExceptionCode.canceled => SocialSignInFailure.cancelled,
      GoogleSignInExceptionCode.clientConfigurationError ||
      GoogleSignInExceptionCode.providerConfigurationError =>
        SocialSignInFailure.unavailable,
      _ => SocialSignInFailure.failed,
    };

/// Whether the running iOS app's Info.plist mentions [scheme], as its URL type would.
///
/// Read straight from the bundle rather than through a platform channel, so the guard
/// needs no native code: the executable sits inside `Runner.app`, and so does the built
/// Info.plist. False when the file cannot be read, which errs on the side of not crashing.
Future<bool> appRegistersUrlScheme(String scheme) async {
  try {
    final bundle = File(Platform.resolvedExecutable).parent;
    final plist = await File('${bundle.path}/Info.plist').readAsBytes();
    return infoPlistMentionsUrlScheme(plist, scheme);
  } catch (_) {
    return false;
  }
}

/// Whether the bytes of an Info.plist contain [scheme], compared without regard to case
/// (URL schemes are case-insensitive).
///
/// A byte search rather than a parse, because Xcode may write the bundle's Info.plist as
/// XML or as a binary property list, and both store an ASCII string as its plain bytes —
/// which a Google client id always is. The reversed client id is specific enough that
/// finding it anywhere in the file means the URL type was added; Google's own setup puts
/// it nowhere else.
@visibleForTesting
bool infoPlistMentionsUrlScheme(List<int> plist, String scheme) {
  final needle = scheme.toLowerCase().codeUnits;
  if (needle.isEmpty || needle.any((c) => c > 0x7F)) return false;
  int lower(int c) => c >= 0x41 && c <= 0x5A ? c + 0x20 : c;
  outer:
  for (var i = 0; i + needle.length <= plist.length; i++) {
    for (var j = 0; j < needle.length; j++) {
      if (lower(plist[i + j]) != needle[j]) continue outer;
    }
    return true;
  }
  return false;
}
