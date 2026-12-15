// The framework's bundled Material and its localizations are deprecated in favour of
// package:material_ui. The app moves to it in one change, not a file at a time, so this
// test uses what the app uses.
// ignore_for_file: deprecated_member_use

import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/core/api/api_client.dart';
import 'package:sakhnin_mobile/core/api/api_exception.dart';
import 'package:sakhnin_mobile/core/storage/token_storage.dart';
import 'package:sakhnin_mobile/design_system/app_theme.dart';
import 'package:sakhnin_mobile/design_system/brand.dart';
import 'package:sakhnin_mobile/features/about/data/about_content.dart';
import 'package:sakhnin_mobile/features/about/presentation/about_club_screen.dart';
import 'package:sakhnin_mobile/features/engagement/data/poll.dart';
import 'package:sakhnin_mobile/features/engagement/data/polls_repository.dart';
import 'package:sakhnin_mobile/features/matches/data/match.dart';
import 'package:sakhnin_mobile/features/matches/data/matches_repository.dart';
import 'package:sakhnin_mobile/features/matches/presentation/matches_screen.dart';
import 'package:sakhnin_mobile/features/squad/data/player.dart';
import 'package:sakhnin_mobile/features/squad/data/squad_repository.dart';
import 'package:sakhnin_mobile/features/squad/presentation/squad_screen.dart';
import 'package:sakhnin_mobile/l10n/app_localizations.dart';

/// About the club: the club website's About page in the app, in every language and both
/// themes and on a 320-point phone at double text size, where each of its links goes, and
/// what a screen reader reaches of it as it scrolls.
///
/// The words looked for are read from the page's content file rather than retyped, so
/// these tests ask whether the screen shows the website's words, not a second copy of
/// them. The addresses are written out: they are the page's contract with the website and
/// the Football Association, and a test that built them the way the screen does would
/// agree with any mistake in it.
///
/// The bundled families are loaded, so a line measures what it will on a phone and the
/// overflow checks mean something. Nothing is opened: the in-app browser is replaced by a
/// recorder.

final _client = ApiClient(
  baseUrl: 'http://api.test',
  storage: const TokenStorage(FlutterSecureStorage()),
);

/// Stands in for the in-app browser: records every address the page asks it to open, and
/// answers as url_launcher does — true once the page is open, false when the supporter
/// closed the browser before the page had loaded — or throws [error], as the platform does
/// when it cannot open the page at all.
class _Browser {
  _Browser({this.closedEarly = false, this.error});

  /// The supporter closes the browser before the page has loaded: Safari's Done, on iOS.
  final bool closedEarly;

  final Object? error;
  final opened = <Uri>[];

  Future<bool> open(Uri uri) async {
    opened.add(uri);
    final error = this.error;
    if (error != null) throw error;
    return !closedEarly;
  }
}

const _keeper = 'Mahmoud Abu Warda';

class _Squad extends SquadRepository {
  _Squad() : super(_client);

  @override
  Future<List<PositionGroup>> squad(String locale) async => const [
    PositionGroup(
      position: 'goalkeeper',
      players: [
        Player(
          id: 'gk1',
          slug: 'gk1',
          squadNumber: 1,
          position: 'goalkeeper',
          fullName: _keeper,
          shortName: _keeper,
          appearances: 12,
          goals: 0,
          assists: 0,
          isFallbackLocale: false,
        ),
      ],
    ),
  ];

  @override
  Future<List<StaffMember>> staff(String locale) async => const [];
}

/// The fixtures without a connection: the screen's own error, which is all a test of the
/// way there needs from it.
class _OfflineMatches extends MatchesRepository {
  _OfflineMatches() : super(_client);

  static const _offline = ApiException(ApiErrorCode.offline, 'No connection');

  @override
  Future<Matchday> matchday(String locale, {bool force = false}) async =>
      throw _offline;

  @override
  Future<MatchView?> nextMatch(String locale, {bool force = false}) async =>
      throw _offline;
}

class _NoPolls extends PollsRepository {
  _NoPolls() : super(_client);

