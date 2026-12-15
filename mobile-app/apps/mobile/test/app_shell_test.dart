// The framework's bundled Material and its localizations are deprecated in favour of
// package:material_ui. The app moves to it in one change, not a file at a time, so this
// test uses what the app uses.
// ignore_for_file: deprecated_member_use

import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/core/api/api_client.dart';
import 'package:sakhnin_mobile/core/storage/token_storage.dart';
import 'package:sakhnin_mobile/design_system/app_theme.dart';
import 'package:sakhnin_mobile/design_system/brand.dart';
import 'package:sakhnin_mobile/design_system/floodlight.dart';
import 'package:sakhnin_mobile/design_system/motion.dart';
import 'package:sakhnin_mobile/features/about/presentation/about_club_screen.dart';
import 'package:sakhnin_mobile/features/auth/data/auth_controller.dart';
import 'package:sakhnin_mobile/features/auth/data/auth_repository.dart';
import 'package:sakhnin_mobile/features/home/presentation/account_screen.dart';
import 'package:sakhnin_mobile/features/home/presentation/home_screen.dart';
import 'package:sakhnin_mobile/features/home/presentation/more_sheet.dart';
import 'package:sakhnin_mobile/features/home/presentation/sakhnin_junior_screen.dart';
import 'package:sakhnin_mobile/features/home/presentation/stand_rail.dart';
import 'package:sakhnin_mobile/features/news/data/article.dart';
import 'package:sakhnin_mobile/features/news/data/news_repository.dart';
import 'package:sakhnin_mobile/features/news/presentation/news_feed_screen.dart';
import 'package:sakhnin_mobile/features/settings/data/settings_repository.dart';
import 'package:sakhnin_mobile/features/shop/data/shop_repository.dart';
import 'package:sakhnin_mobile/l10n/app_localizations.dart';
import 'package:sakhnin_mobile/main.dart' show supportedLocales;
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

/// The shell: the lit header, the avatar's way to the account, and the stand rail.
///
/// The sections' own screens are replaced with stand-ins (a list of rows), so these tests
/// exercise the shell — what is seated where, what is announced, where the rail floats,
/// what it leaves uncovered — without five screens' worth of network.
///
/// The bundled fonts are loaded for real. The test font draws every glyph as a square a
/// full em wide, which would make any question about whether a label fits its seat
/// meaningless; with Tajawal, Assistant and Inter loaded, a label measures what it will
/// measure on a phone.

const _nour = CurrentUser(
  id: 'u1',
  email: 'nour@example.com',
  displayName: 'Nour Khalaila',
  permissions: [],
);

class _Storage implements TokenStorage {
  _Storage(this.access);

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

/// A session that restores as [user] (or as nobody), without a server.
class _Repository extends AuthRepository {
  _Repository(super.api, super.storage, this.user);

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
    final storage = _Storage(user == null ? null : 'access');
    final client = ApiClient(baseUrl: 'http://api.test', storage: storage);
    return _Auth._(_Repository(client, storage, user), client, storage);
  }

  int signOuts = 0;

  @override
  Future<void> signOut() async {
    signOuts++;
    state = const AuthSignedOut();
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

/// A section's stand-in: a list long enough to scroll, with a marked last row, padded at
/// its end by the body's bottom padding as every section is.
Widget _standIn(ShellSection section) => Builder(
  builder: (context) => ListView.builder(
    key: ValueKey('view.${section.name}'),
    padding: EdgeInsets.fromLTRB(
      SakhninTokens.space4,
      SakhninTokens.space4,
      SakhninTokens.space4,
      SakhninTokens.space4 + MediaQuery.paddingOf(context).bottom,
    ),
    itemCount: 20,
    itemBuilder: (context, index) => SizedBox(
      key: index == 19 ? const ValueKey('last-row') : null,
      height: 72,
      child: Text('${section.name} $index'),
    ),
  ),
);

/// A section's stand-in that loads the way the real sections do: once, after its first
/// frame, in the language it opened in. Each load is recorded as `<section> <language>`.
class _Fetcher extends StatefulWidget {
  const _Fetcher(this.section, this.loads);

  final ShellSection section;
  final List<String> loads;

  @override
  State<_Fetcher> createState() => _FetcherState();
}

class _FetcherState extends State<_Fetcher> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final language = Localizations.localeOf(context).languageCode;
      widget.loads.add('${widget.section.name} $language');
    });
  }

  @override
  Widget build(BuildContext context) => const SizedBox.expand();
}

