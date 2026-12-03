// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/design_system/brand.dart';

/// Where the horse sits, in both directions.
///
/// The mark is a backdrop for a headline, so it belongs on the side the headline is not.
/// It was pinned to the right in every language, which put it directly underneath Arabic
/// text — the primary locale — while looking perfectly correct in the English screenshots
/// anyone reviewed.
const _boxKey = Key('watermark-frame');

Widget _frame(Widget child, TextDirection direction) => Directionality(
  textDirection: direction,
  child: Center(
    child: SizedBox(key: _boxKey, width: 400, height: 200, child: child),
  ),
);

/// Measured against the frame's own rect rather than screen coordinates — the test surface
/// is 800x600, so a centred 400-wide box starts at 200 and absolute numbers mean nothing.
({double markX, double frameCentreX}) _measure(WidgetTester tester) => (
  markX: tester.getCenter(find.byType(Image)).dx,
  frameCentreX: tester.getRect(find.byKey(_boxKey)).center.dx,
);

void main() {
  testWidgets('the default mark mirrors with the text direction', (
    tester,
  ) async {
    await tester.pumpWidget(
      _frame(const HorseWatermark(size: 80), TextDirection.ltr),
    );
    final ltr = _measure(tester);

    await tester.pumpWidget(
      _frame(const HorseWatermark(size: 80), TextDirection.rtl),
    );
    final rtl = _measure(tester);

    expect(
      ltr.markX,
      greaterThan(ltr.frameCentreX),
      reason: 'left-to-right: sits on the right, away from the headline',
    );
    expect(
      rtl.markX,
      lessThan(rtl.frameCentreX),
      reason:
          'right-to-left: must mirror, or it lands under the Arabic headline',
    );
  });

  testWidgets('an explicitly centred mark stays centred in both directions', (
    tester,
  ) async {
    for (final direction in TextDirection.values) {
      await tester.pumpWidget(
        _frame(
          const HorseWatermark(size: 80, alignment: Alignment.center),
          direction,
        ),
      );
      final m = _measure(tester);
      expect(
        m.markX,
        closeTo(m.frameCentreX, 1),
        reason: 'empty states centre the mark; $direction must not shift it',
      );
    }
  });
}
