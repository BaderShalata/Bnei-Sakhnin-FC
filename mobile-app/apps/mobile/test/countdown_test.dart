// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/design_system/app_theme.dart';
import 'package:sakhnin_mobile/features/matches/presentation/countdown.dart';
import 'package:sakhnin_mobile/l10n/app_localizations.dart';
import 'package:sakhnin_mobile/l10n/app_localizations_en.dart';

/// The countdown, at and past kick-off.
///
/// The interesting moment is not "three days to go" — it is the one where the clock runs
/// out while the screen is open, which on match day is the moment the whole app exists for.
///
/// Each digit rolls on its own, so that only the digits that change turn over. A number is
/// therefore no longer one `Text`: "02" is a "0" and a "2". These tests read the board
/// through [_figures], which joins the digits in the order they are laid out, rather than
/// finding a two-digit string. The board is the club's first app's: days, hours, minutes
/// and seconds, every unit always on show, so a reading starts with the days even when
/// they are "00".
Widget _wrap(
  DateTime target, {
  Locale locale = const Locale('en'),
  DateTime Function()? now,
  bool reducedMotion = false,
  bool tickers = true,
}) => MaterialApp(
  locale: locale,
  theme: AppTheme.light(locale),
  // The generated list rather than main.dart's, so this file does not compile the whole
  // app to test one widget.
  supportedLocales: AppLocalizations.supportedLocales,
  localizationsDelegates: const [
    AppLocalizations.delegate,
    // ignore: deprecated_member_use
    GlobalMaterialLocalizations.delegate,
    GlobalWidgetsLocalizations.delegate,
    // ignore: deprecated_member_use
    GlobalCupertinoLocalizations.delegate,
  ],
  home: Builder(
    builder: (context) => MediaQuery(
      data: MediaQuery.of(context).copyWith(disableAnimations: reducedMotion),
      child: TickerMode(
        enabled: tickers,
        child: Scaffold(
          body: Center(
            child: Countdown(
              target: target,
              colour: Colors.black,
              now: now ?? DateTime.now,
            ),
          ),
        ),
      ),
    ),
  ),
);

final _digit = RegExp(r'^\d$');

/// The digits on the board, read left to right on screen: "00023000" for two and a half
/// hours. Only meaningful while no digit is mid-roll.
String _figures(WidgetTester tester) {
  final cards =
      tester
          .widgetList<Text>(
            find.descendant(
              of: find.byType(Countdown),
              matching: find.byType(Text),
            ),
          )
          .where((t) => _digit.hasMatch(t.data ?? ''))
          .map((t) => (t, tester.getCenter(find.byWidget(t)).dx))
          .toList()
        ..sort((a, b) => a.$2.compareTo(b.$2));
  return cards.map((c) => c.$1.data).join();
}

/// How many digits are mid-roll: a rolling digit holds its leaving and arriving figure,
/// each in its own translation.
int _rolling(WidgetTester tester) =>
    find
        .descendant(
          of: find.byType(Countdown),
          matching: find.byType(FractionalTranslation),
        )
        .evaluate()
        .length ~/
    2;

/// A clock the test controls, counting how often it is read.
class _Clock {
  _Clock(this.time);

  DateTime time;
  int reads = 0;

  DateTime call() {
    reads += 1;
    return time;
  }
}

