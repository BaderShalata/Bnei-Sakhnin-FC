import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'core/api/api_base_url.dart';
import 'design_system/app_theme.dart';
import 'features/auth/data/auth_controller.dart';
import 'features/auth/presentation/sign_in_screen.dart';
import 'features/home/presentation/home_screen.dart';
import 'l10n/app_localizations.dart';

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

/// Build-time locale override, for the RTL screenshot sweep.
///
///   flutter drive --dart-define=LOCALE_OVERRIDE=ar ...
///
/// Empty in every normal build, so this cannot affect a real one. It exists because
/// verifying Arabic and Hebrew layout has to be repeatable — the alternative is changing
/// the simulator's language by hand and hoping to remember to change it back.
const _localeOverride = String.fromEnvironment('LOCALE_OVERRIDE');

/// Locale override. Null means "follow the device".
final localeProvider = StateProvider<Locale?>(
  (ref) => _localeOverride.isEmpty ? null : Locale(_localeOverride),
);

/// Theme override. Null means "follow the system".
final themeModeProvider = StateProvider<ThemeMode>((ref) => ThemeMode.system);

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
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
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
class _RootScreen extends ConsumerStatefulWidget {
  const _RootScreen();

  @override
  ConsumerState<_RootScreen> createState() => _RootScreenState();
}

class _RootScreenState extends ConsumerState<_RootScreen> {
  bool _browsingAsGuest = false;

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(authControllerProvider);

    return switch (state) {
      AuthUnknown() => const _Splash(),
      AuthSignedOut() when _browsingAsGuest => HomeScreen(
        onSignIn: () => setState(() => _browsingAsGuest = false),
      ),
      AuthSignedOut() => SignInScreen(
        onContinueAsGuest: () => setState(() => _browsingAsGuest = true),
      ),
      AuthSignedIn() => const HomeScreen(),
    };
  }
}

class _Splash extends StatelessWidget {
  const _Splash();

  @override
  Widget build(BuildContext context) =>
      const Scaffold(body: Center(child: CircularProgressIndicator()));
}
