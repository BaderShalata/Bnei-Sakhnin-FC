// The framework's bundled Material and its localizations are deprecated in favour of
// package:material_ui. The app moves to it in one change, not a file at a time, so this
// test uses what the app uses.
// ignore_for_file: deprecated_member_use

import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/core/api/api_client.dart';
import 'package:sakhnin_mobile/core/api/api_exception.dart';
import 'package:sakhnin_mobile/core/storage/token_storage.dart';
import 'package:sakhnin_mobile/design_system/app_theme.dart';
import 'package:sakhnin_mobile/features/admin/data/admin_access.dart';
import 'package:sakhnin_mobile/features/admin/data/admin_models.dart';
import 'package:sakhnin_mobile/features/admin/data/admin_repository.dart';
import 'package:sakhnin_mobile/features/admin/data/media_uploader.dart';
import 'package:sakhnin_mobile/features/admin/presentation/admin_common.dart';
import 'package:sakhnin_mobile/features/admin/presentation/admin_hub_screen.dart';
import 'package:sakhnin_mobile/features/admin/presentation/admin_image_field.dart';
import 'package:sakhnin_mobile/features/admin/presentation/article_editor_screen.dart';
import 'package:sakhnin_mobile/features/admin/presentation/fan_page_admin_screen.dart';
import 'package:sakhnin_mobile/features/admin/presentation/news_admin_screen.dart';
import 'package:sakhnin_mobile/features/admin/presentation/product_editor_screen.dart';
import 'package:sakhnin_mobile/features/admin/presentation/shop_admin_screen.dart';
import 'package:sakhnin_mobile/features/admin/presentation/video_editor_screen.dart';
import 'package:sakhnin_mobile/features/admin/presentation/videos_admin_screen.dart';
import 'package:sakhnin_mobile/features/auth/data/auth_controller.dart';
import 'package:sakhnin_mobile/features/auth/data/auth_repository.dart';
import 'package:sakhnin_mobile/features/home/presentation/account_screen.dart';
import 'package:sakhnin_mobile/features/news/data/news_repository.dart'
    show juniorCategorySlug;
import 'package:sakhnin_mobile/features/settings/data/settings_repository.dart';
import 'package:sakhnin_mobile/features/shop/data/shop_repository.dart';
import 'package:sakhnin_mobile/l10n/app_localizations.dart';
import 'package:sakhnin_mobile/main.dart' show supportedLocales;

/// The club admin: who sees the way in, and the three editors — news, shop, videos —
/// refusing an incomplete form and sending a complete one to the API as it expects it.

const _fan = CurrentUser(
  id: 'fan',
  email: 'fan@example.com',
  displayName: 'Fan',
  permissions: [],
);

const _admin = CurrentUser(
  id: 'admin',
  email: 'admin@bneisakhnin.test',
  displayName: 'Admin',
  permissions: [
    'article.create',
    'article.delete',
    'article.publish',
    'article.read',
    'article.update',
    'media.upload',
    'product.manage',
  ],
);

/// A store manager: the shop and nothing else.
const _storeManager = CurrentUser(
  id: 'store',
  email: 'store@example.com',
  displayName: 'Store',
  permissions: ['order.fulfil', 'order.read', 'product.manage'],
);

class _Tokens implements TokenStorage {
  _Tokens(this.access);

  String? access;

  @override
  Future<String?> readAccessToken() async => access;

  @override
  Future<String?> readRefreshToken() async => access;

  @override
  Future<void> save({
    required String accessToken,
    required String refreshToken,
  }) async => access = accessToken;

  @override
  Future<void> clear() async => access = null;

  @override
  Future<String> deviceIdentifier() async => 'device-under-test';
}

class _Session extends AuthRepository {
  _Session(super.api, super.storage, this.user);

  final CurrentUser? user;

  @override
  Future<bool> hasStoredSession() async => user != null;

  @override
  Future<CurrentUser> me() async => user!;
}

class _Auth extends AuthController {
  _Auth._(AuthRepository repository, ApiClient client, TokenStorage storage)
    : super(
        repository,
        client,
        storage,
        SettingsRepository(client),
        ShopRepository(client, const BasketToken(FlutterSecureStorage())),
      );

  factory _Auth(CurrentUser? user) {
    final storage = _Tokens(user == null ? null : 'access');
    final client = ApiClient(baseUrl: 'http://api.test', storage: storage);
    return _Auth._(_Session(client, storage, user), client, storage);
  }
}

/// The API as the editors see it: records what was sent, answers from fixtures.
class _Repo implements AdminRepository {
  final calls = <String>[];
  ArticleDraft? articleDraft;
  ProductDraft? productDraft;
  String? productSlug;
  VideoDraft? videoDraft;
  FanPostDraft? fanDraft;

  /// What `products()` answers, so a saved product can be found again.
  final stock = <AdminProduct>[];
  final articleRows = <AdminArticleRow>[];
  final fanItems = <AdminFanPost>[];
  final videoRows = <AdminVideoRow>[];
  bool feedOpen = false;

  /// What `video()` answers until the form saves a draft.
  AdminVideo? savedVideo;

  @override
  Future<List<AdminCategory>> articleCategories() async => const [
    AdminCategory(slug: 'club', names: {'en': 'Club', 'ar': 'النادي'}),
    AdminCategory(
      slug: juniorCategorySlug,
      names: {'en': 'Sakhnin Junior', 'ar': 'سخنين جونيور'},
    ),
  ];

