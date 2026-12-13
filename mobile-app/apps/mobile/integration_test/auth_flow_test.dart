// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:sakhnin_mobile/features/home/presentation/home_screen.dart';
import 'package:sakhnin_mobile/main.dart' as app;

/// End-to-end authentication against a **real** running API.
///
/// Not a unit test with a mocked client: this drives the actual UI, makes actual HTTP
/// calls, and stores actual tokens in the keychain. It is the only kind of test that
/// catches the failures that matter here — a wrong base URL, a serialisation mismatch, a
/// token that is saved but never read back.
///
/// Requires the local stack and API to be running, and a verified account:
///   docker compose -f infrastructure/docker/docker-compose.yml up -d
///   npm run start -w @sakhnin/api
///
/// Run:
///   flutter test integration_test/auth_flow_test.dart -d `simulator-id`
void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  const email = 'nour@example.com';
  const password = 'supporter passphrase 2026';

  testWidgets('a supporter signs in and reaches the home screen', (tester) async {
    app.main();
    await tester.pumpAndSettle(const Duration(seconds: 5));

    // A previous run may have left a session in the keychain. Sign out first so the test
    // always exercises the login path rather than silently passing on a restored session.
    // Sign-out lives on the account screen, opened from the avatar in the header.
    if (find.byType(HomeScreen).evaluate().isNotEmpty) {
      await tester.tap(find.byKey(HomeScreen.accountKey));
      await tester.pumpAndSettle(const Duration(seconds: 2));
      await tester.tap(find.byIcon(Icons.logout));
      await tester.pumpAndSettle(const Duration(seconds: 3));
    }

    final fields = find.byType(TextFormField);
    expect(fields, findsNWidgets(2), reason: 'sign-in screen should be showing');

    await tester.enterText(fields.at(0), email);
    await tester.enterText(fields.at(1), password);
    await tester.pumpAndSettle();

    await tester.tap(find.byType(FilledButton));
    // Real network plus Argon2 verification on the server — this takes real time.
    await tester.pumpAndSettle(const Duration(seconds: 10));

    expect(
      find.byType(HomeScreen),
      findsOneWidget,
      reason: 'signing in should land on the home screen',
    );
  });

  testWidgets('wrong credentials show an error and stay on sign-in', (tester) async {
    app.main();
    await tester.pumpAndSettle(const Duration(seconds: 5));

    if (find.byType(HomeScreen).evaluate().isNotEmpty) {
      await tester.tap(find.byKey(HomeScreen.accountKey));
      await tester.pumpAndSettle(const Duration(seconds: 2));
      await tester.tap(find.byIcon(Icons.logout));
      await tester.pumpAndSettle(const Duration(seconds: 3));
    }

    final fields = find.byType(TextFormField);
    await tester.enterText(fields.at(0), email);
    await tester.enterText(fields.at(1), 'definitely not the password');
    await tester.pumpAndSettle();

    await tester.tap(find.byType(FilledButton));
    await tester.pumpAndSettle(const Duration(seconds: 10));

    expect(find.byType(HomeScreen), findsNothing);
    // The message must not distinguish "no such account" from "wrong password".
    expect(find.byIcon(Icons.error_outline), findsOneWidget);
  });
}
