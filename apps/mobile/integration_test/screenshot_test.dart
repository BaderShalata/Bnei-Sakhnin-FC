import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:sakhnin_mobile/features/home/presentation/home_screen.dart';
import 'package:sakhnin_mobile/features/news/presentation/news_feed_screen.dart';
import 'package:sakhnin_mobile/main.dart' as app;

/// Captures the signed-in journey against a real API, as images.
///
/// Run with the local stack up:
///   flutter drive --driver=test_driver/integration_test.dart \
///     --target=integration_test/screenshot_test.dart -d `simulator-id`
void main() {
  final binding = IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  const email = 'nour@example.com';
  const password = 'supporter passphrase 2026';

  testWidgets('sign in, read the feed, open an article', (tester) async {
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
    await tester.pumpAndSettle(const Duration(seconds: 5));

    expect(find.byType(NewsFeedScreen), findsOneWidget);
    await binding.takeScreenshot('10-news-feed');

    // Open the first article.
    await tester.tap(find.byType(Card).first);
    await tester.pumpAndSettle(const Duration(seconds: 8));
    await binding.takeScreenshot('11-article');
  });
}
