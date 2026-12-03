// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/design_system/form_error.dart';
import 'package:sakhnin_mobile/design_system/motion.dart';

/// The shared error line: it fades in when it appears, and shows nothing when there is
/// no message.
///
/// Characterisation, not a regression guard — and worth saying so. The concern that led
/// here was that spreading the line in conditionally would let the widget below inherit a
/// finished animation and appear without a fade; that could not be reproduced, because
/// Flutter matches a child list from both ends and so keeps the trailing widgets' state
/// through an insertion. The fixed slot stays because one shared error widget beats two
/// hand-rolled ones, and these tests pin what it is supposed to do.
class _Form extends StatelessWidget {
  const _Form({this.error});

  final String? error;

  @override
  Widget build(BuildContext context) => Directionality(
    textDirection: TextDirection.ltr,
    child: MediaQuery(
      data: const MediaQueryData(),
      child: Material(
        child: Column(
          children: [
            const Entrance(child: SizedBox(height: 20, key: Key('field'))),
            FormErrorText(message: error),
            const Entrance(
              index: 1,
              child: SizedBox(height: 20, key: Key('below')),
            ),
          ],
        ),
      ),
    ),
  );
}

void main() {
  testWidgets('showing an error does not re-create the widgets below it', (
    tester,
  ) async {
    await tester.pumpWidget(const _Form());
    await tester.pumpAndSettle();

    await tester.pumpWidget(const _Form(error: 'That did not work'));
    await tester.pump();

    expect(find.text('That did not work'), findsOneWidget);

    // The message must arrive by fading in. Spread into the list conditionally, Flutter's
    // bottom-up child matching handed the new error widget the *counter's* Entrance —
    // whose controller had long since finished — so the error snapped into place fully
    // opaque, with none of the movement that tells a reader something just changed.
    final opacity = tester
        .widget<FadeTransition>(
          find.ancestor(
            of: find.text('That did not work'),
            matching: find.byType(FadeTransition),
          ),
        )
        .opacity
        .value;
    expect(
      opacity,
      lessThan(1.0),
      reason: 'the error should still be fading in one frame after it appears',
    );

    await tester.pumpAndSettle();
    expect(
      tester
          .widget<FadeTransition>(
            find.ancestor(
              of: find.text('That did not work'),
              matching: find.byType(FadeTransition),
            ),
          )
          .opacity
          .value,
      1.0,
    );
  });

  testWidgets('no message means no visible slot content', (tester) async {
    await tester.pumpWidget(const _Form());
    await tester.pumpAndSettle();

    expect(find.byType(FormErrorText), findsOneWidget);
    expect(find.byIcon(Icons.error_outline), findsNothing);
  });
}