void main() {
  final l10n = AppLocalizationsEn();

  group('CountdownReading', () {
    CountdownReading read(Duration d, {bool reduced = false}) =>
        CountdownReading.of(d, reducedMotion: reduced);

    test('rounds up to the smallest unit on show', () {
      // A hair under two and a half hours reads 02 30 00, not 02 29 59: the count shows
      // whole units still to go, and never all zeros while time is left.
      final r = read(
        const Duration(hours: 2, minutes: 30) - const Duration(milliseconds: 3),
      );
      expect((r.days, r.hours, r.minutes, r.seconds), (0, 2, 30, 0));
      expect(r.showsSeconds, isTrue);

      final last = read(const Duration(milliseconds: 400));
      expect(last.isKickOff, isFalse);
      expect(last.seconds, 1);
    });

    test(
      'shows seconds whenever motion is allowed, and never under reduced motion',
      () {
        // The club's first app counted seconds from the first day; the board keeps its four
        // boxes however far away the match is. Reduce Motion is the one exception.
        expect(read(const Duration(days: 11)).showsSeconds, isTrue);
        expect(
          read(const Duration(hours: 23, minutes: 59)).showsSeconds,
          isTrue,
        );
        expect(
          read(const Duration(hours: 3), reduced: true).showsSeconds,
          isFalse,
        );
      },
    );

    test(
      'wakes once per change: each second, or each minute under reduced motion',
      () {
        final far = read(const Duration(days: 3, minutes: 1, seconds: 20));
        expect(far.untilNextChange, const Duration(seconds: 1));

        final near = read(const Duration(hours: 1, milliseconds: 1500));
        expect(near.untilNextChange, const Duration(milliseconds: 500));

        final calm = read(
          const Duration(days: 3, minutes: 1, seconds: 20),
          reduced: true,
        );
        expect(calm.untilNextChange, const Duration(seconds: 20));
      },
    );

    test('a day out is one whole day, until its last second runs', () {
      // Rounded up to the second, exactly 24 hours still reads as a day; a second less is
      // the last second of the day before.
      final day = read(const Duration(days: 1));
      expect((day.days, day.hours, day.minutes, day.seconds), (1, 0, 0, 0));
      final less = read(const Duration(days: 1) - const Duration(seconds: 1));
      expect(
        (less.days, less.hours, less.minutes, less.seconds),
        (0, 23, 59, 59),
      );
    });

    test('is kick-off at and after zero', () {
      expect(read(Duration.zero).isKickOff, isTrue);
      expect(read(const Duration(minutes: -4)).isKickOff, isTrue);
    });

    test('speaks two units at most, and never the seconds', () {
      expect(
        read(const Duration(days: 3, hours: 4, minutes: 5)).spokenIn(l10n),
        'Kick-off in 3 days, 4 hours',
      );
      expect(
        // The sentence stops at the minute even when the board shows seconds.
        read(const Duration(hours: 1, minutes: 2, seconds: 7)).spokenIn(l10n),
        'Kick-off in 1 hour, 2 minutes',
      );
      expect(
        read(const Duration(days: 2)).spokenIn(l10n),
        'Kick-off in 2 days',
      );
      expect(
        read(const Duration(seconds: 40)).spokenIn(l10n),
        'Kick-off in less than a minute',
      );
    });
  });

  group('Countdown', () {
    testWidgets('counts down to a future kick-off', (tester) async {
      // An injected clock rather than wall time: the board rounds up to the second, so
      // what it shows for "two and a half hours from now" depends on how many
      // milliseconds pass before the first frame. The original test expected 29 minutes
      // here, from a board that rounded down; the redesign rounds up (see
      // CountdownReading) and shows 02 30 00 until the first second has gone.
      final clock = _Clock(DateTime(2026, 8, 1, 17, 30));
      await tester.pumpWidget(_wrap(DateTime(2026, 8, 1, 20), now: clock.call));
      await tester.pump();

      expect(_figures(tester), '00023000'); // days, hours, minutes, seconds
      expect(find.text(l10n.unitDays), findsOneWidget);
      expect(find.text(l10n.unitHours), findsOneWidget);
      expect(find.text(l10n.unitSeconds), findsOneWidget);

      clock.time = clock.time.add(const Duration(seconds: 1));
      await tester.pump(const Duration(seconds: 1));
      await tester.pump(const Duration(milliseconds: 300));
      expect(_figures(tester), '00022959');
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
      final target = DateTime(2026, 8, 1, 20);
      final clock = _Clock(DateTime(2026, 8, 1, 19, 59, 58));

      await tester.pumpWidget(_wrap(target, now: clock.call));
      await tester.pump();
      expect(find.text('Kick-off'), findsNothing);

      clock.time = target.add(const Duration(seconds: 1));
      await tester.pump(const Duration(seconds: 1));
      expect(find.text('Kick-off'), findsOneWidget);

      final readsAtKickOff = clock.reads;
      await tester.pump(const Duration(seconds: 5));
      expect(
        clock.reads,
        readsAtKickOff,
        reason: 'the timer kept firing after kick-off',
      );
    });

    testWidgets('keeps all four boxes when the match is days away', (
      tester,
    ) async {
      // The reference board: days, hours, minutes and seconds from the first day of the
      // count. The days are two digits, "1" and "1", rather than one "11".
      final clock = _Clock(DateTime(2026, 8, 1, 17));
      await tester.pumpWidget(
        _wrap(DateTime(2026, 8, 12, 20), now: clock.call),
      );
      await tester.pump();

      expect(_figures(tester), '11030000'); // days, hours, minutes, seconds
      expect(find.text(l10n.unitDays), findsOneWidget);
      expect(find.text(l10n.unitSeconds), findsOneWidget);
    });

    testWidgets('rolls only the digits that change', (tester) async {
      // Fifteen seconds to go: on the next tick only the ones digit of the seconds turns.
      final target = DateTime(2026, 8, 1, 20);
      final clock = _Clock(target.subtract(const Duration(seconds: 15)));
      await tester.pumpWidget(_wrap(target, now: clock.call));
      await tester.pump();
      expect(_figures(tester), '00000015');
      expect(_rolling(tester), 0);

      clock.time = clock.time.add(const Duration(seconds: 1));
      await tester.pump(const Duration(seconds: 1));
      await tester.pump(const Duration(milliseconds: 60));
      expect(_rolling(tester), 1, reason: 'only the ones digit changed');

      // The roll lasts the digit-roll duration, then the digit settles on its new figure.
      await tester.pump(const Duration(milliseconds: 300));
      expect(_rolling(tester), 0);
      expect(_figures(tester), '00000014');

      // Ten to nine turns both digits of the seconds.
      clock.time = target.subtract(const Duration(seconds: 10));
      await tester.pump(const Duration(seconds: 4));
      await tester.pump(const Duration(milliseconds: 300));
      clock.time = target.subtract(const Duration(seconds: 9));
      await tester.pump(const Duration(seconds: 1));
      await tester.pump(const Duration(milliseconds: 60));
      expect(_rolling(tester), 2);
      await tester.pump(const Duration(milliseconds: 300));
    });

    testWidgets('under reduced motion counts to the minute, without rolling', (
      tester,
    ) async {
      final target = DateTime(2026, 8, 1, 20);
      final clock = _Clock(
        target.subtract(const Duration(minutes: 3, seconds: 30)),
      );
      await tester.pumpWidget(
        _wrap(target, now: clock.call, reducedMotion: true),
      );
      await tester.pump();
      expect(_figures(tester), '000004'); // days, hours, minutes — rounded up
      expect(find.text(l10n.unitSeconds), findsNothing);

      clock.time = target.subtract(const Duration(minutes: 3));
      await tester.pump(const Duration(seconds: 30));
      await tester.pump(const Duration(milliseconds: 60));
      expect(_rolling(tester), 0, reason: 'figures change in place');
      expect(_figures(tester), '000003');
    });

    testWidgets('neither reads the clock nor wakes while its tickers are off', (
      tester,
    ) async {
      // A covered route or a hidden tab turns its tickers off. The countdown must stop
      // there, and recompute from the clock — not catch up tick by tick — when it is back.
      final target = DateTime(2026, 8, 1, 20);
      final clock = _Clock(target.subtract(const Duration(minutes: 10)));
      await tester.pumpWidget(_wrap(target, now: clock.call));
      await tester.pump();
      expect(_figures(tester), '00001000');

      await tester.pumpWidget(_wrap(target, now: clock.call, tickers: false));
      final readsWhenHidden = clock.reads;
      clock.time = clock.time.add(const Duration(minutes: 2));
      await tester.pump(const Duration(minutes: 2));
      expect(clock.reads, readsWhenHidden, reason: 'it kept ticking hidden');

      await tester.pumpWidget(_wrap(target, now: clock.call));
      await tester.pump();
      expect(clock.reads, readsWhenHidden + 1);
      // Back on screen the board turns once from the figures it left on to the right ones.
      await tester.pump(const Duration(milliseconds: 300));
      expect(_figures(tester), '00000800');
    });

    testWidgets(
      'a screen reader hears one sentence that does not change each second',
      (tester) async {
        final handle = tester.ensureSemantics();
        final target = DateTime(2026, 8, 1, 20);
        final clock = _Clock(
          target.subtract(const Duration(hours: 4, minutes: 5, seconds: 30)),
        );
        await tester.pumpWidget(_wrap(target, now: clock.call));
        await tester.pump();
        expect(
          find.bySemanticsLabel('Kick-off in 4 hours, 5 minutes'),
          findsOneWidget,
        );

        clock.time = clock.time.add(const Duration(seconds: 1));
        await tester.pump(const Duration(seconds: 1));
        await tester.pump(const Duration(milliseconds: 300));
        expect(
          find.bySemanticsLabel('Kick-off in 4 hours, 5 minutes'),
          findsOneWidget,
        );
        // The figures themselves are not read out one by one.
        expect(find.bySemanticsLabel('0'), findsNothing);
        handle.dispose();
      },
    );

    testWidgets(
      'in Arabic the units follow the reading order, the digits never mirror',
      (tester) async {
        final target = DateTime(2026, 8, 12, 20);
        final clock = _Clock(DateTime(2026, 8, 1, 17));
        await tester.pumpWidget(
          _wrap(target, now: clock.call, locale: const Locale('ar')),
        );
        await tester.pump();

        // Laid out left to right on screen: seconds "00", minutes "00", hours "03", days "11".
        // Each number still reads "03", never "30"; only their order follows the Arabic
        // reading order.
        expect(_figures(tester), '00000311');

        final ar = lookupAppLocalizations(const Locale('ar'));
        final daysX = tester.getCenter(find.text(ar.unitDays)).dx;
        final minutesX = tester.getCenter(find.text(ar.unitMinutes)).dx;
        expect(daysX, greaterThan(minutesX), reason: 'days start the line');
      },
    );
  });
}
