// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:sakhnin_mobile/features/home/presentation/home_screen.dart';
import 'package:sakhnin_mobile/features/home/presentation/more_sheet.dart';
import 'package:sakhnin_mobile/features/matches/presentation/matches_screen.dart';
import 'package:sakhnin_mobile/main.dart' as app;

/// Every screen, in one language, captured for inspection.
///
/// Run once per locale:
///   flutter drive --dart-define=LOCALE_OVERRIDE=ar \
///     --driver=test_driver/integration_test.dart \
///     --target=integration_test/rtl_sweep_test.dart -d `sim`
///
/// This exists because every genuine layout bug found while building this app was found by
/// looking at an image, not by an assertion passing: a countdown rendered black-on-black,
/// a yellow card rendered brown, three form panes stacked on top of each other. None of
/// those change any widget tree property a test would think to check.
///
/// If a screen photographs half-blank — its Entrance-wrapped parts missing, the rest
/// present — read the comment on `settle` before suspecting the app.
///
/// Fixed pumps rather than pumpAndSettle throughout: several screens hold a spinner or a
/// ticking clock, and settling either times out or returns mid-transition.
void main() {
  final binding = IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  const email = 'nour@example.com';
  const password = 'supporter passphrase 2026';
  const locale = String.fromEnvironment('LOCALE_OVERRIDE', defaultValue: 'ar');

  // After `convertFlutterSurfaceToImage`, frames render only when pumped. If a network
  // reply lands between pumps, the next pump is the FIRST frame that builds the content —
  // its Entrance animations start on that frame and paint at opacity 0, and a screenshot
  // taken then shows a blank where the content is. So the tail is always: a frame to
  // build late arrivals, real time for their entrances, then the frame that evaluates
  // them complete.
  Future<void> settle(WidgetTester tester, [int seconds = 4]) async {
    await tester.pump();
    await tester.pump(Duration(seconds: seconds));
    await Future<void>.delayed(const Duration(seconds: 1));
    await tester.pump(); // builds content that arrived since the last frame
    await Future<void>.delayed(const Duration(seconds: 1));
    await tester.pump(); // entrances started above have now run to completion
  }

  /// Pops via the navigator rather than `tester.pageBack()`.
  ///
  /// pageBack locates the back button by its tooltip, which is localised — in an Arabic
  /// build the tooltip is "رجوع" and the English lookup finds nothing. A test helper that
  /// only works in English is precisely the wrong tool for verifying other languages.
  Future<void> goBack(WidgetTester tester) async {
    final context = tester.element(find.byType(Scaffold).last);
    Navigator.of(context).pop();
    await settle(tester, 2);
  }

  testWidgets('every screen in $locale', (tester) async {
    await binding.convertFlutterSurfaceToImage();

    app.main();
    await settle(tester, 5);

    // Always begin signed out, so the sign-in screen is captured in this locale too.
    // Sign-out lives on the account screen, opened from the avatar in the header.
    if (find.byType(HomeScreen).evaluate().isNotEmpty) {
      await tester.tap(find.byKey(HomeScreen.accountKey));
      await settle(tester, 2);
      await tester.tap(find.byIcon(Icons.logout));
      await settle(tester, 6);
    }
    await binding.takeScreenshot('$locale-01-sign-in');

    final fields = find.byType(TextFormField);
    await tester.enterText(fields.at(0), email);
    await tester.enterText(fields.at(1), password);
    await settle(tester, 1);
    await tester.tap(find.byType(FilledButton));
    await settle(tester, 12);

    expect(find.byType(HomeScreen), findsOneWidget);
    await settle(tester, 5);
    await binding.takeScreenshot('$locale-02-news');

    // Article detail.
    await tester.tap(find.byType(Card).first);
    await settle(tester, 6);
    await binding.takeScreenshot('$locale-03-article');
    await goBack(tester);

    // Fixtures, then the league table beside them.
    await tester.tap(find.byKey(ShellSection.fixtures.seatKey));
    await settle(tester, 5);
    await binding.takeScreenshot('$locale-04-matches');

    // The table is the Standings half of the same screen, not a page of its own.
    await tester.tap(find.byKey(MatchesView.standings.segmentKey));
    await settle(tester, 5);
    await binding.takeScreenshot('$locale-05-standings');
    await tester.tap(find.byKey(MatchesView.fixtures.segmentKey));
    await settle(tester, 2);

    // Squad, from More, then a player.
    await tester.tap(find.byKey(HomeScreen.moreKey));
    await settle(tester, 2);
    await tester.tap(find.byKey(MoreSheet.squadKey));
    await settle(tester, 5);
    await binding.takeScreenshot('$locale-06-squad');

    await tester.tap(find.byType(Card).first);
    await settle(tester, 6);
    await binding.takeScreenshot('$locale-07-player');
    await goBack(tester);
    // Off the squad page too, back to the shell.
    await goBack(tester);

    // Search.
    await tester.tap(find.byKey(HomeScreen.searchKey));
    await settle(tester, 2);
    await tester.enterText(find.byType(TextField).first, 'a');
    await tester.enterText(find.byType(TextField).first, 'سخنين');
    await settle(tester, 4);
    await binding.takeScreenshot('$locale-08-search');
    await goBack(tester);

    // Notification settings, from the account screen behind the header's avatar.
    await tester.tap(find.byKey(HomeScreen.accountKey));
    await settle(tester, 2);
    await binding.takeScreenshot('$locale-09-account');
    // Same lazy-list rule as the standings button: the account list has grown rows
    // (points, membership, wallet) above this one since the step was written.
    await tester.scrollUntilVisible(
      find.byIcon(Icons.notifications_outlined),
      200,
      scrollable: find.byType(Scrollable).first,
    );
    await settle(tester, 1);
    await tester.tap(find.byIcon(Icons.notifications_outlined));
    await settle(tester, 5);
    await binding.takeScreenshot('$locale-10-notifications');
  });
}