  @override
  Future<List<AdminArticleRow>> articles() async => List.of(articleRows);

  @override
  Future<AdminArticle> article(String id) async {
    final row = articleRows.firstWhere((r) => r.id == id);
    return AdminArticle(
      id: id,
      slug: 'story-$id',
      status: row.status,
      version: 1,
      isFeatured: false,
      categorySlug: row.categorySlug,
      translations: [
        ArticleTranslation(locale: 'ar', title: row.title, body: 'نص.'),
      ],
    );
  }

  @override
  Future<void> deleteArticle(String id) async {
    calls.add('deleteArticle:$id');
    articleRows.removeWhere((r) => r.id == id);
  }

  @override
  Future<void> deleteProduct(String id) async {
    calls.add('deleteProduct:$id');
    stock.removeWhere((p) => p.id == id);
  }

  @override
  Future<AdminFanPosts> fanPosts() async => AdminFanPosts(
    items: List.of(fanItems),
    feedOpen: feedOpen,
    fansCanPost: false,
  );

  @override
  Future<AdminFanPost> fanPost(String id) async =>
      fanItems.firstWhere((p) => p.id == id);

  @override
  Future<AdminFanPost> createFanPost(FanPostDraft draft) async {
    calls.add('createFanPost');
    fanDraft = draft;
    final post = _fanPost('p${fanItems.length + 1}', draft.body, draft.pinned);
    fanItems.add(post);
    return post;
  }

  @override
  Future<AdminFanPost> updateFanPost(String id, FanPostDraft draft) async {
    calls.add('updateFanPost');
    fanDraft = draft;
    return _fanPost(id, draft.body, draft.pinned);
  }

  @override
  Future<void> deleteFanPost(String id) async {
    calls.add('deleteFanPost:$id');
    fanItems.removeWhere((p) => p.id == id);
  }

  @override
  Future<AdminArticle> createArticle(ArticleDraft draft) async {
    calls.add('createArticle');
    articleDraft = draft;
    return _article(draft, status: 'draft', version: 1);
  }

  @override
  Future<AdminArticle> setArticleStatus(String id, String status) async {
    calls.add('setArticleStatus:$status');
    return _article(articleDraft!, status: status, version: 2);
  }

  AdminArticle _article(
    ArticleDraft d, {
    required String status,
    required int version,
  }) => AdminArticle(
    id: 'a1',
    slug: d.slug,
    status: status,
    version: version,
    isFeatured: d.isFeatured,
    categorySlug: d.categorySlug,
    translations: d.translations,
  );

  @override
  Future<List<ShopCategory>> shopCategories(String locale) async => const [];

  @override
  Future<String> createProduct(String slug, ProductDraft draft) async {
    calls.add('createProduct');
    productSlug = slug;
    productDraft = draft;
    stock.add(_product(id: 'p1', slug: slug, draft: draft));
    return 'p1';
  }

  @override
  Future<void> updateProduct(String id, ProductDraft draft) async {
    calls.add('updateProduct');
    productDraft = draft;
  }

  @override
  Future<List<AdminProduct>> products() async => List.of(stock);

  @override
  Future<AdminProduct?> product(String id) async =>
      stock.where((p) => p.id == id).firstOrNull;

  @override
  Future<String> createVideo(VideoDraft draft) async {
    calls.add('createVideo');
    videoDraft = draft;
    return 'v1';
  }

  @override
  Future<void> updateVideo(String id, VideoDraft draft) async {
    calls.add('updateVideo:$id');
    videoDraft = draft;
  }

  @override
  Future<AdminVideo> video(String id) async => switch (videoDraft) {
    null => savedVideo!,
    final draft => AdminVideo(
      id: id,
      status: 'draft',
      sourceUrl: draft.sourceUrl,
      duration: draft.duration,
      isFeatured: draft.isFeatured,
      translations: draft.translations,
    ),
  };

  @override
  Future<List<AdminVideoRow>> videos() async => List.of(videoRows);

  @override
  Future<void> deleteVideo(String id) async {
    calls.add('deleteVideo:$id');
    videoRows.removeWhere((v) => v.id == id);
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

AdminFanPost _fanPost(String id, String body, bool pinned) => AdminFanPost(
  id: id,
  body: body,
  pinned: pinned,
  status: 'visible',
  likeCount: 4,
  commentCount: 2,
  createdAt: DateTime(2026, 12, 6),
);

AdminArticleRow _row(String id, String title, String? category) =>
    AdminArticleRow(
      id: id,
      title: title,
      status: 'published',
      isFeatured: false,
      updatedAt: DateTime(2026, 12, 6),
      locales: const ['ar'],
      categorySlug: category,
    );

const _contentEditor = CurrentUser(
  id: 'editor',
  email: 'editor@example.com',
  displayName: 'Editor',
  permissions: [
    'article.create',
    'article.publish',
    'article.read',
    'article.update',
    'media.upload',
  ],
);

/// The server can't be reached when it's time to delete.
class _FailingDeletes extends _Repo {
  @override
  Future<void> deleteArticle(String id) async =>
      throw const ApiException(ApiErrorCode.offline, 'offline');
}

AdminProduct _product({
  required String id,
  required String slug,
  ProductDraft? draft,
  String? nameEn,
}) => AdminProduct(
  id: id,
  slug: slug,
  status: 'draft',
  nameAr: draft?.nameAr ?? 'قميص',
  nameEn: nameEn ?? draft?.nameEn,
  fromPriceMinor: draft?.fromPriceMinor ?? 24900,
  currency: 'ILS',
  variants: const [],
  totalAvailable: 0,
  lowStock: false,
);

Future<AppLocalizations> _pump(
  WidgetTester tester,
  Widget home, {
  CurrentUser? user = _admin,
  _Repo? repo,
  Locale locale = const Locale('en'),
  List<Override> extra = const [],
  Size size = const Size(1000, 3000),
}) async {
  tester.view.physicalSize = size;
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);

  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        authControllerProvider.overrideWith((ref) => _Auth(user)),
        adminRepositoryProvider.overrideWithValue(repo ?? _Repo()),
        cameraAvailableProvider.overrideWithValue(false),
        ...extra,
      ],
      child: MaterialApp(
        locale: locale,
        theme: AppTheme.light(locale),
        supportedLocales: supportedLocales,
        localizationsDelegates: const [
          AppLocalizations.delegate,
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
        ],
        home: home,
      ),
    ),
  );
  await tester.pump();
  await tester.pump();
  await tester.pumpAndSettle();
  return AppLocalizations.of(tester.element(find.byType(Scaffold).first))!;
}

