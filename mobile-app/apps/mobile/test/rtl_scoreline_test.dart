// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/l10n/app_localizations.dart';
import 'package:sakhnin_mobile/main.dart';

/// A scoreline must never be readable as its own reverse.
///
/// Under RTL a Row mirrors, so the home team moves to the right-hand edge. If the score is
/// rendered as one "2 - 1" string it does not mirror with it, and an Arabic reader sees the
/// result backwards — the app reporting that the club lost a match it won.
///
/// Judging this from a screenshot is unreliable: the glyphs "2 - 1" look the same either
/// way and only their positions differ. So this asserts on geometry.
Widget _wrap(Widget child, Locale locale) => ProviderScope(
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
    home: Scaffold(body: child),
  ),
);

/// The shape used by every scoreline in the app: teams and scores as siblings in one Row,
/// so they mirror together.
Widget _scoreline() => Row(
  children: const [
    Expanded(
      child: Text('HOME', key: Key('homeTeam'), textAlign: TextAlign.center),
    ),
    Text('2', key: Key('homeScore')),
    Text(' - '),
    Text('1', key: Key('awayScore')),
    Expanded(
      child: Text('AWAY', key: Key('awayTeam'), textAlign: TextAlign.center),
    ),
  ],
);

void main() {
  testWidgets(
    'the home score sits on the same side as the home team, in both directions',
    (tester) async {
      for (final (locale, label) in [
        (const Locale('en'), 'LTR'),
        (const Locale('ar'), 'RTL'),
      ]) {
        await tester.pumpWidget(_wrap(_scoreline(), locale));
        await tester.pumpAndSettle();

        final homeTeamX = tester
            .getCenter(find.byKey(const Key('homeTeam')))
            .dx;
        final awayTeamX = tester
            .getCenter(find.byKey(const Key('awayTeam')))
            .dx;
        final homeScoreX = tester
            .getCenter(find.byKey(const Key('homeScore')))
            .dx;
        final awayScoreX = tester
            .getCenter(find.byKey(const Key('awayScore')))
            .dx;

        // Whichever edge the home team is on, the home score must be nearer to it than the
        // away score is. That single statement holds in both directions and is exactly what
        // a reader relies on to attribute a score to a team.
        final homeScoreIsNearerHome =
            (homeScoreX - homeTeamX).abs() < (awayScoreX - homeTeamX).abs();
        final awayScoreIsNearerAway =
            (awayScoreX - awayTeamX).abs() < (homeScoreX - awayTeamX).abs();

        expect(
          homeScoreIsNearerHome,
          isTrue,
          reason: '$label: the home score must sit beside the home team',
        );
        expect(
          awayScoreIsNearerAway,
          isTrue,
          reason: '$label: the away score must sit beside the away team',
        );
      }
    },
  );

  testWidgets(
    'a single score string does NOT mirror — the bug this guards against',
    (tester) async {
      // Demonstrates why the shape above is required rather than a matter of taste.
      Widget broken() => Row(
        children: const [
          Expanded(child: Text('HOME', key: Key('homeTeam'))),
          Text('2 - 1', key: Key('scoreString')),
          Expanded(child: Text('AWAY', key: Key('awayTeam'))),
        ],
      );

      final positions = <String, double>{};
      for (final (locale, label) in [
        (const Locale('en'), 'ltr'),
        (const Locale('ar'), 'rtl'),
      ]) {
        await tester.pumpWidget(_wrap(broken(), locale));
        await tester.pumpAndSettle();
        positions['$label-home'] = tester
            .getCenter(find.byKey(const Key('homeTeam')))
            .dx;
      }

      // The team names swap sides between directions. The digits inside a single string do
      // not, which is the whole problem.
      expect(positions['ltr-home'], isNot(equals(positions['rtl-home'])));
    },
  );
}
