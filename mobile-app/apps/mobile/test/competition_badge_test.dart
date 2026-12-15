// The framework's bundled Material and its localizations are deprecated in favour of
// package:material_ui. The app moves to it in one change, not a file at a time, so this
// test uses what the app uses.
// ignore_for_file: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/design_system/app_theme.dart';
import 'package:sakhnin_mobile/design_system/whole_words.dart';
import 'package:sakhnin_mobile/features/matches/presentation/competition_badge.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import 'support/real_type.dart';

/// The competition's badge, as the club website boxes it on its match cards: the league's
/// and the cup's own marks, and a trophy for a competition the website has none for.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  // The app's own typefaces, so a word is measured as wide as a phone draws it.
  setUpAll(loadBundledFonts);

  test(
    'the league and the State Cup have the website\'s badges; others none',
    () {
      expect(
        competitionBadgeAsset('israeli-premier-league'),
        'assets/brand/competition_ligat_haal.png',
      );
      expect(
        competitionBadgeAsset('state-cup'),
        'assets/brand/competition_state_cup.jpg',
      );
      expect(competitionBadgeAsset('toto-cup'), isNull);
      expect(competitionBadgeAsset(null), isNull, reason: 'an older API');
    },
  );

  testWidgets('every badge is in the bundle', (tester) async {
    for (final slug in ['israeli-premier-league', 'state-cup']) {
      final data = await rootBundle.load(competitionBadgeAsset(slug)!);
      expect(data.lengthInBytes, greaterThan(1000), reason: slug);
    }
  });

  Future<void> pump(WidgetTester tester, String? slug, {bool dark = false}) =>
      tester.pumpWidget(
        MaterialApp(
          theme: dark
              ? AppTheme.dark(const Locale('en'))
              : AppTheme.light(const Locale('en')),
          home: Scaffold(
            body: Center(child: CompetitionMark(slug: slug)),
          ),
        ),
      );

  testWidgets('a badge sits on white in the website\'s 66 by 40 box', (
    tester,
  ) async {
    for (final dark in [false, true]) {
      await pump(tester, 'israeli-premier-league', dark: dark);
      final box = find.byKey(
        const ValueKey('competition-badge-israeli-premier-league'),
      );
      expect(box, findsOneWidget);
      final size = tester.getSize(box);
      expect(size.width / size.height, closeTo(66 / 40, 0.001));
      final decoration =
          tester.widget<Container>(box).decoration! as BoxDecoration;
      expect(
        decoration.color,
        Colors.white,
        reason: 'the marks are drawn for white, in both themes',
      );
      expect(find.byIcon(Icons.emoji_events_outlined), findsNothing);
    }
  });

  testWidgets(
    "a competition without a badge has the website's trophy in the same box, so "
    'names line up from card to card',
    (tester) async {
      for (final dark in [false, true]) {
        await pump(tester, 'toto-cup', dark: dark);
        final trophy = find.byIcon(Icons.emoji_events_outlined);
        expect(trophy, findsOneWidget);
        final box = find.byKey(const ValueKey('competition-badge-toto-cup'));
        final size = tester.getSize(box);
        expect(size.width / size.height, closeTo(66 / 40, 0.001));
        final decoration =
            tester.widget<Container>(box).decoration! as BoxDecoration;
        expect(decoration.color, Colors.white);
        expect(
          tester.widget<Icon>(trophy).color,
          SakhninTokens.ink500,
          reason:
              "the website's grey, which reads on the white box in both themes",
        );
        expect(find.byType(Image), findsNothing);
      }
    },
  );

  Future<void> pumpAt(WidgetTester tester, double scale, Widget child) =>
      tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light(const Locale('en')),
          home: MediaQuery(
            data: MediaQueryData(textScaler: TextScaler.linear(scale)),
            child: Scaffold(body: Center(child: child)),
          ),
        ),
      );

  testWidgets('the box grows with the text beside it, up to twice its size', (
    tester,
  ) async {
    for (final (scale, height) in [(1.0, 40.0), (2.0, 80.0), (3.1, 80.0)]) {
      await pumpAt(tester, scale, const CompetitionMark(slug: 'state-cup'));
      final size = tester.getSize(
        find.byKey(const ValueKey('competition-badge-state-cup')),
      );
      expect(size.height, height, reason: '${scale}x');
      expect(size.width, closeTo(height * 66 / 40, 0.001), reason: '${scale}x');
    }
  });

  testWidgets('it says how wide it is before it is laid out, for the line it '
      'heads to plan around', (tester) async {
    for (final scale in [1.0, 2.0, 3.1]) {
      for (final slug in ['israeli-premier-league', 'state-cup', 'toto-cup']) {
        late double said;
        await pumpAt(
          tester,
          scale,
          Builder(
            builder: (context) {
              said = CompetitionMark.widthOf(context);
              return CompetitionMark(slug: slug);
            },
          ),
        );
        expect(
          said,
          closeTo(tester.getSize(find.byType(CompetitionMark)).width, 0.001),
          reason: '$slug at ${scale}x',
        );
      }
    }
  });

  testWidgets(
    "a line's room beside the mark is measured by the widest word it must hold",
    (tester) async {
      const style = TextStyle(fontSize: 10);
      late double widest;
      late bool roomy;
      late bool tight;
      await pumpAt(
        tester,
        2,
        Builder(
          builder: (context) {
            widest = widestWord(context, 'ab  abcd abc', style);
            final mark = CompetitionMark.widthOf(context);
            roomy = roomBesideMark(
              context,
              mark + SakhninTokens.space3 + widest,
              widest,
            );
            tight = roomBesideMark(
              context,
              mark + SakhninTokens.space3 + widest - 1,
              widest,
            );
            return const SizedBox();
          },
        ),
      );
      expect(widest, greaterThan(0));
      expect(roomy, isTrue);
      expect(tight, isFalse);
    },
  );

  testWidgets('it says nothing to a screen reader: the name beside it does', (
    tester,
  ) async {
    await pump(tester, 'israeli-premier-league');
    expect(
      tester.widget<Image>(find.byType(Image)).excludeFromSemantics,
      isTrue,
    );
  });
}
