// The framework's bundled Material and its localizations are deprecated in favour of
// package:material_ui. The app moves to it in one change, not a file at a time, so this
// test uses what the app uses.
// ignore_for_file: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/design_system/app_theme.dart';
import 'package:sakhnin_mobile/design_system/whole_words.dart';

import 'support/real_type.dart';

/// Lines that wrap between words, never through one: a text's widest word measured as a
/// Text draws it, and a text size that keeps a word whole on a line too narrow for it.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  // The app's own typefaces, so a word is measured as wide as a phone draws it.
  setUpAll(loadBundledFonts);

  Future<void> pumpAt(
    WidgetTester tester,
    double scale,
    Widget child, {
    bool boldText = false,
  }) => tester.pumpWidget(
    MaterialApp(
      theme: AppTheme.light(const Locale('en')),
      home: MediaQuery(
        data: MediaQueryData(
          textScaler: TextScaler.linear(scale),
          boldText: boldText,
        ),
        child: Scaffold(body: Center(child: child)),
      ),
    ),
  );

  testWidgets(
    "a text's widest word is measured as a Text draws it: over the page's own "
    'style, and bold where the phone asks for bold text',
    (tester) async {
      const style = TextStyle(fontSize: 10);
      for (final boldText in [false, true]) {
        late double widest;
        await pumpAt(
          tester,
          2,
          boldText: boldText,
          Builder(
            builder: (context) {
              widest = widestWord(context, 'ab  abcd abc', style);
              return const Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text('ab', style: style),
                  Text('abcd', style: style),
                  Text('abc', style: style),
                ],
              );
            },
          ),
        );
        final drawn = [
          for (final word in ['ab', 'abcd', 'abc'])
            tester.getSize(find.text(word)).width,
        ].reduce((a, b) => a > b ? a : b);
        expect(
          widest,
          closeTo(drawn, 0.001),
          reason: boldText ? 'bold text' : 'regular text',
        );
      }
    },
  );

  testWidgets('no text has no widest word', (tester) async {
    late double none;
    late double blank;
    await pumpAt(
      tester,
      2,
      Builder(
        builder: (context) {
          none = widestWord(context, null, null);
          blank = widestWord(context, '   ', null);
          return const SizedBox();
        },
      ),
    );
    expect(none, 0);
    expect(blank, 0);
  });

  group("a word wider than its line is never broken through the middle", () {
    // Letter spacing, which does not grow with the text size, as some of the app's
    // styles have.
    const style = TextStyle(fontSize: 10, letterSpacing: 2);
    const word = 'Championship';

    Future<TextScaler> scalerFor(
      WidgetTester tester,
      double scale,
      double width,
    ) async {
      late TextScaler scaler;
      await pumpAt(
        tester,
        scale,
        Builder(
          builder: (context) {
            scaler = wholeWordScaler(context, word, style, width);
            return SizedBox(
              width: width,
              child: Text(word, style: style, textScaler: scaler),
            );
          },
        ),
      );
      return scaler;
    }

    testWidgets("at the supporter's size while the word fits", (tester) async {
      late double widest;
      await pumpAt(
        tester,
        3,
        Builder(
          builder: (context) {
            widest = widestWord(context, word, style);
            return const SizedBox();
          },
        ),
      );
      final scaler = await scalerFor(tester, 3, widest);
      expect(scaler.scale(10), 30);
    });

    testWidgets('only so much smaller as keeps it whole on the line', (
      tester,
    ) async {
      final scaler = await scalerFor(tester, 3, 150);
      expect(scaler.scale(10), inExclusiveRange(10, 30));
      final title = find.text(word);
      expectNoWordBroken(tester, title);
      // It fills the line, letter spacing and all.
      expect(widestDrawnWord(tester, title), inInclusiveRange(148, 150));
    });

    testWidgets("never smaller than the app's own size", (tester) async {
      final scaler = await scalerFor(tester, 3, 40);
      expect(scaler.scale(10), 10);
    });
  });
}