/// A 360 × 800 phone with a 24-point status bar and a 24-point gesture area.
void _phone(WidgetTester tester, {double bottomInset = 24}) {
  tester.view.physicalSize = const Size(1080, 2400);
  tester.view.devicePixelRatio = 3;
  final inset = FakeViewPadding(top: 72, bottom: bottomInset * 3);
  tester.view.padding = inset;
  tester.view.viewPadding = inset;
  addTearDown(tester.view.reset);
}

Future<_Auth> _pumpShell(
  WidgetTester tester, {
  Locale locale = const Locale('en'),
  Brightness brightness = Brightness.light,
  CurrentUser? user = _nour,
  VoidCallback? onSignIn,
  Key? crestKey,
  List<Override> overrides = const [],
}) async {
  final auth = _Auth(user);
  await tester.pumpWidget(
    ProviderScope(
      // A new scope each time, so a second pump with another supporter or language
      // starts from nothing rather than updating the first one's state.
      key: UniqueKey(),
      overrides: [
        authControllerProvider.overrideWith((ref) => auth),
        ...overrides,
      ],
      child: MaterialApp(
        locale: locale,
        supportedLocales: supportedLocales,
        localizationsDelegates: const [
          AppLocalizations.delegate,
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
        ],
        theme: brightness == Brightness.light
            ? AppTheme.light(locale)
            : AppTheme.dark(locale),
        home: HomeScreen(
          sectionView: _standIn,
          onSignIn: onSignIn,
          crestKey: crestKey,
        ),
      ),
    ),
  );
  // The session restores on a microtask; the frame after it shows who is signed in.
  await tester.pumpAndSettle();
  return auth;
}

AppLocalizations _l10n(WidgetTester tester) =>
    AppLocalizations.of(tester.element(find.byType(HomeScreen)))!;

/// The rail's capsule: the surface the seats sit on.
Rect _railRect(WidgetTester tester) => tester.getRect(
  find
      .descendant(
        of: find.byType(StandRail),
        matching: find.byType(RepaintBoundary),
      )
      .first,
);

Rect _seatRect(WidgetTester tester, ShellSection section) =>
    tester.getRect(find.byKey(section.seatKey));

Rect _litSeatRect(WidgetTester tester) =>
    tester.getRect(find.byKey(StandRail.litSeatKey));

double _luminance(Color c) {
  double channel(double component) => component <= 0.03928
      ? component / 12.92
      : math.pow((component + 0.055) / 1.055, 2.4).toDouble();
  return 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
}