  @override
  Future<List<Poll>> list(String locale) async => const [];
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

/// Opens the page as the More sheet does, over the app, and lets its sections settle.
Future<_Browser> _open(
  WidgetTester tester, {
  Locale locale = const Locale('ar'),
  bool dark = false,
  double textScale = 1,
  double width = 360,
  _Browser? browser,
}) async {
  tester.view.physicalSize = Size(width, 800);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  final links = browser ?? _Browser();
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        aboutLinkOpenerProvider.overrideWithValue(links.open),
        squadRepositoryProvider.overrideWithValue(_Squad()),
        matchesRepositoryProvider.overrideWithValue(_OfflineMatches()),
        pollsRepositoryProvider.overrideWithValue(_NoPolls()),
      ],
      child: MaterialApp(
        locale: locale,
        theme: AppTheme.light(locale),
        darkTheme: AppTheme.dark(locale),
        themeMode: dark ? ThemeMode.dark : ThemeMode.light,
        // The generated list rather than main.dart's, so this file does not compile the
        // whole app to test one screen.
        supportedLocales: AppLocalizations.supportedLocales,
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
        home: const AboutClubScreen(),
      ),
    ),
  );
  await tester.pumpAndSettle();
  return links;
}

AppLocalizations _l10n(WidgetTester tester) =>
    AppLocalizations.of(tester.element(find.byType(AboutClubScreen)))!;

/// Scrolls [target] into view and taps it, as a thumb would.
Future<void> _tap(WidgetTester tester, Finder target) async {
  await tester.ensureVisible(target);
  await tester.pump();
  await tester.tap(target);
  await tester.pump();
}

/// Scrolls from the top of the page to its end most of a screen at a time, so every part of
/// it is laid out and painted on screen, and fails at the first error on the way.
Future<void> _scrollThrough(WidgetTester tester) async {
  final position = tester
      .state<ScrollableState>(find.byType(Scrollable))
      .position;
  expect(position.maxScrollExtent, greaterThan(0));
  while (position.pixels < position.maxScrollExtent) {
    position.jumpTo(
      math.min(
        position.pixels + position.viewportDimension * 0.8,
        position.maxScrollExtent,
      ),
    );
    await tester.pump();
    expect(tester.takeException(), isNull, reason: 'at ${position.pixels}');
  }
}

/// The website's words for each part of the page, in the page's language: the headline as
/// the one two-line heading it is, and the rest as they are written.
List<String> _keyWords(AboutContent content) => [
  '${content.copy.line1}\n${content.copy.line2}',
  content.t.aboutSubtitle,
  content.copy.identity,
  content.t.aboutHistoryBody,
  content.t.aboutMissionBody,
  content.history.title,
  for (final season in content.milestones) season.title,
  content.t.aboutValuesTitle,
  content.t.aboutValueExcellenceBody,
  content.copy.future,
  content.t.aboutAcademyBody,
  content.copy.together,
  content.t.aboutStadiumBody,
  content.documents.title,
  content.documents.financialReport,
  content.documents.activity,
  content.copy.join,
  content.t.aboutCtaBody,
];

/// What a screen reader can move to on the screen as it is now, in the order it moves:
/// read from the live semantics tree, the one the platform is given, not from what each
/// widget last said of itself, which it keeps whether or not the tree still holds it.
List<SemanticsNode> _stops(WidgetTester tester) =>
    tester.semantics.simulatedAccessibilityTraversal().toList();

String _said(SemanticsNode stop) => stop.getSemanticsData().label;

/// The one stop a screen reader hears as [words].
SemanticsNode _stop(WidgetTester tester, String words) {
  final heard = [
    for (final stop in _stops(tester))
      if (_said(stop) == words) stop,
  ];
  expect(heard, hasLength(1), reason: words);
  return heard.single;
}

/// Whether [stop] is heard as [words]: exactly, or for a [RegExp], among others.
bool _says(SemanticsNode stop, Pattern words) =>
    words is RegExp ? words.hasMatch(_said(stop)) : _said(stop) == words;

RegExp _among(String words) => RegExp(RegExp.escape(words));

/// Where [stop] is on the screen: its rectangle, carried up through each ancestor's
/// transform. The page is opened at one pixel to the point, so the root's own scaling
/// changes nothing.
Rect _place(SemanticsNode stop) {
  var rect = stop.rect;
  for (SemanticsNode? node = stop; node != null; node = node.parent) {
    final transform = node.transform;
    if (transform != null) rect = MatrixUtils.transformRect(transform, rect);
  }
  return rect;
}

bool _isInside(SemanticsNode node, SemanticsNode ancestor) {
  for (var parent = node.parent; parent != null; parent = parent.parent) {
    if (parent == ancestor) return true;
  }
  return false;
}

