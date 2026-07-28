import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'design_system/app_theme.dart';
import 'design_system/showcase_screen.dart';
import 'l10n/app_localizations.dart';

void main() {
  runApp(const ProviderScope(child: SakhninApp()));
}

/// Supported locales, in the club's order of priority.
///
/// Arabic is first and is the fallback — not English. `supportedLocales.first` is what
/// Flutter falls back to when the device locale matches nothing, so the order here is a
/// behavioural decision, not a cosmetic list.
const supportedLocales = <Locale>[Locale('ar'), Locale('he'), Locale('en')];

/// Locale override. Null means "follow the device".
final localeProvider = StateProvider<Locale?>((ref) => null);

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
    final effective = override ??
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
      home: const ShowcaseScreen(),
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