Finder _field(String label) => find.widgetWithText(TextField, label);

void main() {
  group('helpers', () {
    test("a post's language is read from its first letter", () {
      expect(localeOfText('مرحباً بالجماهير'), 'ar');
      expect(localeOfText('שלום לאוהדים'), 'he');
      expect(localeOfText('Hello fans'), 'en');
      // Numbers and punctuation first; the first letter decides.
      expect(localeOfText('2026 — שנה טובה'), 'he');
      // No letters at all: the club's language.
      expect(localeOfText('⚽️ 3-1'), 'ar');
    });

    test('the Fan Page belongs to the content team, not to moderators', () {
      final moderator = AdminAccess.of(
        const CurrentUser(
          id: 'mod',
          email: 'mod@example.com',
          displayName: 'Mod',
          permissions: ['community.moderate', 'community.ban', 'user.read'],
        ),
      );
      expect(moderator.fanPage, isFalse);
      expect(moderator.any, isFalse);
      final editor = AdminAccess.of(_contentEditor);
      expect(editor.junior, isTrue);
      expect(editor.fanPage, isTrue);
      expect(AdminAccess.of(_storeManager).fanPage, isFalse);
      expect(AdminAccess.of(_storeManager).junior, isFalse);
    });

    test('shekels are parsed as text, never through a double', () {
      expect(parseShekels('249'), 24900);
      expect(parseShekels('249.9'), 24990);
      expect(parseShekels('19.99'), 1999);
      expect(parseShekels(' 0,50 '), 50);
      expect(parseShekels(''), isNull);
      expect(parseShekels('-3'), isNull);
      expect(parseShekels('12.345'), isNull);
      expect(shekelsText(24900), '249');
      expect(shekelsText(1999), '19.99');
      expect(shekelsText(2490), '24.90');
    });

    test('a length is minutes:seconds, hours optional, and never zero', () {
      expect(parseDuration('4:35'), const Duration(minutes: 4, seconds: 35));
      expect(
        parseDuration('1:02:10'),
        const Duration(hours: 1, minutes: 2, seconds: 10),
      );
      expect(parseDuration('95'), const Duration(seconds: 95));
      expect(parseDuration('4:75'), isNull);
      expect(parseDuration('0:00'), isNull);
      expect(parseDuration('abc'), isNull);
      expect(durationText(const Duration(minutes: 4, seconds: 5)), '4:05');
      expect(
        durationText(const Duration(hours: 1, minutes: 2, seconds: 3)),
        '1:02:03',
      );
    });

    test('a slug comes from the English title, or from the date', () {
      final english = slugFor(prefix: 'news', english: 'Sakhnin win 2–0!');
      expect(english, matches(RegExp(r'^sakhnin-win-2-0-[a-z0-9]{4}$')));

      final dated = slugFor(
        prefix: 'news',
        english: '',
        now: DateTime(2026, 12, 6),
      );
      expect(dated, matches(RegExp(r'^news-20261206-[a-z0-9]{4}$')));
      // The API's own rule for article slugs.
      expect(dated, matches(RegExp(r'^[a-z0-9]+(?:-[a-z0-9]+)*$')));
    });

    test('an image type is read from its bytes, not its name', () {
      Uint8List bytes(List<int> b) => Uint8List.fromList([...b, 0, 0, 0, 0]);
      expect(sniffImageType(bytes([0xFF, 0xD8, 0xFF, 0xE0])), 'image/jpeg');
      expect(
        sniffImageType(bytes([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])),
        'image/png',
      );
      expect(
        sniffImageType(
          bytes([
            0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, //
            0x57, 0x45, 0x42, 0x50,
          ]),
        ),
        'image/webp',
      );
      // HEIC straight off an iPhone: not something the API accepts.
      expect(
        sniffImageType(
          bytes([
            0,
            0,
            0,
            0x18,
            0x66,
            0x74,
            0x79,
            0x70,
            0x68,
            0x65,
            0x69,
            0x63,
          ]),
        ),
        isNull,
      );
    });

    test('an edited product clears what was emptied', () {
      const draft = ProductDraft(
        nameAr: 'قميص',
        nameEn: '  ',
        descriptionAr: 'الوصف',
        fromPriceMinor: 24900,
      );
      expect(draft.toJson(), {
        'nameAr': 'قميص',
        'fromPriceMinor': 24900,
        'descriptionAr': 'الوصف',
      });
    });

    test('the sections follow the permissions the API checks', () {
      expect(AdminAccess.of(_fan).any, isFalse);
      expect(AdminAccess.of(null).any, isFalse);

      final store = AdminAccess.of(_storeManager);
      expect(store.shop, isTrue);
      expect(store.news, isFalse);
      expect(store.videos, isFalse);

      final admin = AdminAccess.of(_admin);
      expect(admin.news && admin.shop && admin.videos, isTrue);
      expect(admin.uploadPhotos && admin.deleteVideos, isTrue);
    });
  });

  group('the way in', () {
    testWidgets('an admin sees Club admin on their account', (tester) async {
      final l10n = await _pump(tester, const AccountScreen(), user: _admin);
      expect(find.text(l10n.adminTitle), findsOneWidget);
    });

    testWidgets('a supporter does not', (tester) async {
      final l10n = await _pump(tester, const AccountScreen(), user: _fan);
      expect(find.text(l10n.adminTitle), findsNothing);
    });

    testWidgets('a store manager is offered the shop and nothing else', (
      tester,
    ) async {
      final l10n = await _pump(
        tester,
        const AdminHubScreen(),
        user: _storeManager,
      );
      expect(find.text(l10n.adminShop), findsOneWidget);
      expect(find.text(l10n.adminNews), findsNothing);
      expect(find.text(l10n.adminVideos), findsNothing);
    });
  });

  group('news', () {
    testWidgets('refuses an empty or half-written article, then publishes', (
      tester,
    ) async {
      final repo = _Repo();
      final l10n = await _pump(tester, const ArticleEditorScreen(), repo: repo);

      await tester.tap(find.text(l10n.adminPublish));
      await tester.pumpAndSettle();
      expect(find.text(l10n.adminNeedOneLanguage), findsOneWidget);
      expect(repo.calls, isEmpty);

      // It opens on Arabic even in an English app: Arabic typed into the English slot is
      // how an article ends up labelled EN with Arabic text in it.
      await tester.enterText(_field(l10n.adminFieldTitle), 'سخنين تفوز');
      await tester.tap(find.text(l10n.adminPublish));
      await tester.pumpAndSettle();
      // A title without its text names the language that is incomplete.
      expect(
        find.text(l10n.adminLanguageIncomplete(l10n.adminLanguageArabic)),
        findsOneWidget,
      );
      expect(repo.calls, isEmpty);

      await tester.enterText(
        _field(l10n.adminFieldBody),
        'هدفان في الشوط الثاني.',
      );
      // An English title too, which is what the URL name is made from.
      await tester.tap(find.text(l10n.adminLanguageEnglish));
      await tester.pumpAndSettle();
      await tester.enterText(_field(l10n.adminFieldTitle), 'Sakhnin win');
      await tester.enterText(
        _field(l10n.adminFieldBody),
        'Two goals in the second half.',
      );
      await tester.tap(find.text(l10n.adminPublish));
      await tester.pumpAndSettle();

      // Saved as a draft first, so what goes live is what was on the screen.
      expect(repo.calls, ['createArticle', 'setArticleStatus:published']);
      final draft = repo.articleDraft!;
      expect(draft.slug, startsWith('sakhnin-win-'));
      expect(draft.translations.map((t) => t.locale), ['ar', 'en']);
      expect(draft.translations.first.body, 'هدفان في الشوط الثاني.');
      // Now live, the same button takes it down again.
      expect(find.text(l10n.adminUnpublish), findsOneWidget);
    });

    testWidgets('keeps Publish in reach: above the keyboard, clear of "Saved"', (
      tester,
    ) async {
      final l10n = await _pump(
        tester,
        const ArticleEditorScreen(),
        size: const Size(390, 844),
      );
      Rect publish() => tester.getRect(find.text(l10n.adminPublish));

      // An iPhone gives a multi-line field no key to close the keyboard, so the buttons
      // ride on top of it rather than sitting underneath.
      tester.view.viewInsets = const FakeViewPadding(bottom: 300);
      await tester.pumpAndSettle();
      expect(publish().bottom, lessThanOrEqualTo(844 - 300));

      tester.view.resetViewInsets();
      await tester.pumpAndSettle();
      await tester.enterText(_field(l10n.adminFieldTitle), 'سخنين تفوز');
      await tester.enterText(_field(l10n.adminFieldBody), 'هدفان.');
      await tester.tap(find.text(l10n.adminSave));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 500));
      // The message after a save floats above the buttons, not on the one tapped next.
      expect(find.byType(SnackBar), findsOneWidget);
      expect(
        tester.getRect(find.byType(SnackBar)).overlaps(publish()),
        isFalse,
      );
    });
  });

  group('shop', () {
    testWidgets('needs an Arabic name and a real price, then creates a draft', (
      tester,
    ) async {
      final repo = _Repo();
      final l10n = await _pump(tester, const ProductEditorScreen(), repo: repo);
      expect(find.text(l10n.adminSaveProductFirst), findsOneWidget);

      await tester.tap(find.text(l10n.adminSave));
      await tester.pumpAndSettle();
      expect(find.text(l10n.adminNeedArabicName), findsWidgets);
      expect(repo.calls, isEmpty);

      // The editor opens on Arabic for an Arabic-first product: the name is required there.
      await tester.tap(find.text(l10n.adminLanguageArabic));
      await tester.pumpAndSettle();
      await tester.enterText(_field(l10n.adminFieldName), 'قميص البيت');
      await tester.enterText(_field(l10n.adminFieldPrice), '249,9x');
      await tester.tap(find.text(l10n.adminSave));
      await tester.pumpAndSettle();
      expect(find.text(l10n.adminInvalidPrice), findsOneWidget);
      expect(repo.calls, isEmpty);

      await tester.enterText(_field(l10n.adminFieldPrice), '249.90');
      await tester.tap(find.text(l10n.adminSave));
      await tester.pumpAndSettle();

      expect(repo.calls, ['createProduct']);
      expect(repo.productSlug, startsWith('product-'));
      expect(repo.productDraft!.nameAr, 'قميص البيت');
      expect(repo.productDraft!.fromPriceMinor, 24990);
      // Saved: the sizes can be added now.
      expect(find.text(l10n.adminSaveProductFirst), findsNothing);
      expect(find.text(l10n.adminAddSize), findsOneWidget);
    });

    testWidgets('a Hebrew description needs a Hebrew name', (tester) async {
      final repo = _Repo()..stock.add(_product(id: 'p1', slug: 'shirt'));
      final l10n = await _pump(
        tester,
        const ProductEditorScreen(productId: 'p1'),
        repo: repo,
      );

      await tester.tap(find.text(l10n.adminLanguageHebrew));
      await tester.pumpAndSettle();
      await tester.enterText(_field(l10n.adminFieldDescription), 'חולצת הבית');
      // Save wakes up on the frame after the first edit, as it does under a finger.
      await tester.pump();
      await tester.tap(find.text(l10n.adminSave));
      await tester.pumpAndSettle();

      expect(
        find.text(l10n.adminLanguageNeedsName(l10n.adminLanguageHebrew)),
        findsOneWidget,
      );
      expect(repo.calls, isEmpty);
    });

    testWidgets('fits a narrow phone in Arabic', (tester) async {
      final repo = _Repo()..stock.add(_product(id: 'p1', slug: 'shirt'));
      await _pump(
        tester,
        const ProductEditorScreen(productId: 'p1'),
        repo: repo,
        locale: const Locale('ar'),
        size: const Size(320, 900),
      );
      expect(tester.takeException(), isNull);
    });
  });

  group('videos', () {
    test(
      'a website highlight without a length reads as none, list and detail',
      () {
        final row = AdminVideoRow.fromJson({
          'id': 'v1',
          'title': 'תקציר',
          'status': 'published',
          'isFeatured': false,
          'durationSeconds': null,
          'updatedAt': '2026-12-08T20:05:25.000Z',
          'publishedAt': '2026-12-08T20:05:25.000Z',
          'thumbnailUrl': null,
        });
        expect(row.duration, isNull);

        final video = AdminVideo.fromJson({
          'id': 'v1',
          'status': 'published',
          'sourceUrl': 'https://www.youtube.com/watch?v=Rpm1pksvWzA',
          'durationSeconds': null,
          'isFeatured': false,
          'publishedAt': '2026-12-08T20:05:25.000Z',
          'thumbnail': null,
          'translations': [
            {'locale': 'he', 'title': 'תקציר', 'description': null},
          ],
        });
        expect(video.duration, isNull);
        expect(
          AdminVideo.fromJson({
            'id': 'v2',
            'status': 'draft',
            'sourceUrl': 'https://cdn.test/a.m3u8',
            'durationSeconds': 95,
            'translations': const [],
          }).duration,
          const Duration(seconds: 95),
        );
      },
    );

    testWidgets('refuses an http link, and reads the length when it is empty', (
      tester,
    ) async {
      final repo = _Repo();
      final probed = <String>[];
      final l10n = await _pump(
        tester,
        const VideoEditorScreen(),
        repo: repo,
        extra: [
          videoDurationProbeProvider.overrideWithValue((url) async {
            probed.add(url);
            return const Duration(minutes: 4, seconds: 35);
          }),
        ],
      );

      await tester.enterText(
        _field(l10n.adminFieldVideoUrl),
        'http://cdn.test/goal.mp4',
      );
      await tester.enterText(_field(l10n.adminFieldTitle), 'The goal');
      await tester.tap(find.text(l10n.adminSave));
      await tester.pumpAndSettle();
      expect(find.text(l10n.adminInvalidVideoUrl), findsOneWidget);
      expect(repo.calls, isEmpty);

      await tester.enterText(
        _field(l10n.adminFieldVideoUrl),
        'https://cdn.test/goal.mp4',
      );
      await tester.tap(find.text(l10n.adminSave));
      await tester.pumpAndSettle();

      expect(probed, ['https://cdn.test/goal.mp4']);
      expect(repo.calls, ['createVideo']);
      expect(
        repo.videoDraft!.duration,
        const Duration(minutes: 4, seconds: 35),
      );
      expect(repo.videoDraft!.translations.single.title, 'The goal');
      // The length that was read is shown, so the next save does not read it again.
      expect(find.text('4:35'), findsOneWidget);
    });

    testWidgets('says so when the length cannot be read', (tester) async {
      final repo = _Repo();
      final l10n = await _pump(
        tester,
        const VideoEditorScreen(),
        repo: repo,
        extra: [
          videoDurationProbeProvider.overrideWithValue((_) async => null),
        ],
      );

      await tester.enterText(
        _field(l10n.adminFieldVideoUrl),
        'https://cdn.test/live.m3u8',
      );
      await tester.enterText(_field(l10n.adminFieldTitle), 'Live');
      await tester.tap(find.text(l10n.adminSave));
      await tester.pumpAndSettle();

      expect(find.text(l10n.adminDurationUndetected), findsOneWidget);
      expect(repo.calls, isEmpty);
    });

    testWidgets(
      'saves an edit to a YouTube highlight that has no length, without one',
      (tester) async {
        final probed = <String>[];
        final repo = _Repo()
          ..savedVideo = const AdminVideo(
            id: 'h1',
            status: 'published',
            sourceUrl: 'https://www.youtube.com/watch?v=Rpm1pksvWzA',
            duration: null,
            isFeatured: false,
            translations: [VideoTranslation(locale: 'ar', title: 'ملخص')],
          );
        final l10n = await _pump(
          tester,
          const VideoEditorScreen(videoId: 'h1'),
          repo: repo,
          extra: [
            videoDurationProbeProvider.overrideWithValue((url) async {
              probed.add(url);
              return null;
            }),
          ],
        );
        final length = tester.widget<TextField>(
          _field(l10n.adminFieldDuration),
        );
        expect(length.controller!.text, isEmpty);

        await tester.enterText(_field(l10n.adminFieldTitle), 'ملخص المباراة');
        // Save wakes up on the frame after the first edit, as it does under a finger.
        await tester.pump();
        await tester.tap(find.text(l10n.adminSave));
        await tester.pumpAndSettle();

        expect(
          probed,
          isEmpty,
          reason: 'a YouTube page has no file to read a length from',
        );
        expect(find.text(l10n.adminDurationUndetected), findsNothing);
        expect(repo.calls, ['updateVideo:h1']);
        expect(repo.videoDraft!.duration, isNull);
        expect(
          repo.videoDraft!.toJson(),
          containsPair('durationSeconds', null),
        );
        expect(repo.videoDraft!.translations.single.title, 'ملخص المباراة');
        expect(find.text(l10n.adminSaved), findsOneWidget);
      },
    );

    testWidgets('a YouTube video keeps a length typed for it', (tester) async {
      final probed = <String>[];
      final repo = _Repo();
      final l10n = await _pump(
        tester,
        const VideoEditorScreen(),
        repo: repo,
        extra: [
          videoDurationProbeProvider.overrideWithValue((url) async {
            probed.add(url);
            return null;
          }),
        ],
      );

      await tester.enterText(
        _field(l10n.adminFieldVideoUrl),
        'https://youtu.be/Rpm1pksvWzA',
      );
      await tester.enterText(_field(l10n.adminFieldDuration), '3:05');
      await tester.enterText(_field(l10n.adminFieldTitle), 'Highlights');
      await tester.tap(find.text(l10n.adminSave));
      await tester.pumpAndSettle();

      expect(probed, isEmpty);
      expect(repo.calls, ['createVideo']);
      expect(repo.videoDraft!.toJson(), containsPair('durationSeconds', 185));
    });
  });

  group('errors', () {
    testWidgets('staff see the API sentence for a validation error', (
      tester,
    ) async {
      final l10n = await _pump(tester, const AdminHubScreen());
      final context = tester.element(find.byType(Scaffold).first);
      expect(
        adminErrorText(
          context,
          const ApiException(ApiErrorCode.conflict, 'SKU X is already in use.'),
        ),
        'SKU X is already in use.',
      );
      expect(
        adminErrorText(context, const UploadException(UploadFailure.tooLarge)),
        l10n.adminPhotoTooLarge,
      );
      expect(
        adminErrorText(
          context,
          const ApiException(ApiErrorCode.offline, 'No connection.'),
        ),
        l10n.errorOffline,
      );
    });
  });

  group('sakhnin junior', () {
    testWidgets('the hub offers Junior and the Fan Page to the content team', (
      tester,
    ) async {
      final l10n = await _pump(
        tester,
        const AdminHubScreen(),
        user: _contentEditor,
      );
      expect(find.text(l10n.sakhninJuniorTitle), findsOneWidget);
      expect(find.text(l10n.fanPageTitle), findsOneWidget);
      expect(find.text(l10n.adminShop), findsNothing);
    });

    testWidgets('a store manager sees neither', (tester) async {
      final l10n = await _pump(
        tester,
        const AdminHubScreen(),
        user: _storeManager,
      );
      expect(find.text(l10n.sakhninJuniorTitle), findsNothing);
      expect(find.text(l10n.fanPageTitle), findsNothing);
    });

    testWidgets('Junior lists only Junior stories', (tester) async {
      final repo = _Repo()
        ..articleRows.addAll([
          _row('a1', 'Derby report', 'club'),
          _row('a2', 'Academy open day', juniorCategorySlug),
          _row('a3', 'No category yet', null),
        ]);
      await _pump(tester, const NewsAdminScreen(junior: true), repo: repo);
      expect(find.text('Academy open day'), findsOneWidget);
      expect(find.text('Derby report'), findsNothing);
      expect(find.text('No category yet'), findsNothing);
    });

    testWidgets('the News list keeps everything but Junior', (tester) async {
      final repo = _Repo()
        ..articleRows.addAll([
          _row('a1', 'Derby report', 'club'),
          _row('a2', 'Academy open day', juniorCategorySlug),
          _row('a3', 'No category yet', null),
        ]);
      await _pump(tester, const NewsAdminScreen(), repo: repo);
      expect(find.text('Derby report'), findsOneWidget);
      expect(find.text('No category yet'), findsOneWidget);
      expect(find.text('Academy open day'), findsNothing);
    });

    testWidgets('a new Junior story is filed under Junior, with no category '
        'to pick', (tester) async {
      final repo = _Repo();
      final l10n = await _pump(
        tester,
        const ArticleEditorScreen(junior: true),
        repo: repo,
      );
      expect(find.text(l10n.adminNewJuniorStory), findsOneWidget);
      expect(find.byType(DropdownButtonFormField<String?>), findsNothing);

      await tester.enterText(
        _field(l10n.adminFieldTitle),
        'يوم مفتوح في الأكاديمية',
      );
      await tester.enterText(
        _field(l10n.adminFieldBody),
        'أهلاً بالأطفال وعائلاتهم.',
      );
      await tester.pump();
      await tester.tap(find.text(l10n.adminSave));
      await tester.pumpAndSettle();
      expect(repo.calls, ['createArticle']);
      expect(repo.articleDraft!.categorySlug, juniorCategorySlug);
    });

    testWidgets('the News editor does not offer Junior as a category', (
      tester,
    ) async {
      final l10n = await _pump(tester, const ArticleEditorScreen());
      await tester.tap(find.byType(DropdownButtonFormField<String?>));
      await tester.pumpAndSettle();
      expect(find.text('Club'), findsWidgets);
      expect(find.text(l10n.adminNoCategory), findsWidgets);
      expect(find.text('Sakhnin Junior'), findsNothing);
    });
  });

  group('fan page', () {
    testWidgets('says the page is still closed, refuses an empty post, then '
        'posts', (tester) async {
      final repo = _Repo();
      final l10n = await _pump(tester, const FanPageAdminScreen(), repo: repo);
      expect(find.text(l10n.adminFanPageClosed), findsOneWidget);
      expect(find.text(l10n.adminEmptyFanPosts), findsOneWidget);

      await tester.tap(find.text(l10n.adminNewPost));
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(FilledButton, l10n.postActionPost));
      await tester.pumpAndSettle();
      expect(find.text(l10n.adminPostNeedsText), findsOneWidget);
      expect(repo.calls, isEmpty);

      final field = _field(l10n.adminFieldPostText);
      await tester.enterText(field, 'مرحباً بالجماهير!');
      await tester.pump();
      // Arabic runs from the right, whatever language the phone is in.
      expect(tester.widget<TextField>(field).textDirection, TextDirection.rtl);
      await tester.tap(find.text(l10n.adminPinPost));
      await tester.pump();
      await tester.tap(find.widgetWithText(FilledButton, l10n.postActionPost));
      await tester.pumpAndSettle();

      expect(repo.calls, ['createFanPost']);
      expect(repo.fanDraft!.body, 'مرحباً بالجماهير!');
      expect(repo.fanDraft!.pinned, isTrue);
      expect(repo.fanDraft!.imageId, isNull);
      // Back on the list, which shows the new post, pinned.
      expect(find.text('مرحباً بالجماهير!'), findsOneWidget);
      expect(find.textContaining(l10n.adminPinnedLabel), findsOneWidget);
    });

    testWidgets('an open page says fans see the posts', (tester) async {
      final repo = _Repo()..feedOpen = true;
      final l10n = await _pump(tester, const FanPageAdminScreen(), repo: repo);
      expect(find.text(l10n.adminFanPageOpen), findsOneWidget);
      expect(find.text(l10n.adminFanPageClosed), findsNothing);
    });

    testWidgets('a post saves only once changed, and English runs left to '
        'right', (tester) async {
      final repo = _Repo()..fanItems.add(_fanPost('p1', 'Hello fans', false));
      final l10n = await _pump(tester, const FanPageAdminScreen(), repo: repo);
      await tester.tap(find.text('Hello fans'));
      await tester.pumpAndSettle();

      final save = find.widgetWithText(FilledButton, l10n.adminSave);
      expect(tester.widget<FilledButton>(save).onPressed, isNull);
      expect(
        tester.widget<TextField>(_field(l10n.adminFieldPostText)).textDirection,
        TextDirection.ltr,
      );

      await tester.tap(find.text(l10n.adminPinPost));
      await tester.pump();
      await tester.tap(save);
      await tester.pumpAndSettle();
      expect(repo.calls, ['updateFanPost']);
      expect(repo.fanDraft!.pinned, isTrue);
      expect(repo.fanDraft!.body, 'Hello fans');
    });

    testWidgets('a post is deleted only after asking', (tester) async {
      final repo = _Repo()..fanItems.add(_fanPost('p1', 'Hello fans', false));
      final l10n = await _pump(tester, const FanPageAdminScreen(), repo: repo);
      await tester.tap(find.text('Hello fans'));
      await tester.pumpAndSettle();

      await tester.tap(find.byTooltip(l10n.adminDelete));
      await tester.pumpAndSettle();
      expect(find.text(l10n.adminDeletePostTitle), findsOneWidget);
      await tester.tap(find.text(l10n.adminCancel));
      await tester.pumpAndSettle();
      expect(repo.calls, isEmpty);

      await tester.tap(find.byTooltip(l10n.adminDelete));
      await tester.pumpAndSettle();
      await tester.tap(find.text(l10n.adminDelete).last);
      await tester.pumpAndSettle();
      expect(repo.calls, ['deleteFanPost:p1']);
      expect(find.text('Hello fans'), findsNothing);
      expect(find.text(l10n.adminEmptyFanPosts), findsOneWidget);
    });
  });

  group('deleting', () {
    testWidgets('an article goes from the list only after asking, by name', (
      tester,
    ) async {
      final repo = _Repo()
        ..articleRows.addAll([
          _row('a1', 'Derby report', 'club'),
          _row('a2', 'Transfer news', 'news'),
        ]);
      final l10n = await _pump(tester, const NewsAdminScreen(), repo: repo);

      await tester.tap(find.byTooltip(l10n.adminDelete).first);
      await tester.pumpAndSettle();
      // The dialog names the article, so the right one goes.
      expect(find.text(l10n.adminDeleteArticleTitle), findsOneWidget);
      expect(find.text('Derby report'), findsNWidgets(2));
      await tester.tap(find.text(l10n.adminCancel));
      await tester.pumpAndSettle();
      expect(repo.calls, isEmpty);
      expect(find.text('Derby report'), findsOneWidget);

      await tester.tap(find.byTooltip(l10n.adminDelete).first);
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(TextButton, l10n.adminDelete));
      await tester.pumpAndSettle();
      expect(repo.calls, ['deleteArticle:a1']);
      expect(find.text('Derby report'), findsNothing);
      expect(find.text('Transfer news'), findsOneWidget);
      expect(find.text(l10n.adminDeleted), findsOneWidget);
    });

    testWidgets('an editor without the delete permission is not offered it', (
      tester,
    ) async {
      final repo = _Repo()..articleRows.add(_row('a1', 'Derby report', 'club'));
      final l10n = await _pump(
        tester,
        const NewsAdminScreen(),
        repo: repo,
        user: _contentEditor,
      );
      expect(find.text('Derby report'), findsOneWidget);
      expect(find.byTooltip(l10n.adminDelete), findsNothing);

      await tester.tap(find.text('Derby report'));
      await tester.pumpAndSettle();
      expect(find.byTooltip(l10n.adminDelete), findsNothing);
    });

    testWidgets('a Junior story is deleted from inside its editor', (
      tester,
    ) async {
      final repo = _Repo()
        ..articleRows.add(
          _row('j1', 'يوم مفتوح في الأكاديمية', juniorCategorySlug),
        );
      final l10n = await _pump(
        tester,
        const NewsAdminScreen(junior: true),
        repo: repo,
      );
      await tester.tap(find.text('يوم مفتوح في الأكاديمية'));
      await tester.pumpAndSettle();

      await tester.tap(find.byTooltip(l10n.adminDelete));
      await tester.pumpAndSettle();
      expect(find.text(l10n.adminDeleteJuniorTitle), findsOneWidget);
      await tester.tap(find.widgetWithText(TextButton, l10n.adminDelete));
      await tester.pumpAndSettle();

      expect(repo.calls, ['deleteArticle:j1']);
      // Back on the list, which no longer has it.
      expect(find.text(l10n.adminEmptyJunior), findsOneWidget);
    });

    testWidgets('a product goes from the list, and from its editor', (
      tester,
    ) async {
      final repo = _Repo()
        ..stock.addAll([
          _product(id: 'p1', slug: 'scarf', nameEn: 'Scarf'),
          _product(id: 'p2', slug: 'shirt', nameEn: 'Shirt'),
        ]);
      final l10n = await _pump(tester, const ShopAdminScreen(), repo: repo);
      expect(find.text('Scarf'), findsOneWidget);

      await tester.tap(find.byTooltip(l10n.adminDelete).first);
      await tester.pumpAndSettle();
      // Said plainly: the orders already placed are not lost with it.
      expect(find.text(l10n.adminDeleteProductBody), findsOneWidget);
      await tester.tap(find.widgetWithText(TextButton, l10n.adminDelete));
      await tester.pumpAndSettle();
      expect(repo.calls, ['deleteProduct:p1']);
      expect(find.text('Scarf'), findsNothing);

      await tester.tap(find.text('Shirt'));
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip(l10n.adminDelete));
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(TextButton, l10n.adminDelete));
      await tester.pumpAndSettle();
      expect(repo.calls, ['deleteProduct:p1', 'deleteProduct:p2']);
      expect(find.text(l10n.adminEmptyShop), findsOneWidget);
    });

    testWidgets('a video goes from the list after asking', (tester) async {
      final repo = _Repo()
        ..videoRows.add(
          AdminVideoRow(
            id: 'v1',
            title: 'Goals of the week',
            status: 'published',
            isFeatured: false,
            duration: const Duration(minutes: 3),
            updatedAt: DateTime(2026, 12, 6),
          ),
        );
      final l10n = await _pump(tester, const VideosAdminScreen(), repo: repo);
      await tester.tap(find.byTooltip(l10n.adminDelete));
      await tester.pumpAndSettle();
      expect(find.text(l10n.adminDeleteVideoTitle), findsOneWidget);
      await tester.tap(find.widgetWithText(TextButton, l10n.adminDelete));
      await tester.pumpAndSettle();
      expect(repo.calls, ['deleteVideo:v1']);
      expect(find.text(l10n.adminEmptyVideos), findsOneWidget);
    });

    testWidgets('a delete that fails says why and keeps the row', (
      tester,
    ) async {
      final repo = _FailingDeletes()
        ..articleRows.add(_row('a1', 'Derby report', 'club'));
      final l10n = await _pump(tester, const NewsAdminScreen(), repo: repo);
      await tester.tap(find.byTooltip(l10n.adminDelete));
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(TextButton, l10n.adminDelete));
      await tester.pumpAndSettle();
      expect(find.text('Derby report'), findsOneWidget);
      expect(find.text(l10n.adminDeleted), findsNothing);
      expect(find.text(l10n.errorOffline), findsOneWidget);
    });
  });
}
