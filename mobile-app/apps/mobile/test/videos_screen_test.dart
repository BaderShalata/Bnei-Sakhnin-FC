// The framework's bundled Material and its localizations are deprecated in favour of
// package:material_ui. The app moves to it in one change, not a file at a time, so this
// test uses what the app uses.
// ignore_for_file: deprecated_member_use
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/core/api/api_exception.dart';
import 'package:sakhnin_mobile/core/media/remote_image.dart';
import 'package:sakhnin_mobile/design_system/app_theme.dart';
import 'package:sakhnin_mobile/design_system/brand.dart';
import 'package:sakhnin_mobile/design_system/state_views.dart';
import 'package:sakhnin_mobile/features/videos/data/video.dart';
import 'package:sakhnin_mobile/features/videos/data/videos_repository.dart';
import 'package:sakhnin_mobile/features/videos/presentation/video_card.dart';
import 'package:sakhnin_mobile/features/videos/presentation/video_player_screen.dart';
import 'package:sakhnin_mobile/features/videos/presentation/videos_screen.dart';
import 'package:sakhnin_mobile/l10n/app_localizations.dart';
import 'package:youtube_player_platform_interface/youtube_player_platform_interface.dart'
    show NavigationRequest, PlayerElement, ReadyEvent;

import 'support/fake_youtube_platform.dart';

/// The Videos section: two columns of cards, the horse wherever a picture is missing, and
/// all four states, pull to refresh and the next page.
///
/// The bundled families are loaded, so a title measures what it will on a phone and the
/// overflow checks at a 320-point width and doubled text mean something.

/// Answers the screen's requests in order. A [VideoPage] is returned, a [Completer] holds
/// the answer open, and anything else is thrown.
class _Videos implements VideosRepository {
  _Videos(List<Object> answers) : _answers = [...answers];

  final List<Object> _answers;

  /// The cursor of every request, in order: null for a first page.
  final cursors = <String?>[];
  final locales = <String>[];

  @override
  Future<VideoPage> fetch({
    required String locale,
    String? cursor,
    int limit = 20,
  }) async {
    cursors.add(cursor);
    locales.add(locale);
    final answer = _answers.isEmpty
        ? const VideoPage(items: [])
        : _answers.removeAt(0);
    return switch (answer) {
      final VideoPage page => page,
      final Completer<VideoPage> pending => pending.future,
      _ => throw answer,
    };
  }

  @override
  Future<Video> byId(String id, {required String locale}) =>
      throw UnimplementedError();
}

Video _video(
  String id, {
  String? title,
  Duration? duration = const Duration(minutes: 10, seconds: 35),
  bool featured = false,
  RemoteImage? thumbnail,
  String? sourceUrl,
}) => Video(
  id: id,
  title: title ?? 'Video $id',
  sourceUrl: sourceUrl ?? 'https://cdn.test/$id.m3u8',
  duration: duration,
  publishedAt: DateTime.utc(2026, 11, 28, 18),
  locale: 'en',
  isFallbackLocale: false,
  isFeatured: featured,
  thumbnail: thumbnail,
);

List<Video> _many(int count, {int from = 0}) => [
  for (var i = from; i < from + count; i++) _video('v$i'),
];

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

/// Pages the in-app browser was asked to open, instead of opening them.
final _browsed = <Uri>[];

Future<bool> _browse(Uri uri) async {
  _browsed.add(uri);
  return true;
}

Widget _app(
  _Videos videos, {
  Locale locale = const Locale('en'),
  bool dark = false,
  double textScale = 1,
}) => ProviderScope(
  overrides: [
    videosRepositoryProvider.overrideWithValue(videos),
    youTubeLinkOpenerProvider.overrideWithValue(_browse),
  ],
  child: MaterialApp(
    locale: locale,
    theme: AppTheme.light(locale),
    darkTheme: AppTheme.dark(locale),
    themeMode: dark ? ThemeMode.dark : ThemeMode.light,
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
    home: const Scaffold(body: VideosScreen()),
  ),
);

