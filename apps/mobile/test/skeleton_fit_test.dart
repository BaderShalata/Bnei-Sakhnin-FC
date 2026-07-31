import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/design_system/app_theme.dart';
import 'package:sakhnin_mobile/design_system/motion.dart';
import 'package:sakhnin_mobile/l10n/app_localizations.dart';
import 'package:sakhnin_mobile/main.dart';

/// A loading placeholder must never be the thing that reports a layout error.
///
/// [SkeletonCard] draws three bars. Asked for a short card — standing in for a compact
/// list row, which is a reasonable thing to want — it overflowed by 26 pixels and painted
/// the yellow-and-black stripe across the one widget guaranteed to be on screen while a
/// supporter waits. It drops bars to fit now.
Widget _wrap(Widget child) => MaterialApp(
  locale: const Locale('en'),
  theme: AppTheme.light(const Locale('en')),
  supportedLocales: supportedLocales,
  localizationsDelegates: const [
    AppLocalizations.delegate,
    GlobalMaterialLocalizations.delegate,
    GlobalWidgetsLocalizations.delegate,
    GlobalCupertinoLocalizations.delegate,
  ],
  home: Scaffold(body: child),
);

void main() {
  // 40 is below one bar plus padding; 64 fits one; 96 is the default and fits all three.
  for (final height in <double>[24, 40, 64, 96, 200]) {
    testWidgets('a $height-high skeleton card fits its frame', (tester) async {
      await tester.pumpWidget(_wrap(SkeletonCard(height: height)));
      await tester.pump(const Duration(milliseconds: 100));

      expect(
        tester.takeException(),
        isNull,
        reason: 'a placeholder must not overflow at height $height',
      );
      expect(find.byType(SkeletonCard), findsOneWidget);
    });
  }

  testWidgets('a list of short skeletons does not overflow', (tester) async {
    await tester.pumpWidget(
      _wrap(const SkeletonList(items: 4, itemHeight: 64)),
    );
    await tester.pump(const Duration(milliseconds: 100));

    expect(tester.takeException(), isNull);
    expect(find.byType(SkeletonCard), findsNWidgets(4));
  });
}
