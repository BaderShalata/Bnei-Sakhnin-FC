// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/design_system/app_theme.dart';
import 'package:sakhnin_mobile/features/auth/presentation/forgot_password_screen.dart';
import 'package:sakhnin_mobile/l10n/app_localizations.dart';
import 'package:sakhnin_mobile/main.dart';

/// The send button must enable when an address is typed — not only when one was carried
/// over from the sign-in screen.
///
/// The gate is `_email.text.trim().isEmpty`, evaluated at build time. Without a listener
/// on the controller, typing never triggers a rebuild, so the button stayed disabled for
/// exactly the person the screen exists for: somebody who arrived with an empty field.
/// The carried-over path pre-fills the controller before the first build, which is why
/// this was invisible in the happy-path walkthrough.
Widget _wrap(Widget child) => ProviderScope(
  child: MaterialApp(
    locale: const Locale('en'),
    theme: AppTheme.light(const Locale('en')),
    supportedLocales: supportedLocales,
    localizationsDelegates: const [
      AppLocalizations.delegate,
      // ignore: deprecated_member_use
      GlobalMaterialLocalizations.delegate,
      GlobalWidgetsLocalizations.delegate,
      // ignore: deprecated_member_use
      GlobalCupertinoLocalizations.delegate,
    ],
    home: child,
  ),
);

void main() {
  testWidgets('typing an address enables the send button', (tester) async {
    await tester.pumpWidget(_wrap(const ForgotPasswordScreen()));

    final button = find.byType(FilledButton);
    expect(
      tester.widget<FilledButton>(button).onPressed,
      isNull,
      reason: 'empty field: nothing to send yet',
    );

    await tester.enterText(find.byType(TextField), 'fan@example.com');
    await tester.pump();

    expect(
      tester.widget<FilledButton>(button).onPressed,
      isNotNull,
      reason: 'an address has been typed; the button must follow',
    );
  });

  testWidgets('a carried-over address enables the button immediately', (
    tester,
  ) async {
    await tester.pumpWidget(
      _wrap(const ForgotPasswordScreen(initialEmail: 'fan@example.com')),
    );

    expect(
      tester.widget<FilledButton>(find.byType(FilledButton)).onPressed,
      isNotNull,
    );
  });
}
