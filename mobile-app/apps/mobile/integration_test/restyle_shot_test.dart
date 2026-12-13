// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:sakhnin_mobile/features/home/presentation/home_screen.dart';
import 'package:sakhnin_mobile/main.dart' as app;

/// Captures the screens the restyle actually touched, against a real API.
///
/// Fixed pumps rather than `pumpAndSettle` throughout: the new skeleton and pulse
/// primitives repeat forever by design, so settling would time out while one is on screen.
///
///   flutter drive --driver=test_driver/integration_test.dart \
///     --target=integration_test/restyle_shot_test.dart -d `simulator-id`
void main() {
  final binding = IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  const email = 'nour@example.com';
  const password = 'supporter passphrase 2026';

  testWidgets('squad, shop, community after the restyle', (tester) async {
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

    Future<void> visit(IconData icon, String shot) async {
      await tester.tap(find.byIcon(icon));
      await tester.pump();
      await tester.pump(const Duration(seconds: 5));
      await tester.pump(const Duration(milliseconds: 500));
      await binding.takeScreenshot(shot);
    }

    await visit(Icons.sports_soccer_outlined, '29-matches');
    await visit(Icons.groups_outlined, '30-squad');
    await visit(Icons.shopping_bag_outlined, '31-shop');
    await visit(Icons.forum_outlined, '32-community');
    await visit(Icons.article_outlined, '33-news');
  });
}
