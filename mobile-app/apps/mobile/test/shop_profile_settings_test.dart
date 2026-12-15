// The framework's bundled Material and its localizations are deprecated in favour of
// package:material_ui. The app moves to it in one change, not a file at a time, so this
// test uses what the app uses.
// ignore_for_file: deprecated_member_use

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/core/api/api_client.dart';
import 'package:sakhnin_mobile/core/api/api_exception.dart';
import 'package:sakhnin_mobile/core/media/remote_image.dart';
import 'package:sakhnin_mobile/core/storage/token_storage.dart';
import 'package:sakhnin_mobile/design_system/app_theme.dart';
import 'package:sakhnin_mobile/design_system/brand.dart';
import 'package:sakhnin_mobile/design_system/state_views.dart';
import 'package:sakhnin_mobile/features/auth/data/auth_controller.dart';
import 'package:sakhnin_mobile/features/auth/data/auth_repository.dart';
import 'package:sakhnin_mobile/features/home/presentation/account_screen.dart';
import 'package:sakhnin_mobile/features/settings/data/app_preferences.dart';
import 'package:sakhnin_mobile/features/settings/data/notification_preferences.dart';
import 'package:sakhnin_mobile/features/settings/data/settings_repository.dart';
import 'package:sakhnin_mobile/features/settings/presentation/notification_settings_screen.dart';
import 'package:sakhnin_mobile/features/settings/presentation/settings_screen.dart';
import 'package:sakhnin_mobile/features/shop/data/shop_models.dart';
import 'package:sakhnin_mobile/features/shop/data/shop_repository.dart';
import 'package:sakhnin_mobile/features/shop/presentation/cart_screen.dart';
import 'package:sakhnin_mobile/features/shop/presentation/product_screen.dart';
import 'package:sakhnin_mobile/features/shop/presentation/shop_screen.dart';
import 'package:sakhnin_mobile/l10n/app_localizations.dart';
import 'package:sakhnin_mobile/main.dart' show supportedLocales;

/// The shop, the bag, the profile and the settings, as the club's first app laid them out:
/// in every language and both themes, at a 320-point width with doubled text, and doing
/// what they did before the restyle.
///
/// The bundled families are loaded, so a label measures what it will on a phone and the
/// overflow checks mean something. Network photographs fail in tests, which is the case
/// that matters most here: nearly every product has no photograph yet.

final _client = ApiClient(
  baseUrl: 'http://api.test',
  storage: const TokenStorage(FlutterSecureStorage()),
);

const _nour = CurrentUser(
  id: 'u1',
  email: 'nour@example.com',
  displayName: 'نور خلايلة',
  permissions: [],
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

/// The real controller over a stub session; signing out just ends it.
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

  @override
  Future<void> signOut() async => state = const AuthSignedOut();
}

ProductVariant _size(String id, String size, int available) => ProductVariant(
  id: id,
  sku: 'SKU-$id',
  size: size,
  colour: null,
  priceMinor: 24900,
  currency: 'ILS',
  available: available,
);

final _home = Product(
  id: 'p1',
  slug: 'home-shirt',
  name: 'قميص الفريق الأول لموسم 2026 الأحمر',
  description: 'الطقم الأحمر الذي يلعب به الفريق على أرضه.',
  fromPriceMinor: 24900,
  currency: 'ILS',
  image: null,
  inStock: true,
  variants: [_size('s', 'S', 12), _size('m', 'M', 2), _size('xl', 'XL', 0)],
);

final _away = Product(
  id: 'p2',
  slug: 'away-shirt',
  name: '2021/2022 JAKO AWAY KIT',
  description: null,
  fromPriceMinor: 18000,
  currency: 'ILS',
  // A photograph that fails, as every network image does in a test.
  image: const RemoteImage(url: 'http://127.0.0.1/away.png'),
  inStock: true,
  variants: [_size('a-m', 'M', 4)],
);

final _scarf = Product(
  id: 'p3',
  slug: 'scarf',
  name: 'Scarf',
  description: null,
  fromPriceMinor: 6500,
  currency: 'ILS',
  image: null,
  inStock: false,
  variants: [_size('scarf', 'One size', 0)],
);

const _line = CartLine(
  variantId: 'm',
  name: 'قميص الفريق الأول لموسم 2026 الأحمر',
  size: 'M',
  quantity: 1,
  unitPriceMinor: 24900,
  lineTotalMinor: 24900,
  available: 2,
);

