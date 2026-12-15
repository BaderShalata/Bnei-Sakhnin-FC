// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:sakhnin_mobile/features/home/presentation/home_screen.dart';
import 'package:sakhnin_mobile/features/home/presentation/more_sheet.dart';
import 'package:sakhnin_mobile/main.dart' as app;

/// Captures the squad tab, scrolled to the coaching staff at the bottom.
///
///   flutter drive --dart-define=LOCALE_OVERRIDE=ar \
///     --driver=test_driver/integration_test.dart \
///     --target=integration_test/squad_shot_test.dart -d `simulator-id`
void main() {
  final binding = IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  // Captured per language, because the point of running this in Arabic is to see the staff
  // rows and the featured badge mirror rather than to re-photograph another language.
  const locale = String.fromEnvironment('LOCALE_OVERRIDE');
  const prefix = '30-$locale';

  testWidgets('squad and coaching staff', (tester) async {
    // The files are named for the language, so it must be the one pinned: without the
    // define the app opens in the language the simulator last kept, or in Arabic.
    expect(
      locale,
      isIn(const ['ar', 'he', 'en']),
      reason: 'run with --dart-define=LOCALE_OVERRIDE=ar (or he, or en)',
    );
    await binding.convertFlutterSurfaceToImage();

    app.main();
    await tester.pumpAndSettle(const Duration(seconds: 5));

    if (find.byType(HomeScreen).evaluate().isEmpty) {
      final fields = find.byType(TextFormField);
      await tester.enterText(fields.at(0), 'nour@example.com');
      await tester.enterText(fields.at(1), 'supporter passphrase 2026');
      await tester.pumpAndSettle();
      await tester.tap(find.byType(FilledButton));
      await tester.pumpAndSettle(const Duration(seconds: 12));
    }

    await binding.takeScreenshot('$prefix-news-featured');

    await tester.tap(find.byKey(HomeScreen.moreKey));
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));
    await tester.tap(find.byKey(MoreSheet.squadKey));
    await tester.pump();
    // The squad tab now makes two round trips and then loads photos. Four seconds caught
    // a loading frame once the avatars landed.
    await tester.pump(const Duration(seconds: 8));
    await tester.pump(const Duration(milliseconds: 800));
    await binding.takeScreenshot('$prefix-squad-top');

    // Scroll to the bottom, where the staff section is.
    await tester.drag(find.byType(ListView), const Offset(0, -4000));
    await tester.pump(const Duration(milliseconds: 600));
    await tester.drag(find.byType(ListView), const Offset(0, -4000));
    await tester.pump(const Duration(milliseconds: 600));
    await binding.takeScreenshot('$prefix-squad-staff');
  });
}
