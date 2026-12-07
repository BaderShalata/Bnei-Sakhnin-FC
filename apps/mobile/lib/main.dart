// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'core/api/api_base_url.dart';
import 'design_system/app_theme.dart';
import 'features/auth/data/auth_controller.dart';
import 'features/auth/presentation/sign_in_screen.dart';
import 'features/home/presentation/home_screen.dart';
import 'features/intro/launch_intro.dart';
import 'features/settings/data/app_preferences.dart';
import 'l10n/app_localizations.dart';

export 'features/settings/data/app_preferences.dart'
    show localeProvider, themeModeProvider;

void main() {
  // A release build with no --dart-define=API_URL points at loopback, and every request
  // then fails at the network layer — which this app reports as "no connection", telling
  // supporters to check their own network for a mistake made at build time.
  //
  // Refusing to start makes it the build's problem instead of theirs, and the first person
  // to launch the build is the one who finds out.
  if (isMisconfiguredRelease) {
    runApp(const _MisconfiguredBuild());
    return;
  }

  runApp(const ProviderScope(child: SakhninApp()));
}

/// Shown instead of the app when a release build has no API address.
///
/// Deliberately not localised and not themed: it is for whoever built this, it must render
/// with nothing else working, and a supporter should never see it — if one does, the build
/// should not have left the machine.
class _MisconfiguredBuild extends StatelessWidget {
  const _MisconfiguredBuild();

  @override
  Widget build(BuildContext context) {
    return const MaterialApp(
      debugShowCheckedModeBanner: false,
      home: Scaffold(
        backgroundColor: Color(0xFF7F0000),
        body: Center(
          child: Padding(
            padding: EdgeInsets.all(32),
            child: Text(
              'This build has no API address.\n\n'
              'It was compiled without --dart-define=API_URL, so it points at '
              '127.0.0.1 and nothing will load.\n\n'
              'Rebuild with:\n'
              'flutter build --dart-define=API_URL=https://…',
              textAlign: TextAlign.center,
              style: TextStyle(color: Colors.white, fontSize: 16, height: 1.5),
            ),
          ),
        ),
      ),
    );
  }
}

/// Supported locales, in the club's order of priority.
///
/// Arabic is first and is the fallback — not English. `supportedLocales.first` is what
/// Flutter falls back to when the device locale matches nothing, so the order here is a
/// behavioural decision, not a cosmetic list.
const supportedLocales = <Locale>[Locale('ar'), Locale('he'), Locale('en')];

// The language and theme overrides (`localeProvider`, `themeModeProvider`) live with the
// settings that change them, in features/settings/data/app_preferences.dart, which also
// keeps them between launches. They are re-exported above for code that reads them here.

class SakhninApp extends ConsumerWidget {
  const SakhninApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final override = ref.watch(localeProvider);
    final themeMode = ref.watch(themeModeProvider);

    // The theme depends on the locale, because the type scale carries per-script
    // multipliers. Resolving it here means a language change restyles the whole tree.
    final effective =
        override ??
        _resolve(WidgetsBinding.instance.platformDispatcher.locales);

    return MaterialApp(
      onGenerateTitle: (context) => AppLocalizations.of(context)!.appTitle,
      debugShowCheckedModeBanner: false,
      locale: override,
      supportedLocales: supportedLocales,
      localizationsDelegates: const [
        AppLocalizations.delegate,
        // ignore: deprecated_member_use
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        // ignore: deprecated_member_use
        GlobalCupertinoLocalizations.delegate,
      ],
      theme: AppTheme.light(effective),
      darkTheme: AppTheme.dark(effective),
      themeMode: themeMode,
      home: const _RootScreen(),
    );
  }

  static Locale _resolve(List<Locale> deviceLocales) {
    for (final locale in deviceLocales) {
      for (final supported in supportedLocales) {
        if (supported.languageCode == locale.languageCode) return supported;
      }
    }
    return supportedLocales.first; // Arabic
  }
}

/// Chooses the first screen from authentication state.
///
/// `AuthUnknown` renders a splash rather than the sign-in screen. On cold start we do not
/// yet know whether the stored token still works, and showing the sign-in form before
/// finding out would flash it at an already-signed-in supporter on every launch.
///
/// The splash is the launch intro, laid over whichever screen comes first. It plays while
/// the session restores and then lands its crest on the shell's header crest, or
/// crossfades into the sign-in screen, which has none.
///
/// A launch that finds no session opens on the home page as a guest, not on the sign-in
/// form: the club's content comes first, and signing in stays one tap away on the header's
/// avatar. Signing out of an account still lands on the sign-in screen.
class _RootScreen extends ConsumerStatefulWidget {
  const _RootScreen();

  @override
  ConsumerState<_RootScreen> createState() => _RootScreenState();
}

class _RootScreenState extends ConsumerState<_RootScreen> {
  /// True from launch, so a supporter with no session lands on the home page.
  bool _browsingAsGuest = true;

  /// On the shell's header crest, so the intro can find where its crest lands.
  final _headerCrest = GlobalKey(debugLabel: 'header crest');

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(authControllerProvider);

    // Once signed in, a later sign-out goes to the sign-in screen, as it always has; only
    // a launch with no session skips it.
    ref.listen(authControllerProvider, (_, next) {
      if (next is AuthSignedIn) _browsingAsGuest = false;
    });

    final screen = switch (state) {
      AuthUnknown() => const _Splash(),
      AuthSignedOut() when _browsingAsGuest => HomeScreen(
        crestKey: _headerCrest,
        onSignIn: () => setState(() => _browsingAsGuest = false),
      ),
      AuthSignedOut() => SignInScreen(
        onContinueAsGuest: () => setState(() => _browsingAsGuest = true),
      ),
      AuthSignedIn() => HomeScreen(crestKey: _headerCrest),
    };

    return LaunchIntro(
      ready: state is! AuthUnknown,
      crestTarget: screen is HomeScreen ? _headerCrest : null,
      child: screen,
    );
  }
}

/// Beneath the launch intro while the session is unknown: the bare page. The intro is the
/// splash; this is only what it uncovers if it is ever gone first.
class _Splash extends StatelessWidget {
  const _Splash();

  @override
  Widget build(BuildContext context) => const Scaffold();
}
