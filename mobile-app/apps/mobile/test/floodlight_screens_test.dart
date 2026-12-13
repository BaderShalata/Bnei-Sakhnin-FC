import 'dart:async';

// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/core/api/api_client.dart';
import 'package:sakhnin_mobile/core/api/api_exception.dart';
import 'package:sakhnin_mobile/core/storage/token_storage.dart';
import 'package:sakhnin_mobile/design_system/app_theme.dart';
import 'package:sakhnin_mobile/design_system/floodlight.dart';
import 'package:sakhnin_mobile/design_system/section_heading.dart';
import 'package:sakhnin_mobile/features/settings/data/notification_preferences.dart';
import 'package:sakhnin_mobile/features/settings/data/settings_repository.dart';
import 'package:sakhnin_mobile/features/settings/presentation/notification_settings_screen.dart';
import 'package:sakhnin_mobile/features/squad/data/player.dart';
import 'package:sakhnin_mobile/features/squad/data/squad_repository.dart';
import 'package:sakhnin_mobile/features/squad/presentation/player_visuals.dart';
import 'package:sakhnin_mobile/features/squad/presentation/squad_screen.dart';
import 'package:sakhnin_mobile/l10n/app_localizations.dart';
import 'package:sakhnin_mobile/main.dart' show supportedLocales;

/// The feature screens brought into Floodlight & Tifo: the squad's team sheet and the
/// notification settings, in every language and both themes.
///
/// The bundled families are loaded, so a label measures what it will on a phone and the
/// overflow checks at a 320-point width and doubled text mean something.

final _client = ApiClient(
  baseUrl: 'http://api.test',
  storage: const TokenStorage(FlutterSecureStorage()),
);

Player _player(String slug, String name, int? number, String position) =>
    Player(
      id: slug,
      slug: slug,
      squadNumber: number,
      position: position,
      fullName: name,
      shortName: name,
      appearances: 12,
      goals: 3,
      assists: 4,
      isFallbackLocale: false,
    );

class _Squad extends SquadRepository {
  _Squad() : super(_client);

  @override
  Future<List<PositionGroup>> squad(String locale) async => [
    PositionGroup(
      position: 'goalkeeper',
      players: [
        _player('gk1', 'محمود أبو ورده', 1, 'goalkeeper'),
        _player('gk2', 'Yousef Khalaila', 23, 'goalkeeper'),
      ],
    ),
    PositionGroup(
      position: 'forward',
      players: [
        _player('fw1', 'عبد الرحمن غنايم', 9, 'forward'),
        _player('fw2', 'Trialist', null, 'forward'),
        _player('fw3', 'Omer Atzili', 77, 'forward'),
      ],
    ),
  ];

  @override
  Future<List<StaffMember>> staff(String locale) async => const [
    StaffMember(
      id: 's1',
      slug: 's1',
      role: 'head_coach',
      fullName: 'Coach Name',
      roleName: 'المدرب الرئيسي',
    ),
  ];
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

  /// When set, the next write waits on it and then fails offline.
  Completer<void>? failNext;
  final writes = <Map<String, dynamic>>[];

  @override
  Future<NotificationPreferences> preferences() async => _prefs;

