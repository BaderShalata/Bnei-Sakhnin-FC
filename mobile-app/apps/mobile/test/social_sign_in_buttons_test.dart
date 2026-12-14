import 'dart:async';
import 'dart:math' as math;
import 'dart:ui' as ui;

// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/core/api/api_client.dart';
import 'package:sakhnin_mobile/core/api/api_exception.dart';
import 'package:sakhnin_mobile/core/api/server_events.dart';
import 'package:sakhnin_mobile/core/storage/token_storage.dart';
import 'package:sakhnin_mobile/design_system/app_theme.dart';
import 'package:sakhnin_mobile/design_system/brand.dart';
import 'package:sakhnin_mobile/design_system/floodlight.dart';
import 'package:sakhnin_mobile/features/auth/data/auth_controller.dart';
import 'package:sakhnin_mobile/features/auth/data/firebase_social_identity.dart';
import 'package:sakhnin_mobile/features/auth/data/social_sign_in.dart';
import 'package:sakhnin_mobile/features/auth/presentation/register_screen.dart';
import 'package:sakhnin_mobile/features/auth/presentation/sign_in_lock.dart';
import 'package:sakhnin_mobile/features/auth/presentation/sign_in_screen.dart';
import 'package:sakhnin_mobile/features/auth/presentation/social_brand_marks.dart';
import 'package:sakhnin_mobile/features/auth/presentation/social_sign_in_buttons.dart';
import 'package:sakhnin_mobile/l10n/app_localizations.dart';
import 'package:sakhnin_mobile/main.dart';

/// "Continue with Apple" and "Continue with Google", on screen.
///
/// These buttons answer to two sets of rules that are not this app's: Apple's and
/// Google's. Their titles must be the providers' own words in each language, Apple's must
/// be black on a light screen and white on a dark one, and both marks must sit at the
/// start edge without ever being mirrored. None of that shows up in a happy-path
/// walkthrough in English, which is why it is asserted here in all three languages.
///
/// And a build without Firebase settings — every build, until the club's credentials
/// arrive — must explain itself when a button is tapped, not crash.

/// The exact strings, not "is not empty": an English fallback is not empty either.
const _titles = {
  'ar': (
    apple: 'الاستمرار باستخدام Apple',
    google: 'المتابعة باستخدام حساب Google',
    or: 'أو',
  ),
  'he': (apple: 'המשך עם Apple', google: 'המשך באמצעות חשבון Google', or: 'או'),
  'en': (
    apple: 'Continue with Apple',
    google: 'Continue with Google',
    or: 'or',
  ),
};

class _FakeStorage implements TokenStorage {
  String? access;
  String? refresh;

  @override
  Future<String?> readAccessToken() async => access;

  @override
  Future<String?> readRefreshToken() async => refresh;

  @override
  Future<void> save({
    required String accessToken,
    required String refreshToken,
  }) async {
    access = accessToken;
    refresh = refreshToken;
  }

  @override
  Future<void> clear() async {
    access = null;
    refresh = null;
  }

  @override
  Future<String> deviceIdentifier() async => 'device-under-test';
}

/// The API, answering from a script and never touching a network.
class _FakeApi implements ApiClient {
  _FakeApi([this._socialAnswer, this._hold]);

  /// What `/auth/social` answers; a token pair when null.
  final ApiException? _socialAnswer;

  /// Holds `/auth/login` and `/auth/register` open until completed, to look at the screen
  /// while an email sign-in or a registration is in flight.
  final Completer<void>? _hold;

  @override
  void Function()? onSessionExpired;

  Future<T> _answer<T>(String path) async {
    if (path == '/auth/login' || path == '/auth/register') {
      await _hold?.future;
      return <String, dynamic>{
            'accessToken': 'api-access',
            'refreshToken': 'api-refresh',
            'expiresIn': 900,
          }
          as T;
    }
    if (path == '/auth/social') {
      final refusal = _socialAnswer;
      if (refusal != null) throw refusal;
      return <String, dynamic>{
            'accessToken': 'api-access',
            'refreshToken': 'api-refresh',
            'expiresIn': 900,
          }
          as T;
    }
    if (path == '/auth/me') {
      return <String, dynamic>{
            'id': 'user-1',
            'email': 'fan@example.com',
            'displayName': null,
            'permissions': <dynamic>[],
          }
          as T;
    }
    return <String, dynamic>{} as T;
  }

  @override
  Future<T> get<T>(
    String path, {
    bool authenticated = true,
    Map<String, String>? headers,
  }) => _answer<T>(path);

  @override
  Future<T> post<T>(
    String path, {
    Object? body,
    bool authenticated = true,
    Map<String, String>? headers,
  }) => _answer<T>(path);

  @override
  Future<T> patch<T>(
    String path, {
    Object? body,
    bool authenticated = true,
    Map<String, String>? headers,
  }) => _answer<T>(path);

  @override
  Future<T> put<T>(
    String path, {
    Object? body,
    bool authenticated = true,
    Map<String, String>? headers,
  }) => _answer<T>(path);

  @override
  Future<T> delete<T>(
    String path, {
    bool authenticated = true,
    Map<String, String>? headers,
  }) => _answer<T>(path);