Future<void> _pump(
  WidgetTester tester,
  _Videos videos, {
  Locale locale = const Locale('en'),
  bool dark = false,
  double textScale = 1,
  double width = 360,
}) async {
  tester.view.physicalSize = Size(width, 800);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    _app(videos, locale: locale, dark: dark, textScale: textScale),
  );
  await _settle(tester);
}

/// The first page lands after the first frame; then the entrances run out. Not
/// pumpAndSettle: a skeleton row at the end of the grid turns its cards for as long as it
/// is there.
Future<void> _settle(WidgetTester tester) async {
  await tester.pump();
  await tester.pump();
  await tester.pump(const Duration(seconds: 1));
}

AppLocalizations _l10n(WidgetTester tester) =>
    AppLocalizations.of(tester.element(find.byType(VideosScreen)))!;

Finder _inCard(int index, Finder matching) =>
    find.descendant(of: find.byType(VideoCard).at(index), matching: matching);

void main() {
  setUpAll(_loadBundledFonts);
  setUp(_browsed.clear);

  testWidgets(
    'shows the grid\'s silhouette while the first page loads, and says so',
    (tester) async {
      final semantics = tester.ensureSemantics();
      final pending = Completer<VideoPage>();
      await _pump(tester, _Videos([pending]));

      expect(find.byType(VideoCardSkeleton), findsNWidgets(6));
      expect(find.byType(VideoCard), findsNothing);
      expect(find.bySemanticsLabel(_l10n(tester).stateLoading), findsOneWidget);

      pending.complete(VideoPage(items: _many(3)));
      await _settle(tester);
      expect(find.byType(VideoCardSkeleton), findsNothing);
      expect(find.byType(VideoCard), findsNWidgets(3));
      semantics.dispose();
    },
  );

  testWidgets('two to a row, in the server\'s order, from the reading start', (
    tester,
  ) async {
    for (final (locale, rtl) in const [
      (Locale('en'), false),
      (Locale('ar'), true),
    ]) {
      await _pump(
        tester,
        _Videos([VideoPage(items: _many(3))]),
        locale: locale,
      );

      final first = tester.getRect(find.byType(VideoCard).at(0));
      final second = tester.getRect(find.byType(VideoCard).at(1));
      final third = tester.getRect(find.byType(VideoCard).at(2));
      expect(first.top, second.top, reason: '${locale.languageCode}: one row');
      expect(first.size, second.size, reason: 'cards in a row match');
      expect(
        rtl ? first.left > second.left : first.left < second.left,
        isTrue,
        reason:
            '${locale.languageCode}: the first card is at the reading start',
      );
      expect(third.top, greaterThan(first.bottom), reason: 'the next row');
      expect(third.left, first.left, reason: 'an odd one out keeps its column');
    }
  });

  testWidgets(
    'a card with no picture shows the horse, a play badge and its length',
    (tester) async {
      await _pump(
        tester,
        _Videos([
          VideoPage(items: [_video('a')]),
        ]),
      );

      expect(_inCard(0, find.byType(HorseWatermark)), findsOneWidget);
      expect(_inCard(0, find.byIcon(Icons.play_arrow_rounded)), findsOneWidget);
      expect(_inCard(0, find.text('Video a')), findsOneWidget);

      final chip = _inCard(0, find.text('10:35'));
      expect(chip, findsOneWidget);
      final text = tester.widget<Text>(chip);
      expect(
        text.textDirection,
        TextDirection.ltr,
        reason: 'media time never mirrors',
      );
      expect(text.style?.fontFamily, 'Inter');
      expect(
        text.style?.fontFeatures,
        contains(const FontFeature.tabularFigures()),
      );
    },
  );

  testWidgets('a picture the club supplied goes over the horse', (
    tester,
  ) async {
    await _pump(
      tester,
      _Videos([
        VideoPage(
          items: [
            _video(
              'a',
              thumbnail: const RemoteImage(
                url: 'https://media.test/a.jpg',
                altText: 'The goal',
              ),
            ),
          ],
        ),
      ]),
    );

    expect(
      _inCard(
        0,
        find.byWidgetPredicate((w) => w is Image && w.image is NetworkImage),
      ),
      findsOneWidget,
    );
    // Beneath it, for as long as the picture is loading, or if it never arrives.
    expect(_inCard(0, find.byType(HorseWatermark)), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('a card says its title and its length in words, as one button', (
    tester,
  ) async {
    final semantics = tester.ensureSemantics();
    await _pump(
      tester,
      _Videos([
        VideoPage(
          items: [
            _video('a'),
            _video('b', featured: true, duration: const Duration(seconds: 4)),
          ],
        ),
      ]),
    );

    expect(
      find.bySemanticsLabel('Video a\n10 minutes, 35 seconds'),
      findsOneWidget,
    );
    expect(
      find.bySemanticsLabel('Video b\n4 seconds\nFeatured'),
      findsOneWidget,
    );
    expect(
      tester.getSemantics(find.byType(VideoCard).first),
      matchesSemantics(
        label: 'Video a\n10 minutes, 35 seconds',
        isButton: true,
        hasTapAction: true,
      ),
    );
    // "10:35" itself is not read out on top of the words.
    expect(find.bySemanticsLabel('10:35'), findsNothing);
    semantics.dispose();
  });

  testWidgets('a featured video wears the badge on its picture', (
    tester,
  ) async {
    await _pump(
      tester,
      _Videos([
        VideoPage(items: [_video('a', featured: true), _video('b')]),
      ]),
    );

    expect(_inCard(0, find.byType(FeaturedBadge)), findsOneWidget);
    expect(_inCard(1, find.byType(FeaturedBadge)), findsNothing);
  });

  testWidgets(
    'nothing published yet: the horse and the words, not a blank page',
    (tester) async {
      await _pump(tester, _Videos([const VideoPage(items: [])]));

      expect(find.byType(EmptyView), findsOneWidget);
      expect(find.text(_l10n(tester).videosEmpty), findsOneWidget);
      expect(find.byType(HorseWatermark), findsOneWidget);
    },
  );

  testWidgets(
    'offline is told apart from other failures, and retry asks again',
    (tester) async {
      final videos = _Videos([
        const ApiException(ApiErrorCode.offline, 'No connection'),
        VideoPage(items: _many(2)),
      ]);
      await _pump(tester, videos);

      expect(find.byType(OfflineView), findsOneWidget);
      expect(find.byType(ErrorView), findsNothing);

      await tester.tap(find.text(_l10n(tester).actionRetry));
      await _settle(tester);

      expect(videos.cursors, [null, null]);
      expect(find.byType(VideoCard), findsNWidgets(2));
    },
  );

  testWidgets('an answer this build cannot read ends in the error state', (
    tester,
  ) async {
    await _pump(tester, _Videos([const FormatException('bad body')]));

    expect(find.byType(ErrorView), findsOneWidget);
    expect(find.text(_l10n(tester).actionRetry), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('pulling down fetches the grid again', (tester) async {
    final videos = _Videos([
      VideoPage(items: _many(2)),
      VideoPage(
        items: [
          _video('v0', title: 'Fresh v0'),
          _video('v1'),
        ],
      ),
    ]);
    await _pump(tester, videos);

    await tester.fling(
      find.byType(VideoCard).first,
      const Offset(0, 400),
      1000,
    );
    await _settle(tester);
    await tester.pump(const Duration(seconds: 1));

    expect(videos.cursors, [null, null]);
    expect(find.text('Fresh v0'), findsOneWidget);
  });

  testWidgets('a refresh that fails keeps the videos and says why', (
    tester,
  ) async {
    final videos = _Videos([
      VideoPage(items: _many(2)),
      const ApiException(ApiErrorCode.offline, 'No connection'),
    ]);
    await _pump(tester, videos);

    await tester.fling(
      find.byType(VideoCard).first,
      const Offset(0, 400),
      1000,
    );
    await _settle(tester);
    await tester.pump(const Duration(seconds: 1));

    expect(find.byType(VideoCard), findsNWidgets(2));
    expect(find.byType(OfflineView), findsNothing);
    expect(find.text(_l10n(tester).errorOffline), findsOneWidget);
  });

  testWidgets(
    'the end of the grid asks for the next page, and a repeat is dropped',
    (tester) async {
      final videos = _Videos([
        VideoPage(items: _many(12), nextCursor: 'c1'),
        VideoPage(items: [_video('v11'), ..._many(2, from: 12)]),
      ]);
      await _pump(tester, videos);
      expect(videos.cursors, [
        null,
      ], reason: 'nothing more until the supporter scrolls');

      await tester.drag(find.byType(ListView), const Offset(0, -400));
      await _settle(tester);
      expect(videos.cursors, [null, 'c1']);

      await tester.drag(find.byType(ListView), const Offset(0, -5000));
      await _settle(tester);
      expect(find.text('Video v13'), findsOneWidget);
      expect(
        find.text('Video v11'),
        findsOneWidget,
        reason: 'one card per video',
      );
      expect(
        find.byType(VideoCardSkeleton),
        findsNothing,
        reason: 'nothing more to come',
      );
    },
  );

  testWidgets('a first page too short to scroll fetches the next by itself', (
    tester,
  ) async {
    final videos = _Videos([
      VideoPage(items: _many(2), nextCursor: 'c1'),
      VideoPage(items: _many(2, from: 2)),
    ]);
    await _pump(tester, videos);
    await _settle(tester);

    expect(videos.cursors, [null, 'c1']);
    expect(find.byType(VideoCard), findsNWidgets(4));
  });

  testWidgets('a next page that fails keeps the grid and offers to try again', (
    tester,
  ) async {
    final videos = _Videos([
      VideoPage(items: _many(12), nextCursor: 'c1'),
      const ApiException(ApiErrorCode.internal, 'Something went wrong.'),
      VideoPage(items: _many(2, from: 12)),
    ]);
    await _pump(tester, videos);

    await tester.drag(find.byType(ListView), const Offset(0, -5000));
    await _settle(tester);
    await tester.drag(find.byType(ListView), const Offset(0, -5000));
    await _settle(tester);

    final l10n = _l10n(tester);
    expect(find.text(l10n.errorGeneric), findsOneWidget);
    // Scrolling on does not hammer a connection that has just failed.
    expect(videos.cursors, [null, 'c1']);

    await tester.tap(find.widgetWithText(OutlinedButton, l10n.actionRetry));
    await _settle(tester);
    await tester.drag(find.byType(ListView), const Offset(0, -5000));
    await _settle(tester);

    expect(videos.cursors, [null, 'c1', 'c1']);
    expect(find.text('Video v13'), findsOneWidget);
    expect(find.text(l10n.errorGeneric), findsNothing);
  });

  testWidgets('a change of language fetches the titles again in the new one', (
    tester,
  ) async {
    final videos = _Videos([
      VideoPage(items: _many(2)),
      VideoPage(items: _many(2)),
    ]);
    await _pump(tester, videos);
    await tester.pumpWidget(_app(videos, locale: const Locale('ar')));
    await _settle(tester);

    expect(videos.locales, ['en', 'ar']);
  });

  testWidgets('opening a card plays it on its own screen', (tester) async {
    await _pump(
      tester,
      _Videos([
        VideoPage(items: [_video('a')]),
      ]),
    );

    await tester.tap(find.byType(VideoCard).first);
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));

    expect(find.byType(VideoPlayerScreen), findsOneWidget);
    expect(find.text('Video a'), findsOneWidget);
  });

  testWidgets('a video without a length shows none and says none', (
    tester,
  ) async {
    final semantics = tester.ensureSemantics();
    await _pump(
      tester,
      _Videos([
        VideoPage(items: [_video('a', duration: null), _video('b')]),
      ]),
    );

    expect(find.bySemanticsLabel('Video a'), findsOneWidget);
    expect(_inCard(0, find.textContaining(':')), findsNothing);
    expect(_inCard(1, find.text('10:35')), findsOneWidget);
    semantics.dispose();
  });

  testWidgets('a YouTube highlight plays on its own screen too, in the app', (
    tester,
  ) async {
    final semantics = tester.ensureSemantics();
    final youTube = FakeYouTubePlatform.install();
    await _pump(
      tester,
      _Videos([
        VideoPage(
          items: [
            _video(
              'a',
              duration: null,
              sourceUrl: 'https://youtu.be/Rpm1pksvWzA?si=share',
            ),
          ],
        ),
      ]),
    );

    // A card like any other: nothing on it says the video is somewhere else.
    expect(find.bySemanticsLabel('Video a'), findsOneWidget);
    expect(find.text('YouTube'), findsNothing);

    await tester.tap(find.byType(VideoCard).first);
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));

    expect(find.byType(VideoPlayerScreen), findsOneWidget);
    final host = youTube.hosts.single..emit(const ReadyEvent());
    expect(host.params.videoId, 'Rpm1pksvWzA');

    // The supporter taps the title on YouTube's picture.
    final page = Uri.parse('https://www.youtube.com/watch?v=Rpm1pksvWzA');
    host.tap(NavigationRequest(uri: page, element: PlayerElement.title));
    await tester.pump();

    expect(_browsed, [page], reason: 'over the app, in the in-app browser');
    expect(youTube.opened, isEmpty, reason: 'nothing leaves the app');
    semantics.dispose();
  });

  group('every language, both themes', () {
    for (final locale in AppLocalizations.supportedLocales) {
      for (final dark in [false, true]) {
        testWidgets(
          'renders in ${locale.languageCode}, ${dark ? 'night' : 'day'}',
          (tester) async {
            await _pump(
              tester,
              _Videos([
                VideoPage(
                  items: [
                    _video('a', featured: true),
                    _video(
                      'b',
                      title: 'عرض تجريبي للتطوير: بيغ باك باني — بث HLS متكيّف',
                    ),
                    _video(
                      'c',
                      duration: const Duration(
                        hours: 1,
                        minutes: 5,
                        seconds: 30,
                      ),
                    ),
                    _video(
                      'd',
                      featured: true,
                      duration: null,
                      sourceUrl: 'https://www.youtube.com/watch?v=Rpm1pksvWzA',
                    ),
                  ],
                ),
              ]),
              locale: locale,
              dark: dark,
            );
            expect(tester.takeException(), isNull);
            expect(find.byType(VideoCard), findsNWidgets(4));
            expect(find.text('1:05:30'), findsOneWidget);
          },
        );
      }
    }
  });

  testWidgets('fits a 320-point phone in Arabic at double text size', (
    tester,
  ) async {
    await _pump(
      tester,
      _Videos([
        VideoPage(
          items: [
            _video(
              'a',
              featured: true,
              title: 'عرض تجريبي للتطوير: بيغ باك باني — بث HLS متكيّف',
            ),
            _video('b'),
            // Featured, from YouTube, with no length: the website's highlights.
            _video(
              'c',
              featured: true,
              duration: null,
              sourceUrl: 'https://www.youtube.com/watch?v=Rpm1pksvWzA',
            ),
          ],
        ),
      ]),
      locale: const Locale('ar'),
      textScale: 2,
      width: 320,
    );
    expect(tester.takeException(), isNull);
    expect(_inCard(2, find.byType(FeaturedBadge)), findsOneWidget);
  });

  testWidgets('the error and empty states fit at double text size too', (
    tester,
  ) async {
    await _pump(
      tester,
      _Videos([const ApiException(ApiErrorCode.internal, 'x')]),
      locale: const Locale('ar'),
      textScale: 2,
      width: 320,
    );
    expect(tester.takeException(), isNull);

    await _pump(
      tester,
      _Videos([const VideoPage(items: [])]),
      locale: const Locale('he'),
      textScale: 2,
      width: 320,
    );
    expect(tester.takeException(), isNull);
  });
}