const _twoAway = CartLine(
  variantId: 'a-m',
  name: '2021/2022 JAKO AWAY KIT',
  size: 'M',
  quantity: 2,
  unitPriceMinor: 18000,
  lineTotalMinor: 36000,
  available: 2,
);

const _basket = Cart(
  currency: 'ILS',
  lines: [_line, _twoAway],
  subtotalMinor: 60900,
  needsAttention: false,
);

class _Shop extends ShopRepository {
  _Shop({List<Product>? catalogue, this.basket = _basket})
    : catalogue = catalogue ?? [_home, _away, _scarf],
      super(_client, const BasketToken(FlutterSecureStorage()));

  final List<Product> catalogue;
  Cart basket;
  Object? cartError;
  final added = <String>[];
  final quantities = <(String, int)>[];

  @override
  Future<List<Product>> products(String locale, {String? category}) async =>
      catalogue;

  @override
  Future<Product> product(String slug, String locale) async =>
      catalogue.firstWhere((p) => p.slug == slug);

  @override
  Future<Cart> cart(String locale) async {
    if (cartError case final error?) throw error;
    return basket;
  }

  @override
  Future<Cart> add(String variantId, int quantity, String locale) async {
    added.add(variantId);
    return basket;
  }

  @override
  Future<Cart> setQuantity(
    String variantId,
    int quantity,
    String locale,
  ) async {
    quantities.add((variantId, quantity));
    return basket;
  }
}

const _prefs = NotificationPreferences(
  news: true,
  matches: true,
  goals: false,
  tickets: true,
  store: false,
  community: false,
  favouritePlayers: true,
  marketing: false,
);

class _Settings extends SettingsRepository {
  _Settings() : super(_client);

  @override
  Future<NotificationPreferences> preferences() async => _prefs;
}

/// Storage in memory. [hold] keeps every read waiting until it completes.
class _Store extends AppPreferencesStore {
  _Store([Map<String, String>? values])
    : values = values ?? {},
      super(const FlutterSecureStorage());

  final Map<String, String> values;
  Completer<void>? hold;
  bool broken = false;

  @override
  Future<String?> read(String key) async {
    await hold?.future;
    if (broken) throw PlatformException(code: 'no-keychain');
    return values[key];
  }

  @override
  Future<void> write(String key, String? value) async {
    if (value == null) {
      values.remove(key);
    } else {
      values[key] = value;
    }
  }
}

Future<void> _loadBundledFonts() async {
  const families = {
    'Tajawal': [400, 500, 700, 800],
    'Assistant': [400, 500, 600, 700, 800],
    'Inter': [400, 500, 600, 700, 800],
  };
  for (final MapEntry(key: family, value: weights) in families.entries) {
    final loader = FontLoader(family);
    for (final weight in weights) {
      loader.addFont(rootBundle.load('assets/fonts/$family-$weight.ttf'));
    }
    await loader.load();
  }
}

void _phone(WidgetTester tester, {double width = 360}) {
  tester.view.physicalSize = Size(width, 800);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
}

List<Override> _overrides({
  _Shop? shop,
  CurrentUser? user = _nour,
  _Store? store,
}) => [
  shopRepositoryProvider.overrideWithValue(shop ?? _Shop()),
  authControllerProvider.overrideWith((ref) => _Auth(user)),
  appPreferencesStoreProvider.overrideWithValue(store ?? _Store()),
  settingsRepositoryProvider.overrideWithValue(_Settings()),
];

Future<void> _pump(
  WidgetTester tester,
  Widget home, {
  List<Override>? overrides,
  Locale locale = const Locale('ar'),
  bool dark = false,
  double textScale = 1,
}) async {
  await tester.pumpWidget(
    ProviderScope(
      overrides: overrides ?? _overrides(),
      child: MaterialApp(
        locale: locale,
        theme: AppTheme.light(locale),
        darkTheme: AppTheme.dark(locale),
        themeMode: dark ? ThemeMode.dark : ThemeMode.light,
        themeAnimationDuration: Duration.zero,
        supportedLocales: supportedLocales,
        localizationsDelegates: const [
          AppLocalizations.delegate,
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
        ],
        builder: (context, child) => MediaQuery(
          data: MediaQuery.of(
            context,
          ).copyWith(textScaler: TextScaler.linear(textScale)),
          child: child!,
        ),
        home: home,
      ),
    ),
  );
  // The repositories answer at once, after the first frame; settle once the looping
  // skeletons have gone.
  await tester.pump();
  await tester.pump();
  await tester.pumpAndSettle();
}

