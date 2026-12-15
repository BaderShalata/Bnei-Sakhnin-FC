// The framework's bundled Material and its localizations are deprecated in favour of
// package:material_ui. The app moves to it in one change, not a file at a time, so this
// test uses what the app uses.
// ignore_for_file: deprecated_member_use
import 'dart:async';

import 'package:flutter/gestures.dart' show HorizontalDragGestureRecognizer;
import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/design_system/app_theme.dart';
import 'package:sakhnin_mobile/design_system/floodlight.dart';
import 'package:sakhnin_mobile/features/videos/data/video.dart';
import 'package:sakhnin_mobile/features/videos/presentation/video_player_screen.dart';
import 'package:sakhnin_mobile/l10n/app_localizations.dart';

import 'package:video_player/video_player.dart';
import 'package:youtube_player/youtube_player.dart'
    show PlayerState, VideoData, YoutubeError, YoutubePlayer;
import 'package:youtube_player_platform_interface/youtube_player_platform_interface.dart'
    show
        ErrorEvent,
        NavigationRequest,
        PlayerElement,
        PlayerMethod,
        ReadyEvent,
        StateChangeEvent,
        TickEvent;

import 'support/fake_youtube_platform.dart';

/// The player screen over a fake player: the states a real stream will not produce on
/// demand — slow to start, stalled, failed, finished — and what the supporter can do in
/// each. Every wait has an end and every failure a way on.

/// A player the test drives. It starts when the test says, and fails when it says.
class _Playback extends ValueNotifier<VideoPlayerValue>
    implements VideoPlayback {
  _Playback() : super(const VideoPlayerValue.uninitialized());

  final _started = Completer<void>();
  int plays = 0;
  int pauses = 0;
  final seeks = <Duration>[];
  bool disposed = false;

  /// The platform has the stream and knows its length.
  void ready({Duration duration = const Duration(minutes: 10, seconds: 35)}) {
    value = value.copyWith(
      isInitialized: true,
      duration: duration,
      size: const Size(1280, 720),
    );
    _started.complete();
  }

  void update(VideoPlayerValue next) => value = next;

  @override
  Future<void> initialize() => _started.future;

  @override
  Future<void> play() async {
    plays++;
    value = value.copyWith(isPlaying: true, isCompleted: false);
  }

  @override
  Future<void> pause() async {
    pauses++;
    if (!disposed) value = value.copyWith(isPlaying: false);
  }

  @override
  Future<void> seekTo(Duration position) async {
    seeks.add(position);
    value = value.copyWith(position: position, isCompleted: false);
  }

  @override
  Future<void> dispose() async {
    disposed = true;
    super.dispose();
  }

  @override
  Widget view() => const ColoredBox(key: Key('picture'), color: Colors.blue);
}

/// Hands out a fresh fake per start, and remembers them in order.
class _Players {
  final made = <_Playback>[];
  final sources = <Uri>[];

  _Playback get current => made.last;

  VideoPlayback make(Uri source) {
    sources.add(source);
    final playback = _Playback();
    made.add(playback);
    return playback;
  }
}

const _description = 'A public test stream for development, not club footage.';

Video _video({bool fallback = false, String? description = _description}) =>
    Video(
      id: 'v1',
      title: 'DEV DEMO: Big Buck Bunny — adaptive HLS stream',
      description: description,
      sourceUrl: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
      duration: const Duration(minutes: 10, seconds: 35),
      publishedAt: DateTime.utc(2026, 11, 28, 18),
      locale: fallback ? 'ar' : 'en',
      isFallbackLocale: fallback,
      isFeatured: true,
    );

/// A highlight from the club website: a YouTube video, with no recorded length.
Video _highlight({
  String sourceUrl = 'https://www.youtube.com/watch?v=Rpm1pksvWzA',
  String? description,
}) => Video(
  id: 'h1',
  title: 'Highlights: Bnei Sakhnin v Hapoel Be\'er Sheva',
  description: description,
  sourceUrl: sourceUrl,
  duration: null,
  publishedAt: DateTime.utc(2026, 12, 6, 20),
  locale: 'en',
  isFallbackLocale: false,
);

/// One of YouTube's related videos, as a thumbnail on its end screen links to it.
const _relatedId = 'dQw4w9WgXcQ';
final _relatedLink = Uri.parse(
  'https://www.youtube.com/watch?v=$_relatedId&feature=emb_rel_end',
);

/// Pages the in-app browser was asked to open, instead of opening them.
class _Browser {
  final opened = <Uri>[];

  Future<bool> open(Uri uri) async {
    opened.add(uri);
    return true;
  }
}

/// Lets what YouTube's player said reach the screen. It arrives through a stream, a
/// microtask after the test's pump has decided there is no frame to draw, so a second
/// pump draws it.
Future<void> _heard(WidgetTester tester) async {
  await tester.pump();
  await tester.pump();
}

/// The app going to the background, as the platform reports it, and coming back.
void _hide(WidgetTester tester) => tester.binding
  ..handleAppLifecycleStateChanged(AppLifecycleState.inactive)
  ..handleAppLifecycleStateChanged(AppLifecycleState.hidden)
  ..handleAppLifecycleStateChanged(AppLifecycleState.paused);

void _show(WidgetTester tester) => tester.binding
  ..handleAppLifecycleStateChanged(AppLifecycleState.hidden)
  ..handleAppLifecycleStateChanged(AppLifecycleState.inactive)
  ..handleAppLifecycleStateChanged(AppLifecycleState.resumed);