  @override
  Future<NotificationPreferences> update(Map<String, dynamic> patch) async {
    writes.add(patch);
    final fail = failNext;
    if (fail != null) {
      failNext = null;
      await fail.future;
      throw const ApiException(ApiErrorCode.offline, 'No connection');
    }
    return NotificationPreferences.fromJson({
      'news': _prefs.news,
      'matches': _prefs.matches,
      'goals': _prefs.goals,
      'tickets': _prefs.tickets,
      'store': _prefs.store,
      'community': _prefs.community,
      'favouritePlayers': _prefs.favouritePlayers,
      'marketing': _prefs.marketing,
      ...patch,
    });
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

Future<void> _pump(
  WidgetTester tester,
  Widget home, {
  required List<Override> overrides,
  Locale locale = const Locale('ar'),
  bool dark = false,
  double textScale = 1,
}) async {
  await tester.pumpWidget(
    ProviderScope(
      overrides: overrides,
      child: MaterialApp(
        locale: locale,
        theme: AppTheme.light(locale),
        darkTheme: AppTheme.dark(locale),
        themeMode: dark ? ThemeMode.dark : ThemeMode.light,
        supportedLocales: supportedLocales,
        localizationsDelegates: const [
          AppLocalizations.delegate,
          // ignore: deprecated_member_use
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          // ignore: deprecated_member_use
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
  // The repositories answer at once, after the screen's first frame; settle once the
  // looping skeleton has gone.
  await tester.pump();
  await tester.pump();
  await tester.pumpAndSettle();
}

/// The seat-row breaks between rows, leaving out the rule each section heading draws.
Finder _rowBreaks() => find.byElementPredicate((element) {
  if (element.widget is! SeatRowDivider) return false;
  var inHeading = false;
  element.visitAncestorElements((ancestor) {
    inHeading = ancestor.widget is SectionHeading;
    return !inHeading;
  });
  return !inHeading;
}, description: 'seat-row breaks outside headings');

AppLocalizations _l10n(WidgetTester tester) =>
    AppLocalizations.of(tester.element(find.byType(Scaffold).first))!;

void main() {
  setUpAll(_loadBundledFonts);

  group('the squad as a team sheet', () {
    for (final locale in supportedLocales) {
      for (final dark in [false, true]) {
        testWidgets(
          'renders in ${locale.languageCode}, ${dark ? 'night' : 'day'}',
          (tester) async {
            _phone(tester);
            await _pump(
              tester,
              const Scaffold(body: SquadScreen()),
              overrides: [squadRepositoryProvider.overrideWithValue(_Squad())],
              locale: locale,
              dark: dark,
            );
            expect(tester.takeException(), isNull);

            final l10n = _l10n(tester);
            expect(find.text(l10n.positionGoalkeepers), findsOneWidget);
            expect(find.text(l10n.positionForwards), findsOneWidget);
            expect(find.text(l10n.coachingStaff), findsOneWidget);
            expect(find.byType(SectionHeading), findsNWidgets(3));
          },
        );
      }
    }

    testWidgets('rows sit on the page, divided by seat rows, not in cards', (
      tester,
    ) async {
      _phone(tester);
      await _pump(
        tester,
        const Scaffold(body: SquadScreen()),
        overrides: [squadRepositoryProvider.overrideWithValue(_Squad())],
      );

      // The white-card sports feed is what this world refuses: a squad is a list of
      // names. Two keepers, three forwards and one coach make 1 + 2 + 0 breaks, none
      // above the first row of a group.
      expect(find.byType(Card), findsNothing);
      expect(_rowBreaks(), findsNWidgets(3));
    });

    testWidgets('shirt numbers are scoreboard figures, left to right', (
      tester,
    ) async {
      _phone(tester);
      await _pump(
        tester,
        const Scaffold(body: SquadScreen()),
        overrides: [squadRepositoryProvider.overrideWithValue(_Squad())],
      );

      expect(find.byType(ShirtNumber), findsNWidgets(5));
      final nine = tester.widget<Text>(
        find.descendant(
          of: find.byType(ShirtNumber),
          matching: find.text('9'),
        ),
      );
      final style = DefaultTextStyle.of(
        tester.element(find.text('9')),
      ).style.merge(nine.style);
      expect(style.fontFamily, 'Inter');
      expect(style.fontWeight, FontWeight.w800);
      expect(style.fontFeatures, contains(const FontFeature.tabularFigures()));
      expect(
        tester.widget<Text>(find.text('77')).textDirection,
        TextDirection.ltr,
        reason: 'numerals never mirror, even in Arabic',
      );
    });

    testWidgets('a player without a number keeps the column and says nothing', (
      tester,
    ) async {
      _phone(tester);
      final semantics = tester.ensureSemantics();
      await _pump(
        tester,
        const Scaffold(body: SquadScreen()),
        overrides: [squadRepositoryProvider.overrideWithValue(_Squad())],
      );

      expect(find.text('–'), findsOneWidget);
      expect(find.bySemanticsLabel('–'), findsNothing);
      semantics.dispose();
    });

    testWidgets('fits a 320-point phone in Arabic at double text size', (
      tester,
    ) async {
      _phone(tester, width: 320);
      await _pump(
        tester,
        const Scaffold(body: SquadScreen()),
        overrides: [squadRepositoryProvider.overrideWithValue(_Squad())],
        textScale: 2,
      );
      expect(tester.takeException(), isNull);
    });
  });

  group('notification settings', () {
    for (final locale in supportedLocales) {
      for (final dark in [false, true]) {
        testWidgets(
          'renders in ${locale.languageCode}, ${dark ? 'night' : 'day'}',
          (tester) async {
            _phone(tester);
            await _pump(
              tester,
              const NotificationSettingsScreen(),
              overrides: [
                settingsRepositoryProvider.overrideWithValue(_Settings()),
              ],
              locale: locale,
              dark: dark,
            );
            expect(tester.takeException(), isNull);

            final l10n = _l10n(tester);
            // Three groups under the shared heading, the marketing consent its own.
            expect(find.byType(SectionHeading), findsNWidgets(3));
            expect(find.text(l10n.marketingSection), findsOneWidget);
            expect(find.byType(SwitchListTile), findsNWidgets(8));
          },
        );
      }
    }

    testWidgets('the bar is lit and the groups are seat rows on cards', (
      tester,
    ) async {
      _phone(tester);
      await _pump(
        tester,
        const NotificationSettingsScreen(),
        overrides: [settingsRepositoryProvider.overrideWithValue(_Settings())],
      );

      expect(
        find.descendant(of: find.byType(AppBar), matching: find.byType(LitField)),
        findsOneWidget,
      );
      expect(find.byType(SeatRows), findsNWidgets(3));
      // Seven alert switches make six breaks; the single-row groups have none.
      expect(_rowBreaks(), findsNWidgets(6));
    });

    testWidgets('a switch writes at once, and rolls back when the write fails', (
      tester,
    ) async {
      _phone(tester, width: 360);
      tester.view.physicalSize = const Size(360, 1400);
      final settings = _Settings();
      await _pump(
        tester,
        const NotificationSettingsScreen(),
        overrides: [settingsRepositoryProvider.overrideWithValue(settings)],
        locale: const Locale('en'),
      );
      final l10n = _l10n(tester);

      Switch goals() => tester.widget<Switch>(
        find.descendant(
          of: find.widgetWithText(SwitchListTile, l10n.notifyGoals),
          matching: find.byType(Switch),
        ),
      );

      await tester.tap(find.text(l10n.notifyGoals));
      await tester.pumpAndSettle();
      expect(settings.writes.last, {'goals': true});
      expect(goals().value, isTrue);

      final answer = settings.failNext = Completer<void>();
      await tester.tap(find.text(l10n.notifyGoals));
      await tester.pump();
      // Moved at once, before the server answers.
      expect(goals().value, isFalse);

      answer.complete();
      await tester.pumpAndSettle();
      expect(goals().value, isTrue, reason: 'rolled back to what the server holds');
      expect(find.text(l10n.errorOffline), findsOneWidget);
    });
  });
}
