import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/design_system/app_theme.dart';
import 'package:sakhnin_mobile/design_system/showcase_screen.dart';
import 'package:sakhnin_mobile/design_system/state_views.dart';
import 'package:sakhnin_mobile/l10n/app_localizations.dart';
import 'package:sakhnin_mobile/main.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

Widget _wrap(
  Widget child, {
  Locale locale = const Locale('ar'),
  Brightness brightness = Brightness.light,
}) {
  return ProviderScope(
    child: MaterialApp(
      locale: locale,
      supportedLocales: supportedLocales,
      localizationsDelegates: const [
        AppLocalizations.delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      theme: brightness == Brightness.light
          ? AppTheme.light(locale)
          : AppTheme.dark(locale),
      home: child,
    ),
  );
}

void main() {
  group('localisation', () {
    test('Arabic is first, so it is the fallback locale', () {
      // supportedLocales.first is what Flutter falls back to when the device locale
      // matches nothing. The order is behaviour, not a cosmetic list.
      expect(supportedLocales.first.languageCode, 'ar');
    });

    testWidgets('renders in all three languages', (tester) async {
      for (final code in ['ar', 'he', 'en']) {
        await tester.pumpWidget(
          _wrap(const ShowcaseScreen(), locale: Locale(code)),
        );
        await tester.pumpAndSettle();
        expect(
          tester.takeException(),
          isNull,
          reason: 'failed rendering $code',
        );
      }
    });
  });

  group('text direction', () {
    testWidgets(
      'Arabic and Hebrew lay out right-to-left, English left-to-right',
      (tester) async {
        for (final (code, expected) in [
          ('ar', TextDirection.rtl),
          ('he', TextDirection.rtl),
          ('en', TextDirection.ltr),
        ]) {
          await tester.pumpWidget(
            _wrap(const ShowcaseScreen(), locale: Locale(code)),
          );
          await tester.pumpAndSettle();
          final direction = Directionality.of(
            tester.element(find.byType(ShowcaseScreen)),
          );
          expect(direction, expected, reason: '$code should be $expected');
        }
      },
    );

    testWidgets('directional insets genuinely mirror, unlike physical ones', (
      tester,
    ) async {
      // Asserting Directionality alone proves nothing: a widget using EdgeInsets.only(
      // left:) reports rtl and still renders the wrong way round. This measures where a
      // directional inset actually puts its child, which is the property that matters.
      const key = Key('probe');

      Future<double> startEdgeFor(Locale locale) async {
        await tester.pumpWidget(
          _wrap(
            const Padding(
              padding: EdgeInsetsDirectional.only(start: 100),
              child: SizedBox(key: key, width: 50, height: 50),
            ),
            locale: locale,
          ),
        );
        await tester.pumpAndSettle();
        return tester.getTopLeft(find.byKey(key)).dx;
      }

      final ltr = await startEdgeFor(const Locale('en'));
      final rtl = await startEdgeFor(const Locale('ar'));

      // Under LTR the 100px inset pushes the child right of the origin; under RTL the
      // same inset pushes it away from the right edge, so it lands further left.
      expect(ltr, 100.0);
      expect(rtl, lessThan(ltr));
    });
  });

  group('typography follows the per-script rules', () {
    test('Arabic gets more line height and a larger size than Latin', () {
      final arabic = AppTheme.scriptMetrics(const Locale('ar'));
      final latin = AppTheme.scriptMetrics(const Locale('en'));

      expect(
        arabic.lineScale,
        greaterThan(latin.lineScale),
        reason:
            'Tajawal needs more vertical room than Latin-tuned leading gives',
      );
      expect(
        arabic.sizeScale,
        greaterThan(latin.sizeScale),
        reason: "Tajawal's effective x-height runs smaller than Inter's",
      );
    });

    test('Arabic forbids letter spacing', () {
      // Tracking breaks the cursive connections between Arabic letters.
      expect(AppTheme.scriptMetrics(const Locale('ar')).allowTracking, isFalse);
      expect(AppTheme.scriptMetrics(const Locale('en')).allowTracking, isTrue);
    });

    testWidgets(
      'Arabic body text is rendered larger than English at the same token',
      (tester) async {
        double sizeFor(Locale locale) =>
            AppTheme.light(locale).textTheme.bodyMedium!.fontSize!;

        expect(
          sizeFor(const Locale('ar')),
          greaterThan(sizeFor(const Locale('en'))),
        );
      },
    );

    test('every script uses its own font family', () {
      expect(AppTheme.fontFamilyFor(const Locale('ar')), 'Tajawal');
      expect(AppTheme.fontFamilyFor(const Locale('he')), 'Assistant');
      expect(AppTheme.fontFamilyFor(const Locale('en')), 'Inter');
    });
  });

  group('theme is built from tokens, not literals', () {
    test(
      'dark theme does not use the crest red, which is unreadable on dark',
      () {
        final dark = AppTheme.dark(const Locale('ar'));
        expect(dark.colorScheme.primary, SakhninTokens.red400);
        expect(dark.colorScheme.primary, isNot(SakhninTokens.red500));
      },
    );

    test('light theme uses the AAA-safe red on white', () {
      expect(
        AppTheme.light(const Locale('ar')).colorScheme.primary,
        SakhninTokens.red600,
      );
    });

    test('buttons meet the minimum touch target', () {
      final theme = AppTheme.light(const Locale('ar'));
      final size = theme.filledButtonTheme.style!.minimumSize!.resolve({});
      expect(
        size!.height,
        greaterThanOrEqualTo(SakhninTokens.touchTargetMinimum),
      );
      expect(
        size.width,
        greaterThanOrEqualTo(SakhninTokens.touchTargetMinimum),
      );
    });
  });

  group('accessibility', () {
    testWidgets('renders at 200% text scale without throwing', (tester) async {
      // A supporter who needs large text must still be able to read their ticket.
      tester.view.physicalSize = const Size(1080, 2400);
      tester.view.devicePixelRatio = 3.0;
      addTearDown(tester.view.reset);

      await tester.pumpWidget(
        MediaQuery(
          data: const MediaQueryData(textScaler: TextScaler.linear(2.0)),
          child: _wrap(const ShowcaseScreen()),
        ),
      );
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
    });

    testWidgets('loading state is announced to screen readers', (tester) async {
      // Tested in isolation rather than through the showcase, whose ListView builds
      // lazily — the earlier version of this test looked for a widget that had never
      // been built and failed with "No element", which says nothing about semantics.
      final handle = tester.ensureSemantics();
      await tester.pumpWidget(_wrap(const LoadingView()));
      // pump, not pumpAndSettle: the spinner animates forever, so settling never
      // completes and the test times out rather than failing on the assertion.
      await tester.pump();

      // A spinner conveys nothing to a supporter who cannot see it.
      expect(
        find.bySemanticsLabel(RegExp(r'.+')),
        findsWidgets,
        reason: 'the loading state must carry a non-empty semantics label',
      );
      handle.dispose();
    });

    testWidgets('every error state offers a way forward', (tester) async {
      // A dead end is not an error state.
      await tester.pumpWidget(_wrap(ErrorView(onRetry: () {})));
      await tester.pumpAndSettle();
      expect(find.byType(OutlinedButton), findsOneWidget);

      await tester.pumpWidget(_wrap(OfflineView(onRetry: () {})));
      await tester.pumpAndSettle();
      expect(find.byType(OutlinedButton), findsOneWidget);
    });
  });
}
