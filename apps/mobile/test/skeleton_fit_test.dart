// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/design_system/app_theme.dart';
import 'package:sakhnin_mobile/design_system/motion.dart';
import 'package:sakhnin_mobile/l10n/app_localizations.dart';
import 'package:sakhnin_mobile/main.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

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
    // ignore: deprecated_member_use
    GlobalMaterialLocalizations.delegate,
    GlobalWidgetsLocalizations.delegate,
    // ignore: deprecated_member_use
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

  testWidgets('every skeleton row is one clean row of tifo cards', (
    tester,
  ) async {
    // The skeleton is cut into the world's cards by a repeating mask. A row that is not
    // exactly one card tall, or that starts between card rows, comes out as a row and a
    // sliver — the mosaic looking broken in the one place it stands for "loading".
    await tester.pumpWidget(_wrap(const SkeletonCard()));
    await tester.pump(const Duration(milliseconds: 100));

    final rows = find.descendant(
      of: find.byType(SkeletonCard),
      matching: find.byType(ColoredBox),
    );
    expect(rows, findsNWidgets(3));
    const pitch = SakhninTokens.tifoTile + SakhninTokens.tifoGutter;
    final first = tester.getTopLeft(rows.first).dy;
    for (final row in rows.evaluate()) {
      final box = row.renderObject! as RenderBox;
      expect(box.size.height, SakhninTokens.tifoTile);
      final offset = box.localToGlobal(Offset.zero).dy - first;
      expect(offset % pitch, closeTo(0, 0.001));
    }
  });
}