double _contrast(Color a, Color b) {
  final la = _luminance(a);
  final lb = _luminance(b);
  return (math.max(la, lb) + 0.05) / (math.min(la, lb) + 0.05);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(_loadBundledFonts);
  setUp(() => FlutterSecureStorage.setMockInitialValues({}));

  group('the stand rail', () {
    testWidgets('seats the four sections and More, in order, each section '
        'announced as a tab', (tester) async {
      _phone(tester);
      final semantics = tester.ensureSemantics();
      await _pumpShell(tester);
      final l10n = _l10n(tester);

      final labels = [
        l10n.homeTab,
        l10n.fixturesTab,
        l10n.videosTab,
        l10n.shopTitle,
      ];
      expect(ShellSection.values, hasLength(4));
      // More opens a sheet: a button, never a tab and never lit.
      final more = tester.getSemantics(find.byKey(HomeScreen.moreKey));
      expect(
        more,
        isSemantics(
          isButton: true,
          hasTapAction: true,
          hasSelectedState: false,
        ),
      );
      expect(more.role, isNot(SemanticsRole.tab));
      expect(more.label, startsWith(l10n.moreTab));
      for (final (index, section) in ShellSection.values.indexed) {
        expect(find.byKey(section.seatKey), findsOneWidget);
        final node = tester.getSemantics(find.byKey(section.seatKey));
        expect(
          node,
          isSemantics(
            role: SemanticsRole.tab,
            isButton: true,
            hasTapAction: true,
            hasSelectedState: true,
            isSelected: index == 0,
          ),
          reason: '${section.name} is a tab, and only Home starts selected',
        );
        expect(
          node.label,
          startsWith(labels[index]),
          reason: 'the seat says which section it opens',
        );
        expect(node.label, contains('${index + 1}'));
        // The parent the platform's tab bar has: a screen reader can tell where the
        // group starts and how many tabs are in it.
        expect(node.parent?.role, SemanticsRole.tabBar);
      }
      // Account is not a sixth seat any more; it is the avatar in the header.
      expect(
        find.descendant(
          of: find.byType(StandRail),
          matching: find.text(l10n.accountTab),
        ),
        findsNothing,
      );
      semantics.dispose();
    });

    testWidgets('mirrors in right-to-left: Home sits at the reading start', (
      tester,
    ) async {
      _phone(tester);
      for (final (code, rtl) in [('ar', true), ('he', true), ('en', false)]) {
        await _pumpShell(tester, locale: Locale(code));
        final centres = [
          for (final section in ShellSection.values)
            _seatRect(tester, section).center.dx,
        ];
        for (var i = 1; i < centres.length; i++) {
          expect(
            rtl ? centres[i] < centres[i - 1] : centres[i] > centres[i - 1],
            isTrue,
            reason:
                '$code: ${ShellSection.values[i].name} should follow '
                '${ShellSection.values[i - 1].name} in the reading direction',
          );
        }
        // The marker starts on Home, at the right-hand end in Arabic and Hebrew.
        expect(
          _seatRect(
            tester,
            ShellSection.home,
          ).contains(_litSeatRect(tester).center),
          isTrue,
        );
        // And More comes last, after Shop.
        final more = tester.getRect(find.byKey(HomeScreen.moreKey)).center.dx;
        final shop = _seatRect(tester, ShellSection.shop).center.dx;
        expect(rtl ? more < shop : more > shop, isTrue, reason: code);
      }
    });

    testWidgets(
      'every label fits its seat at 360 points, in Arabic, Hebrew and English',
      (tester) async {
        _phone(tester);
        for (final code in ['ar', 'he', 'en']) {
          await _pumpShell(tester, locale: Locale(code));
          final labels = find.descendant(
            of: find.byType(StandRail),
            matching: find.byType(Text),
          );
          // Each label is drawn once, lit or quiet.
          expect(labels, findsNWidgets(5), reason: code);
          for (var i = 0; i < 5; i++) {
            final text = tester.widget<Text>(labels.at(i));
            final paragraph = tester.renderObject<RenderParagraph>(
              labels.at(i),
            );
            final box = tester.renderObject<RenderBox>(
              find
                  .ancestor(of: labels.at(i), matching: find.byType(FittedBox))
                  .first,
            );
            expect(text.maxLines, 1, reason: 'a label never wraps');
            expect(
              paragraph.size.width,
              lessThanOrEqualTo(box.size.width + 0.01),
              reason:
                  '$code "${text.data}" is ${paragraph.size.width} wide in a '
                  '${box.size.width} seat, and would be shrunk to fit',
            );
            expect(
              paragraph.size.height,
              lessThanOrEqualTo(box.size.height + 0.01),
              reason: '$code "${text.data}" is taller than its seat leaves',
            );
          }
          expect(tester.takeException(), isNull, reason: code);
        }
      },
    );

    testWidgets('a larger text setting never breaks or cuts a label', (
      tester,
    ) async {
      _phone(tester);
      tester.platformDispatcher.textScaleFactorTestValue = 2;
      addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
      for (final code in ['ar', 'he', 'en']) {
        await _pumpShell(tester, locale: Locale(code));
        expect(tester.takeException(), isNull, reason: code);
        final labels = find.descendant(
          of: find.byType(StandRail),
          matching: find.byType(Text),
        );
        for (var i = 0; i < 5; i++) {
          final paragraph = tester.renderObject<RenderParagraph>(labels.at(i));
          expect(paragraph.didExceedMaxLines, isFalse);
        }
      }
    });

    testWidgets(
      'the lit seat glides to the seat tapped, with a selection click',
      (tester) async {
        _phone(tester);
        final haptics = <MethodCall>[];
        tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
          SystemChannels.platform,
          (call) async {
            haptics.add(call);
            return null;
          },
        );
        addTearDown(
          () => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
            SystemChannels.platform,
            null,
          ),
        );
        final semantics = tester.ensureSemantics();
        await _pumpShell(tester);

        final home = _seatRect(tester, ShellSection.home);
        final videos = _seatRect(tester, ShellSection.videos);
        expect(home.contains(_litSeatRect(tester).center), isTrue);

        await tester.tap(find.byKey(ShellSection.videos.seatKey));
        await tester.pump();
        await tester.pump(Motion.seatGlide ~/ 3);
        final midway = _litSeatRect(tester).center.dx;
        expect(
          midway,
          inExclusiveRange(home.center.dx, videos.center.dx),
          reason: 'the marker travels; it does not jump',
        );

        await tester.pumpAndSettle();
        expect(videos.contains(_litSeatRect(tester).center), isTrue);
        expect(find.byKey(const ValueKey('view.videos')), findsOneWidget);
        expect(
          tester.getSemantics(find.byKey(ShellSection.videos.seatKey)),
          isSemantics(isSelected: true, hasSelectedState: true),
        );
        expect(
          tester.getSemantics(find.byKey(ShellSection.home.seatKey)),
          isSemantics(isSelected: false, hasSelectedState: true),
        );
        expect(
          haptics.where(
            (call) =>
                call.method == 'HapticFeedback.vibrate' &&
                call.arguments == 'HapticFeedbackType.selectionClick',
          ),
          hasLength(1),
        );

        // The seat that is already lit is not chosen again: no click, no rebuild.
        await tester.tap(find.byKey(ShellSection.videos.seatKey));
        await tester.pumpAndSettle();
        expect(
          haptics.where((call) => call.method == 'HapticFeedback.vibrate'),
          hasLength(1),
        );
        semantics.dispose();
      },
    );

    testWidgets('lands at once under Reduce Motion', (tester) async {
      _phone(tester);
      tester.platformDispatcher.accessibilityFeaturesTestValue =
          const FakeAccessibilityFeatures(disableAnimations: true);
      addTearDown(
        tester.platformDispatcher.clearAccessibilityFeaturesTestValue,
      );
      await _pumpShell(tester);

      await tester.tap(find.byKey(ShellSection.shop.seatKey));
      await tester.pump();
      expect(
        _seatRect(
          tester,
          ShellSection.shop,
        ).contains(_litSeatRect(tester).center),
        isTrue,
      );
    });

    testWidgets(
      'runs along the bottom edge, its seats above the system inset, over nothing',
      (tester) async {
        _phone(tester, bottomInset: 24);
        await _pumpShell(tester);

        final screen = tester.view.physicalSize / tester.view.devicePixelRatio;
        final rail = _railRect(tester);
        // Edge to edge and down to the bottom of the screen, under the gesture area, as
        // the header runs edge to edge along the top...
        expect(rail.left, 0);
        expect(rail.right, screen.width);
        expect(rail.bottom, screen.height);
        expect(rail.height, SakhninTokens.railHeight + 24);
        // ...with every seat above it.
        for (final section in ShellSection.values) {
          expect(
            _seatRect(tester, section).bottom,
            lessThanOrEqualTo(screen.height - 24),
            reason: 'the gesture area is 24 points; the seats sit above it',
          );
        }

        // The section ends where the bar begins, so nothing in it can sit underneath —
        // not even the last row of a list with padding of its own.
        final view = tester.getRect(find.byKey(const ValueKey('view.home')));
        expect(view.bottom, lessThanOrEqualTo(rail.top));
        await tester.drag(
          find.byKey(const ValueKey('view.home')),
          const Offset(0, -4000),
        );
        await tester.pumpAndSettle();
        expect(
          tester.getRect(find.byKey(const ValueKey('last-row'))).bottom,
          lessThanOrEqualTo(rail.top),
        );
      },
    );

    testWidgets('on a tablet the bar runs edge to edge and its seats stay one '
        'row wide, centred', (tester) async {
      tester.view.physicalSize = const Size(2048, 2732);
      tester.view.devicePixelRatio = 2;
      addTearDown(tester.view.reset);
      await _pumpShell(tester);
      expect(_railRect(tester).width, 1024);
      final first = _seatRect(tester, ShellSection.home);
      final more = tester.getRect(find.byKey(HomeScreen.moreKey));
      expect(more.right - first.left, StandRail.maxWidth);
      expect((first.left + more.right) / 2, 1024 / 2);
    });

    testWidgets('every seat is a full touch target', (tester) async {
      _phone(tester);
      await _pumpShell(tester);
      for (final seat in [
        for (final section in ShellSection.values) section.seatKey,
        HomeScreen.moreKey,
      ]) {
        final size = tester.getRect(find.byKey(seat)).size;
        expect(
          size.width,
          greaterThanOrEqualTo(SakhninTokens.touchTargetMinimum),
        );
        expect(
          size.height,
          greaterThanOrEqualTo(SakhninTokens.touchTargetMinimum),
        );
      }
    });

    for (final brightness in Brightness.values) {
      testWidgets(
        'the lit seat in the field white, the rest a softer white, every label '
        'clearing AA on the header red (${brightness.name})',
        (tester) async {
          _phone(tester);
          await _pumpShell(tester, brightness: brightness);
          final context = tester.element(find.byType(StandRail));
          final colours = SakhninColours.of(context);

          final painted = [
            for (final text in tester.widgetList<Text>(
              find.descendant(
                of: find.byType(StandRail),
                matching: find.byType(Text),
              ),
            ))
              text.style!.color,
          ];
          final quiet = colours.onField.withValues(
            alpha: StandRail.quietOpacity,
          );
          expect(painted.first, colours.onField, reason: 'Home is lit');
          expect(painted.skip(1), everyElement(quiet));
          // The lit label is the field's white, which clears 4.5:1 even at the sheen's
          // peak; the quiet ones are that white at quietOpacity, checked against the red
          // as lit where the labels sit — the sheen falls from the top-start corner and
          // has faded by then.
          final rail = _railRect(tester);
          final lightest = Color.alphaBlend(colours.sheen, colours.fieldTop);
          expect(
            _contrast(colours.onField, lightest),
            greaterThanOrEqualTo(4.5),
          );
          for (final label in tester.widgetList<Text>(
            find.descendant(
              of: find.byType(StandRail),
              matching: find.byType(Text),
            ),
          )) {
            final at = tester.getCenter(find.byWidget(label)) - rail.topLeft;
            final sheen = colours.sheen.withValues(
              alpha:
                  colours.sheen.a *
                  FloodlightSheen.strengthAt(at, rail.size, TextDirection.ltr),
            );
            final under = Color.alphaBlend(sheen, colours.fieldTop);
            final ink = Color.alphaBlend(label.style!.color!, under);
            expect(
              _contrast(ink, under),
              greaterThanOrEqualTo(4.5),
              reason: '"${label.data}" on the red beneath it',
            );
          }

          // The header's own surface, so the bar and the header are one red.
          final fields = tester.widgetList<LitField>(
            find.descendant(
              of: find.byType(StandRail),
              matching: find.byType(LitField),
            ),
          );
          final header = tester.widget<LitField>(
            find
                .descendant(
                  of: find.byType(AppBar),
                  matching: find.byType(LitField),
                )
                .first,
          );
          expect(fields, hasLength(1));
          expect(fields.single.depth, header.depth);
          expect(fields.single.sheen, header.sheen);
          final surface = tester
              .widgetList<DecoratedBox>(
                find.descendant(
                  of: find.byType(StandRail),
                  matching: find.byType(DecoratedBox),
                ),
              )
              .map((box) => box.decoration)
              .whereType<BoxDecoration>()
              .firstWhere((d) => d.boxShadow != null || d.color == null);
          if (brightness == Brightness.light) {
            expect(surface.boxShadow, isNotEmpty, reason: 'a shadow by day');
          } else {
            expect(surface.boxShadow, isNull, reason: 'none on black');
          }
        },
      );
    }
  });

  group('the header', () {
    for (final brightness in Brightness.values) {
      testWidgets('is the lit red field (${brightness.name})', (tester) async {
        _phone(tester);
        await _pumpShell(tester, brightness: brightness);
        final field = find.descendant(
          of: find.byType(AppBar),
          matching: find.byType(LitField),
        );
        expect(field, findsOneWidget);
        expect(
          tester.widget<LitField>(field).depth,
          0,
          reason:
              'the header ends at the field\'s top colour, where the Matches '
              'scoreboard and the News strip begin as they run on below it',
        );
        expect(find.byKey(HomeScreen.searchKey), findsOneWidget);
        expect(find.byKey(HomeScreen.bagKey), findsOneWidget);
        expect(find.byKey(HomeScreen.accountKey), findsOneWidget);
        expect(find.text(_l10n(tester).appTitle), findsOneWidget);
      });
    }

    testWidgets('holds the crest where the intro lands it', (tester) async {
      _phone(tester);
      final anchor = GlobalKey(debugLabel: 'intro landing');
      await _pumpShell(tester, crestKey: anchor);

      expect(find.byType(HeaderCrest), findsOneWidget);
      expect(find.byKey(anchor), findsOneWidget);
      final hero = tester.widget<Hero>(
        find.descendant(
          of: find.byType(HeaderCrest),
          matching: find.byType(Hero),
        ),
      );
      expect(hero.tag, HeaderCrest.heroTag);
      final crest = tester.widget<Crest>(
        find.descendant(
          of: find.byType(HeaderCrest),
          matching: find.byType(Crest),
        ),
      );
      expect(crest.size, HeaderCrest.size);
      // At the reading start, beside the wordmark — and the avatar's disc, the same size,
      // as far in from the other end.
      final box = anchor.currentContext!.findRenderObject()! as RenderBox;
      expect(box.localToGlobal(Offset.zero).dx, SakhninTokens.space4);
      final disc = tester.getRect(find.byType(SupporterAvatar));
      expect(disc.width, HeaderCrest.size);
      expect(360 - disc.right, SakhninTokens.space4);
    });

    testWidgets('shows the member\'s initial, and the crest for a guest', (
      tester,
    ) async {
      _phone(tester);
      await _pumpShell(tester);
      final avatar = find.byKey(HomeScreen.accountKey);
      expect(
        find.descendant(of: avatar, matching: find.text('N')),
        findsOneWidget,
      );
      expect(
        find.descendant(of: avatar, matching: find.byType(Crest)),
        findsNothing,
      );

      await _pumpShell(tester, user: null, onSignIn: () {});
      expect(
        find.descendant(of: avatar, matching: find.byType(Crest)),
        findsOneWidget,
      );
    });

    testWidgets('the avatar is a labelled button with a full touch target', (
      tester,
    ) async {
      _phone(tester);
      final semantics = tester.ensureSemantics();
      await _pumpShell(tester);
      final target = find.descendant(
        of: find.byKey(HomeScreen.accountKey),
        matching: find.byType(InkResponse),
      );
      expect(
        tester.getSize(target),
        const Size.square(SakhninTokens.touchTargetMinimum),
      );
      expect(
        tester.getSemantics(target),
        isSemantics(
          label: _l10n(tester).accountTab,
          isButton: true,
          hasTapAction: true,
        ),
      );
      // The initial is a picture of the supporter, not a word to spell out.
      expect(find.bySemanticsLabel('N'), findsNothing);
      semantics.dispose();
    });
  });

  group('the More sheet', () {
    testWidgets('opens from More with every row, and Close closes it', (
      tester,
    ) async {
      _phone(tester);
      await _pumpShell(tester);
      final l10n = _l10n(tester);

      await tester.tap(find.byKey(HomeScreen.moreKey));
      await tester.pumpAndSettle();
      expect(find.byType(MoreSheet), findsOneWidget);
      for (final label in [
        l10n.settingsTitle,
        l10n.notificationSettings,
        l10n.fanPageTitle,
        l10n.ticketsTitle,
        l10n.squadTab,
        l10n.membershipTitle,
        l10n.pointsTitle,
        l10n.sakhninJuniorTitle,
        l10n.aboutClubTitle,
      ]) {
        expect(
          find.descendant(
            of: find.byType(MoreSheet),
            matching: find.text(label),
          ),
          findsOneWidget,
          reason: label,
        );
      }
      // A signed-in supporter has nothing locked.
      expect(find.byIcon(Icons.lock_outline_rounded), findsNothing);
      // The section underneath is still the one they were on.
      expect(find.byKey(const ValueKey('view.home')), findsOneWidget);

      await tester.tap(find.byKey(MoreSheet.closeKey));
      await tester.pumpAndSettle();
      expect(find.byType(MoreSheet), findsNothing);
    });

    testWidgets('Sakhnin Junior says so under the horse until its first story', (
      tester,
    ) async {
      _phone(tester);
      final news = _JuniorNews();
      await _pumpShell(
        tester,
        overrides: [newsRepositoryProvider.overrideWithValue(news)],
      );
      // Read before the page covers the shell, which then no longer counts as on screen.
      final l10n = _l10n(tester);
      await tester.tap(find.byKey(HomeScreen.moreKey));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(MoreSheet.juniorKey));
      await tester.pumpAndSettle();
      expect(find.byType(MoreSheet), findsNothing);
      expect(find.byType(SakhninJuniorScreen), findsOneWidget);
      expect(news.asked, [juniorCategorySlug]);
      expect(find.byType(HorseWatermark), findsOneWidget);
      expect(find.text(l10n.sakhninJuniorNotOpenYet), findsOneWidget);
    });

    testWidgets('Sakhnin Junior shows the stories the club files under it', (
      tester,
    ) async {
      _phone(tester);
      final news = _JuniorNews([
        for (final (i, title) in ['Academy open day', 'U12 cup final'].indexed)
          ArticleSummary(
            id: 'j$i',
            slug: 'junior-$i',
            title: title,
            locale: 'en',
            isFallbackLocale: false,
            categoryName: 'Sakhnin Junior',
            publishedAt: DateTime.now(),
          ),
      ]);
      await _pumpShell(
        tester,
        overrides: [newsRepositoryProvider.overrideWithValue(news)],
      );
      final l10n = _l10n(tester);
      await tester.tap(find.byKey(HomeScreen.moreKey));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(MoreSheet.juniorKey));
      await tester.pumpAndSettle();
      expect(find.text('Academy open day'), findsOneWidget);
      expect(find.text('U12 cup final'), findsOneWidget);
      expect(find.text(l10n.sakhninJuniorNotOpenYet), findsNothing);
      // Every story here is a Junior story: the page's title says so once, and the
      // cards do not repeat it.
      expect(find.text('Sakhnin Junior'), findsOneWidget);
    });

    testWidgets("About the club opens for anyone, a guest's too", (
      tester,
    ) async {
      _phone(tester);
      var signIns = 0;
      await _pumpShell(tester, user: null, onSignIn: () => signIns++);
      // Read before the page covers the shell, which then no longer counts as on screen.
      final l10n = _l10n(tester);
      await tester.tap(find.byKey(HomeScreen.moreKey));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(MoreSheet.aboutKey));
      await tester.pumpAndSettle();
      expect(signIns, 0);
      expect(find.byType(MoreSheet), findsNothing);
      expect(find.byType(AboutClubScreen), findsOneWidget);
      expect(find.widgetWithText(AppBar, l10n.aboutClubTitle), findsOneWidget);
    });

    testWidgets('a guest sees what needs an account locked, and is offered the '
        'way in', (tester) async {
      _phone(tester);
      var signIns = 0;
      await _pumpShell(tester, user: null, onSignIn: () => signIns++);
      await tester.tap(find.byKey(HomeScreen.moreKey));
      await tester.pumpAndSettle();
      // Tickets, notifications, membership and points belong to a supporter.
      expect(find.byIcon(Icons.lock_outline_rounded), findsNWidgets(4));

      await tester.tap(find.byKey(MoreSheet.ticketsKey));
      await tester.pumpAndSettle();
      expect(signIns, 1);
      expect(find.byType(MoreSheet), findsNothing);
    });
  });

  group('the account', () {
    testWidgets('opens from the avatar, with every row and a way back', (
      tester,
    ) async {
      _phone(tester);
      await _pumpShell(tester);
      final l10n = _l10n(tester);

      await tester.tap(find.byKey(HomeScreen.accountKey));
      await tester.pumpAndSettle();

      expect(find.byType(AccountScreen), findsOneWidget);
      expect(
        find.descendant(
          of: find.byType(AppBar),
          matching: find.text(l10n.accountTab),
        ),
        findsOneWidget,
      );
      expect(find.byType(BackButton), findsOneWidget);
      expect(find.text(_nour.displayName!), findsOneWidget);
      expect(find.text(_nour.email), findsOneWidget);
      // The profile's own buttons, on the first screen, as in the club's first app.
      expect(find.text(l10n.ticketsMyTickets), findsOneWidget);
      expect(find.text(l10n.actionSignOut), findsOneWidget);
      // The rows run on below them, past the bottom of a phone: scrolled to, one by one.
      final page = find
          .descendant(
            of: find.byType(AccountScreen),
            matching: find.byType(Scrollable),
          )
          .first;
      for (final row in [
        l10n.pointsAndLeaderboard,
        l10n.membershipTitle,
        l10n.followedPlayers,
        l10n.notificationSettings,
        l10n.appealsTitle,
        // Tests run as a debug build, where the showcase row is offered.
        l10n.designSystemTitle,
      ]) {
        await tester.scrollUntilVisible(
          find.text(row),
          SakhninTokens.space12,
          scrollable: page,
        );
        expect(find.text(row), findsOneWidget, reason: row);
      }

      // Back to the section the supporter left, rail and all.
      await tester.tap(find.byType(BackButton));
      await tester.pumpAndSettle();
      expect(find.byType(AccountScreen), findsNothing);
      expect(find.byType(StandRail), findsOneWidget);
    });

    testWidgets('closes itself when the session ends', (tester) async {
      _phone(tester);
      final auth = await _pumpShell(tester);
      final l10n = _l10n(tester);

      await tester.tap(find.byKey(HomeScreen.accountKey));
      await tester.pumpAndSettle();
      await tester.tap(find.text(l10n.actionSignOut));
      await tester.pumpAndSettle();

      expect(auth.signOuts, 1);
      expect(
        find.byType(AccountScreen),
        findsNothing,
        reason: 'an account page for nobody must not stay on top of sign-in',
      );
    });

    testWidgets('offers a guest the way in, and gets out of its way', (
      tester,
    ) async {
      _phone(tester);
      var signIns = 0;
      await _pumpShell(tester, user: null, onSignIn: () => signIns++);
      final l10n = _l10n(tester);

      await tester.tap(find.byKey(HomeScreen.accountKey));
      await tester.pumpAndSettle();
      expect(find.byType(AccountScreen), findsOneWidget);
      expect(find.text(l10n.pointsAndLeaderboard), findsNothing);
      expect(find.text(l10n.actionSignOut), findsNothing);

      await tester.tap(find.widgetWithText(FilledButton, l10n.actionSignIn));
      await tester.pumpAndSettle();
      expect(signIns, 1);
      expect(find.byType(AccountScreen), findsNothing);
    });
  });

  group('a language change', () {
    // The countdown, the poll and the fixtures fetch their names in the language the
    // section opened in. Choosing Arabic in settings used to leave them in English until
    // the supporter happened to switch tabs.
    testWidgets(
      'opens the section fresh, so its names load in the new language',
      (tester) async {
        _phone(tester);
        final loads = <String>[];
        final overrides = [
          authControllerProvider.overrideWith((ref) => _Auth(_nour)),
        ];
        Widget app(Locale locale) => ProviderScope(
          key: const ValueKey('one scope throughout'),
          overrides: overrides,
          child: MaterialApp(
            locale: locale,
            supportedLocales: supportedLocales,
            localizationsDelegates: const [
              AppLocalizations.delegate,
              GlobalMaterialLocalizations.delegate,
              GlobalWidgetsLocalizations.delegate,
              GlobalCupertinoLocalizations.delegate,
            ],
            theme: AppTheme.light(locale),
            home: HomeScreen(
              sectionView: (section) => _Fetcher(section, loads),
            ),
          ),
        );

        await tester.pumpWidget(app(const Locale('en')));
        await tester.pumpAndSettle();
        expect(loads, ['home en']);

        await tester.pumpWidget(app(const Locale('ar')));
        await tester.pumpAndSettle();
        expect(loads, ['home en', 'home ar']);

        await tester.pumpWidget(app(const Locale('he')));
        await tester.pumpAndSettle();
        expect(loads, ['home en', 'home ar', 'home he']);
      },
    );
  });
}

/// The Junior page's stories, and which category it asked for.
class _JuniorNews implements NewsRepository {
  _JuniorNews([this.items = const []]);

  final List<ArticleSummary> items;
  final asked = <String>[];

  @override
  Future<ArticlePage> fetchCategory(
    String category, {
    required String locale,
    String? cursor,
    int limit = 20,
  }) async {
    asked.add(category);
    return ArticlePage(items: items);
  }

  @override
  noSuchMethod(Invocation invocation) => throw UnimplementedError();
}