/// YouTube's player says where it is, a few times a second while it plays.
TickEvent _tick(double seconds) => TickEvent(
  currentTime: seconds,
  loadedFraction: 0.5,
  duration: 185,
  volume: 100,
  muted: false,
);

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

/// Opens the player over a page of its own, as a card in the grid does, so leaving it is
/// a real pop.
///
/// [padding] is the view's safe area, as a notch or a home indicator makes it.
Future<void> _open(
  WidgetTester tester,
  _Players players, {
  Video? video,
  Locale locale = const Locale('en'),
  bool dark = false,
  double textScale = 1,
  double width = 360,
  double height = 800,
  FakeViewPadding padding = FakeViewPadding.zero,
  _Browser? browser,
}) async {
  tester.view.physicalSize = Size(width, height);
  tester.view.devicePixelRatio = 1;
  tester.view.padding = padding;
  tester.view.viewPadding = padding;
  addTearDown(tester.view.reset);
  final navigator = GlobalKey<NavigatorState>();
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        youTubeLinkOpenerProvider.overrideWithValue(
          (browser ?? _Browser()).open,
        ),
      ],
      child: MaterialApp(
        navigatorKey: navigator,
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
        home: const Scaffold(body: Text('grid')),
      ),
    ),
  );
  unawaited(
    navigator.currentState!.push(
      MaterialPageRoute<void>(
        builder: (_) => VideoPlayerScreen(
          video: video ?? _video(),
          playbackFor: players.make,
        ),
      ),
    ),
  );
  await tester.pump();
  await tester.pump(const Duration(seconds: 1));
}

AppLocalizations _l10n(WidgetTester tester) =>
    AppLocalizations.of(tester.element(find.byType(VideoPlayerScreen)))!;

/// The control-row button, found by what it says rather than by its icon, since the big
/// mark in the picture can show the same icon.
Finder _button(String tooltip) => find.ancestor(
  of: find.byTooltip(tooltip),
  matching: find.byType(IconButton),
);

