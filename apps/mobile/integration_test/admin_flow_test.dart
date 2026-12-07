// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show Uint8List, rootBundle;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:sakhnin_mobile/features/admin/presentation/admin_image_field.dart';
import 'package:sakhnin_mobile/features/admin/presentation/admin_list.dart';
import 'package:sakhnin_mobile/features/home/presentation/account_screen.dart';
import 'package:sakhnin_mobile/features/home/presentation/home_screen.dart';
import 'package:sakhnin_mobile/features/home/presentation/more_sheet.dart';
import 'package:sakhnin_mobile/l10n/app_localizations.dart';
import 'package:sakhnin_mobile/main.dart';

/// The club admin on a real simulator against the local API: sign in as an admin, publish
/// an article with a photo, put a product with a photo and a size on sale, and add,
/// publish and delete a video. The photo picker is replaced by bundled club photos — the
/// system picker cannot be driven from a test — so everything after it is real: the upload
/// link, the bytes to storage, the API's check, the save.
///
///   flutter drive --dart-define=API_URL=http://127.0.0.1:3000 \
///     --dart-define=ADMIN_PASSWORD=… \
///     --driver=test_driver/integration_test.dart \
///     --target=integration_test/admin_flow_test.dart -d SIMULATOR_ID
///
/// Add `--dart-define=SECTIONS=videos` (or `news,shop`) to run part of it. `delete` makes
/// a throwaway article, product and Junior story and deletes each one, leaving nothing. Every run leaves
/// a published article and a product on sale in that database — the video it deletes —
/// so point it at a local or test API only, and archive the extras afterwards.
void main() {
  final binding = IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  const email = 'admin@bneisakhnin.test';
  const password = String.fromEnvironment('ADMIN_PASSWORD');
  const sections = String.fromEnvironment(
    'SECTIONS',
    defaultValue: 'news,shop,videos',
  );

  Future<void> settle(WidgetTester tester, [int seconds = 3]) async {
    await tester.pump();
    await tester.pump(Duration(seconds: seconds));
    await Future<void>.delayed(const Duration(seconds: 1));
    await tester.pump();
    await Future<void>.delayed(const Duration(seconds: 1));
    await tester.pump();
  }

  AppLocalizations l10n(WidgetTester tester) =>
      AppLocalizations.of(tester.element(find.byType(Scaffold).last))!;

  /// Brings [finder] on screen. A long form builds only the rows near the viewport, so
  /// a button at the bottom does not exist until the list is scrolled towards it.
  Future<void> reveal(WidgetTester tester, Finder finder) async {
    if (finder.evaluate().isEmpty &&
        find.byType(ListView).evaluate().isNotEmpty) {
      final page = find
          .descendant(
            of: find.byType(ListView).last,
            matching: find.byType(Scrollable),
          )
          .first;
      // Down first, then back up: the target may be below or above what is built.
      for (final delta in [250.0, -250.0]) {
        try {
          await tester.scrollUntilVisible(
            finder,
            delta,
            scrollable: page,
            maxScrolls: 30,
          );
          break;
        } on StateError {
          continue;
        }
      }
    }
    await tester.ensureVisible(finder);
    await tester.pump();
  }

  Future<void> tap(
    WidgetTester tester,
    Finder finder, [
    int seconds = 2,
  ]) async {
    await reveal(tester, finder);
    // A "Saved" message floats over the bottom of the form, where a button scrolled into
    // view lands; a person waits for it to go, the test clears it.
    if (find.byType(SnackBar).evaluate().isNotEmpty) {
      ScaffoldMessenger.of(
        tester.element(find.byType(Scaffold).last),
      ).removeCurrentSnackBar();
      await tester.pump();
    }
    await tester.tap(finder);
    await settle(tester, seconds);
  }

  Future<void> type(WidgetTester tester, String label, String text) async {
    final field = find.widgetWithText(TextField, label).last;
    await reveal(tester, field);
    await tester.enterText(field, text);
    await tester.pump();
  }

  /// Pumps until [done], for steps whose length is the network's or the video player's.
  Future<void> waitFor(
    WidgetTester tester,
    bool Function() done, {
    int seconds = 40,
  }) async {
    final end = DateTime.now().add(Duration(seconds: seconds));
    while (!done() && DateTime.now().isBefore(end)) {
      await Future<void>.delayed(const Duration(milliseconds: 500));
      await tester.pump();
    }
    await settle(tester, 1);
  }

  Future<void> back(WidgetTester tester) async {
    Navigator.of(tester.element(find.byType(Scaffold).last)).pop();
    await settle(tester, 2);
  }

  testWidgets('club admin end to end', (tester) async {
    expect(password, isNotEmpty, reason: 'pass --dart-define=ADMIN_PASSWORD');
    await binding.convertFlutterSurfaceToImage();

    Future<Uint8List> photo(String name) async =>
        (await rootBundle.load('assets/brand/$name')).buffer.asUint8List();
    final photos = {
      'stadium': await photo('stadium.jpg'),
      'tifo': await photo('fans_tifo.jpg'),
      'crowd': await photo('fans_crowd.jpg'),
    };
    var nextPhoto = 'stadium';

    runApp(
      ProviderScope(
        overrides: [
          photoPickerProvider.overrideWithValue((_) async => photos[nextPhoto]),
          cameraAvailableProvider.overrideWithValue(false),
        ],
        child: const SakhninApp(),
      ),
    );
    await settle(tester, 6);

    // -- Sign in as the admin, from whatever session the simulator held. ---------------
    // The launch intro takes the first tap as "skip", so tap until the account is open.
    for (
      var i = 0;
      i < 6 && find.byType(AccountScreen).evaluate().isEmpty;
      i++
    ) {
      final avatar = find.byKey(HomeScreen.accountKey);
      if (avatar.evaluate().isEmpty) {
        // Still the intro, most likely: a tap anywhere skips it.
        await tester.tapAt(const Offset(200, 400));
      } else {
        await tester.tap(avatar, warnIfMissed: false);
      }
      await settle(tester, 3);
    }
    expect(find.byType(AccountScreen), findsOneWidget);
    var t = l10n(tester);
    if (find.text(t.actionSignOut).evaluate().isNotEmpty) {
      await tap(tester, find.text(t.actionSignOut), 6);
    } else {
      await tap(tester, find.widgetWithText(FilledButton, t.actionSignIn), 3);
    }
    final fields = find.byType(TextFormField);
    await tester.enterText(fields.at(0), email);
    await tester.enterText(fields.at(1), password);
    await settle(tester, 1);
    t = l10n(tester);
    await tap(tester, find.widgetWithText(FilledButton, t.actionSignIn), 6);
    expect(find.byType(HomeScreen), findsOneWidget);

    await tap(tester, find.byKey(HomeScreen.accountKey));
    await binding.takeScreenshot('admin-01-account');
    t = l10n(tester);
    await tap(tester, find.text(t.adminTitle));
    await binding.takeScreenshot('admin-02-hub');

    // -- News: an article with a cover photo, published. --------------------------------
    if (sections.contains('news')) {
      await tap(tester, find.text(t.adminNews), 3);
      await tap(tester, find.text(t.adminNewArticle), 3);
      await type(
        tester,
        t.adminFieldTitle,
        'أهلاً بكم في تطبيق بني سخنين الجديد',
      );
      await type(
        tester,
        t.adminFieldSummary,
        'كل أخبار النادي والمباريات والمتجر في مكان واحد.',
      );
      await type(
        tester,
        t.adminFieldBody,
        'يسعد نادي بني سخنين أن يقدّم لجماهيره التطبيق الجديد: الأخبار أولاً بأول، '
        'مواعيد المباريات والنتائج، التذاكر، ومتجر النادي.',
      );
      nextPhoto = 'stadium';
      await tap(tester, find.text(t.adminChoosePhoto), 6);
      expect(
        find.text(t.adminRemovePhoto),
        findsOneWidget,
        reason: 'the photo did not attach',
      );
      await binding.takeScreenshot('admin-03-article-photo');
      await tap(tester, find.text(t.adminPublish), 5);
      expect(
        find.text(t.adminUnpublish),
        findsOneWidget,
        reason: 'the article did not publish',
      );
      await binding.takeScreenshot('admin-04-article-published');
      await back(tester);
      await binding.takeScreenshot('admin-05-news-list');
      await back(tester);
    }

    // -- Shop: a product with a photo and a size, on sale. ------------------------------
    if (sections.contains('shop')) {
      await tap(tester, find.text(t.adminShop), 3);
      await tap(tester, find.text(t.adminNewProduct), 3);
      // The name before the photo: it is what describes the photo for screen readers.
      await type(tester, t.adminFieldName, 'وشاح بني سخنين');
      await type(
        tester,
        t.adminFieldDescription,
        'وشاح النادي الأحمر والأبيض للمدرجات.',
      );
      nextPhoto = 'tifo';
      await tap(tester, find.text(t.adminChoosePhoto), 6);
      expect(
        find.text(t.adminRemovePhoto),
        findsOneWidget,
        reason: 'the product photo did not attach',
      );
      await tap(tester, find.text(t.adminLanguageEnglish));
      await type(tester, t.adminFieldName, 'Bnei Sakhnin scarf');
      await type(tester, t.adminFieldPrice, '59.90');
      await tap(tester, find.widgetWithText(FilledButton, t.adminSave), 4);
      await reveal(tester, find.text(t.adminAddSize));
      expect(
        find.text(t.adminAddSize),
        findsOneWidget,
        reason: 'the product did not save',
      );

      await tap(tester, find.text(t.adminAddSize), 2);
      await type(tester, t.adminFieldOpeningStock, '20');
      await tap(tester, find.widgetWithText(FilledButton, t.adminSave).last, 4);
      await tap(tester, find.text(t.adminPutOnSale), 4);
      await reveal(tester, find.text(t.adminMoveToDraft));
      expect(
        find.text(t.adminMoveToDraft),
        findsOneWidget,
        reason: 'the product did not go on sale',
      );
      await binding.takeScreenshot('admin-06-product-on-sale');
      await back(tester);
      await binding.takeScreenshot('admin-07-shop-list');
      await back(tester);
    }

    // -- Videos: add, publish, delete. --------------------------------------------------
    if (sections.contains('videos')) {
      await tap(tester, find.text(t.adminVideos), 3);
      await tap(tester, find.text(t.adminNewVideo), 3);
      await type(
        tester,
        t.adminFieldVideoUrl,
        'https://flutter.github.io/assets-for-api-docs/assets/videos/butterfly.mp4',
      );
      await type(tester, t.adminFieldTitle, 'فيديو تجريبي');
      nextPhoto = 'crowd';
      await tap(tester, find.text(t.adminChoosePhoto), 6);
      // Save reads the length from the video itself, which takes the player a while; the
      // buttons stay disabled until it is done.
      await tap(tester, find.text(t.adminSave), 1);
      await waitFor(
        tester,
        () =>
            find.text(t.adminCheckingVideo).evaluate().isEmpty &&
            find.byType(LinearProgressIndicator).evaluate().isEmpty,
      );
      expect(find.text(t.adminDurationUndetected), findsNothing);
      await tap(tester, find.text(t.adminPublish), 1);
      await waitFor(
        tester,
        () => find.text(t.adminUnpublish).evaluate().isNotEmpty,
      );
      expect(
        find.text(t.adminUnpublish),
        findsOneWidget,
        reason: 'the video did not publish',
      );
      await binding.takeScreenshot('admin-08-video-published');
      // By its tooltip: "Remove photo" wears the same icon.
      await tap(tester, find.byTooltip(t.adminDelete), 2);
      await tap(tester, find.text(t.adminDelete).last, 4);
      await binding.takeScreenshot('admin-09-videos-after-delete');
      await back(tester);
    }

    // -- Sakhnin Junior: a story with a photo, published. --------------------------------
    const juniorTitle = 'يوم مفتوح لأطفال أكاديمية بني سخنين';
    if (sections.contains('junior')) {
      await tap(tester, find.text(t.sakhninJuniorTitle), 3);
      await tap(tester, find.text(t.adminNewJuniorStory), 3);
      await type(tester, t.adminFieldTitle, juniorTitle);
      await type(
        tester,
        t.adminFieldBody,
        'استقبلت أكاديمية النادي الأطفال وعائلاتهم في يوم مليء بالمرح وكرة القدم.',
      );
      nextPhoto = 'crowd';
      await tap(tester, find.text(t.adminChoosePhoto), 6);
      expect(find.text(t.adminRemovePhoto), findsOneWidget);
      await tap(tester, find.text(t.adminPublish), 5);
      expect(
        find.text(t.adminUnpublish),
        findsOneWidget,
        reason: 'the Junior story did not publish',
      );
      await binding.takeScreenshot('admin-10-junior-published');
      await back(tester);
      await binding.takeScreenshot('admin-11-junior-list');
      await back(tester);
    }

    // -- Fan Page: a pinned club post with a photo, while the page is closed. -----------
    if (sections.contains('fanpage')) {
      await tap(tester, find.text(t.fanPageTitle), 3);
      expect(find.text(t.adminFanPageClosed), findsOneWidget);
      await tap(tester, find.text(t.adminNewPost), 3);
      // The words first: they describe the photo for screen readers.
      await type(
        tester,
        t.adminFieldPostText,
        'أهلاً بكم في صفحة جماهير بني سخنين! شاركونا صوركم من المدرجات.',
      );
      nextPhoto = 'tifo';
      await tap(tester, find.text(t.adminChoosePhoto), 6);
      expect(find.text(t.adminRemovePhoto), findsOneWidget);
      await tap(tester, find.text(t.adminPinPost));
      await binding.takeScreenshot('admin-12-fan-post-editor');
      await tap(tester, find.widgetWithText(FilledButton, t.postActionPost), 5);
      expect(
        find.textContaining('أهلاً بكم في صفحة جماهير'),
        findsOneWidget,
        reason: 'the post did not reach the list',
      );
      await binding.takeScreenshot('admin-13-fan-page-list');
      await back(tester);
    }

    // -- Deleting: throwaway items, so the demo content stays. ---------------------------
    if (sections.contains('delete')) {
      /// The trash button on the row titled [title], not on its neighbours.
      Finder rowDelete(String title) => find.descendant(
        of: find.ancestor(
          of: find.text(title),
          matching: find.byType(AdminRow),
        ),
        matching: find.byTooltip(t.adminDelete),
      );
      Future<void> confirm() async {
        await tap(tester, find.widgetWithText(TextButton, t.adminDelete), 4);
      }

      // An article, deleted from the News list.
      const article = 'مقال تجريبي للحذف';
      await tap(tester, find.text(t.adminNews), 3);
      await tap(tester, find.text(t.adminNewArticle), 3);
      await type(tester, t.adminFieldTitle, article);
      await type(tester, t.adminFieldBody, 'نص تجريبي سيُحذف.');
      await tap(tester, find.text(t.adminSave), 4);
      await back(tester);
      await waitFor(tester, () => find.text(article).evaluate().isNotEmpty);
      await tap(tester, rowDelete(article), 2);
      expect(find.text(t.adminDeleteArticleTitle), findsOneWidget);
      await binding.takeScreenshot('admin-15-delete-article-confirm');
      await confirm();
      expect(find.text(article), findsNothing, reason: 'the article stayed');
      await binding.takeScreenshot('admin-16-news-after-delete');
      await back(tester);

      // A product, deleted from inside its editor.
      const product = 'منتج تجريبي للحذف';
      await tap(tester, find.text(t.adminShop), 3);
      await tap(tester, find.text(t.adminNewProduct), 3);
      await type(tester, t.adminFieldName, product);
      await type(tester, t.adminFieldPrice, '10');
      await tap(tester, find.widgetWithText(FilledButton, t.adminSave), 4);
      await tap(tester, find.byTooltip(t.adminDelete), 2);
      expect(find.text(t.adminDeleteProductBody), findsOneWidget);
      await binding.takeScreenshot('admin-17-delete-product-confirm');
      await confirm();
      await waitFor(
        tester,
        () => find.text(t.adminNewProduct).evaluate().isNotEmpty,
      );
      expect(find.text(product), findsNothing, reason: 'the product stayed');
      await binding.takeScreenshot('admin-18-shop-after-delete');
      await back(tester);

      // A Junior story, deleted from inside its editor.
      const story = 'قصة جونيور تجريبية للحذف';
      await tap(tester, find.text(t.sakhninJuniorTitle), 3);
      await tap(tester, find.text(t.adminNewJuniorStory), 3);
      await type(tester, t.adminFieldTitle, story);
      await type(tester, t.adminFieldBody, 'نص تجريبي سيُحذف.');
      await tap(tester, find.text(t.adminSave), 4);
      await tap(tester, find.byTooltip(t.adminDelete), 2);
      expect(find.text(t.adminDeleteJuniorTitle), findsOneWidget);
      await confirm();
      await waitFor(
        tester,
        () => find.text(t.adminNewJuniorStory).evaluate().isNotEmpty,
      );
      expect(find.text(story), findsNothing, reason: 'the story stayed');
      await binding.takeScreenshot('admin-19-junior-after-delete');
      await back(tester);
    }

    // -- What supporters see: the story on the Junior page, not in the News. ------------
    if (sections.contains('junior')) {
      await back(tester); // the hub
      await back(tester); // the account
      await tap(tester, find.byKey(HomeScreen.moreKey), 2);
      await tap(tester, find.byKey(MoreSheet.juniorKey), 4);
      await waitFor(
        tester,
        () => find.text(juniorTitle).evaluate().isNotEmpty,
        seconds: 15,
      );
      expect(find.text(juniorTitle), findsOneWidget);
      await binding.takeScreenshot('admin-14-junior-page');
    }
  });
}
