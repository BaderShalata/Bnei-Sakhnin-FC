// The framework's bundled Material and its localizations are deprecated in favour of
// package:material_ui. The app moves to it in one change, not a file at a time, so this
// test uses what the app uses.
// ignore_for_file: deprecated_member_use
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/design_system/app_theme.dart';
import 'package:sakhnin_mobile/design_system/floodlight.dart';
import 'package:sakhnin_mobile/features/videos/data/video.dart';
import 'package:sakhnin_mobile/features/videos/presentation/video_player_screen.dart';
import 'package:sakhnin_mobile/l10n/app_localizations.dart';

import 'package:video_player/video_player.dart';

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
Future<void> _open(
  WidgetTester tester,
  _Players players, {
  Video? video,
  Locale locale = const Locale('en'),
  bool dark = false,
  double textScale = 1,
  double width = 360,
}) async {
  tester.view.physicalSize = Size(width, 800);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  final navigator = GlobalKey<NavigatorState>();
  await tester.pumpWidget(
    MaterialApp(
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
}

/// The clock as the player prints it, for a position the test computed.
String videoClockFor(Duration position) {
  final minutes = position.inMinutes;
  final seconds = position.inSeconds % 60;
  return '$minutes:${seconds.toString().padLeft(2, '0')}';
}