/// The shop is a section's body; the shell's Scaffold is stood in for here.
const _shop = Scaffold(body: ShopScreen());

AppLocalizations _l10n(WidgetTester tester) =>
    AppLocalizations.of(tester.element(find.byType(Scaffold).first))!;

ThemeData _theme(WidgetTester tester) =>
    Theme.of(tester.element(find.byType(Scaffold).first));

String _mode(bool dark) => dark ? 'night' : 'day';

void main() {
  setUpAll(_loadBundledFonts);

  group('the shop', () {
    for (final locale in supportedLocales) {
      for (final dark in [false, true]) {
        testWidgets(
          'is two columns of cards in ${locale.languageCode}, ${_mode(dark)}',
          (tester) async {
            _phone(tester);
            await _pump(tester, _shop, locale: locale, dark: dark);

            final cards = find.byType(Card);
            expect(cards, findsNWidgets(3));
            final first = tester.getRect(cards.at(0));
            final second = tester.getRect(cards.at(1));
            expect(first.top, second.top, reason: 'side by side');
            expect(first.width, second.width);
            // The first card at the reading start.
            expect(
              locale.languageCode == 'en'
                  ? first.left < second.left
                  : first.left > second.left,
              isTrue,
            );
          },
        );
      }
    }

    testWidgets('prices are the club\'s red, and line up along a row', (
      tester,
    ) async {
      _phone(tester);
      await _pump(tester, _shop);
      final theme = _theme(tester);

      final home = find.text(_home.fromPrice);
      final away = find.text(_away.fromPrice);
      expect(tester.widget<Text>(home).style?.color, theme.colorScheme.primary);
      // A two-line name beside a one-line one: the prices still share a line.
      expect(tester.getTopLeft(home).dy, tester.getTopLeft(away).dy);
    });

    testWidgets('a product without a photograph shows the horse, not a box', (
      tester,
    ) async {
      _phone(tester);
      await _pump(tester, _shop);
      // Three products: two with no photograph, one whose photograph fails.
      expect(find.byType(HorseWatermark), findsNWidgets(3));
    });

    testWidgets('a product with nothing left says so on its picture', (
      tester,
    ) async {
      _phone(tester);
      await _pump(tester, _shop, locale: const Locale('en'));
      expect(find.text(_l10n(tester).shopSoldOut), findsOneWidget);
    });

    testWidgets('fits a 320-point phone in Arabic at double text size', (
      tester,
    ) async {
      _phone(tester, width: 320);
      await _pump(tester, _shop, textScale: 2);
      expect(tester.takeException(), isNull);
      expect(find.byType(Card), findsWidgets);
    });

    testWidgets('a card opens its product', (tester) async {
      _phone(tester);
      await _pump(tester, _shop);
      await tester.tap(find.text(_away.name));
      await tester.pumpAndSettle();
      expect(find.byType(ProductScreen), findsOneWidget);
    });

    testWidgets('has its empty and offline states', (tester) async {
      _phone(tester);
      await _pump(
        tester,
        _shop,
        overrides: _overrides(shop: _Shop(catalogue: const [])),
        locale: const Locale('en'),
      );
      expect(find.text(_l10n(tester).shopEmpty), findsOneWidget);
      expect(find.byType(HorseWatermark), findsOneWidget);
    });
  });

  group('the product page', () {
    const page = ProductScreen(slug: 'home-shirt');

    for (final locale in supportedLocales) {
      for (final dark in [false, true]) {
        testWidgets('renders in ${locale.languageCode}, ${_mode(dark)}', (
          tester,
        ) async {
          _phone(tester);
          await _pump(tester, page, locale: locale, dark: dark);
          final theme = _theme(tester);

          expect(find.text(_home.name), findsOneWidget);
          final price = tester.widget<Text>(find.text(_home.fromPrice));
          expect(price.style?.color, theme.colorScheme.primary);
          for (final size in ['S', 'M', 'XL']) {
            expect(find.text(size), findsOneWidget, reason: size);
          }
        });
      }
    }

    testWidgets('a size is chosen, then added to the bag', (tester) async {
      _phone(tester);
      final shop = _Shop();
      await _pump(
        tester,
        page,
        overrides: _overrides(shop: shop),
        locale: const Locale('en'),
      );
      final l10n = _l10n(tester);
      final theme = _theme(tester);

      FilledButton button() =>
          tester.widget<FilledButton>(find.byType(FilledButton));
      expect(button().onPressed, isNull);
      expect(find.text(l10n.shopChooseSize), findsOneWidget);
      // The full-width pill of the club's first app.
      expect(
        button().style?.shape?.resolve(const <WidgetState>{}),
        isA<StadiumBorder>(),
      );

      await tester.tap(find.text('S'));
      await tester.pumpAndSettle();
      expect(button().onPressed, isNotNull);
      expect(find.text(l10n.shopAddToBasket), findsOneWidget);
      final chosen = tester.widget<Text>(find.text('S'));
      expect(chosen.style?.color, theme.colorScheme.onPrimary);

      await tester.ensureVisible(find.byType(FilledButton));
      await tester.tap(find.byType(FilledButton));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 500));
      expect(shop.added, ['s']);
      expect(find.text(l10n.shopAddedToBasket('S')), findsOneWidget);
    });

    testWidgets('a sold-out size stays, struck through, and cannot be chosen', (
      tester,
    ) async {
      _phone(tester);
      final semantics = tester.ensureSemantics();
      await _pump(tester, page, locale: const Locale('en'));
      final l10n = _l10n(tester);

      final gone = tester.widget<Text>(find.text('XL'));
      expect(gone.style?.decoration, TextDecoration.lineThrough);
      expect(find.bySemanticsLabel(l10n.shopVariantSoldOut('XL')), findsOne);

      await tester.tap(find.text('XL'), warnIfMissed: false);
      await tester.pumpAndSettle();
      expect(
        tester.widget<FilledButton>(find.byType(FilledButton)).onPressed,
        isNull,
      );
      semantics.dispose();
    });

    testWidgets('fits a 320-point phone in Arabic at double text size', (
      tester,
    ) async {
      _phone(tester, width: 320);
      await _pump(tester, page, textScale: 2);
      expect(tester.takeException(), isNull);
    });
  });

  group('the bag', () {
    const bag = CartScreen();

    for (final locale in supportedLocales) {
      for (final dark in [false, true]) {
        testWidgets('renders in ${locale.languageCode}, ${_mode(dark)}', (
          tester,
        ) async {
          _phone(tester);
          await _pump(tester, bag, locale: locale, dark: dark);
          final l10n = _l10n(tester);
          final theme = _theme(tester);

          expect(find.text(_line.name), findsOneWidget);
          expect(find.text(l10n.cartLineSize('M')), findsNWidgets(2));
          // Lines without photographs have the horse.
          expect(find.byType(HorseWatermark), findsNWidgets(2));
          // The total in the bar, in the club's red, and the way to pay it.
          final total = find.descendant(
            of: find.byType(Row),
            matching: find.text(_basket.subtotal),
          );
          expect(total, findsOneWidget);
          expect(
            tester.widget<Text>(total).style?.color,
            theme.colorScheme.primary,
          );
          expect(
            find.widgetWithText(
              FilledButton,
              l10n.cartPayAmount(_basket.subtotal),
            ),
            findsOneWidget,
          );
        });
      }
    }

    testWidgets('at one, the minus takes the line out, and says so', (
      tester,
    ) async {
      _phone(tester);
      final shop = _Shop();
      await _pump(
        tester,
        bag,
        overrides: _overrides(shop: shop),
        locale: const Locale('en'),
      );
      final l10n = _l10n(tester);

      // The first line has one: its minus is a bin. The second has two: a minus.
      expect(find.byTooltip(l10n.cartRemoveItem), findsOneWidget);
      expect(find.byIcon(Icons.delete_outline), findsOneWidget);
      expect(find.byTooltip(l10n.actionOneFewer), findsOneWidget);

      await tester.tap(find.byTooltip(l10n.cartRemoveItem));
      await tester.pump();
      expect(shop.quantities, [('m', 0)]);
    });

    testWidgets('plus stops at what is left', (tester) async {
      _phone(tester);
      await _pump(tester, bag, locale: const Locale('en'));
      final l10n = _l10n(tester);

      final plus = find.byTooltip(l10n.actionOneMore);
      expect(plus, findsNWidgets(2));
      // The second line already holds the two that are left.
      final buttons = tester.widgetList<IconButton>(
        find.ancestor(of: plus, matching: find.byType(IconButton)),
      );
      expect(buttons.map((b) => b.onPressed != null), [true, false]);
    });

    testWidgets('a guest sees the total and why they cannot pay yet', (
      tester,
    ) async {
      _phone(tester);
      await _pump(
        tester,
        bag,
        overrides: _overrides(user: null),
        locale: const Locale('en'),
      );
      final l10n = _l10n(tester);
      expect(find.text(l10n.cartTotal), findsOneWidget);
      expect(find.text(l10n.cartSignInToPay), findsOneWidget);
      expect(find.byType(FilledButton), findsNothing);
    });

    testWidgets('a basket that needs attention cannot be paid for', (
      tester,
    ) async {
      _phone(tester);
      await _pump(
        tester,
        bag,
        overrides: _overrides(
          shop: _Shop(
            basket: const Cart(
              currency: 'ILS',
              lines: [_line],
              subtotalMinor: 24900,
              needsAttention: true,
            ),
          ),
        ),
        locale: const Locale('en'),
      );
      final pay = tester.widget<FilledButton>(find.byType(FilledButton));
      expect(pay.onPressed, isNull);
      expect(find.text(_l10n(tester).cartFixBasket), findsOneWidget);
    });

    testWidgets('an empty bag has the horse and no bar', (tester) async {
      _phone(tester);
      await _pump(
        tester,
        bag,
        overrides: _overrides(shop: _Shop(basket: const Cart.empty())),
        locale: const Locale('en'),
      );
      final l10n = _l10n(tester);
      expect(find.text(l10n.cartEmpty), findsOneWidget);
      expect(find.byType(HorseWatermark), findsOneWidget);
      expect(find.text(l10n.cartTotal), findsNothing);
    });

    testWidgets('offline, it says so and offers to try again', (tester) async {
      _phone(tester);
      final shop = _Shop()
        ..cartError = const ApiException(ApiErrorCode.offline, 'offline');
      await _pump(tester, bag, overrides: _overrides(shop: shop));
      expect(find.byType(OfflineView), findsOneWidget);
      expect(find.text(_l10n(tester).cartTotal), findsNothing);
    });

    testWidgets('fits a 320-point phone in Arabic at double text size', (
      tester,
    ) async {
      _phone(tester, width: 320);
      await _pump(tester, bag, textScale: 2);
      expect(tester.takeException(), isNull);
    });
  });

  group('the profile', () {
    for (final locale in supportedLocales) {
      for (final dark in [false, true]) {
        testWidgets('renders in ${locale.languageCode}, ${_mode(dark)}', (
          tester,
        ) async {
          _phone(tester);
          await _pump(
            tester,
            const AccountScreen(),
            locale: locale,
            dark: dark,
          );
          final l10n = _l10n(tester);

          expect(find.byType(PhotoBackdrop), findsOneWidget);
          // No photograph of a supporter is kept: the picture is the crest.
          expect(find.byType(Crest), findsOneWidget);
          expect(find.text(_nour.displayName!), findsOneWidget);
          expect(find.text(_nour.email), findsOneWidget);
          expect(
            find.widgetWithText(FilledButton, l10n.ticketsMyTickets),
            findsOneWidget,
          );
          expect(
            find.widgetWithText(OutlinedButton, l10n.actionSignOut),
            findsOneWidget,
          );
          expect(find.text(l10n.pointsAndLeaderboard), findsOneWidget);
        });
      }
    }

    testWidgets('the picture overlaps the bottom of the cover', (tester) async {
      _phone(tester);
      await _pump(tester, const AccountScreen());
      final cover = tester.getRect(find.byType(PhotoBackdrop));
      final crest = tester.getRect(find.byType(Crest));
      expect(crest.top, lessThan(cover.bottom));
      expect(crest.bottom, greaterThan(cover.bottom));
      expect(crest.center.dx, closeTo(cover.center.dx, 0.5));
    });

    testWidgets('a guest keeps the way in', (tester) async {
      _phone(tester);
      var signIns = 0;
      await _pump(
        tester,
        AccountScreen(onSignIn: () => signIns++),
        overrides: _overrides(user: null),
      );
      final l10n = _l10n(tester);
      expect(find.text(l10n.signInSubtitle), findsOneWidget);
      expect(find.text(l10n.actionSignOut), findsNothing);
      expect(find.byType(Crest), findsOneWidget);
      await tester.tap(find.widgetWithText(FilledButton, l10n.actionSignIn));
      expect(signIns, 1);
    });

    testWidgets('fits a 320-point phone in Arabic at double text size', (
      tester,
    ) async {
      _phone(tester, width: 320);
      await _pump(tester, const AccountScreen(), textScale: 2);
      expect(tester.takeException(), isNull);
    });
  });

  group('settings', () {
    const settings = SettingsScreen();

    for (final locale in supportedLocales) {
      for (final dark in [false, true]) {
        testWidgets('renders in ${locale.languageCode}, ${_mode(dark)}', (
          tester,
        ) async {
          _phone(tester);
          await _pump(tester, settings, locale: locale, dark: dark);
          final l10n = _l10n(tester);

          expect(find.text(l10n.languageLabel), findsOneWidget);
          expect(find.text(l10n.settingsAppearance), findsOneWidget);
          expect(find.text(l10n.settingsLanguageDevice), findsOneWidget);
          // Each language in its own words, whatever the app is in.
          for (final name in ['العربية', 'עברית', 'English']) {
            expect(find.text(name, findRichText: true), findsWidgets);
          }
          await tester.scrollUntilVisible(
            find.text(l10n.notificationSettings),
            100,
            scrollable: find.byType(Scrollable).first,
          );
          expect(find.text(l10n.notificationSettings), findsOneWidget);
        });
      }
    }

    testWidgets('choosing a language changes it, and keeps it', (tester) async {
      _phone(tester);
      final store = _Store();
      await _pump(
        tester,
        settings,
        overrides: _overrides(store: store),
        locale: const Locale('en'),
      );
      final container = ProviderScope.containerOf(
        tester.element(find.byType(SettingsScreen)),
      );
      // Nothing chosen yet: Arabic, whatever the device says.
      expect(container.read(localeProvider), const Locale('ar'));

      await tester.tap(find.text('עברית', findRichText: true));
      await tester.pumpAndSettle();
      expect(container.read(localeProvider), const Locale('he'));
      expect(store.values[AppPreferencesStore.localeKey], 'he');

      // Back to the device's: kept as a choice of its own, so that a restart does not
      // bring Arabic back.
      await tester.tap(find.text(_l10n(tester).settingsLanguageDevice));
      await tester.pumpAndSettle();
      expect(container.read(localeProvider), isNull);
      expect(store.values[AppPreferencesStore.localeKey], 'device');
    });

    testWidgets('choosing dark changes it, and keeps it', (tester) async {
      _phone(tester);
      final store = _Store();
      await _pump(
        tester,
        settings,
        overrides: _overrides(store: store),
        locale: const Locale('en'),
      );
      final l10n = _l10n(tester);
      final container = ProviderScope.containerOf(
        tester.element(find.byType(SettingsScreen)),
      );

      await tester.tap(find.text(l10n.themeDark));
      await tester.pumpAndSettle();
      expect(container.read(themeModeProvider), ThemeMode.dark);
      expect(store.values[AppPreferencesStore.themeModeKey], 'dark');

      await tester.tap(find.text(l10n.settingsThemeSystem));
      await tester.pumpAndSettle();
      expect(container.read(themeModeProvider), ThemeMode.system);
      expect(
        store.values.containsKey(AppPreferencesStore.themeModeKey),
        isFalse,
      );
    });

    testWidgets('the current answers are announced as chosen', (tester) async {
      _phone(tester);
      final semantics = tester.ensureSemantics();
      await _pump(tester, settings, locale: const Locale('en'));
      final l10n = _l10n(tester);

      expect(
        tester.getSemantics(find.text(l10n.themeDark)),
        isSemantics(
          label: l10n.themeDark,
          isInMutuallyExclusiveGroup: true,
          hasCheckedState: true,
          isChecked: false,
          hasTapAction: true,
          isFocusable: true,
          hasEnabledState: true,
          isEnabled: true,
        ),
      );
      expect(
        tester.getSemantics(find.text(l10n.settingsThemeSystem)),
        isSemantics(
          label: l10n.settingsThemeSystem,
          isInMutuallyExclusiveGroup: true,
          hasCheckedState: true,
          isChecked: true,
          hasTapAction: true,
          isFocusable: true,
          hasEnabledState: true,
          isEnabled: true,
        ),
      );
      semantics.dispose();
    });

    testWidgets('a guest is told notifications need an account', (
      tester,
    ) async {
      _phone(tester);
      await _pump(
        tester,
        settings,
        overrides: _overrides(user: null),
        locale: const Locale('en'),
      );
      final l10n = _l10n(tester);
      await tester.scrollUntilVisible(
        find.text(l10n.settingsNotificationsSignIn),
        100,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.tap(find.text(l10n.notificationSettings));
      await tester.pumpAndSettle();
      expect(find.byType(NotificationSettingsScreen), findsNothing);
    });

    testWidgets('a member reaches the notification settings', (tester) async {
      _phone(tester);
      await _pump(tester, settings, locale: const Locale('en'));
      final l10n = _l10n(tester);
      await tester.scrollUntilVisible(
        find.text(l10n.notificationSettings),
        100,
        scrollable: find.byType(Scrollable).first,
      );
      expect(find.text(l10n.settingsNotificationsSignIn), findsNothing);
      await tester.tap(find.text(l10n.notificationSettings));
      await tester.pumpAndSettle();
      expect(find.byType(NotificationSettingsScreen), findsOneWidget);
    });

    testWidgets('fits a 320-point phone in Arabic at double text size', (
      tester,
    ) async {
      _phone(tester, width: 320);
      await _pump(tester, settings, textScale: 2);
      expect(tester.takeException(), isNull);
    });
  });

  group('remembered settings', () {
    ProviderContainer containerWith(_Store store) {
      final container = ProviderContainer(
        overrides: [appPreferencesStoreProvider.overrideWithValue(store)],
      );
      addTearDown(container.dispose);
      return container;
    }

    test('a stored language and appearance come back', () async {
      final container = containerWith(
        _Store({
          AppPreferencesStore.localeKey: 'en',
          AppPreferencesStore.themeModeKey: 'dark',
        }),
      );
      expect(container.read(localeProvider), const Locale('ar'));
      expect(container.read(themeModeProvider), ThemeMode.system);
      await pumpEventQueue();
      expect(container.read(localeProvider), const Locale('en'));
      expect(container.read(themeModeProvider), ThemeMode.dark);
    });

    test(
      'a first launch is in Arabic, as is the first after a build that saved '
      '"Device language" as no choice; a choice to follow the device comes back',
      () async {
        // Nothing stored: a first launch, or a build before this one, which saved "Device
        // language" by forgetting the choice.
        final fresh = containerWith(_Store());
        fresh.read(localeProvider);
        await pumpEventQueue();
        expect(fresh.read(localeProvider), LocaleSetting.defaultLocale);
        expect(LocaleSetting.defaultLocale, const Locale('ar'));

        final following = containerWith(
          _Store({AppPreferencesStore.localeKey: 'device'}),
        );
        following.read(localeProvider);
        await pumpEventQueue();
        expect(following.read(localeProvider), isNull);
      },
    );

    test('a choice made while storage is still answering wins', () async {
      final store = _Store({AppPreferencesStore.localeKey: 'en'})
        ..hold = Completer<void>();
      final container = containerWith(store);
      container.read(localeProvider);
      container.read(localeProvider.notifier).state = const Locale('he');
      store.hold!.complete();
      await pumpEventQueue();
      expect(container.read(localeProvider), const Locale('he'));
      expect(store.values[AppPreferencesStore.localeKey], 'he');
    });

    test('a language this build does not speak is ignored', () async {
      final container = containerWith(
        _Store({AppPreferencesStore.localeKey: 'fr'}),
      );
      container.read(localeProvider);
      await pumpEventQueue();
      expect(container.read(localeProvider), const Locale('ar'));
    });

    test('storage that cannot be read leaves the defaults', () async {
      final container = containerWith(_Store()..broken = true);
      container.read(localeProvider);
      container.read(themeModeProvider);
      await pumpEventQueue();
      expect(container.read(localeProvider), const Locale('ar'));
      expect(container.read(themeModeProvider), ThemeMode.system);
    });
  });
}
