// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/design_system/app_theme.dart';
import 'package:sakhnin_mobile/design_system/state_views.dart';
import 'package:sakhnin_mobile/l10n/app_localizations.dart';
import 'package:sakhnin_mobile/main.dart';

/// The four states, in all three languages.
///
/// These are the screens a supporter sees when something has gone wrong, and they are the
/// least looked at: the RTL sweep captured happy paths, because producing a real failure
/// on demand in a driver run is awkward. So an untranslated string here could sit for a
/// long time — and this project has already shipped one, an English "an unexpected error
/// occurred" inside a Hebrew screen.
///
/// The existing design-system test asserts only that an error state offers a button. That
/// is the property it was written for and it passes in any language, including none.
Widget _wrap(Widget child, Locale locale) => MaterialApp(
  locale: locale,
  theme: AppTheme.light(locale),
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
);

/// The exact strings, not a "is not empty" check.
///
/// A fallback to English is still a non-empty string, so anything looser would pass
/// against precisely the bug this exists to catch.
const expected = {
  'ar': (
    error: 'حدث خطأ',
    offline: 'لا يوجد اتصال',
    retry: 'إعادة المحاولة',
    empty: 'لا يوجد محتوى',
  ),
  'he': (
    error: 'אירעה שגיאה',
    offline: 'אין חיבור',
    retry: 'נסה שוב',
    empty: 'אין תוכן',
  ),
  'en': (
    error: 'Something went wrong',
    offline: 'No connection',
    retry: 'Try again',
    empty: 'Nothing here yet',
  ),
};

void main() {
  group('state views are translated', () {
    for (final entry in expected.entries) {
      final locale = Locale(entry.key);
      final strings = entry.value;

      testWidgets('error and retry in ${entry.key}', (tester) async {
        await tester.pumpWidget(_wrap(ErrorView(onRetry: () {}), locale));
        await tester.pumpAndSettle();

        expect(find.text(strings.error), findsOneWidget);
        expect(find.text(strings.retry), findsOneWidget);
      });

      testWidgets('offline in ${entry.key}', (tester) async {
        // Deliberately distinct from the error state: "no connection" is something the
        // supporter can act on and "something went wrong" is not, and telling them the
        // wrong one wastes their time.
        await tester.pumpWidget(_wrap(OfflineView(onRetry: () {}), locale));
        await tester.pumpAndSettle();

        expect(find.text(strings.offline), findsOneWidget);
        expect(find.text(strings.error), findsNothing);
      });

      testWidgets('empty in ${entry.key}', (tester) async {
        await tester.pumpWidget(_wrap(const EmptyView(), locale));
        await tester.pumpAndSettle();

        expect(find.text(strings.empty), findsOneWidget);
      });
    }

    testWidgets('an error state lays out right-to-left in Arabic', (
      tester,
    ) async {
      // The message is centred, so mirroring is not visible in the text itself. The
      // ambient direction is what the retry button and any future content depend on.
      await tester.pumpWidget(
        _wrap(ErrorView(onRetry: () {}), const Locale('ar')),
      );
      await tester.pumpAndSettle();

      expect(
        Directionality.of(tester.element(find.byType(OutlinedButton))),
        TextDirection.rtl,
      );
    });

    testWidgets('and left-to-right in English', (tester) async {
      await tester.pumpWidget(
        _wrap(ErrorView(onRetry: () {}), const Locale('en')),
      );
      await tester.pumpAndSettle();

      expect(
        Directionality.of(tester.element(find.byType(OutlinedButton))),
        TextDirection.ltr,
      );
    });

    testWidgets('a message from the API replaces the generic one', (
      tester,
    ) async {
      // The API's own text is kept only where it carries detail no generic string could —
      // a validation failure naming the field. It must actually reach the screen.
      await tester.pumpWidget(
        _wrap(
          ErrorView(onRetry: () {}, message: 'الشعار مستخدم بالفعل'),
          const Locale('ar'),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('الشعار مستخدم بالفعل'), findsOneWidget);
      expect(find.text(expected['ar']!.error), findsNothing);
    });
  });
}