  /// No live connection in these tests.
  @override
  Stream<ServerEvent> events(
    String path, {
    Duration idleTimeout = ApiClient.eventStreamIdleTimeout,
  }) => const Stream.empty();
}

/// Stands in for Firebase. Optionally held open, to look at the busy state.
class _FakeIdentity implements SocialIdentity {
  _FakeIdentity({this.failure, this.gate});

  final SocialSignInFailure? failure;
  final Completer<void>? gate;

  @override
  Future<String> signIn(SocialProvider provider) async {
    await gate?.future;
    final failure = this.failure;
    if (failure != null) throw SocialSignInException(provider, failure);
    return 'firebase-id-token';
  }

  @override
  Future<void> endFirebaseSession() async {}

  @override
  Future<void> signOut() async {}
}

List<Override> _overrides(SocialIdentity identity, {ApiClient? api}) => [
  tokenStorageProvider.overrideWithValue(_FakeStorage()),
  apiClientProvider.overrideWithValue(api ?? _FakeApi()),
  socialIdentityProvider.overrideWithValue(identity),
];

Widget _app(
  Widget home, {
  required Locale locale,
  required List<Override> overrides,
  ThemeMode themeMode = ThemeMode.light,
  bool reduceMotion = false,
  double textScale = 1,
  // iOS by default, the one platform that shows both buttons.
  TargetPlatform platform = TargetPlatform.iOS,
}) => ProviderScope(
  overrides: overrides,
  child: MaterialApp(
    locale: locale,
    theme: AppTheme.light(locale).copyWith(platform: platform),
    darkTheme: AppTheme.dark(locale).copyWith(platform: platform),
    themeMode: themeMode,
    supportedLocales: supportedLocales,
    localizationsDelegates: AppLocalizations.localizationsDelegates,
    builder: (context, child) => MediaQuery(
      data: MediaQuery.of(context).copyWith(
        disableAnimations: reduceMotion,
        textScaler: TextScaler.linear(textScale),
      ),
      child: child!,
    ),
    home: RepaintBoundary(key: _screen, child: home),
  ),
);

/// A phone-sized screen, 360 by 640 points, for the duration of one test.
void _phone(WidgetTester tester) {
  tester.view.physicalSize = const Size(1080, 1920);
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.reset);
}

/// The text style a [Text] showing [text] is actually laid out with.
TextStyle _laidOutStyle(WidgetTester tester, String text) =>
    tester.renderObject<RenderParagraph>(find.text(text)).text.style!;

/// The colour [text] is painted in.
Color _inkOf(WidgetTester tester, String text) =>
    _laidOutStyle(tester, text).color!;

double _contrast(Color a, Color b) {
  final la = a.computeLuminance();
  final lb = b.computeLuminance();
  return (math.max(la, lb) + 0.05) / (math.min(la, lb) + 0.05);
}

/// Whether the Material button of type [T] labelled [label] would take a tap.
bool _enabled<T extends ButtonStyleButton>(WidgetTester tester, String label) =>
    tester.widget<T>(find.widgetWithText(T, label)).onPressed != null;

/// What the screen actually shows, for reading pixels back.
final _screen = GlobalKey();

Widget _buttons() => const Scaffold(
  body: Padding(
    padding: EdgeInsetsDirectional.all(24),
    child: SocialSignInButtons(),
  ),
);

/// The provider button carrying [title]: the ink that takes the tap.
Finder _button(String title) =>
    find.ancestor(of: find.text(title), matching: find.byType(InkWell)).first;

/// Whether the button carrying [title] would take a tap right now.
bool _tappable(WidgetTester tester, String title) =>
    tester.widget<InkWell>(_button(title)).onTap != null;

/// The colour actually painted at [point], read back from the screen.
///
/// Reading the widget's own colour is not enough, and was once wrong: a themed button's
/// background builder painted the club's red over the black these buttons asked for, and a
/// check of the configured colour passed while the screen showed red.
Future<Color> _paintedAt(WidgetTester tester, Offset point) async {
  final boundary =
      _screen.currentContext!.findRenderObject()! as RenderRepaintBoundary;
  final local = boundary.globalToLocal(point);
  final shot = (await tester.runAsync(() async {
    final image = await boundary.toImage();
    final bytes = await image.toByteData(
      format: ui.ImageByteFormat.rawStraightRgba,
    );
    final width = image.width;
    image.dispose();
    return (bytes: bytes!, width: width);
  }))!;
  final i = (local.dy.floor() * shot.width + local.dx.floor()) * 4;
  return Color.fromARGB(
    shot.bytes.getUint8(i + 3),
    shot.bytes.getUint8(i),
    shot.bytes.getUint8(i + 1),
    shot.bytes.getUint8(i + 2),
  );
}

