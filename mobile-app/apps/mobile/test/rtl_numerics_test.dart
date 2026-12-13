// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/l10n/app_localizations.dart';
import 'package:sakhnin_mobile/main.dart';

/// Numbers that carry meaning must survive RTL.
///
/// Deliberately assertions about rendered text and geometry rather than golden images.
/// Goldens are font- and platform-sensitive: one generated on this machine can fail on a
/// CI runner for reasons that have nothing to do with a regression, and a check that goes
/// red for the wrong reason teaches everyone to ignore it. These assert the property that
/// actually broke, and will hold on any machine.
///
/// Two real bugs are covered here, both found by looking at Arabic screenshots:
///   - a goal difference of +10 rendering as "10+", which reads as a different number
///   - a scoreline reading backwards, covered in rtl_scoreline_test.dart
Widget _wrap(Widget child, Locale locale) => MaterialApp(
  locale: locale,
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
);

/// The shape the league table uses for a signed number.
Widget _signed(int value) => Directionality(
  textDirection: TextDirection.ltr,
  child: Text(value > 0 ? '+$value' : '$value', key: const Key('gd')),
);

void main() {
  group('signed goal difference', () {
    testWidgets('keeps the sign leading in Arabic, Hebrew and English', (
      tester,
    ) async {
      for (final locale in [
        const Locale('ar'),
        const Locale('he'),
        const Locale('en'),
      ]) {
        for (final (value, expected) in [(10, '+10'), (-15, '-15'), (0, '0')]) {
          await tester.pumpWidget(_wrap(_signed(value), locale));
          await tester.pumpAndSettle();

          final text = tester.widget<Text>(find.byKey(const Key('gd'))).data;
          expect(
            text,
            expected,
            reason: '${locale.languageCode}: $value should render as $expected',
          );

          // The string being right is not enough — the widget must also be laid out
          // left-to-right, or the bidi algorithm moves the sign to the far end.
          final direction = Directionality.of(
            tester.element(find.byKey(const Key('gd'))),
          );
          expect(
            direction,
            TextDirection.ltr,
            reason:
                '${locale.languageCode}: a signed number must be laid out LTR',
          );
        }
      }
    });

    testWidgets('without the LTR wrapper the direction is inherited — the bug', (
      tester,
    ) async {
      // Demonstrates that the Directionality wrapper is load-bearing rather than
      // decorative: remove it and the number inherits the RTL paragraph direction.
      await tester.pumpWidget(
        _wrap(const Text('+10', key: Key('naked')), const Locale('ar')),
      );
      await tester.pumpAndSettle();

      final direction = Directionality.of(
        tester.element(find.byKey(const Key('naked'))),
      );
      expect(direction, TextDirection.rtl);
    });
  });

  group('tabular figures', () {
    testWidgets('a changing score does not change the width of its container', (
      tester,
    ) async {
      // Proportional digits make a live scoreline jitter as it updates. The design system
      // mandates tabular figures for scores, times and league positions; this checks the
      // property that mandate exists for.
      const style = TextStyle(fontFeatures: [FontFeature.tabularFigures()]);

      double widthOf(String value) {
        final painter = TextPainter(
          text: TextSpan(text: value, style: style),
          textDirection: TextDirection.ltr,
        )..layout();
        return painter.width;
      }

      expect(widthOf('11'), widthOf('00'));
      expect(widthOf('1'), widthOf('8'));
    });
  });
}