void main() {
  setUpAll(_loadBundledFonts);

  testWidgets('loads behind the tifo, then plays by itself', (tester) async {
    final semantics = tester.ensureSemantics();
    final players = _Players();
    await _open(tester, players);
    final l10n = _l10n(tester);

    expect(players.sources.single.toString(), _video().sourceUrl);
    expect(find.byType(TifoLoader), findsOneWidget);
    expect(find.bySemanticsLabel(l10n.videoLoading), findsOneWidget);
    // The length the club recorded, before the stream has said its own.
    expect(find.text('0:00'), findsOneWidget);
    expect(find.text('10:35'), findsOneWidget);
    expect(
      tester.widget<IconButton>(_button(l10n.videoPlay)).onPressed,
      isNull,
    );

    players.current.ready();
    await tester.pump();

    expect(
      players.current.plays,
      1,
      reason: 'opening a video is asking to watch it',
    );
    expect(find.byKey(const Key('picture')), findsOneWidget);
    expect(find.byType(TifoLoader), findsNothing);
    expect(_button(l10n.videoPause), findsOneWidget);
    semantics.dispose();
  });

  testWidgets(
    'pause shows the big play mark; the picture plays again when tapped',
    (tester) async {
      final players = _Players();
      await _open(tester, players);
      players.current.ready();
      await tester.pump();
      final l10n = _l10n(tester);

      await tester.tap(_button(l10n.videoPause));
      await tester.pump();
      expect(players.current.pauses, 1);
      expect(_button(l10n.videoPlay), findsOneWidget);
      expect(find.byIcon(Icons.play_arrow_rounded), findsNWidgets(2));

      await tester.tap(find.byKey(const Key('picture')));
      await tester.pump();
      expect(players.current.plays, 2);
      expect(find.byIcon(Icons.play_arrow_rounded), findsNothing);
    },
  );

  testWidgets('the clock and the scrubber run left to right in Arabic too', (
    tester,
  ) async {
    final players = _Players();
    await _open(tester, players, locale: const Locale('ar'));
    players.current.ready();
    await tester.pump();

    expect(
      Directionality.of(tester.element(find.byType(Slider))),
      TextDirection.ltr,
      reason: 'media time never mirrors',
    );
    expect(
      tester.getCenter(find.text('0:00')).dx,
      lessThan(tester.getCenter(find.text('10:35')).dx),
    );
    expect(
      tester.getCenter(_button(_l10n(tester).videoPause)).dx,
      lessThan(tester.getCenter(find.byType(Slider)).dx),
      reason: 'play sits at the left, where the timeline starts',
    );
  });

  testWidgets('the scrubber moves the picture to where it is let go', (
    tester,
  ) async {
    final players = _Players();
    await _open(tester, players);
    players.current.ready();
    await tester.pump();

    await tester.tap(find.byType(Slider));
    await tester.pump();

    final seek = players.current.seeks.single;
    // The middle of the track is the middle of the video, give or take the thumb.
    expect(seek.inSeconds, inInclusiveRange(240, 395));
    expect(find.text(videoClockFor(seek)), findsOneWidget);
  });

  testWidgets('the scrubber says where playback is, in words', (tester) async {
    final semantics = tester.ensureSemantics();
    final players = _Players();
    await _open(tester, players);
    players.current.ready();
    players.current.update(
      players.current.value.copyWith(
        position: const Duration(minutes: 1, seconds: 5),
      ),
    );
    await tester.pump();

    // Name and value on the one node, so they are read together.
    final node = tester.getSemantics(
      find.bySemanticsLabel(_l10n(tester).videoSeek),
    );
    expect(node.label, _l10n(tester).videoSeek);
    expect(node.value, '1 minute, 5 seconds of 10 minutes, 35 seconds');
    final data = node.getSemanticsData();
    expect(data.hasAction(SemanticsAction.increase), isTrue);
    expect(data.hasAction(SemanticsAction.decrease), isTrue);
    semantics.dispose();
  });

  testWidgets(
    'waiting for more of the stream shows the tifo; a stall ends in an error',
    (tester) async {
      final players = _Players();
      await _open(tester, players);
      final playback = players.current..ready();
      await tester.pump();

      playback.update(playback.value.copyWith(isBuffering: true));
      await tester.pump();
      expect(find.byType(TifoLoader), findsOneWidget);
      expect(find.text(_l10n(tester).videoPlaybackError), findsNothing);

      await tester.pump(VideoPlayerScreen.stallTimeout);
      await tester.pump();

      expect(find.text(_l10n(tester).videoPlaybackError), findsOneWidget);
      expect(find.text(_l10n(tester).actionRetry), findsOneWidget);
      expect(
        find.byType(TifoLoader),
        findsNothing,
        reason: 'never a dead spinner',
      );
      expect(playback.disposed, isTrue);
    },
  );

  testWidgets('a moment of waiting is not an error', (tester) async {
    final players = _Players();
    await _open(tester, players);
    final playback = players.current..ready();
    await tester.pump();

    playback.update(playback.value.copyWith(isBuffering: true));
    await tester.pump(VideoPlayerScreen.stallTimeout ~/ 2);
    playback.update(playback.value.copyWith(isBuffering: false));
    await tester.pump(VideoPlayerScreen.stallTimeout);

    expect(find.text(_l10n(tester).videoPlaybackError), findsNothing);
    expect(playback.disposed, isFalse);
  });

  testWidgets('a stream that never starts ends in an error, not a spinner', (
    tester,
  ) async {
    final players = _Players();
    await _open(tester, players);

    await tester.pump(VideoPlayerScreen.startTimeout);
    await tester.pump();

    expect(find.text(_l10n(tester).videoPlaybackError), findsOneWidget);
    expect(find.byType(TifoLoader), findsNothing);
    expect(players.current.disposed, isTrue);
  });

  testWidgets('a failure offers a retry that picks up where it stopped', (
    tester,
  ) async {
    final players = _Players();
    await _open(tester, players);
    final first = players.current..ready();
    await tester.pump();
    first.update(first.value.copyWith(position: const Duration(minutes: 2)));
    await tester.pump();

    first.update(const VideoPlayerValue.erroneous('Source error'));
    await tester.pump();
    final l10n = _l10n(tester);
    expect(find.text(l10n.videoPlaybackError), findsOneWidget);
    expect(first.disposed, isTrue);

    await tester.tap(find.text(l10n.actionRetry));
    await tester.pump();
    expect(players.made, hasLength(2));
    expect(find.byType(TifoLoader), findsOneWidget);

    final second = players.current..ready();
    await tester.pump();
    await tester.pump();
    expect(second.seeks, [const Duration(minutes: 2)]);
    expect(second.plays, 1);
    expect(find.text(l10n.videoPlaybackError), findsNothing);
  });

  testWidgets('a failure mid-play does not move the page below', (
    tester,
  ) async {
    final players = _Players();
    await _open(tester, players);
    final playback = players.current..ready();
    await tester.pump();
    final title = find.text(_video().title);
    final before = tester.getTopLeft(title).dy;

    playback.update(const VideoPlayerValue.erroneous('Source error'));
    await tester.pump();

    expect(find.text(_l10n(tester).videoPlaybackError), findsOneWidget);
    expect(tester.getTopLeft(title).dy, before);
  });

  testWidgets('a stream that fails to open says so straight away', (
    tester,
  ) async {
    final players = _Players();
    await _open(tester, players);

    players.current._started.completeError(
      PlatformException(code: 'VideoError', message: 'Source error'),
    );
    await tester.pump();
    await tester.pump();

    expect(find.text(_l10n(tester).videoPlaybackError), findsOneWidget);
  });

  testWidgets('at the end, the replay mark plays it again from the start', (
    tester,
  ) async {
    final players = _Players();
    await _open(tester, players);
    final playback = players.current..ready();
    await tester.pump();

    playback.update(
      playback.value.copyWith(
        isPlaying: false,
        isCompleted: true,
        position: const Duration(minutes: 10, seconds: 35),
      ),
    );
    await tester.pump();
    final l10n = _l10n(tester);
    expect(find.byIcon(Icons.replay_rounded), findsNWidgets(2));

    await tester.tap(_button(l10n.videoReplay));
    await tester.pump();

    expect(playback.seeks.last, Duration.zero);
    expect(playback.plays, 2);
  });

  testWidgets('leaving the screen stops the sound and lets the player go', (
    tester,
  ) async {
    final players = _Players();
    await _open(tester, players);
    final playback = players.current..ready();
    await tester.pump();
    expect(playback.value.isPlaying, isTrue);

    await tester.pageBack();
    await tester.pump();
    expect(
      playback.pauses,
      greaterThanOrEqualTo(1),
      reason: 'paused as it starts to go',
    );
    await tester.pump(const Duration(seconds: 1));

    expect(find.byType(VideoPlayerScreen), findsNothing);
    expect(playback.disposed, isTrue);
  });

  testWidgets(
    'says what the video is: title, date, description, and the fallback',
    (tester) async {
      final players = _Players();
      await _open(
        tester,
        players,
        video: _video(fallback: true),
        locale: const Locale('ar'),
      );
      final l10n = _l10n(tester);

      expect(find.text(_video().title), findsOneWidget);
      expect(find.text(_description), findsOneWidget);
      expect(find.text(l10n.featured), findsOneWidget);
      expect(find.text(l10n.notAvailableInYourLanguage), findsOneWidget);
      final date = tester.widget<Text>(find.textContaining('2026'));
      expect(date.data, contains('28'));
      expect(
        date.data,
        isNot(matches(RegExp('[٠-٩۰-۹]'))),
        reason: 'Western digits',
      );
    },
  );

  testWidgets('without a description, nothing stands in for one', (
    tester,
  ) async {
    final players = _Players();
    await _open(tester, players, video: _video(description: null));

    expect(find.text(_description), findsNothing);
    expect(find.text(_video().title), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  group('every language, both themes', () {
    for (final locale in AppLocalizations.supportedLocales) {
      for (final dark in [false, true]) {
        testWidgets(
          'renders in ${locale.languageCode}, ${dark ? 'night' : 'day'}',
          (tester) async {
            final players = _Players();
            await _open(tester, players, locale: locale, dark: dark);
            players.current.ready();
            await tester.pump();
            expect(tester.takeException(), isNull);
            expect(find.byType(Slider), findsOneWidget);
          },
        );
      }
    }
  });

  testWidgets(
    'fits a 320-point phone in Arabic at double text size, playing or failed',
    (tester) async {
      final players = _Players();
      await _open(
        tester,
        players,
        locale: const Locale('ar'),
        textScale: 2,
        width: 320,
      );
      players.current.ready();
      await tester.pump();
      expect(tester.takeException(), isNull);

      players.current.update(const VideoPlayerValue.erroneous('Source error'));
      await tester.pump();
      expect(find.text(_l10n(tester).videoPlaybackError), findsOneWidget);
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets(
    'in landscape on a notched phone, the picture, its controls and the words '
    'keep clear of the notch',
    (tester) async {
      final players = _Players();
      // An iPhone on its side: the camera housing is a 47-point inset at one end.
      await _open(
        tester,
        players,
        width: 844,
        height: 390,
        padding: const FakeViewPadding(left: 47, right: 47, bottom: 21),
      );
      players.current.ready();
      await tester.pump();
      const left = 47.0, right = 844.0 - 47;

      final picture = tester.getRect(find.byKey(const Key('picture')));
      expect(picture.left, left);
      expect(picture.right, right);
      expect(
        tester.getRect(_button(_l10n(tester).videoPause)).left,
        greaterThanOrEqualTo(left),
      );
      expect(
        tester.getRect(find.text('10:35')).right,
        lessThanOrEqualTo(right),
      );
      // Below the fold on a phone this short, but laid out.
      final title = tester.getRect(
        find.text(_video().title, skipOffstage: false),
      );
      expect(title.left, greaterThanOrEqualTo(left));
      expect(title.right, lessThanOrEqualTo(right));
      expect(tester.takeException(), isNull);
    },
  );

  group("a YouTube video, as the club website's highlights are", () {
    late FakeYouTubePlatform youTube;
    setUp(() => youTube = FakeYouTubePlatform.install());

    testWidgets("plays on the screen in YouTube's player, not the platform's", (
      tester,
    ) async {
      final semantics = tester.ensureSemantics();
      final players = _Players();
      await _open(tester, players, video: _highlight());
      final l10n = _l10n(tester);

      expect(players.made, isEmpty, reason: 'a YouTube page is not a stream');
      final host = youTube.hosts.single;
      expect(host.params.videoId, 'Rpm1pksvWzA');
      expect(host.params.playerVars, isNot(contains('start')));
      expect(find.byKey(const Key('youtube-view')), findsOneWidget);
      expect(find.byType(TifoLoader), findsOneWidget);
      expect(find.bySemanticsLabel(l10n.videoLoading), findsOneWidget);
      expect(
        find.byType(Slider),
        findsNothing,
        reason: "YouTube's own controls, not the app's",
      );
      expect(find.text(_highlight().title), findsOneWidget);

      host.emit(const ReadyEvent());
      await tester.pump();

      expect(
        host.count(PlayerMethod.playVideo),
        1,
        reason: 'opening a video is asking to watch it',
      );
      expect(find.byType(TifoLoader), findsNothing);
      expect(youTube.opened, isEmpty, reason: 'nothing leaves the app');
      semantics.dispose();
    });

    for (final locale in AppLocalizations.supportedLocales) {
      testWidgets(
        "YouTube's controls and captions are in ${locale.languageCode}",
        (tester) async {
          await _open(tester, _Players(), video: _highlight(), locale: locale);

          final vars = youTube.current.params.playerVars;
          expect(vars, containsPair('hl', locale.languageCode));
          expect(vars, containsPair('cc_lang_pref', locale.languageCode));
          expect(tester.takeException(), isNull);
        },
      );
    }

    for (final error in [
      YoutubeError.videoNotFound,
      YoutubeError.notEmbeddable,
    ]) {
      testWidgets(
        'a video YouTube will not show (${error.name}) says so, with no retry',
        (tester) async {
          await _open(tester, _Players(), video: _highlight());
          final host = youTube.current..emit(const ReadyEvent());
          await tester.pump();

          host.emit(ErrorEvent(error));
          await tester.pump();

          final l10n = _l10n(tester);
          expect(find.text(l10n.videoUnavailable), findsOneWidget);
          expect(
            find.text(l10n.actionRetry),
            findsNothing,
            reason: 'trying again cannot help',
          );
          expect(find.byType(TifoLoader), findsNothing);
          expect(host.disposed, isTrue);
          expect(find.byKey(const Key('youtube-view')), findsNothing);
        },
      );
    }

    testWidgets('a player that never loads ends in an error, not a spinner', (
      tester,
    ) async {
      await _open(tester, _Players(), video: _highlight());
      final first = youTube.current;

      await tester.pump(VideoPlayerScreen.startTimeout);
      await tester.pump();

      final l10n = _l10n(tester);
      expect(find.text(l10n.videoPlaybackError), findsOneWidget);
      expect(find.byType(TifoLoader), findsNothing);
      expect(first.disposed, isTrue);

      await tester.tap(find.text(l10n.actionRetry));
      await tester.pump();
      expect(youTube.hosts, hasLength(2));
      expect(youTube.current.params.playerVars, isNot(contains('start')));
      expect(find.byType(TifoLoader), findsOneWidget);
    });

    testWidgets(
      'a failure mid-play offers a retry that picks up where it was',
      (tester) async {
        await _open(tester, _Players(), video: _highlight());
        final first = youTube.current
          ..emit(const ReadyEvent())
          ..emit(const StateChangeEvent(PlayerState.playing))
          ..emit(_tick(42.6));
        await tester.pump();
        final title = find.text(_highlight().title);
        final before = tester.getTopLeft(title).dy;

        first.emit(const ErrorEvent(YoutubeError.html5Error));
        await tester.pump();
        final l10n = _l10n(tester);
        expect(find.text(l10n.videoPlaybackError), findsOneWidget);
        expect(first.disposed, isTrue);
        expect(
          tester.getTopLeft(title).dy,
          before,
          reason: 'the page below does not move',
        );

        await tester.tap(find.text(l10n.actionRetry));
        await tester.pump();
        final second = youTube.current;
        expect(youTube.hosts, hasLength(2));
        expect(second.params.playerVars, containsPair('start', 42));
        expect(find.byType(TifoLoader), findsOneWidget);

        second.emit(const ReadyEvent());
        await tester.pump();
        expect(second.count(PlayerMethod.playVideo), 1);
        expect(find.byType(TifoLoader), findsNothing);
        expect(find.text(l10n.videoPlaybackError), findsNothing);
      },
    );

    testWidgets('leaving the screen stops the sound and lets the player go', (
      tester,
    ) async {
      await _open(tester, _Players(), video: _highlight());
      final host = youTube.current
        ..emit(const ReadyEvent())
        ..emit(const StateChangeEvent(PlayerState.playing));
      await tester.pump();

      await tester.pageBack();
      await tester.pump();
      expect(
        host.count(PlayerMethod.pauseVideo),
        1,
        reason: 'paused as it starts to go',
      );
      await tester.pump(const Duration(seconds: 1));

      expect(find.byType(VideoPlayerScreen), findsNothing);
      expect(host.disposed, isTrue);
    });

    testWidgets(
      'the sound stops while the app is hidden, and plays on when it is back',
      (tester) async {
        await _open(tester, _Players(), video: _highlight());
        final host = youTube.current
          ..emit(const ReadyEvent())
          ..emit(const StateChangeEvent(PlayerState.playing));
        await tester.pump();

        tester.binding
          ..handleAppLifecycleStateChanged(AppLifecycleState.inactive)
          ..handleAppLifecycleStateChanged(AppLifecycleState.hidden);
        expect(host.count(PlayerMethod.pauseVideo), 1);
        host.emit(const StateChangeEvent(PlayerState.paused));
        await tester.pump();

        tester.binding
          ..handleAppLifecycleStateChanged(AppLifecycleState.paused)
          ..handleAppLifecycleStateChanged(AppLifecycleState.hidden)
          ..handleAppLifecycleStateChanged(AppLifecycleState.inactive)
          ..handleAppLifecycleStateChanged(AppLifecycleState.resumed);
        expect(
          host.count(PlayerMethod.playVideo),
          2,
          reason: 'once to start, once on the way back',
        );
      },
    );

    testWidgets(
      'a video the supporter paused stays paused when the app is back',
      (tester) async {
        await _open(tester, _Players(), video: _highlight());
        final host = youTube.current
          ..emit(const ReadyEvent())
          ..emit(const StateChangeEvent(PlayerState.paused));
        await tester.pump();

        tester.binding
          ..handleAppLifecycleStateChanged(AppLifecycleState.inactive)
          ..handleAppLifecycleStateChanged(AppLifecycleState.hidden)
          ..handleAppLifecycleStateChanged(AppLifecycleState.inactive)
          ..handleAppLifecycleStateChanged(AppLifecycleState.resumed);

        expect(host.count(PlayerMethod.pauseVideo), 0);
        expect(host.count(PlayerMethod.playVideo), 1, reason: 'only the start');
      },
    );

    testWidgets(
      "keeps YouTube's smallest player on a 320-point phone, playing or failed",
      (tester) async {
        await _open(
          tester,
          _Players(),
          video: _highlight(),
          locale: const Locale('ar'),
          textScale: 2,
          width: 320,
        );
        final size = tester.getSize(find.byType(YoutubePlayer));
        expect(size.width, 320);
        expect(
          size.height,
          200,
          reason: 'a 16:9 frame would be 180, under the 200 YouTube asks for',
        );
        final host = youTube.current..emit(const ReadyEvent());
        await tester.pump();
        expect(tester.takeException(), isNull);

        host.emit(const ErrorEvent(YoutubeError.html5Error));
        await tester.pump();
        expect(find.text(_l10n(tester).videoPlaybackError), findsOneWidget);
        expect(tester.takeException(), isNull);
      },
    );

    testWidgets('a wide screen keeps the 16:9 frame', (tester) async {
      await _open(tester, _Players(), video: _highlight(), width: 400);
      final size = tester.getSize(find.byType(YoutubePlayer));
      expect(size.width, 400);
      expect(size.height, 225);
    });

    testWidgets(
      'in landscape on a notched phone, the player and the words keep clear of '
      'the notch',
      (tester) async {
        await _open(
          tester,
          _Players(),
          video: _highlight(),
          width: 844,
          height: 390,
          padding: const FakeViewPadding(left: 47, right: 47, bottom: 21),
        );
        const left = 47.0, right = 844.0 - 47;

        final player = tester.getRect(find.byType(YoutubePlayer));
        expect(player.left, left);
        expect(player.right, right);
        expect(player.height, greaterThanOrEqualTo(200), reason: "YouTube's");
        final title = tester.getRect(
          find.text(_highlight().title, skipOffstage: false),
        );
        expect(title.left, greaterThanOrEqualTo(left));
        expect(title.right, lessThanOrEqualTo(right));

        youTube.current.emit(const ErrorEvent(YoutubeError.html5Error));
        await _heard(tester);
        final failed = tester.getRect(
          find.text(_l10n(tester).videoPlaybackError),
        );
        expect(failed.left, greaterThanOrEqualTo(left));
        expect(failed.right, lessThanOrEqualTo(right));
        expect(tester.takeException(), isNull);
      },
    );

    testWidgets(
      "links in YouTube's player open over the app, in the in-app browser",
      (tester) async {
        final browser = _Browser();
        await _open(tester, _Players(), video: _highlight(), browser: browser);
        final host = youTube.current
          ..emit(const ReadyEvent())
          ..emit(const StateChangeEvent(PlayerState.playing));
        await _heard(tester);

        final links = [
          (PlayerElement.title, 'https://www.youtube.com/watch?v=Rpm1pksvWzA'),
          (PlayerElement.channel, 'https://www.youtube.com/@BneiSakhninFC'),
          (
            PlayerElement.youtubeLogo,
            'https://www.youtube.com/watch?v=Rpm1pksvWzA&feature=emb_logo',
          ),
          (
            PlayerElement.watchOnYoutube,
            'https://www.youtube.com/watch?v=Rpm1pksvWzA&feature=emb_imp_woyt',
          ),
          // A pop-up the page opened, from nothing YouTube's player could name.
          (PlayerElement.unknown, 'https://www.youtube.com/'),
        ];
        for (final (element, link) in links) {
          host.tap(NavigationRequest(uri: Uri.parse(link), element: element));
          await _heard(tester);
        }

        expect(browser.opened, [
          for (final (_, link) in links) Uri.parse(link),
        ]);
        expect(youTube.opened, isEmpty, reason: 'never out of the app');
        expect(
          host.count(PlayerMethod.loadVideoById),
          0,
          reason: 'none of them is a related video',
        );
        expect(
          host.count(PlayerMethod.pauseVideo),
          links.length,
          reason: 'the sound stops under the page',
        );
        expect(find.byType(VideoPlayerScreen), findsOneWidget);
      },
    );

    testWidgets(
      "YouTube's own buttons (share, watch later) work in the player",
      (tester) async {
        final browser = _Browser();
        await _open(tester, _Players(), video: _highlight(), browser: browser);
        final host = youTube.current..emit(const ReadyEvent());
        await _heard(tester);
        expect(host.params.interceptButtons, isTrue);

        host.tap(
          const NavigationRequest(
            uri: null,
            element: PlayerElement.shareButton,
            clickId: 7,
          ),
        );
        await _heard(tester);

        expect(host.resolved, {7: true}, reason: 'its panel opens in place');
        expect(browser.opened, isEmpty);
        expect(youTube.opened, isEmpty);
      },
    );

    testWidgets('a related video plays in place, and the details below become its own', (
      tester,
    ) async {
      final browser = _Browser();
      await _open(
        tester,
        _Players(),
        video: _highlight(description: _description),
        browser: browser,
      );
      final host = youTube.current
        ..emit(const ReadyEvent())
        ..emit(
          const StateChangeEvent(
            PlayerState.playing,
            videoData: VideoData(videoId: 'Rpm1pksvWzA', title: 'On YouTube'),
          ),
        );
      await _heard(tester);
      expect(find.text(_highlight().title), findsOneWidget);
      expect(find.text(_description), findsOneWidget);

      // A thumbnail YouTube's player names as a related video, on a link with nothing
      // else to say so: left to the package, it would open in the YouTube app.
      host.tap(
        NavigationRequest(
          uri: Uri.parse('https://www.youtube.com/watch?v=$_relatedId'),
          element: PlayerElement.relatedVideo,
        ),
      );
      await _heard(tester);
      expect(host.argumentsOf(PlayerMethod.loadVideoById), [
        [
          {'videoId': _relatedId},
        ],
      ]);
      expect(browser.opened, isEmpty);
      expect(youTube.opened, isEmpty);

      // YouTube says the related video is the one playing, before it has its title.
      host.emit(
        const StateChangeEvent(
          PlayerState.unStarted,
          videoData: VideoData(videoId: _relatedId),
        ),
      );
      await _heard(tester);
      expect(
        find.text(_highlight().title),
        findsNothing,
        reason: 'it is not the highlight',
      );
      expect(find.text(_description), findsNothing);
      expect(find.textContaining('2026'), findsNothing, reason: 'its date');

      host.emit(
        const StateChangeEvent(
          PlayerState.playing,
          videoData: VideoData(videoId: _relatedId, title: 'Goal of the month'),
        ),
      );
      await _heard(tester);
      expect(find.text('Goal of the month'), findsOneWidget);

      // Back to the highlight from YouTube's own related videos, marked by the link
      // alone.
      host.tap(
        NavigationRequest(
          uri: Uri.parse(
            'https://www.youtube.com/watch?v=Rpm1pksvWzA&feature=emb_rel_pause',
          ),
        ),
      );
      await _heard(tester);
      expect(host.argumentsOf(PlayerMethod.loadVideoById).last, [
        {'videoId': 'Rpm1pksvWzA'},
      ]);
      host.emit(
        const StateChangeEvent(
          PlayerState.playing,
          videoData: VideoData(videoId: 'Rpm1pksvWzA', title: 'On YouTube'),
        ),
      );
      await _heard(tester);
      expect(find.text(_highlight().title), findsOneWidget);
      expect(find.text(_description), findsOneWidget);
      expect(find.text('Goal of the month'), findsNothing);
      expect(browser.opened, isEmpty);
    });

    testWidgets(
      'a retry after a related video plays that video, from its own place',
      (tester) async {
        await _open(tester, _Players(), video: _highlight());
        final first = youTube.current
          ..emit(const ReadyEvent())
          ..emit(const StateChangeEvent(PlayerState.playing))
          ..emit(_tick(42.6))
          ..tap(
            NavigationRequest(
              uri: _relatedLink,
              element: PlayerElement.relatedVideo,
            ),
          );
        await _heard(tester);
        // Each message from the player arrives on its own, as the platform's do.
        first.emit(
          const StateChangeEvent(
            PlayerState.playing,
            videoData: VideoData(
              videoId: _relatedId,
              title: 'Goal of the month',
            ),
          ),
        );
        await _heard(tester);
        first.emit(_tick(30.4));
        await _heard(tester);

        first.emit(const ErrorEvent(YoutubeError.html5Error));
        await _heard(tester);
        final l10n = _l10n(tester);
        expect(find.text('Goal of the month'), findsOneWidget);
        await tester.tap(find.text(l10n.actionRetry));
        await _heard(tester);

        final second = youTube.current;
        expect(
          second.params.videoId,
          _relatedId,
          reason: 'the video that failed, not the highlight',
        );
        expect(second.params.playerVars, containsPair('start', 30));
        expect(find.text('Goal of the month'), findsOneWidget);
      },
    );

    testWidgets(
      "a related video that fails before it starts is retried from its beginning, "
      "not from the highlight's place",
      (tester) async {
        await _open(tester, _Players(), video: _highlight());
        youTube.current
          ..emit(const ReadyEvent())
          ..emit(const StateChangeEvent(PlayerState.playing))
          ..emit(_tick(42.6))
          ..emit(const ErrorEvent(YoutubeError.html5Error));
        await _heard(tester);
        final l10n = _l10n(tester);
        await tester.tap(find.text(l10n.actionRetry));
        await _heard(tester);
        final second = youTube.current;
        expect(second.params.playerVars, containsPair('start', 42));

        second
          ..emit(const ReadyEvent())
          ..emit(const StateChangeEvent(PlayerState.playing))
          ..emit(_tick(50.2))
          ..tap(
            NavigationRequest(
              uri: _relatedLink,
              element: PlayerElement.relatedVideo,
            ),
          );
        await _heard(tester);
        // The related video fails before YouTube's clock has moved off the highlight's
        // time, so no place in it is known.
        second.emit(
          const StateChangeEvent(
            PlayerState.unStarted,
            videoData: VideoData(videoId: _relatedId),
          ),
        );
        await _heard(tester);
        second.emit(const ErrorEvent(YoutubeError.html5Error));
        await _heard(tester);
        await tester.tap(find.text(l10n.actionRetry));
        await _heard(tester);

        expect(youTube.current.params.videoId, _relatedId);
        expect(youTube.current.params.playerVars, isNot(contains('start')));
      },
    );

    testWidgets(
      'an error and the place to pick up from survive scrolling a long '
      'description away and back',
      (tester) async {
        await _open(
          tester,
          _Players(),
          video: _highlight(
            description: List.filled(60, _description).join('\n\n'),
          ),
        );
        youTube.current
          ..emit(const ReadyEvent())
          ..emit(const StateChangeEvent(PlayerState.playing))
          ..emit(_tick(42.6))
          ..emit(const ErrorEvent(YoutubeError.html5Error));
        await _heard(tester);
        final l10n = _l10n(tester);
        expect(find.text(l10n.videoPlaybackError), findsOneWidget);

        final page = tester
            .state<ScrollableState>(find.byType(Scrollable))
            .position;
        page.jumpTo(page.maxScrollExtent);
        await _heard(tester);
        expect(page.pixels, greaterThan(2000), reason: 'far out of sight');
        expect(
          find.text(l10n.videoPlaybackError, skipOffstage: false),
          findsOneWidget,
          reason: 'kept while out of sight',
        );
        page.jumpTo(0);
        await _heard(tester);

        expect(
          youTube.hosts,
          hasLength(1),
          reason: 'the video does not start again by itself',
        );
        expect(find.text(l10n.videoPlaybackError), findsOneWidget);
        await tester.tap(find.text(l10n.actionRetry));
        await _heard(tester);
        expect(youTube.current.params.playerVars, containsPair('start', 42));
      },
    );

    testWidgets(
      "YouTube's player wins a drag across it, so its timeline follows the "
      'finger in the scrolling page',
      (tester) async {
        await _open(tester, _Players(), video: _highlight());

        expect(
          youTube.current.gestureRecognizers.map((factory) => factory.type),
          [HorizontalDragGestureRecognizer],
          reason: 'a drag up or down is still the page',
        );
      },
    );

    testWidgets(
      'hidden while it loads, it neither plays nor fails, and starts afresh '
      'when the app is back',
      (tester) async {
        await _open(tester, _Players(), video: _highlight());
        final first = youTube.current;

        _hide(tester);
        await _heard(tester);
        expect(first.disposed, isTrue);
        // YouTube's player would have finished loading in the background.
        first.emit(const ReadyEvent());
        await _heard(tester);
        expect(
          first.count(PlayerMethod.playVideo),
          0,
          reason: 'nobody hears it',
        );

        // Longer away than the deadline for the player to load.
        await tester.pump(const Duration(seconds: 30));
        _show(tester);
        await _heard(tester);

        final l10n = _l10n(tester);
        expect(
          find.text(l10n.videoPlaybackError),
          findsNothing,
          reason: 'being away is not a failed connection',
        );
        expect(youTube.hosts, hasLength(2), reason: 'a fresh start');
        expect(find.byType(TifoLoader), findsOneWidget);

        final second = youTube.current..emit(const ReadyEvent());
        await _heard(tester);
        expect(second.count(PlayerMethod.playVideo), 1);
        expect(find.byType(TifoLoader), findsNothing);
        await tester.pump(VideoPlayerScreen.startTimeout);
        expect(find.text(l10n.videoPlaybackError), findsNothing);
      },
    );

    testWidgets('a retry hidden while it loads keeps its place for later', (
      tester,
    ) async {
      await _open(tester, _Players(), video: _highlight());
      youTube.current
        ..emit(const ReadyEvent())
        ..emit(const StateChangeEvent(PlayerState.playing))
        ..emit(_tick(42.6))
        ..emit(const ErrorEvent(YoutubeError.html5Error));
      await _heard(tester);
      await tester.tap(find.text(_l10n(tester).actionRetry));
      await _heard(tester);

      _hide(tester);
      await _heard(tester);
      _show(tester);
      await _heard(tester);

      expect(youTube.hosts, hasLength(3));
      expect(youTube.current.params.playerVars, containsPair('start', 42));
    });

    testWidgets(
      'a link to YouTube with no video in it is not available, and never '
      "reaches the platform's player",
      (tester) async {
        final players = _Players();
        await _open(
          tester,
          players,
          video: _highlight(
            sourceUrl: 'https://www.youtube.com/@BneiSakhninFC',
          ),
        );
        final l10n = _l10n(tester);

        expect(players.made, isEmpty, reason: 'a YouTube page is not a stream');
        expect(youTube.hosts, isEmpty);
        expect(find.text(l10n.videoUnavailable), findsOneWidget);
        expect(
          find.text(l10n.actionRetry),
          findsNothing,
          reason: 'trying again cannot help',
        );
        await tester.pump(VideoPlayerScreen.startTimeout);
        expect(find.text(l10n.videoPlaybackError), findsNothing);
        expect(find.byType(TifoLoader), findsNothing);
        expect(find.text(_highlight().title), findsOneWidget);
      },
    );

    for (final link in [
      'https://music.youtube.com/watch?v=Rpm1pksvWzA',
      'https://www.youtube.com/watch/?v=Rpm1pksvWzA',
      'https://www.youtube.com/e/Rpm1pksvWzA',
    ]) {
      testWidgets("plays $link in YouTube's player", (tester) async {
        final players = _Players();
        await _open(tester, players, video: _highlight(sourceUrl: link));

        expect(players.made, isEmpty);
        expect(youTube.hosts.single.params.videoId, 'Rpm1pksvWzA');
      });
    }
  });
}

/// The clock as the player prints it, for a position the test computed.
String videoClockFor(Duration position) {
  final minutes = position.inMinutes;
  final seconds = position.inSeconds % 60;
  return '$minutes:${seconds.toString().padLeft(2, '0')}';
}
