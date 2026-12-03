// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/core/api/api_exception.dart';
import 'package:sakhnin_mobile/design_system/action_feedback.dart';
import 'package:sakhnin_mobile/design_system/app_theme.dart';
import 'package:sakhnin_mobile/l10n/app_localizations.dart';
import 'package:sakhnin_mobile/main.dart';

/// A rolled-back write has to say why.
///
/// All three optimistic write paths roll back correctly when the server refuses. Two of
/// them then said nothing, so the supporter watched the app undo their own action for no
/// stated reason — which reads as a tap that never registered, so they tap again.
///
/// The message must also be in their language. The client synthesises its own text for
/// transport failures and that text is hardcoded English, so showing `ApiException.message`
/// raw put "No connection. Check your network" in front of an Arabic-speaking supporter.
Widget _host(Locale locale, void Function(BuildContext) onTap) => MaterialApp(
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
  home: Scaffold(
    body: Builder(
      builder: (context) =>
          TextButton(onPressed: () => onTap(context), child: const Text('go')),
    ),
  ),
);

void main() {
  testWidgets('an offline failure is announced in Arabic', (tester) async {
    await tester.pumpWidget(
      _host(
        const Locale('ar'),
        (context) => showActionFailed(
          context,
          // The message carried by the exception is the hardcoded English one, exactly as
          // the client builds it. The point is that this string must NOT be what appears.
          const ApiException(
            ApiErrorCode.offline,
            'No connection. Check your network and try again.',
          ),
        ),
      ),
    );

    await tester.tap(find.text('go'));
    await tester.pump();

    expect(
      find.text('لا يوجد اتصال. تحقق من الشبكة وحاول مرة أخرى.'),
      findsOneWidget,
    );
    expect(find.textContaining('No connection'), findsNothing);
  });

  testWidgets('and a server failure in Hebrew', (tester) async {
    await tester.pumpWidget(
      _host(
        const Locale('he'),
        (context) => showActionFailed(
          context,
          const ApiException(ApiErrorCode.internal, 'Something went wrong.'),
        ),
      ),
    );

    await tester.tap(find.text('go'));
    await tester.pump();

    expect(find.textContaining('Something went wrong'), findsNothing);
    // Whatever the Hebrew generic string is, it is what must be shown — asserting the
    // English is absent alone would pass against an empty snack bar.
    final snack = tester.widget<SnackBar>(find.byType(SnackBar));
    expect(snack, isNotNull);
    expect(
      find.descendant(of: find.byType(SnackBar), matching: find.byType(Text)),
      findsOneWidget,
    );
  });

  testWidgets('a validation message from the API is shown as sent', (
    tester,
  ) async {
    // The one case where the server's own text carries detail no generic string could.
    await tester.pumpWidget(
      _host(
        const Locale('ar'),
        (context) => showActionFailed(
          context,
          const ApiException(ApiErrorCode.validation, 'الشعار مستخدم بالفعل'),
        ),
      ),
    );

    await tester.tap(find.text('go'));
    await tester.pump();

    expect(find.text('الشعار مستخدم بالفعل'), findsOneWidget);
  });

  testWidgets('it is announced to a screen reader', (tester) async {
    // The visible change is a control moving *back*, which a screen reader user has no way
    // to notice. Without a live region the rollback is silent to them even now.
    await tester.pumpWidget(
      _host(
        const Locale('ar'),
        (context) => showActionFailed(
          context,
          const ApiException(ApiErrorCode.offline, 'No connection.'),
        ),
      ),
    );

    await tester.tap(find.text('go'));
    // Pumped past the entrance animation, not just one frame: mid-transition the SnackBar
    // has no semantics node of its own yet and `getSemantics` walks up to the root, which
    // fails for a reason that has nothing to do with what is being asserted.
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 750));

    // The live region comes from Material's own SnackBar wrapper (`snack_bar.dart` wraps
    // itself in `Semantics(container: true, liveRegion: true)`), so this asserts the
    // guarantee actually being relied on rather than a copy of it.
    //
    // Checked on the widget tree rather than through `getSemantics`, which resolves a
    // finder to the nearest node at or *above* it — and the wrapper is below the SnackBar
    // element, so that call returns the root node and fails for an unrelated reason.
    //
    // It still discriminates: swapping the SnackBar for a bare overlay or a banner that is
    // not announced removes this widget entirely.
    final liveRegions = tester
        .widgetList<Semantics>(
          find.descendant(
            of: find.byType(SnackBar),
            matching: find.byType(Semantics),
          ),
        )
        .where((s) => s.properties.liveRegion ?? false);
    expect(liveRegions, isNotEmpty);
  });

  testWidgets('nothing crashes when there is no Scaffold to show it in', (
    tester,
  ) async {
    // The rollback has already happened; failing to find a messenger must not take the app
    // down on top of it.
    late BuildContext ctx;
    await tester.pumpWidget(
      Directionality(
        textDirection: TextDirection.rtl,
        child: Builder(
          builder: (context) {
            ctx = context;
            return const SizedBox();
          },
        ),
      ),
    );

    expect(
      () =>
          showActionFailed(ctx, const ApiException(ApiErrorCode.offline, 'x')),
      returnsNormally,
    );
  });
}
