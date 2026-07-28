import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:sakhnin_mobile/features/home/presentation/home_screen.dart';
import 'package:sakhnin_mobile/main.dart' as app;

/// Captures the signed-in journey against a real API, as images.
///
///   flutter drive --driver=test_driver/integration_test.dart \
///     --target=integration_test/screenshot_test.dart -d `simulator-id`
void main() {
  final binding = IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  const email = 'nour@example.com';
  const password = 'supporter passphrase 2026';

  testWidgets('news, matches, article', (tester) async {
    await binding.convertFlutterSurfaceToImage();

    app.main();
    await tester.pumpAndSettle(const Duration(seconds: 5));

    if (find.byType(HomeScreen).evaluate().isEmpty) {
      final fields = find.byType(TextFormField);
      await tester.enterText(fields.at(0), email);
      await tester.enterText(fields.at(1), password);
      await tester.pumpAndSettle();
      await tester.tap(find.byType(FilledButton));
      await tester.pumpAndSettle(const Duration(seconds: 12));
    }

    expect(find.byType(HomeScreen), findsOneWidget);
    await tester.pumpAndSettle(const Duration(seconds: 4));
    await binding.takeScreenshot('20-news');

    // Matches tab. The countdown ticks every second, so pumpAndSettle never settles —
    // pump a fixed number of frames instead.
    await tester.tap(find.byIcon(Icons.sports_soccer_outlined));
    await tester.pump();
    await tester.pump(const Duration(seconds: 4));
    await tester.pump(const Duration(milliseconds: 500));
    await binding.takeScreenshot('21-matches');

    // Search.
    await tester.tap(find.byIcon(Icons.search));
    await tester.pump();
    await tester.pump(const Duration(seconds: 2));
    await tester.enterText(find.byType(TextField).first, 'stadi');
    await tester.pump(const Duration(milliseconds: 500));
    await tester.pump(const Duration(seconds: 3));
    await binding.takeScreenshot('27-search');
    await tester.pageBack();
    await tester.pump();
    await tester.pump(const Duration(seconds: 2));

    // Notification settings, from the Account tab.
    await tester.tap(find.byIcon(Icons.person_outline));
    await tester.pump();
    await tester.pump(const Duration(seconds: 2));
    await tester.tap(find.byIcon(Icons.notifications_outlined));
    await tester.pump();
    await tester.pump(const Duration(seconds: 4));
    await tester.pump(const Duration(milliseconds: 400));
    await binding.takeScreenshot('26-notifications');
    await tester.pageBack();
    await tester.pump();
    await tester.pump(const Duration(seconds: 2));
    await tester.tap(find.byIcon(Icons.sports_soccer_outlined));
    await tester.pump();
    await tester.pump(const Duration(seconds: 3));

    // Match detail, reached by tapping a result row.
    await tester.dragUntilVisible(
      find.textContaining('—').last,
      find.byType(ListView).last,
      const Offset(0, -200),
    );
    await tester.pump(const Duration(milliseconds: 400));
    await tester.tap(find.textContaining('—').last, warnIfMissed: false);
    await tester.pump();
    await tester.pump(const Duration(seconds: 5));
    await tester.pump(const Duration(milliseconds: 400));
    await binding.takeScreenshot('25-match-detail');
    await tester.pageBack();
    await tester.pump();
    await tester.pump(const Duration(seconds: 2));

    // League table, reached from the matches screen.
    await tester.tap(find.byIcon(Icons.table_chart_outlined));
    await tester.pump();
    await tester.pump(const Duration(seconds: 4));
    await tester.pump(const Duration(milliseconds: 400));
    await binding.takeScreenshot('24-standings');
    await tester.pageBack();
    await tester.pump();
    await tester.pump(const Duration(seconds: 2));

    // Squad. Fixed pumps rather than pumpAndSettle: these screens show a spinner while
    // loading, and a spinner animates forever, so settling either times out or returns
    // mid-transition and the screenshot catches a half-drawn page.
    await tester.tap(find.byIcon(Icons.groups_outlined));
    await tester.pump();
    await tester.pump(const Duration(seconds: 4));
    await tester.pump(const Duration(milliseconds: 400));
    await binding.takeScreenshot('22-squad');

    // Player detail, including the follow control.
    await tester.tap(find.byType(Card).first);
    await tester.pump();
    await tester.pump(const Duration(seconds: 5));
    await tester.pump(const Duration(milliseconds: 400));
    await binding.takeScreenshot('23-player');
  });
}
