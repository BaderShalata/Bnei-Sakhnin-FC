import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/design_system/app_theme.dart';
import 'package:sakhnin_mobile/features/matches/presentation/countdown.dart';
import 'package:sakhnin_mobile/l10n/app_localizations.dart';
import 'package:sakhnin_mobile/main.dart';

/// The countdown, at and past kick-off.
///
/// The interesting moment is not "three days to go" — it is the one where the clock runs
/// out while the screen is open, which on match day is the moment the whole app exists for.
Widget _wrap(
  DateTime target, {
  Locale locale = const Locale('en'),
  DateTime Function()? now,
}) => MaterialApp(
  locale: locale,
  theme: AppTheme.light(locale),
  supportedLocales: supportedLocales,
  localizationsDelegates: const [
    AppLocalizations.delegate,
    GlobalMaterialLocalizations.delegate,
    GlobalWidgetsLocalizations.delegate,
    GlobalCupertinoLocalizations.delegate,
  ],
  home: Scaffold(
    body: Countdown(
      target: target,
      colour: Colors.black,
      now: now ?? DateTime.now,
    ),
  ),
);

void main() {
  group('Countdown', () {
    testWidgets('counts down to a future kick-off', (tester) async {
      await tester.pumpWidget(
        _wrap(DateTime.now().add(const Duration(hours: 2, minutes: 30))),
      );
      await tester.pump();

      expect(find.text('02'), findsOneWidget); // hours
      expect(
        find.text('29'),
        findsOneWidget,
      ); // minutes, one second having elapsed
    });

    testWidgets('says kick-off rather than counting backwards', (tester) async {
      // A negative duration rendered as digits would show a match starting in minus four
      // minutes, which is worse than saying nothing.
      await tester.pumpWidget(
        _wrap(DateTime.now().subtract(const Duration(minutes: 4))),
      );
      await tester.pump();

      expect(find.text('Kick-off'), findsOneWidget);
    });

    testWidgets('stops ticking once it reaches zero', (tester) async {
      // The widget's own note says a timer left running is a battery drain nobody
      // attributes to the app that caused it. On match day this screen stays open for
      // ninety minutes after the clock hits zero, so it is ninety minutes of wasted
      // wake-ups if the timer never stops.
      // A clock the test controls, which also counts how often it is read. Every tick
      // reads it exactly once, so the read count *is* the tick count — and that is what
      // has to stop.
      //
      // An earlier version of this test asserted nothing: it relied on the framework
      // complaining about a pending timer at teardown, which it does not do, because
      // dispose() cancels the timer anyway. It passed with the fix removed.
      var clock = DateTime(2026, 8, 1, 19, 59, 58);
      final target = DateTime(2026, 8, 1, 20);
      var reads = 0;

      await tester.pumpWidget(
        _wrap(
          target,
          now: () {
            reads += 1;
            return clock;
          },
        ),
      );
      await tester.pump();
      expect(find.text('Kick-off'), findsNothing);

      clock = target.add(const Duration(seconds: 1));
      await tester.pump(const Duration(seconds: 1));
      expect(find.text('Kick-off'), findsOneWidget);

      final readsAtKickOff = reads;
      await tester.pump(const Duration(seconds: 5));
      expect(
        reads,
        readsAtKickOff,
        reason: 'the timer kept firing after kick-off',
      );
    });

    testWidgets('drops seconds when the match is days away', (tester) async {
      // Watching seconds tick toward a match eleven days out is noise, not anticipation.
      await tester.pumpWidget(
        _wrap(DateTime.now().add(const Duration(days: 11, hours: 3))),
      );
      await tester.pump();

      expect(find.text('11'), findsOneWidget); // days
      expect(find.text('Seconds'), findsNothing);
    });
  });
}
