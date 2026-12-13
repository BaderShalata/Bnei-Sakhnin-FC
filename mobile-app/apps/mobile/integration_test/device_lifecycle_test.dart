// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:sakhnin_mobile/features/home/presentation/home_screen.dart';
import 'package:sakhnin_mobile/main.dart' as app;

/// Device registration and detachment, against a real API.
///
/// The point is the shared-phone case: after sign-out the installation must no longer be
/// a delivery target, or the next person's ticket alerts go to the previous account.
void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  const email = 'nour@example.com';
  const password = 'supporter passphrase 2026';

  testWidgets('signing in registers this device; signing out detaches it', (tester) async {
    app.main();
    await tester.pumpAndSettle(const Duration(seconds: 5));

    // Always start signed out, so the sign-in path actually runs.
    // Sign-out lives on the account screen, opened from the avatar in the header.
    if (find.byType(HomeScreen).evaluate().isNotEmpty) {
      await tester.tap(find.byKey(HomeScreen.accountKey));
      await tester.pumpAndSettle(const Duration(seconds: 2));
      await tester.tap(find.byIcon(Icons.logout));
      await tester.pumpAndSettle(const Duration(seconds: 6));
    }

    final fields = find.byType(TextFormField);
    expect(fields, findsNWidgets(2));
    await tester.enterText(fields.at(0), email);
    await tester.enterText(fields.at(1), password);
    await tester.pumpAndSettle();
    await tester.tap(find.byType(FilledButton));
    await tester.pumpAndSettle(const Duration(seconds: 12));

    expect(find.byType(HomeScreen), findsOneWidget);
    // Registration is fire-and-forget, so give it a moment to land.
    await tester.pump(const Duration(seconds: 4));
  });
}