/// The parts of the page past its first screenful that a screen reader must reach as the
/// page scrolls, the ones it lost when the page was a list: each named for a failure's
/// message, by the words a screen reader hears for it, and by the words on screen that
/// place it.
List<(String, Pattern, Finder)> _farParts(AboutContent content) {
  final records = find.text(content.history.source);
  final contacts = find.text(content.t.contacts);
  return [
    for (final (i, season) in content.milestones.indexed) ...[
      (season.season, _among(season.title), find.text(season.title)),
      (
        'the record of ${season.season}',
        '${content.history.source} ${season.season}',
        records.at(i),
      ),
    ],
    (
      'the values',
      content.t.aboutValuesTitle,
      find.text(content.t.aboutValuesTitle),
    ),
    (
      'the academy',
      content.t.aboutAcademyBody,
      find.text(content.t.aboutAcademyBody),
    ),
    ('the academy\'s link', content.t.contacts, contacts.first),
    (
      'the financial report',
      _among(content.documents.financialReport),
      find.text(content.documents.financialReport),
    ),
    (
      'the activity overview',
      _among(content.documents.activity),
      find.text(content.documents.activity),
    ),
    ('the closing button', content.t.contacts, contacts.last),
  ];
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(_loadBundledFonts);
  setUp(() => FlutterSecureStorage.setMockInitialValues({}));

  test('the opening photograph ships with the app', () async {
    final photo = await rootBundle.load(BrandAsset.aboutHero);
    expect(photo.lengthInBytes, greaterThan(0));
  });

  group('every language, both themes', () {
    for (final locale in AppLocalizations.supportedLocales) {
      for (final dark in [false, true]) {
        testWidgets('shows the website\'s page in ${locale.languageCode}, '
            '${dark ? 'night' : 'day'}', (tester) async {
          await _open(tester, locale: locale, dark: dark);
          expect(tester.takeException(), isNull);
          final l10n = _l10n(tester);
          final content = aboutContentFor(locale);

          expect(
            find.widgetWithText(AppBar, l10n.aboutClubTitle),
            findsOneWidget,
          );
          for (final words in _keyWords(content)) {
            expect(find.text(words), findsOneWidget, reason: words);
          }
          // Latin digits and a slash, laid out left to right in every language.
          final season = find.text(content.milestones.first.season);
          expect(
            tester
                .widget<Directionality>(
                  find
                      .ancestor(
                        of: season,
                        matching: find.byType(Directionality),
                      )
                      .first,
                )
                .textDirection,
            TextDirection.ltr,
          );
        });
      }
    }
  });

  group('a 320-point phone at double text size', () {
    for (final locale in AppLocalizations.supportedLocales) {
      testWidgets('fits, top to bottom, in ${locale.languageCode}', (
        tester,
      ) async {
        final browser = await _open(
          tester,
          locale: locale,
          textScale: 2,
          width: 320,
        );
        expect(tester.takeException(), isNull);
        await _scrollThrough(tester);

        // At the end, the closing call is on screen and still a way to get in touch.
        final content = aboutContentFor(locale);
        await tester.tap(find.text(content.t.contacts).last);
        await tester.pump();
        expect(browser.opened, [content.contactsPage]);
      });
    }
  });

  testWidgets('each season opens its record, and each document its PDF', (
    tester,
  ) async {
    final browser = await _open(tester);
    const content = aboutAra;
    final records = find.text(content.history.source);
    expect(records, findsNWidgets(6));
    for (var i = 0; i < 6; i++) {
      await _tap(tester, records.at(i));
    }
    await _tap(tester, find.text(content.documents.financialReport));
    await _tap(tester, find.text(content.documents.activity));

    expect(browser.opened, [
      for (final season in [22, 23, 24, 25, 26, 27])
        Uri.parse(
          'https://www.football.org.il/en/team-details/'
          '?season_id=$season&team_id=4823',
        ),
      Uri.parse(
        'https://sakhninfc.com/assets/doc/financial/financial_report_data_2025.pdf',
      ),
      Uri.parse(
        'https://sakhninfc.com/assets/doc/financial/description_of_the_activity.pdf',
      ),
    ]);
    // Every one of them opened, so nothing says otherwise.
    expect(find.byType(SnackBar), findsNothing);
  });

  group('both ways to get in touch lead to the website\'s contact page', () {
    for (final (language, path) in [
      ('ar', 'ara'),
      ('he', 'heb'),
      ('en', 'eng'),
    ]) {
      testWidgets('in $language', (tester) async {
        final locale = Locale(language);
        final browser = await _open(tester, locale: locale);
        final contacts = find.text(aboutContentFor(locale).t.contacts);
        // The academy's link and the closing button.
        expect(contacts, findsNWidgets(2));
        await _tap(tester, contacts.first);
        await _tap(tester, contacts.last);

        final page = Uri.parse('https://sakhninfc.com/$path/contacts');
        expect(browser.opened, [page, page]);
      });
    }
  });

  group('a link that does not open says so', () {
    final pdf = AboutDocumentsCopy.financialReportUrl;
    for (final (why, error) in [
      // What url_launcher_android throws when nothing on the phone can show the page.
      (
        'when Android has nothing to open it with',
        PlatformException(
          code: 'ACTIVITY_NOT_FOUND',
          message: 'No Activity found to handle intent { $pdf }',
        ),
      ),
      // What url_launcher_ios throws when Safari's view cannot load the page.
      (
        'when Safari cannot load it',
        PlatformException(code: 'Error', message: 'Error while launching $pdf'),
      ),
    ]) {
      testWidgets(why, (tester) async {
        final links = await _open(tester, browser: _Browser(error: error));
        final l10n = _l10n(tester);
        await _tap(tester, find.text(aboutAra.documents.financialReport));
        await tester.pump(const Duration(milliseconds: 500));

        expect(links.opened, [pdf]);
        expect(find.text(l10n.aboutLinkFailed), findsOneWidget);
        expect(tester.takeException(), isNull);
      });
    }
  });

  testWidgets('closing the browser before the page has loaded is not a failure', (
    tester,
  ) async {
    final links = await _open(tester, browser: _Browser(closedEarly: true));
    await _tap(tester, find.text(aboutAra.documents.financialReport));
    await tester.pump(const Duration(milliseconds: 500));

    expect(links.opened, [AboutDocumentsCopy.financialReportUrl]);
    // The supporter changed their mind: nothing to tell them, least of all to try again.
    expect(find.byType(SnackBar), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets(
    'the first-team link opens the squad over the page; Back returns',
    (tester) async {
      final browser = await _open(tester, locale: const Locale('en'));
      final l10n = _l10n(tester);
      const content = aboutEng;
      await _tap(tester, find.text(content.copy.team));
      await tester.pumpAndSettle();

      expect(find.byType(SquadScreen), findsOneWidget);
      expect(find.widgetWithText(AppBar, l10n.squadTab), findsOneWidget);
      expect(find.text(_keeper), findsOneWidget);
      // The app has the squad itself: nothing went to the browser.
      expect(browser.opened, isEmpty);

      await tester.pageBack();
      await tester.pumpAndSettle();
      expect(find.byType(SquadScreen), findsNothing);
      expect(find.text(content.copy.team), findsOneWidget);
    },
  );

  testWidgets('the fixtures link opens the app\'s fixtures over the page', (
    tester,
  ) async {
    final browser = await _open(tester, locale: const Locale('he'));
    final l10n = _l10n(tester);
    await _tap(tester, find.text(aboutHeb.copy.fixtures));
    // Not settled: the fixtures may keep a loader turning while they ask.
    await tester.pump(const Duration(seconds: 1));

    expect(find.byType(MatchesScreen), findsOneWidget);
    expect(find.widgetWithText(AppBar, l10n.fixturesTab), findsOneWidget);
    expect(browser.opened, isEmpty);
    expect(tester.takeException(), isNull);
  });

  testWidgets('a screen reader hears the photograph once, the headline as a '
      'heading, and the page a paragraph at a time', (tester) async {
    final semantics = tester.ensureSemantics();
    await _open(tester, locale: const Locale('en'));
    const content = aboutEng;

    // The caption is the photograph's description, word for word: heard once, as it,
    // and "image" names the picture alone.
    expect(_stop(tester, content.copy.fans), containsSemantics(isImage: true));
    expect(
      _stop(tester, '${content.copy.line1}\n${content.copy.line2}'),
      containsSemantics(isHeader: true),
    );
    // Paragraphs are stops of their own, not one label as long as the page.
    expect(
      _stop(tester, content.t.aboutHistoryBody),
      containsSemantics(isImage: false),
    );
    // A section's label is its name; the number only orders the page.
    _stop(tester, content.copy.story);
    semantics.dispose();
  });

  // Dragged a third of a screen at a time, as a thumb scrolls, and read from the live tree,
  // as a screen reader is. When the page was a list, the tree stopped following it after
  // the first scroll, and everything past the first screenful was lost to a screen reader
  // while each widget still gave a finder its own words.
  group('a screen reader reaches the whole page, a scroll at a time', () {
    for (final (language, textScale) in [
      ('ar', 1.0),
      ('he', 1.0),
      ('en', 1.0),
      ('ar', 2.0),
    ]) {
      testWidgets(
        'in $language${textScale == 1 ? '' : ' at double text size'}',
        (tester) async {
          final semantics = tester.ensureSemantics();
          final locale = Locale(language);
          await _open(tester, locale: locale, textScale: textScale);
          final parts = _farParts(aboutContentFor(locale));
          final page = find.byType(Scrollable);
          final position = tester.state<ScrollableState>(page).position;
          final screen = tester.getRect(page);
          final reached = <String>{};

          while (true) {
            final stops = _stops(tester);
            final where = '${position.pixels.round()} points down';
            for (final (name, words, shown) in parts) {
              final centre = tester.getCenter(shown);
              // Clear of the edges, where a rounding could put it either side.
              if (!screen.deflate(1).contains(centre)) continue;
              // On screen, so a screen reader can stop on it, once, where it is.
              final heard = [
                for (final stop in stops)
                  if (_says(stop, words) && _place(stop).contains(centre)) stop,
              ];
              expect(heard, hasLength(1), reason: '$name, $where');
              expect(
                heard.single,
                containsSemantics(isHidden: false),
                reason: '$name, $where',
              );
              reached.add(name);
            }
            // And nothing that has scrolled away is still offered as on screen.
            final scroller = find.semantics.scrollable().evaluate().single;
            for (final stop in stops) {
              if (_isInside(stop, scroller) &&
                  !_place(stop).overlaps(screen.inflate(1))) {
                expect(
                  stop,
                  containsSemantics(isHidden: true),
                  reason: '"${_said(stop)}", $where',
                );
              }
            }
            if (position.pixels >= position.maxScrollExtent) break;
            await tester.drag(page, Offset(0, -screen.height / 3));
            await tester.pump();
          }
          // Every part was on screen at some point on the way down.
          expect(reached, {for (final (name, _, _) in parts) name});
          semantics.dispose();
        },
      );
    }
  });

  testWidgets('a screen reader hears each way out of the app as a link to its '
      'page, once, and the ways to the app\'s own screens as buttons', (
    tester,
  ) async {
    final semantics = tester.ensureSemantics();
    final browser = await _open(tester, locale: const Locale('en'));
    const content = aboutEng;

    // The page's links, as VoiceOver's Links rotor goes through them: every page the
    // page opens, in its order, each once, with the address it opens. All of the page is
    // in the tree at once, the part off screen hidden, so the list is the whole page's.
    final links = [
      for (final stop in _stops(tester))
        if (stop.getSemanticsData().flagsCollection.isLink) stop,
    ];
    expect(
      [
        for (final link in links)
          (_said(link), link.getSemanticsData().linkUrl),
      ],
      [
        // Six links with the same words, each told apart by its season.
        for (final season in content.milestones)
          ('${content.history.source} ${season.season}', season.record),
        (content.t.contacts, content.contactsPage),
        (
          '${content.documents.financialReport}\n${content.documents.open}',
          AboutDocumentsCopy.financialReportUrl,
        ),
        (
          '${content.documents.activity}\n${content.documents.open}',
          AboutDocumentsCopy.activityUrl,
        ),
        (content.t.contacts, content.contactsPage),
      ],
    );
    // A link and not also a button: Android hears it as a link only then.
    for (final link in links) {
      expect(
        link,
        containsSemantics(isLink: true, isButton: false, hasTapAction: true),
        reason: _said(link),
      );
    }
    // The ways to the app's own screens stay buttons, and nothing else is one: a link
    // whose own button still formed a stop would show here.
    expect(
      [
        for (final stop in _stops(tester))
          if (stop.getSemanticsData().flagsCollection.isButton) _said(stop),
      ],
      [content.copy.team, content.copy.fixtures],
    );

    // A screen reader's double tap opens each one, as a tap does.
    for (final link in links) {
      link.owner!.performAction(link.id, SemanticsAction.tap);
      await tester.pump();
    }
    expect(browser.opened, [
      for (final link in links) link.getSemanticsData().linkUrl,
    ]);
    semantics.dispose();
  });

  testWidgets(
    'on an iPhone, a tap on the status bar takes the page back to its top',
    (tester) async {
      // The status bar the tap lands on, as an iPhone with a notch has it.
      tester.view.padding = const FakeViewPadding(top: 47);
      await _open(tester, locale: const Locale('en'));
      final page = find.byType(Scrollable);
      final position = tester.state<ScrollableState>(page).position;
      await tester.drag(page, const Offset(0, -1500));
      await tester.pump();
      expect(position.pixels, greaterThan(0));

      tester.simulateStatusBarTap();
      await tester.pumpAndSettle();
      expect(position.pixels, 0);
    },
    variant: TargetPlatformVariant.only(TargetPlatform.iOS),
  );
}