void main() {
  setUp(() => FlutterSecureStorage.setMockInitialValues({}));

  group('titles', () {
    for (final MapEntry(key: code, value: titles) in _titles.entries) {
      testWidgets('in ${code == 'ar'
              ? 'Arabic'
              : code == 'he'
              ? 'Hebrew'
              : 'English'}, '
          'and the button is labelled with the whole title', (tester) async {
        final semantics = tester.ensureSemantics();
        await tester.pumpWidget(
          _app(
            _buttons(),
            locale: Locale(code),
            overrides: _overrides(_FakeIdentity()),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text(titles.apple), findsOneWidget);
        expect(find.text(titles.google), findsOneWidget);
        expect(find.text(titles.or), findsOneWidget);
        // The marks are excluded from semantics, so the label is the title and nothing
        // else — no "image" announced in front of it.
        expect(find.bySemanticsLabel(titles.apple), findsOneWidget);
        expect(find.bySemanticsLabel(titles.google), findsOneWidget);
        // Apple asks for at least 44 points; the app's rule is 48.
        expect(
          tester.getSize(_button(titles.apple)).height,
          greaterThanOrEqualTo(48),
        );
        expect(
          tester.getSize(_button(titles.google)).height,
          greaterThanOrEqualTo(48),
        );
        semantics.dispose();
      });
    }
  });

  group('marks', () {
    for (final code in ['ar', 'he']) {
      testWidgets('sit at the start edge in right-to-left $code', (
        tester,
      ) async {
        await tester.pumpWidget(
          _app(
            _buttons(),
            locale: Locale(code),
            overrides: _overrides(_FakeIdentity()),
          ),
        );
        await tester.pumpAndSettle();

        final titles = _titles[code]!;
        for (final (mark, title) in [
          (find.byType(AppleLogo), titles.apple),
          (find.byType(GoogleLogo), titles.google),
        ]) {
          final button = tester.getRect(_button(title));
          final logo = tester.getRect(mark);
          // Right is the start edge here: the mark is in the right-hand slot, and the
          // title is to its left.
          expect(logo.right, lessThanOrEqualTo(button.right));
          expect(
            logo.left,
            greaterThan(
              button.right -
                  SocialButtonGeometry.markSlot(TargetPlatform.iOS) -
                  0.01,
            ),
          );
          expect(
            logo.center.dx,
            greaterThan(tester.getCenter(find.text(title)).dx),
          );
        }
      });
    }

    testWidgets('sit at the start edge in left-to-right English', (
      tester,
    ) async {
      await tester.pumpWidget(
        _app(
          _buttons(),
          locale: const Locale('en'),
          overrides: _overrides(_FakeIdentity()),
        ),
      );
      await tester.pumpAndSettle();

      final apple = tester.getRect(_button('Continue with Apple'));
      expect(
        tester.getRect(find.byType(AppleLogo)).left,
        greaterThanOrEqualTo(apple.left),
      );
      expect(
        tester.getRect(find.byType(AppleLogo)).right,
        lessThan(
          apple.left + SocialButtonGeometry.markSlot(TargetPlatform.iOS) + 0.01,
        ),
      );
      final google = tester.getRect(_button('Continue with Google'));
      expect(
        tester.getRect(find.byType(GoogleLogo)).left,
        closeTo(
          google.left + SocialButtonGeometry.googleInset(TargetPlatform.iOS),
          0.01,
        ),
      );
    });

    testWidgets('are never mirrored, and line up with each other', (
      tester,
    ) async {
      await tester.pumpWidget(
        _app(
          _buttons(),
          locale: const Locale('ar'),
          overrides: _overrides(_FakeIdentity()),
        ),
      );
      await tester.pumpAndSettle();

      for (final mark in [find.byType(AppleLogo), find.byType(GoogleLogo)]) {
        // A mirrored mark would carry a negative horizontal scale from somewhere above it.
        // An Apple logo with its bite on the wrong side is not the Apple logo.
        final transform = tester
            .renderObject<RenderBox>(mark)
            .getTransformTo(null);
        expect(transform.entry(0, 0), greaterThan(0));
      }
      // The Apple glyph is centred on the same vertical line as the "G", so the two marks
      // stack in a column. The glyph's centre is fixed within Apple's artwork, which is
      // never mirrored, so it is measured from the artwork's left edge in any direction.
      final appleGlyphCentre =
          tester.getRect(find.byType(AppleLogo)).left +
          AppleLogo.glyphCentreFor(48);
      expect(
        appleGlyphCentre,
        closeTo(tester.getCenter(find.byType(GoogleLogo)).dx, 0.5),
      );
    });
  });

  group('brand colours, as painted', () {
    /// A point on the button's fill: the empty slot at the end edge, halfway down.
    Future<Color> fillOf(WidgetTester tester, String title) {
      final button = tester.getRect(_button(title));
      return _paintedAt(tester, Offset(button.right - 8, button.center.dy));
    }

    /// A point inside the Apple glyph's body, in the artwork's own coordinates.
    Future<Color> appleGlyphOf(WidgetTester tester) {
      final logo = tester.getRect(find.byType(AppleLogo));
      const scale = 48 / 44;
      return _paintedAt(tester, logo.topLeft + const Offset(15.5, 22) * scale);
    }

    testWidgets('Apple is black with a white logo on a light screen', (
      tester,
    ) async {
      await tester.pumpWidget(
        _app(
          _buttons(),
          locale: const Locale('en'),
          overrides: _overrides(_FakeIdentity()),
        ),
      );
      await tester.pumpAndSettle();

      expect(
        await fillOf(tester, 'Continue with Apple'),
        const Color(0xFF000000),
      );
      expect(await appleGlyphOf(tester), const Color(0xFFFFFFFF));
      // Google's light theme: a white, neutral fill.
      expect(
        await fillOf(tester, 'Continue with Google'),
        const Color(0xFFFFFFFF),
      );
    });

    testWidgets('and white with a black logo on a dark one', (tester) async {
      await tester.pumpWidget(
        _app(
          _buttons(),
          locale: const Locale('en'),
          overrides: _overrides(_FakeIdentity()),
          themeMode: ThemeMode.dark,
        ),
      );
      await tester.pumpAndSettle();

      expect(
        await fillOf(tester, 'Continue with Apple'),
        const Color(0xFFFFFFFF),
      );
      expect(await appleGlyphOf(tester), const Color(0xFF000000));
      // Google's dark theme: its own near-black neutral, not the app's surface.
      expect(
        await fillOf(tester, 'Continue with Google'),
        const Color(0xFF131314),
      );
    });
  });

  group('tapping', () {
    testWidgets('a build without Firebase settings explains, and does not throw', (
      tester,
    ) async {
      // The real Firebase identity, with the settings every build has until the club's
      // credentials arrive: none.
      await tester.pumpWidget(
        _app(
          _buttons(),
          locale: const Locale('en'),
          overrides: _overrides(
            const FirebaseSocialIdentity(SocialSignInConfig()),
          ),
        ),
      );
      await tester.pumpAndSettle();

      await tester.tap(_button('Continue with Google'));
      await tester.pumpAndSettle();

      expect(tester.takeException(), isNull);
      expect(
        find.text(
          'Signing in with Google isn’t available in this version of the app yet. '
          'You can use your email address instead.',
        ),
        findsOneWidget,
      );
      // And the buttons are usable again afterwards.
      expect(_tappable(tester, 'Continue with Apple'), isTrue);
      expect(_tappable(tester, 'Continue with Google'), isTrue);
    });

    testWidgets('and says it in Arabic in an Arabic build', (tester) async {
      await tester.pumpWidget(
        _app(
          _buttons(),
          locale: const Locale('ar'),
          overrides: _overrides(
            const FirebaseSocialIdentity(SocialSignInConfig()),
          ),
        ),
      );
      await tester.pumpAndSettle();

      await tester.tap(_button(_titles['ar']!.apple));
      await tester.pumpAndSettle();

      expect(tester.takeException(), isNull);
      expect(
        find.text(
          'تسجيل الدخول باستخدام Apple غير متاح في هذا الإصدار من التطبيق بعد. '
          'يمكنك استخدام بريدك الإلكتروني بدلًا من ذلك.',
        ),
        findsOneWidget,
      );
    });

    testWidgets('an API without Firebase says so, in Hebrew', (tester) async {
      await tester.pumpWidget(
        _app(
          _buttons(),
          locale: const Locale('he'),
          overrides: _overrides(
            _FakeIdentity(),
            api: _FakeApi(
              const ApiException(
                ApiErrorCode.unavailable,
                'Social sign-in is not configured',
                wireCode: 'SOCIAL_SIGN_IN_UNAVAILABLE',
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      await tester.tap(_button(_titles['he']!.google));
      await tester.pumpAndSettle();

      expect(
        find.text(
          'התחברות באמצעות Google עדיין לא זמינה. אפשר להתחבר עם כתובת הדוא״ל במקום.',
        ),
        findsOneWidget,
      );
      // The API's English message is for developers; it never reaches the screen.
      expect(find.textContaining('not configured'), findsNothing);
    });

    testWidgets('closing the provider sheet shows nothing at all', (
      tester,
    ) async {
      await tester.pumpWidget(
        _app(
          _buttons(),
          locale: const Locale('en'),
          overrides: _overrides(
            _FakeIdentity(failure: SocialSignInFailure.cancelled),
          ),
        ),
      );
      await tester.pumpAndSettle();

      await tester.tap(_button('Continue with Apple'));
      await tester.pumpAndSettle();

      expect(find.byIcon(Icons.error_outline), findsNothing);
      expect(_tappable(tester, 'Continue with Apple'), isTrue);
    });

    testWidgets('both buttons wait while one sign-in is in flight', (
      tester,
    ) async {
      final gate = Completer<void>();
      await tester.pumpWidget(
        _app(
          _buttons(),
          locale: const Locale('en'),
          overrides: _overrides(_FakeIdentity(gate: gate)),
        ),
      );
      await tester.pumpAndSettle();

      await tester.tap(_button('Continue with Google'));
      await tester.pump();

      expect(_tappable(tester, 'Continue with Apple'), isFalse);
      expect(_tappable(tester, 'Continue with Google'), isFalse);
      expect(
        find.descendant(
          of: _button('Continue with Google'),
          matching: find.byType(CircularProgressIndicator),
        ),
        findsOneWidget,
      );
      expect(find.byType(CircularProgressIndicator), findsOneWidget);

      gate.complete();
      await tester.pumpAndSettle();
      expect(find.byType(CircularProgressIndicator), findsNothing);
    });
  });

  group('on the screens', () {
    testWidgets('Android offers Google alone, with no Apple button', (
      tester,
    ) async {
      await tester.pumpWidget(
        _app(
          SignInScreen(onContinueAsGuest: () {}),
          locale: const Locale('en'),
          overrides: _overrides(_FakeIdentity()),
          platform: TargetPlatform.android,
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Continue with Apple'), findsNothing);
      expect(find.byType(AppleLogo), findsNothing);
      expect(find.text('Continue with Google'), findsOneWidget);
      expect(_tappable(tester, 'Continue with Google'), isTrue);
    });

    test('Apple is offered only on Apple devices', () {
      expect(offersApple(TargetPlatform.iOS), isTrue);
      expect(offersApple(TargetPlatform.macOS), isTrue);
      expect(offersApple(TargetPlatform.android), isFalse);
    });

    testWidgets('the sign-in screen offers both on iOS', (tester) async {
      await tester.pumpWidget(
        _app(
          SignInScreen(onContinueAsGuest: () {}),
          locale: const Locale('en'),
          overrides: _overrides(_FakeIdentity()),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.byType(SocialSignInButtons), findsOneWidget);
      expect(find.text('Continue with Apple'), findsOneWidget);
      expect(find.text('Continue with Google'), findsOneWidget);
    });

    testWidgets('signing in from the register screen leaves it', (
      tester,
    ) async {
      // The register screen is pushed above the root. Once signed in, the root has already
      // become home underneath it, so the screen has to get out of the way by itself.
      await tester.pumpWidget(
        _app(
          Builder(
            builder: (context) => Scaffold(
              body: Center(
                child: TextButton(
                  onPressed: () => Navigator.of(context).push(
                    MaterialPageRoute<void>(
                      builder: (_) => const RegisterScreen(),
                    ),
                  ),
                  child: const Text('open register'),
                ),
              ),
            ),
          ),
          locale: const Locale('en'),
          overrides: _overrides(_FakeIdentity()),
        ),
      );
      await tester.tap(find.text('open register'));
      await tester.pumpAndSettle();
      expect(find.byType(RegisterScreen), findsOneWidget);

      await tester.ensureVisible(_button('Continue with Apple'));
      await tester.pumpAndSettle();
      await tester.tap(_button('Continue with Apple'));
      await tester.pumpAndSettle();

      expect(find.byType(RegisterScreen), findsNothing);
      expect(find.text('open register'), findsOneWidget);
    });
  });

  group('sizing, to the providers\' own measurements', () {
    testWidgets('Apple\'s title matches Google\'s, at the full-height logo', (
      tester,
    ) async {
      await tester.pumpWidget(
        _app(
          _buttons(),
          locale: const Locale('en'),
          overrides: _overrides(_FakeIdentity()),
        ),
      );
      await tester.pumpAndSettle();

      final button = tester.getRect(_button('Continue with Apple'));
      expect(button.height, 48);
      // One size for both titles, so the stacked buttons read as a pair.
      final apple = _laidOutStyle(tester, 'Continue with Apple');
      final google = _laidOutStyle(tester, 'Continue with Google');
      expect(apple.fontSize, closeTo(16.8, 0.01));
      expect(apple.fontSize, google.fontSize);
      expect(apple.height, google.height);
      // The logo artwork is the button's full height, never cropped or padded.
      expect(tester.getSize(find.byType(AppleLogo)).height, 48);

      // Apple's own layout keeps at least 70 percent of the glyph's width between the
      // glyph and the title, and 8 percent of the button's width after the title.
      const scale = 48 / 44;
      final logo = tester.getRect(find.byType(AppleLogo));
      final glyphLeft = logo.left + 7.75 * scale;
      final glyphRight = logo.left + 23.2109 * scale;
      final title = tester.getRect(find.text('Continue with Apple'));
      expect(
        title.left - glyphRight,
        greaterThanOrEqualTo(0.7 * (glyphRight - glyphLeft)),
      );
      expect(
        button.right - title.right,
        greaterThanOrEqualTo(0.08 * button.width),
      );
    });

    testWidgets('Google\'s G, padding and title scale with the height', (
      tester,
    ) async {
      await tester.pumpWidget(
        _app(
          _buttons(),
          locale: const Locale('en'),
          overrides: _overrides(_FakeIdentity()),
          platform: TargetPlatform.android,
        ),
      );
      await tester.pumpAndSettle();

      // Specified at 40 high: a 20 "G", 12 before it and 10 after it on Android, and a
      // 14 on 20 title. At 48, everything is 1.2 times that.
      final button = tester.getRect(_button('Continue with Google'));
      final g = tester.getRect(find.byType(GoogleLogo));
      expect(g.width, closeTo(24, 0.01));
      expect(g.height, closeTo(24, 0.01));
      expect(g.left - button.left, closeTo(14.4, 0.01));
      expect(g.center.dy, closeTo(button.center.dy, 0.01));
      final title = tester.getRect(find.text('Continue with Google'));
      expect(title.left - g.right, greaterThanOrEqualTo(12 - 0.01));
      final style = _laidOutStyle(tester, 'Continue with Google');
      expect(style.fontSize, closeTo(16.8, 0.01));
      expect(style.fontWeight, FontWeight.w500);
      // The app's own bundled face: no font is fetched or added for Google.
      expect(
        style.fontFamily,
        Theme.of(
          tester.element(find.text('Continue with Google')),
        ).textTheme.labelLarge?.fontFamily,
      );
    });

    test('iOS keeps Google\'s wider iOS padding', () {
      expect(
        SocialButtonGeometry.googleInset(TargetPlatform.iOS),
        closeTo(19.2, 0.01),
      );
      expect(
        SocialButtonGeometry.googleGap(TargetPlatform.iOS),
        closeTo(14.4, 0.01),
      );
      // The Apple glyph still centres on the "G"'s line, with room before it.
      for (final platform in [TargetPlatform.android, TargetPlatform.iOS]) {
        expect(SocialButtonGeometry.appleLogoStart(platform), greaterThan(0));
        expect(
          SocialButtonGeometry.appleLogoStart(platform) +
              AppleLogo.glyphCentreFor(48),
          closeTo(SocialButtonGeometry.googleMarkCentre(platform), 0.001),
        );
      }
    });

    testWidgets('on the club\'s red, Apple is white and Google neutral', (
      tester,
    ) async {
      await tester.pumpWidget(
        _app(
          const Scaffold(
            body: LitField(
              padding: EdgeInsetsDirectional.all(24),
              child: SocialSignInButtons(),
            ),
          ),
          locale: const Locale('en'),
          overrides: _overrides(_FakeIdentity()),
        ),
      );
      await tester.pumpAndSettle();

      Future<Color> fillOf(String title) {
        final button = tester.getRect(_button(title));
        return _paintedAt(tester, Offset(button.right - 8, button.center.dy));
      }

      expect(await fillOf('Continue with Apple'), const Color(0xFFFFFFFF));
      expect(
        await fillOf('Continue with Google'),
        GoogleButtonTheme.neutral.fill,
      );
      expect(GoogleButtonTheme.neutral.stroke, isNull);
      expect(_inkOf(tester, 'Continue with Google'), const Color(0xFF1F1F1F));
    });
  });

  group('a passing outage and a missing setup say different things', () {
    Future<AppLocalizations> tapGoogleWith(
      WidgetTester tester,
      ApiException answer,
      Locale locale,
    ) async {
      await tester.pumpWidget(
        _app(
          _buttons(),
          locale: locale,
          overrides: _overrides(_FakeIdentity(), api: _FakeApi(answer)),
        ),
      );
      await tester.pumpAndSettle();
      final l10n = AppLocalizations.of(
        tester.element(find.byType(SocialSignInButtons)),
      )!;
      await tester.tap(_button(l10n.socialContinueWithGoogle));
      await tester.pumpAndSettle();
      return l10n;
    }

    const outage = ApiException(
      ApiErrorCode.unavailable,
      'Could not reach the key server',
      wireCode: 'SERVICE_UNAVAILABLE',
    );
    const switchedOff = ApiException(
      ApiErrorCode.unavailable,
      'Social sign-in is not configured',
      wireCode: 'SOCIAL_SIGN_IN_UNAVAILABLE',
    );

    for (final code in ['ar', 'he', 'en']) {
      testWidgets('an outage asks to try again in a moment ($code)', (
        tester,
      ) async {
        final l10n = await tapGoogleWith(tester, outage, Locale(code));

        expect(
          find.text(l10n.socialSignInTryAgainShortly('Google')),
          findsOneWidget,
        );
        expect(find.text(l10n.socialSignInUnavailable('Google')), findsNothing);
        // And trying again is simply tapping again.
        expect(_tappable(tester, l10n.socialContinueWithGoogle), isTrue);
      });

      testWidgets(
        'a server without Firebase keeps "not available yet" ($code)',
        (tester) async {
          final l10n = await tapGoogleWith(tester, switchedOff, Locale(code));

          expect(
            find.text(l10n.socialSignInUnavailable('Google')),
            findsOneWidget,
          );
          expect(
            find.text(l10n.socialSignInTryAgainShortly('Google')),
            findsNothing,
          );
        },
      );
    }

    testWidgets('the English outage message, word for word', (tester) async {
      await tapGoogleWith(tester, outage, const Locale('en'));
      expect(
        find.text(
          'We couldn’t finish signing you in with Google just now. '
          'Please try again in a moment.',
        ),
        findsOneWidget,
      );
    });
  });

  group('one sign-in at a time, every way in', () {
    test('the lock refuses a second attempt while one holds it', () async {
      final lock = SignInInFlight();
      final gate = Completer<void>();
      var ran = 0;

      final first = lock.run(SignInAttempt.google, () async {
        ran++;
        await gate.future;
      });
      expect(lock.state, SignInAttempt.google);
      expect(
        await lock.run(SignInAttempt.password, () async => ran++),
        isFalse,
      );
      expect(ran, 1);

      gate.complete();
      expect(await first, isTrue);
      expect(lock.busy, isFalse);
      lock.dispose();
    });

    test('and frees the slot when the attempt fails', () async {
      final lock = SignInInFlight();
      await expectLater(
        lock.run(SignInAttempt.apple, () async => throw StateError('no')),
        throwsStateError,
      );
      expect(lock.busy, isFalse);
      lock.dispose();
    });

    testWidgets('a social sign-in holds the email form, register and guest', (
      tester,
    ) async {
      _phone(tester);
      final gate = Completer<void>();
      var guests = 0;
      await tester.pumpWidget(
        _app(
          SignInScreen(onContinueAsGuest: () => guests++),
          locale: const Locale('en'),
          overrides: _overrides(_FakeIdentity(gate: gate)),
        ),
      );
      await tester.pumpAndSettle();

      await tester.ensureVisible(_button('Continue with Google'));
      await tester.pumpAndSettle();
      await tester.tap(_button('Continue with Google'));
      await tester.pump();

      expect(_enabled<FilledButton>(tester, 'Sign in'), isFalse);
      expect(_enabled<OutlinedButton>(tester, 'Create account'), isFalse);
      expect(_enabled<TextButton>(tester, 'Continue as guest'), isFalse);
      expect(_enabled<TextButton>(tester, 'Forgotten your password?'), isFalse);
      expect(_tappable(tester, 'Continue with Apple'), isFalse);

      // The keyboard's "done" key cannot start a second sign-in either.
      await tester.enterText(find.byType(TextFormField).at(0), 'a@b.c');
      await tester.enterText(find.byType(TextFormField).at(1), 'secret');
      await tester.testTextInput.receiveAction(TextInputAction.done);
      await tester.pump();
      expect(find.byType(TifoLoader), findsNothing);

      await tester.ensureVisible(find.text('Continue as guest'));
      await tester.tap(find.text('Continue as guest'), warnIfMissed: false);
      expect(guests, 0);

      gate.complete();
      await tester.pumpAndSettle();
      expect(_enabled<FilledButton>(tester, 'Sign in'), isTrue);
      expect(_enabled<TextButton>(tester, 'Continue as guest'), isTrue);
    });

    testWidgets('an email sign-in holds both providers, register and guest', (
      tester,
    ) async {
      _phone(tester);
      final hold = Completer<void>();
      await tester.pumpWidget(
        _app(
          SignInScreen(onContinueAsGuest: () {}),
          locale: const Locale('en'),
          overrides: _overrides(_FakeIdentity(), api: _FakeApi(null, hold)),
        ),
      );
      await tester.pumpAndSettle();

      await tester.enterText(
        find.byType(TextFormField).at(0),
        'fan@example.com',
      );
      await tester.enterText(
        find.byType(TextFormField).at(1),
        'a long passphrase',
      );
      await tester.ensureVisible(find.byType(FilledButton));
      await tester.tap(find.byType(FilledButton));
      await tester.pump();

      // The button in flight keeps its colour, with the tifo block for its label.
      expect(
        find.descendant(
          of: find.byType(FilledButton),
          matching: find.byType(TifoLoader),
        ),
        findsOneWidget,
      );
      expect(_tappable(tester, 'Continue with Apple'), isFalse);
      expect(_tappable(tester, 'Continue with Google'), isFalse);
      expect(_enabled<OutlinedButton>(tester, 'Create account'), isFalse);
      expect(_enabled<TextButton>(tester, 'Continue as guest'), isFalse);

      hold.complete();
      await tester.pumpAndSettle();
      expect(find.byType(TifoLoader), findsNothing);
      expect(_tappable(tester, 'Continue with Apple'), isTrue);
      expect(_tappable(tester, 'Continue with Google'), isTrue);
    });

    testWidgets('on the register screen, registering holds the providers', (
      tester,
    ) async {
      _phone(tester);
      final hold = Completer<void>();
      await tester.pumpWidget(
        _app(
          const RegisterScreen(),
          locale: const Locale('en'),
          overrides: _overrides(_FakeIdentity(), api: _FakeApi(null, hold)),
        ),
      );
      await tester.pumpAndSettle();

      final fields = find.byType(TextFormField);
      await tester.enterText(fields.at(0), 'Fan');
      await tester.enterText(fields.at(1), 'fan@example.com');
      await tester.enterText(fields.at(2), 'a long passphrase');
      await tester.ensureVisible(find.byType(FilledButton));
      await tester.tap(find.byType(FilledButton));
      await tester.pump();

      expect(_tappable(tester, 'Continue with Apple'), isFalse);
      expect(_tappable(tester, 'Continue with Google'), isFalse);

      hold.complete();
      await tester.pumpAndSettle();
      // "Check your email" has replaced the form.
      expect(find.byType(SocialSignInButtons), findsNothing);
    });

    testWidgets('and a provider in flight holds the register form', (
      tester,
    ) async {
      _phone(tester);
      final gate = Completer<void>();
      await tester.pumpWidget(
        _app(
          const RegisterScreen(),
          locale: const Locale('en'),
          overrides: _overrides(_FakeIdentity(gate: gate)),
        ),
      );
      await tester.pumpAndSettle();

      await tester.ensureVisible(_button('Continue with Apple'));
      await tester.pumpAndSettle();
      await tester.tap(_button('Continue with Apple'));
      await tester.pump();
      expect(
        tester.widget<FilledButton>(find.byType(FilledButton)).onPressed,
        isNull,
      );

      gate.complete();
      await tester.pumpAndSettle();
      expect(
        tester.widget<FilledButton>(find.byType(FilledButton)).onPressed,
        isNotNull,
      );
    });
  });

  group('the screens, in every language and both lights', () {
    for (final code in ['ar', 'he', 'en']) {
      for (final mode in [ThemeMode.light, ThemeMode.dark]) {
        testWidgets('sign-in, $code, ${mode.name}', (tester) async {
          _phone(tester);
          await tester.pumpWidget(
            _app(
              SignInScreen(onContinueAsGuest: () {}),
              locale: Locale(code),
              themeMode: mode,
              overrides: _overrides(_FakeIdentity()),
            ),
          );
          await tester.pumpAndSettle();
          expect(tester.takeException(), isNull);

          final context = tester.element(find.byType(SignInScreen));
          final l10n = AppLocalizations.of(context)!;
          final colours = SakhninColours.of(context);
          expect(
            Directionality.of(context),
            code == 'en' ? TextDirection.ltr : TextDirection.rtl,
          );

          // The crest, on the lit field, in the first viewport.
          expect(find.byType(Crest), findsOneWidget);
          expect(
            find.ancestor(
              of: find.byType(Crest),
              matching: find.byType(LitField),
            ),
            findsOneWidget,
          );
          expect(tester.getRect(find.byType(Crest)).bottom, lessThan(640));

          // Browsing as a guest: in the first viewport, at the end edge, legible.
          final guestButton = find.widgetWithText(
            TextButton,
            l10n.actionContinueAsGuest,
          );
          final guest = tester.getRect(guestButton);
          expect(guest.bottom, lessThan(640));
          expect(
            code == 'en' ? guest.right : 360 - guest.left,
            greaterThan(300),
          );
          expect(
            _contrast(
              _inkOf(tester, l10n.actionContinueAsGuest),
              colours.fieldTop,
            ),
            greaterThanOrEqualTo(4.5),
          );
          expect(
            _contrast(_inkOf(tester, l10n.signInSubtitle), colours.fieldTop),
            greaterThanOrEqualTo(4.5),
          );

          // The order a supporter reaches for: the email form and its button, the
          // providers, then creating an account.
          final register = find.widgetWithText(
            OutlinedButton,
            l10n.actionCreateAccount,
          );
          final signIn = tester.getRect(find.byType(FilledButton)).top;
          final apple = tester
              .getRect(_button(l10n.socialContinueWithApple))
              .top;
          final google = tester
              .getRect(_button(l10n.socialContinueWithGoogle))
              .top;
          expect(signIn, lessThan(apple));
          expect(apple, lessThan(google));
          expect(google, lessThan(tester.getRect(register).top));
          // Exactly one primary action, and two fields: what the device sweeps drive.
          expect(find.byType(FilledButton), findsOneWidget);
          expect(find.byType(TextFormField), findsNWidgets(2));

          // Every control a touch target high.
          for (final finder in [
            guestButton,
            find.widgetWithText(TextButton, l10n.forgotPasswordLink),
            find.byType(FilledButton),
            register,
            _button(l10n.socialContinueWithApple),
            _button(l10n.socialContinueWithGoogle),
          ]) {
            expect(tester.getSize(finder).height, greaterThanOrEqualTo(48));
          }
        });

        testWidgets('register, $code, ${mode.name}', (tester) async {
          _phone(tester);
          await tester.pumpWidget(
            _app(
              const RegisterScreen(),
              locale: Locale(code),
              themeMode: mode,
              overrides: _overrides(_FakeIdentity()),
            ),
          );
          await tester.pumpAndSettle();
          expect(tester.takeException(), isNull);

          final context = tester.element(find.byType(RegisterScreen));
          final l10n = AppLocalizations.of(context)!;
          expect(
            Directionality.of(context),
            code == 'en' ? TextDirection.ltr : TextDirection.rtl,
          );
          expect(
            find.descendant(
              of: find.byType(AppBar),
              matching: find.byType(LitField),
            ),
            findsOneWidget,
          );
          expect(find.text(l10n.socialContinueWithApple), findsOneWidget);
          expect(find.byType(FilledButton), findsOneWidget);
        });
      }
    }

    testWidgets('large text fits without overflow, in Arabic', (tester) async {
      _phone(tester);
      await tester.pumpWidget(
        _app(
          SignInScreen(onContinueAsGuest: () {}),
          locale: const Locale('ar'),
          textScale: 2,
          overrides: _overrides(_FakeIdentity()),
        ),
      );
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      final l10n = AppLocalizations.of(
        tester.element(find.byType(SignInScreen)),
      )!;
      // Still reachable from the first viewport.
      expect(
        tester
            .getRect(
              find.widgetWithText(TextButton, l10n.actionContinueAsGuest),
            )
            .bottom,
        lessThan(640),
      );
    });

    testWidgets('under Reduce Motion, nothing on the screen moves', (
      tester,
    ) async {
      _phone(tester);
      await tester.pumpWidget(
        _app(
          SignInScreen(onContinueAsGuest: () {}),
          locale: const Locale('ar'),
          reduceMotion: true,
          overrides: _overrides(_FakeIdentity()),
        ),
      );
      await tester.pump();
      await tester.pump();
      expect(tester.binding.hasScheduledFrame, isFalse);
      for (final fade in tester.widgetList<FadeTransition>(
        find.descendant(
          of: find.byType(SignInScreen),
          matching: find.byType(FadeTransition),
        ),
      )) {
        expect(fade.opacity.value, 1);
      }
    });
  });
}
