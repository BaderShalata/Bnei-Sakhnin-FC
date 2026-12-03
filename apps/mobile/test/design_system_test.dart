import 'dart:math' as math;

// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/design_system/app_theme.dart';
import 'package:sakhnin_mobile/design_system/floodlight.dart';
import 'package:sakhnin_mobile/design_system/section_heading.dart';
import 'package:sakhnin_mobile/design_system/showcase_screen.dart';
import 'package:sakhnin_mobile/design_system/state_views.dart';
import 'package:sakhnin_mobile/l10n/app_localizations.dart';
import 'package:sakhnin_mobile/main.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

/// Relative luminance and contrast, per WCAG 2.1.
double _luminance(Color c) {
  double channel(double component) => component <= 0.03928
      ? component / 12.92
      : math.pow((component + 0.055) / 1.055, 2.4).toDouble();
  return 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
}

double _contrast(Color a, Color b) {
  final la = _luminance(a);
  final lb = _luminance(b);
  return (math.max(la, lb) + 0.05) / (math.min(la, lb) + 0.05);
}

ThemeData _themeFor(Brightness brightness) => brightness == Brightness.light
    ? AppTheme.light(const Locale('ar'))
    : AppTheme.dark(const Locale('ar'));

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
        // ignore: deprecated_member_use
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        // ignore: deprecated_member_use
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

  // The Floodlight & Tifo world, as the theme carries it. Each of these is a sentence of
  // the direction contract (floodlight.dart) that a later edit could quietly break.
  group('Floodlight & Tifo theme', () {
    test('the page is sunlit concrete by day and stand black at night', () {
      expect(
        _themeFor(Brightness.light).scaffoldBackgroundColor,
        const Color(0xFFF7F7F8),
      );
      expect(
        _themeFor(Brightness.dark).scaffoldBackgroundColor,
        const Color(0xFF0E0E10),
      );
    });

    test('the top of every screen is the lit field, never a grey bar', () {
      final day = _themeFor(Brightness.light).appBarTheme;
      final night = _themeFor(Brightness.dark).appBarTheme;
      expect(day.backgroundColor, SakhninTokens.fieldTopLight);
      expect(night.backgroundColor, SakhninTokens.fieldTopDark);
      // What it used to be at night: a raised surface, with no club colour on it.
      expect(night.backgroundColor, isNot(SakhninTokens.surfaceRaisedDark));
      expect(day.foregroundColor, SakhninTokens.white);
      expect(night.foregroundColor, SakhninTokens.white);
    });

    test("every text slot is set in the script's own family", () {
      // Three slots used to fall through to Material's Roboto, with no Arabic
      // corrections, and ten call sites were using them.
      final t = _themeFor(Brightness.light).textTheme;
      final slots = {
        'displayLarge': t.displayLarge,
        'displayMedium': t.displayMedium,
        'displaySmall': t.displaySmall,
        'headlineLarge': t.headlineLarge,
        'headlineMedium': t.headlineMedium,
        'headlineSmall': t.headlineSmall,
        'titleLarge': t.titleLarge,
        'titleMedium': t.titleMedium,
        'titleSmall': t.titleSmall,
        'bodyLarge': t.bodyLarge,
        'bodyMedium': t.bodyMedium,
        'bodySmall': t.bodySmall,
        'labelLarge': t.labelLarge,
        'labelMedium': t.labelMedium,
        'labelSmall': t.labelSmall,
      };
      for (final slot in slots.entries) {
        expect(slot.value?.fontFamily, 'Tajawal', reason: slot.key);
      }
    });

    test('cards: an offset shadow by day, tonal lift at night', () {
      final day = _themeFor(Brightness.light);
      final night = _themeFor(Brightness.dark);
      expect(day.cardTheme.elevation, greaterThan(0));
      expect(day.cardTheme.shadowColor!.a, greaterThan(0));
      expect(day.cardTheme.surfaceTintColor, Colors.transparent);
      expect(day.cardTheme.color, isNot(day.scaffoldBackgroundColor));
      // A shadow is invisible on stand black; the lift is the lighter tone.
      expect(night.cardTheme.elevation, 0);
      expect(night.cardTheme.color, isNot(night.scaffoldBackgroundColor));
    });

    test('the floodlight comes from the reading start', () {
      const size = Size(360, 200);
      final ltr = FloodlightSheen.originFor(size, TextDirection.ltr);
      final rtl = FloodlightSheen.originFor(size, TextDirection.rtl);
      expect(ltr.dx, lessThan(size.width / 2));
      expect(rtl.dx, greaterThan(size.width / 2));
      expect(ltr.dy, lessThanOrEqualTo(0), reason: 'the lamp is above');
    });

    for (final brightness in Brightness.values) {
      test('text on a lit field clears AA at its lightest point, '
          '${brightness.name}', () {
        // The theme's own values, so the test catches the theme applying a stronger
        // sheen than the token invariants measured.
        final c = _themeFor(brightness).extension<SakhninColours>()!;
        var lightest = Color.alphaBlend(c.sheen, c.fieldTop);
        if (brightness == Brightness.dark) {
          lightest = Color.alphaBlend(
            c.beam.withValues(alpha: SakhninTokens.opacityBeam),
            lightest,
          );
        }
        for (final (name, ink) in [
          ('onField', c.onField),
          ('onFieldMuted', c.onFieldMuted),
        ]) {
          final top = _contrast(ink, lightest);
          final deep = _contrast(ink, c.fieldBottom);
          expect(
            top,
            greaterThanOrEqualTo(4.5),
            reason: '$name ${top.toStringAsFixed(2)}',
          );
          expect(
            deep,
            greaterThanOrEqualTo(4.5),
            reason: '$name ${deep.toStringAsFixed(2)}',
          );
        }
      });

      test('a button on a lit field is a white card with a legible red label, '
          '${brightness.name}', () {
        final theme = _themeFor(brightness);
        final c = theme.extension<SakhninColours>()!;
        final style = LitField.themeOf(theme).filledButtonTheme.style!;
        final card = style.backgroundColor!.resolve(<WidgetState>{})!;
        final label = style.foregroundColor!.resolve(<WidgetState>{})!;
        expect(card, c.onField);
        expect(_contrast(label, card), greaterThanOrEqualTo(4.5));
      });
    }
  });

  group('Floodlight & Tifo widgets', () {
    testWidgets('content on a lit field is built in the field theme', (
      tester,
    ) async {
      late ThemeData inside;
      late SakhninColours insideColours;
      await tester.pumpWidget(
        _wrap(
          Scaffold(
            body: LitField(
              child: Builder(
                builder: (context) {
                  inside = Theme.of(context);
                  insideColours = SakhninColours.of(context);
                  return const SizedBox(height: 80);
                },
              ),
            ),
          ),
        ),
      );
      final outside = _themeFor(Brightness.light).extension<SakhninColours>()!;
      // Feature code writes `theme.textTheme.titleLarge` and `colours.onSurfaceMuted`;
      // inside a field both must already be the field's legible pair.
      expect(inside.textTheme.bodyMedium!.color, outside.onField);
      expect(inside.textTheme.titleLarge!.color, outside.onField);
      expect(insideColours.onSurfaceMuted, outside.onFieldMuted);
      expect(inside.colorScheme.primary, outside.onField);
      expect(inside.appBarTheme.backgroundColor, Colors.transparent);
    });

    for (final brightness in Brightness.values) {
      testWidgets('the primary button label clears AA on its whole lacquer, '
          '${brightness.name}', (tester) async {
        await tester.pumpWidget(
          _wrap(
            Scaffold(
              body: Center(
                child: FilledButton(onPressed: () {}, child: const Text('OK')),
              ),
            ),
            brightness: brightness,
          ),
        );
        final ink = tester.widget<Ink>(
          find.descendant(
            of: find.byType(FilledButton),
            matching: find.byType(Ink),
          ),
        );
        final lacquer =
            (ink.decoration! as BoxDecoration).gradient! as LinearGradient;
        final label = _themeFor(
          brightness,
        ).filledButtonTheme.style!.foregroundColor!.resolve(<WidgetState>{})!;
        for (final stop in lacquer.colors) {
          expect(_contrast(label, stop), greaterThanOrEqualTo(4.5));
        }
      });
    }

    testWidgets('a lit field paints as a header and as a hero, everywhere', (
      tester,
    ) async {
      for (final brightness in Brightness.values) {
        for (final code in ['ar', 'en']) {
          await tester.pumpWidget(
            _wrap(
              Scaffold(
                appBar: AppBar(
                  title: const Text('Sakhnin'),
                  flexibleSpace: const LitField(depth: 0.4),
                ),
                body: Padding(
                  padding: const EdgeInsets.all(SakhninTokens.space4),
                  child: SizedBox(
                    height: 220,
                    child: LitField(
                      borderRadius: BorderRadius.circular(
                        SakhninTokens.radiusXl,
                      ),
                      seatRows: true,
                      child: const Center(child: Text('hero')),
                    ),
                  ),
                ),
              ),
              locale: Locale(code),
              brightness: brightness,
            ),
          );
          await tester.pump();
          expect(
            tester.takeException(),
            isNull,
            reason: '$code ${brightness.name}',
          );
        }
      }
    });

    testWidgets('scoreboard figures are Inter 800, tabular, left-to-right', (
      tester,
    ) async {
      await tester.pumpWidget(
        _wrap(const Scaffold(body: Center(child: ScoreboardFigure('07')))),
      );
      final text = tester.widget<Text>(find.text('07'));
      // In Arabic: the figures keep their own direction and their own face.
      expect(text.textDirection, TextDirection.ltr);
      expect(text.style!.fontFamily, 'Inter');
      expect(text.style!.fontWeight, FontWeight.w800);
      expect(
        text.style!.fontFeatures,
        contains(const FontFeature.tabularFigures()),
      );
    });

    testWidgets('seat rows break between rows, never around them', (
      tester,
    ) async {
      await tester.pumpWidget(
        _wrap(
          const Scaffold(
            body: SeatRows(children: [Text('a'), Text('b'), Text('c')]),
          ),
        ),
      );
      expect(find.byType(SeatRowDivider), findsNWidgets(2));
    });

    testWidgets('a section heading fits a 320-point phone beside its tag', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(320, 640);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);

      await tester.pumpWidget(
        _wrap(
          const Scaffold(
            body: Padding(
              padding: EdgeInsets.all(SakhninTokens.space4),
              child: SectionHeading(
                'مباريات الدوري الإسرائيلي الممتاز القادمة لهذا الموسم',
                trailing: '2026/27',
              ),
            ),
          ),
        ),
      );
      await tester.pump();
      expect(tester.takeException(), isNull);
      expect(find.byType(SeatRowDivider), findsOneWidget);
      expect(find.text('2026/27'), findsOneWidget);
    });

    testWidgets('loading is a wave of cards, announced once, still when asked', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await tester.pumpWidget(_wrap(const Scaffold(body: LoadingView())));
      await tester.pump(const Duration(milliseconds: 100));
      expect(find.byType(TifoLoader), findsOneWidget);
      expect(tester.hasRunningAnimations, isTrue);
      // Announced by the state, not a second time by the loader inside it.
      expect(find.bySemanticsLabel('جارٍ التحميل'), findsOneWidget);
      handle.dispose();

      await tester.pumpWidget(
        _wrap(
          Scaffold(
            body: Builder(
              builder: (context) => MediaQuery(
                data: MediaQuery.of(context).copyWith(disableAnimations: true),
                child: const LoadingView(),
              ),
            ),
          ),
        ),
      );
      // A second, past any short transition the swap itself starts: a loader that kept
      // waving would still be running here, and forever.
      await tester.pump(const Duration(seconds: 1));
      expect(
        tester.hasRunningAnimations,
        isFalse,
        reason: 'Reduce Motion holds the wave on one frame',
      );
    });

    testWidgets('the showcase renders at night in all three languages', (
      tester,
    ) async {
      for (final code in ['ar', 'he', 'en']) {
        await tester.pumpWidget(
          _wrap(
            const ShowcaseScreen(),
            locale: Locale(code),
            brightness: Brightness.dark,
          ),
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
}
