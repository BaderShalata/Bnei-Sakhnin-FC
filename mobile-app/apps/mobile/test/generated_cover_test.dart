// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/features/news/presentation/generated_cover.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

/// A story's cover must not change between one build and the next.
///
/// The feed card and the article screen build the cover independently, and a hero flies
/// between them. If the same article produced a different cover in each place, the flight
/// would visibly swap one artwork for another halfway across — worse than not animating at
/// all. Hence a hand-rolled hash rather than `String.hashCode`, which Dart does not promise
/// to keep stable across releases or platforms.
Widget _wrap(Widget child) => Directionality(
  textDirection: TextDirection.rtl,
  child: MediaQuery(
    data: const MediaQueryData(),
    child: SizedBox(width: 360, child: child),
  ),
);

Color _gradientStart(WidgetTester tester) {
  final box = tester.widget<DecoratedBox>(
    find.descendant(
      of: find.byType(GeneratedCover),
      matching: find.byType(DecoratedBox),
    ),
  );
  return ((box.decoration as BoxDecoration).gradient! as LinearGradient)
      .colors
      .first;
}

void main() {
  testWidgets('the same article always gets the same cover', (tester) async {
    await tester.pumpWidget(_wrap(const GeneratedCover(seed: 'article-one')));
    final first = _gradientStart(tester);

    // A different widget instance entirely, as the article screen would build.
    await tester.pumpWidget(_wrap(const SizedBox.shrink()));
    await tester.pumpWidget(_wrap(const GeneratedCover(seed: 'article-one')));

    expect(_gradientStart(tester), first);
  });

  testWidgets('different articles do not all look alike', (tester) async {
    final seen = <Color>{};
    for (final seed in ['a1', 'b2', 'c3', 'd4', 'e5', 'f6', 'g7', 'h8']) {
      await tester.pumpWidget(_wrap(GeneratedCover(seed: seed)));
      seen.add(_gradientStart(tester));
    }
    expect(
      seen.length,
      greaterThan(1),
      reason:
          'a feed of identical covers is the problem this was meant to solve',
    );
  });

  testWidgets('every cover stays in the club reds', (tester) async {
    // Not a colour check for its own sake: one ramp originally ran to ink900 and rendered
    // as a charcoal card between two red ones, which reads as a placeholder rather than as
    // the club's own imagery.
    final reds = <Color>{
      SakhninTokens.red400,
      SakhninTokens.red500,
      SakhninTokens.red600,
      SakhninTokens.red700,
      SakhninTokens.red800,
      SakhninTokens.red900,
    };

    for (final seed in ['a1', 'b2', 'c3', 'd4', 'e5', 'f6', 'g7', 'h8']) {
      await tester.pumpWidget(_wrap(GeneratedCover(seed: seed)));
      final box = tester.widget<DecoratedBox>(
        find.descendant(
          of: find.byType(GeneratedCover),
          matching: find.byType(DecoratedBox),
        ),
      );
      final colors =
          ((box.decoration as BoxDecoration).gradient! as LinearGradient)
              .colors;
      for (final c in colors) {
        expect(reds, contains(c), reason: 'seed "$seed" left the red ramp');
      }
    }
  });
}
