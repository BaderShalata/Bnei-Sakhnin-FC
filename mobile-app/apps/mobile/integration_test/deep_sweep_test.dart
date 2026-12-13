// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:sakhnin_mobile/design_system/motion.dart';
import 'package:sakhnin_mobile/features/home/presentation/home_screen.dart';
import 'package:sakhnin_mobile/features/home/presentation/more_sheet.dart';
import 'package:sakhnin_mobile/features/matches/presentation/match_detail_screen.dart';
import 'package:sakhnin_mobile/main.dart' as app;

/// The screens the ten-shot sweep never reaches: everything phases 4–7 added.
///
/// Run once per locale:
///   flutter drive --dart-define=LOCALE_OVERRIDE=ar \
///     --driver=test_driver/integration_test.dart \
///     --target=integration_test/deep_sweep_test.dart -d `sim`
///
/// Same philosophy as rtl_sweep_test: every genuine layout bug in this app was found by
/// looking at an image, so the job here is to reach each screen the way a supporter would
/// — including the states that only exist mid-flow, like a cart with something in it —
/// and photograph it. Fixed pumps rather than pumpAndSettle, because skeletons and
/// pulsing LIVE dots animate forever by design.
///
/// If a screen photographs half-blank — its Entrance-wrapped parts missing, the rest
/// present — read the comment on `settle` before suspecting the app. That exact symptom
/// cost this harness two false alarms.
///
/// Every scroll uses `scrollUntilVisible`, never a bare tap on something assumed to be on
/// screen: these lists build lazily, and what is below the fold does not exist to a
/// finder. That assumption is what silently broke the other sweep for six days.
void main() {
  final binding = IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  const email = 'nour@example.com';
  const password = 'supporter passphrase 2026';
  const locale = String.fromEnvironment('LOCALE_OVERRIDE', defaultValue: 'ar');

  // After `convertFlutterSurfaceToImage`, frames render only when pumped. If a network
  // reply lands between pumps, the next pump is the FIRST frame that builds the content —
  // its Entrance animations start on that very frame and paint at opacity 0, and a
  // screenshot taken then shows a blank where the content is. (The parts of a screen not
  // wrapped in Entrance paint normally, which is exactly the half-blank photograph this
  // helper's earlier versions produced, twice, on two different screens.)
  //
  // So the tail is always: a frame that builds whatever arrived late, real wall-clock
  // time for that frame's entrances to run, then the frame that evaluates them complete.
  Future<void> settle(WidgetTester tester, [int seconds = 4]) async {
    await tester.pump();
    await tester.pump(Duration(seconds: seconds));
    await Future<void>.delayed(const Duration(seconds: 1));
    await tester.pump(); // builds content that arrived since the last frame
    await Future<void>.delayed(const Duration(seconds: 1));
    await tester.pump(); // entrances started above have now run to completion
  }

  /// Pops via the navigator: `pageBack` finds the button by its localised tooltip, and a
  /// helper that only works in English is the wrong tool for verifying Arabic.
  Future<void> goBack(WidgetTester tester) async {
    final context = tester.element(find.byType(Scaffold).last);
    Navigator.of(context).pop();
    await settle(tester, 2);
  }

  /// A hand-rolled scroll-until-found, because `scrollUntilVisible` cannot cope with a
  /// lazy list at either end of its life: a `.first`-wrapped finder throws while the list
  /// has built nothing ("no element"), and a plain finder throws once it has built several
  /// ("too many elements"). Drag until at least one match exists, then bring the first of
  /// them properly into view.
  Future<void> scrollTo(WidgetTester tester, Finder target) async {
    final scrollable = find.byType(Scrollable).first;
    var attempts = 0;
    while (target.evaluate().isEmpty && attempts < 30) {
      await tester.drag(scrollable, const Offset(0, -200));
      await tester.pump(const Duration(milliseconds: 200));
      attempts++;
    }
    expect(target, findsWidgets);
    await tester.ensureVisible(target.first);
    await settle(tester, 1);
  }

  testWidgets('the deeper screens in $locale', (tester) async {
    await binding.convertFlutterSurfaceToImage();

    app.main();
    await settle(tester, 5);

    if (find.byType(HomeScreen).evaluate().isEmpty) {
      final fields = find.byType(TextFormField);
      await tester.enterText(fields.at(0), email);
      await tester.enterText(fields.at(1), password);
      await settle(tester, 1);
      await tester.tap(find.byType(FilledButton));
      await settle(tester, 12);
    }
    expect(find.byType(HomeScreen), findsOneWidget);

    // ---- Account: points, membership, wallet ------------------------------------
    // The account is a pushed screen behind the avatar in the header, not a tab.
    await tester.tap(find.byKey(HomeScreen.accountKey));
    await settle(tester, 2);

    await scrollTo(tester, find.byIcon(Icons.emoji_events_outlined));
    await tester.tap(find.byIcon(Icons.emoji_events_outlined));
    await settle(tester, 5);
    await binding.takeScreenshot('$locale-20-points');
    await goBack(tester);

    await scrollTo(tester, find.byIcon(Icons.card_membership_outlined));
    await tester.tap(find.byIcon(Icons.card_membership_outlined));
    await settle(tester, 5);
    await binding.takeScreenshot('$locale-21-membership');
    await goBack(tester);

    await scrollTo(tester, find.byIcon(Icons.confirmation_number_outlined));
    await tester.tap(find.byIcon(Icons.confirmation_number_outlined));
    await settle(tester, 5);
    await binding.takeScreenshot('$locale-22-wallet');
    await goBack(tester);
    // Off the account screen too, back to the shell and its rail.
    await goBack(tester);

    // ---- Fixtures: ticket purchase entry, then a match detail -------------------
    await tester.tap(find.byKey(ShellSection.fixtures.seatKey));
    await settle(tester, 5);

    // The buy-tickets button sits under the next-match card at the top.
    await tester.tap(find.byIcon(Icons.confirmation_number_outlined));
    await settle(tester, 6);
    await binding.takeScreenshot('$locale-23-buy-tickets');
    await goBack(tester);

    // A match row is Pressable-wrapped; poll options are bare InkWells, so this finder
    // cannot accidentally cast a vote.
    final matchRow = find.descendant(
      of: find.byType(Pressable),
      matching: find.byType(InkWell),
    );
    await scrollTo(tester, matchRow);
    await tester.tap(matchRow.first);
    await settle(tester, 6);
    await binding.takeScreenshot('$locale-24-match-detail');

    // Every part of the match: Overview is open; then Stats and Events.
    for (final tab in MatchDetailTab.values.skip(1)) {
      await tester.tap(find.byKey(tab.segmentKey));
      await settle(tester, 3);
      await binding.takeScreenshot('$locale-24-match-detail-${tab.name}');
    }
    await goBack(tester);

    // ---- Shop: product, size picked, cart with something in it ------------------
    await tester.tap(find.byKey(ShellSection.shop.seatKey));
    await settle(tester, 5);

    await tester.tap(find.byType(Card).first);
    await settle(tester, 5);
    await binding.takeScreenshot('$locale-25-product');

    // Pick the first in-stock size, if this product has sizes at all, then add to the
    // cart — the cart's populated state only exists after this and nothing else
    // photographs it.
    final sizeChip = find.descendant(
      of: find.byType(Wrap),
      matching: find.byType(InkWell),
    );
    if (sizeChip.evaluate().isNotEmpty) {
      await tester.tap(sizeChip.first);
      await settle(tester, 1);
    }
    final addButton = find.byType(FilledButton).last;
    await tester.tap(addButton, warnIfMissed: false);
    await settle(tester, 4);
    await binding.takeScreenshot('$locale-26-product-added');
    await goBack(tester);

    // Let the added-to-basket snackbar time out before reaching for the cart button:
    // it floats exactly where the button lives, and a tap meant for one landing on the
    // other is how this sweep found the unmounted-context crash in the first place.
    await settle(tester, 5);

    // The basket, from the bag in the header.
    await tester.tap(find.byKey(HomeScreen.bagKey));
    await settle(tester, 5);
    await binding.takeScreenshot('$locale-27-cart');
    await goBack(tester);

    // ---- The Fan Page, from More, in whatever state the flag allows -------------
    await tester.tap(find.byKey(HomeScreen.moreKey));
    await settle(tester, 2);
    await tester.tap(find.byKey(MoreSheet.fanPageKey));
    await settle(tester, 5);
    await binding.takeScreenshot('$locale-28-fans');

    final postRow = find.descendant(
      of: find.byType(Pressable),
      matching: find.byType(InkWell),
    );
    if (postRow.evaluate().isNotEmpty) {
      await tester.tap(postRow.first);
      await settle(tester, 5);
      await binding.takeScreenshot('$locale-29-post');
      await goBack(tester);
    }
  });
}
