import 'dart:math' as math;

// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/design_system/app_theme.dart';
import 'package:sakhnin_mobile/design_system/brand.dart';
import 'package:sakhnin_mobile/l10n/app_localizations.dart';
import 'package:sakhnin_mobile/main.dart';

/// A featured article has to be distinguishable by something other than a colour.
///
/// The card carries a brand-red outline, which is the obvious treatment and the useless
/// one on its own: a supporter with a colour vision deficiency, or holding a phone in
/// direct sun at the Doha Stadium, gets nothing from it. So the badge carries a word, and
/// that word has to be legible on the brand red in *both* themes — which is where this
/// nearly went wrong, because `ColorScheme.onPrimary` is white in both and the dark-mode
/// red is light enough that white fails on it.
Widget _wrap(Widget child, Locale locale, Brightness brightness) =>
    ProviderScope(
      child: MaterialApp(
        locale: locale,
        theme: brightness == Brightness.light
            ? AppTheme.light(locale)
            : AppTheme.dark(locale),
        supportedLocales: supportedLocales,
        localizationsDelegates: const [
          AppLocalizations.delegate,
          // ignore: deprecated_member_use
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          // ignore: deprecated_member_use
          GlobalCupertinoLocalizations.delegate,
        ],
        home: Scaffold(body: child),
      ),
    );

/// Relative luminance, per WCAG 2.1.
double _luminance(Color c) {
  double channel(double component) {
    return component <= 0.03928
        ? component / 12.92
        : math.pow((component + 0.055) / 1.055, 2.4).toDouble();
  }

  return 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
}

double _contrastRatio(Color a, Color b) {
  final la = _luminance(a);
  final lb = _luminance(b);
  final lighter = la > lb ? la : lb;
  final darker = la > lb ? lb : la;
  return (lighter + 0.05) / (darker + 0.05);
}

void main() {
  group('featured badge', () {
    for (final locale in const [Locale('ar'), Locale('he'), Locale('en')]) {
      testWidgets('is labelled in ${locale.languageCode}', (tester) async {
        await tester.pumpWidget(
          _wrap(
            Builder(
              builder: (context) =>
                  FeaturedBadge(label: AppLocalizations.of(context)!.featured),
            ),
            locale,
            Brightness.light,
          ),
        );
        await tester.pumpAndSettle();

        final expected = {
          'ar': 'مميّز',
          'he': 'מומלץ',
          'en': 'Featured',
        }[locale.languageCode]!;

        expect(find.text(expected), findsOneWidget);
      });
    }

    // The badge paints its own colours rather than the theme's, so one check covers both
    // themes — and it measures FeaturedBadge's own constants, which is the whole point:
    // the previous version of this test measured a private copy of the badge that had
    // stopped resembling the shipped one, and passed while the real badge sat at 4.35:1.
    test('label is legible on its own pill', () {
      final ratio = _contrastRatio(
        FeaturedBadge.foreground,
        FeaturedBadge.background,
      );
      expect(
        ratio,
        greaterThanOrEqualTo(4.5),
        reason:
            'FeaturedBadge.foreground on background is only '
            '${ratio.toStringAsFixed(2)}:1',
      );
    });

    for (final brightness in Brightness.values) {
      test('the brand pair stays legible in ${brightness.name}', () {
        final theme = brightness == Brightness.light
            ? AppTheme.light(const Locale('ar'))
            : AppTheme.dark(const Locale('ar'));
        final colours = theme.extension<SakhninColours>()!;

        final ratio = _contrastRatio(
          colours.brandOnPrimary,
          colours.brandPrimary,
        );

        // 4.5:1 is the WCAG AA floor for text this size. Using ColorScheme.onPrimary
        // instead — white in both themes — gives about 3.1:1 on the dark-mode red, which
        // is what this test exists to stop coming back.
        expect(
          ratio,
          greaterThanOrEqualTo(4.5),
          reason:
              'brandOnPrimary on brandPrimary in ${brightness.name} is only '
              '${ratio.toStringAsFixed(2)}:1',
        );
      });
    }
  });
}
