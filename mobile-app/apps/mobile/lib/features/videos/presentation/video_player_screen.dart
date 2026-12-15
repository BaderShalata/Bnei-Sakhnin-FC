import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/foundation.dart' show Factory;
import 'package:flutter/gestures.dart'
    show HorizontalDragGestureRecognizer, OneSequenceGestureRecognizer;
// The framework's bundled Material library is deprecated in favour of package:material_ui.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
// DateFormat alone: intl's own TextDirection would shadow the framework's.
import 'package:intl/intl.dart' show DateFormat;
import 'package:sakhnin_tokens/sakhnin_tokens.dart';
import 'package:url_launcher/url_launcher.dart' show LaunchMode, launchUrl;
import 'package:video_player/video_player.dart';
import 'package:youtube_player/youtube_player.dart'
    show
        NavigationDecision,
        NavigationRequest,
        PlayerElement,
        ProgressBarColor,
        YoutubeError,
        YoutubePlayer,
        YoutubePlayerController,
        YoutubePlayerParams,
        YoutubePlayerValue;

import '../../../design_system/app_theme.dart';
import '../../../design_system/floodlight.dart';
import '../../../l10n/app_localizations.dart';
import '../../matches/presentation/next_match.dart' show Kickoff;
import '../data/video.dart';
import 'video_time.dart';

/// Opens a link from YouTube's player — the video's title, its channel, YouTube's logo,
/// "Watch on YouTube" — and says whether it opened.
///
/// In the platform's in-app browser (Safari View Controller, Custom Tabs): over the app
/// rather than out of it, so closing it is coming back to the video. A provider so a test
/// can record what the player asked to open instead of opening anything.
final youTubeLinkOpenerProvider = Provider<Future<bool> Function(Uri uri)>(
  (ref) =>
      (uri) => launchUrl(uri, mode: LaunchMode.inAppBrowserView),
);

/// What the player screen needs from a player.
///
/// The app's is the video_player package's controller ([VideoPlayback.network]), on the
/// platforms' own players. A widget test hands in a fake, because a test has no platform
/// player to drive and the states worth testing (stalled, failed, finished) are exactly the
/// ones a real stream will not produce on demand.
abstract class VideoPlayback implements Listenable {
  VideoPlayerValue get value;
  Future<void> initialize();
  Future<void> play();
  Future<void> pause();
  Future<void> seekTo(Duration position);
  Future<void> dispose();

  /// The picture itself.
  Widget view();

  static VideoPlayback network(Uri source) =>
      _ControllerPlayback(VideoPlayerController.networkUrl(source));
}

class _ControllerPlayback implements VideoPlayback {
  _ControllerPlayback(this._controller);

  final VideoPlayerController _controller;

  @override
  VideoPlayerValue get value => _controller.value;

  @override
  void addListener(VoidCallback listener) => _controller.addListener(listener);

  @override
  void removeListener(VoidCallback listener) =>
      _controller.removeListener(listener);

  @override
  Future<void> initialize() => _controller.initialize();

  @override
  Future<void> play() => _controller.play();

  @override
  Future<void> pause() => _controller.pause();

  @override
  Future<void> seekTo(Duration position) => _controller.seekTo(position);

  @override
  Future<void> dispose() => _controller.dispose();

  @override
  Widget view() => VideoPlayer(_controller);
}

/// The player is a dark screen in both themes, as a screen should be: the picture is the
/// only light in it. Its controls take the night theme's pairs, built once per language.
final _nightThemes = <String, ThemeData>{};

ThemeData _screenTheme(BuildContext context) {
  final theme = Theme.of(context);
  if (theme.brightness == Brightness.dark) return theme;
  final locale = Localizations.localeOf(context);
  return _nightThemes[locale.languageCode] ??= AppTheme.dark(locale);
}

/// One video: the picture with its controls, then what it is.
///
/// It plays as soon as it can, because opening a video is asking to watch it. Every wait
/// has an end: a stream that does not start, or stops for longer than a supporter would
/// sit through, becomes an error with a way to try again — on a crowded stadium network
/// the connection rarely fails outright, it crawls, and a loader that spins for ever is the
/// one thing this screen must never show. Playback stops when the screen goes, and the
/// player pauses with the app.
///
/// A YouTube video, as every highlight from the club website is, plays here too, in
/// YouTube's own embedded player rather than the platform's ([_YouTubePanel]): the
/// supporter watches it in the app, not in the YouTube app. A link to YouTube with no video
/// in it that the app can read never reaches the platform's player: the screen says the
/// video is not available.
///
/// In landscape the picture and the words stay inside the left and right safe area, clear
/// of a notch; the dark band behind the picture runs edge to edge.
class VideoPlayerScreen extends StatefulWidget {
  const VideoPlayerScreen({
    super.key,
    required this.video,
    this.playbackFor = VideoPlayback.network,
  });

  final Video video;

  /// Makes the player for a stream: the platform's in the app, a fake in tests.
  final VideoPlayback Function(Uri source) playbackFor;

  /// How long a stream, or YouTube's player, may take to start before the screen says it
  /// will not.
  static const startTimeout = Duration(seconds: 25);

  /// How long playback may wait for more of the stream before it counts as stalled.
  static const stallTimeout = Duration(seconds: 20);

  @override
  State<VideoPlayerScreen> createState() => _VideoPlayerScreenState();
}

class _VideoPlayerScreenState extends State<VideoPlayerScreen> {
  /// The YouTube video this is, when it is one. Its panel runs its own player; everything
  /// below about streams is then idle.
  late final String? _youTubeId = widget.video.youTubeId;

  /// A link to YouTube with no video the app can read in it: a channel, a playlist, a shape
  /// of link YouTube has not used before. No player here can play it. Handed to the
  /// platform's as a stream, it would fail with a word about the connection and a retry
  /// that can never work, so the screen says the video is not available instead.
  late final bool _notAVideo = _youTubeId == null && widget.video.isOnYouTube;

  /// The YouTube video playing when it is not the one opened: one of YouTube's related
  /// videos, chosen by the supporter in the player. The details below are then its own.
  ({String videoId, String title})? _related;

  VideoPlayback? _playback;

  /// Which start is current. A retry starts again, and an answer from an earlier attempt
  /// arriving late must not act on the new one.
  int _attempt = 0;
  bool _failed = false;

  /// Where a retry picks up: losing the supporter's place to a dropped connection would be
  /// a second failure on top of the first.
  Duration _resumeAt = Duration.zero;

  /// The deadline for the stream to start. A timer of the screen's own rather than
  /// `Future.timeout`, so leaving the screen can cancel it.
  Timer? _deadline;
  Timer? _stall;

  /// The thumb's position while it is held, in milliseconds. The picture moves when it is
  /// let go; until then the clock follows the finger.
  double? _scrubbing;

  @override
  void initState() {
    super.initState();
    if (_youTubeId == null && !_notAVideo) _start();
  }

  @override
  void dispose() {
    _cancelTimers();
    _release();
    super.dispose();
  }

  void _cancelTimers() {
    _deadline?.cancel();
    _deadline = null;
    _stall?.cancel();
    _stall = null;
  }

  Future<void> _start() async {
    final attempt = ++_attempt;
    // Read before the new player can report its own zero.
    final resumeAt = _resumeAt;
    try {
      // Inside the try: an address the player cannot take is a video that will not play,
      // and it ends in the same place as one that fails later.
      final playback = widget.playbackFor(Uri.parse(widget.video.sourceUrl));
      _playback = playback;
      playback.addListener(_onChange);
      _deadline = Timer(VideoPlayerScreen.startTimeout, () {
        _deadline = null;
        if (!_isCurrent(attempt)) return;
        debugPrint(
          'A video did not start within ${VideoPlayerScreen.startTimeout}',
        );
        _fail();
      });
      await playback.initialize();
      _deadline?.cancel();
      _deadline = null;
      if (!_isCurrent(attempt)) return;
      if (resumeAt > Duration.zero && resumeAt < playback.value.duration) {
        await playback.seekTo(resumeAt);
        if (!_isCurrent(attempt)) return;
      }
      await playback.play();
    } catch (error) {
      // A failure the platform reported, a stream that never answered, or anything else:
      // all of them end in the same place, with a way out.
      if (!_isCurrent(attempt)) return;
      debugPrint('A video failed to start: $error');
      _fail();
    }
  }

  bool _isCurrent(int attempt) => mounted && attempt == _attempt && !_failed;

  void _onChange() {
    final playback = _playback;
    if (playback == null || !mounted) return;
    final value = playback.value;
    if (value.hasError) {
      debugPrint('A video stopped with an error: ${value.errorDescription}');
      _fail();
      return;
    }
    if (value.isInitialized && value.position > Duration.zero) {
      _resumeAt = value.position;
    }
    final stalled = value.isInitialized && value.isPlaying && value.isBuffering;
    if (!stalled) {
      _stall?.cancel();
      _stall = null;
    } else {
      _stall ??= Timer(VideoPlayerScreen.stallTimeout, () {
        _stall = null;
        if (mounted && identical(_playback, playback)) _fail();
      });
    }
  }

  void _fail() {
    _cancelTimers();
    // The broken player goes now, so a stream that wakes up late cannot start talking
    // under an error message.
    _release();
    setState(() {
      _failed = true;
      _scrubbing = null;
    });
  }

  void _retry() {
    setState(() => _failed = false);
    _start();
  }

  void _release() {
    final playback = _playback;
    _playback = null;
    if (playback == null) return;
    playback.removeListener(_onChange);
    // Paused first, so the sound stops with the screen rather than whenever the platform
    // gets round to tearing its player down.
    unawaited(() async {
      try {
        await playback.pause();
      } catch (_) {
        // A player that cannot pause is about to be disposed anyway.
      }
      await playback.dispose();
    }());
  }

  Future<void> _toggle() async {
    final playback = _playback;
    if (playback == null || !playback.value.isInitialized) return;
    final value = playback.value;
    if (value.isPlaying) {
      await playback.pause();
    } else {
      if (value.isCompleted) await playback.seekTo(Duration.zero);
      await playback.play();
    }
  }

  /// YouTube says which video its player is playing, and its title.
  void _onYouTubePlaying(String videoId, String title) {
    final related = videoId == _youTubeId
        ? null
        : (videoId: videoId, title: title);
    if (related != _related) setState(() => _related = related);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    // In landscape on a phone with a notch, the camera housing sits in the left or the
    // right inset. A list pads only along its own direction, so the sides are kept here.
    final safe = MediaQuery.paddingOf(context);
    final sides = EdgeInsets.only(left: safe.left, right: safe.right);
    return PopScope(
      // The sound stops as the screen starts to leave, not when it has finished going.
      onPopInvokedWithResult: (didPop, _) {
        if (didPop) unawaited(_playback?.pause());
      },
      child: Scaffold(
        appBar: AppBar(
          title: Text(l10n.videosTab),
          // Lit like every bar a supporter reaches from a section.
          flexibleSpace: const LitField(depth: 0.4),
        ),
        body: ListView(
          padding: EdgeInsetsDirectional.only(
            bottom: safe.bottom + SakhninTokens.space6,
          ),
          children: [
            Theme(
              data: _screenTheme(context),
              child: Material(
                color: SakhninTokens.standPageDark,
                // The dark band runs under the insets, edge to edge; the picture does not.
                child: Padding(
                  padding: sides,
                  child: switch (_youTubeId) {
                    final id? => _YouTubePanel(
                      videoId: id,
                      language: Localizations.localeOf(context).languageCode,
                      onPlaying: _onYouTubePlaying,
                    ),
                    null when _notAVideo => _PlaybackFailed(
                      message: l10n.videoUnavailable,
                      onRetry: null,
                      withControls: false,
                    ),
                    null when _failed => _PlaybackFailed(
                      message: l10n.videoPlaybackError,
                      onRetry: _retry,
                    ),
                    null => _panel(context),
                  },
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsetsDirectional.fromSTEB(
                SakhninTokens.space4,
                SakhninTokens.space5,
                SakhninTokens.space4,
                0,
              ).add(sides),
              child: switch (_related) {
                null => _VideoDetails(video: widget.video),
                (videoId: _, :final title) => _RelatedDetails(title: title),
              },
            ),
          ],
        ),
      ),
    );
  }

  Widget _panel(BuildContext context) {
    final playback = _playback;
    if (playback == null) return const SizedBox.shrink();
    return ListenableBuilder(
      listenable: playback,
      builder: (context, _) {
        final value = playback.value;
        return Column(
          children: [
            _Picture(playback: playback, value: value, onToggle: _toggle),
            _Controls(
              value: value,
              // Only a stream the app plays reaches this screen, and the admin form asks
              // for its length. Without one, the clock waits for the stream's own.
              recorded: widget.video.duration ?? Duration.zero,
              scrubbing: _scrubbing,
              onToggle: _toggle,
              onScrub: (ms) => setState(() => _scrubbing = ms),
              onScrubEnd: (ms) async {
                await playback.seekTo(Duration(milliseconds: ms.round()));
                if (mounted) setState(() => _scrubbing = null);
              },
            ),
          ],
        );
      },
    );
  }
}

/// Why a YouTube video is not playing.
enum _YouTubeFailure {
  /// Something that may pass: the player did not load, the connection dropped, YouTube had
  /// a fault of its own. Trying again is offered.
  transient,

  /// YouTube says the video is gone (removed or made private), or its owner keeps it out of
  /// other apps' players. Trying again cannot help, so it is not offered.
  unavailable,
}

/// A YouTube video, played in the screen by YouTube's own embedded player.
///
/// YouTube's terms let an app show its videos only in that player (the IFrame Player API),
/// with YouTube's controls and branding left as they are, so YouTube's controls are on the
/// picture (play, the timeline, quality, captions, fullscreen) and the app's control row,
/// which belongs to streams, does not appear. Otherwise it keeps the screen's rules: it
/// starts as soon as it is on screen, a player that has not loaded within
/// [VideoPlayerScreen.startTimeout] becomes an error with a way to try again, a retry picks
/// up where the supporter was, and the sound stops as the screen starts to leave and while
/// the app is hidden.
///
/// Nothing in the player takes the supporter out of the app ([_onNavigation]): a related
/// video plays here, and any other link opens over the app in the in-app browser.
///
/// YouTube now refuses an embed that does not say which app it is in (error 153); the
/// package sends the app's bundle or application id itself.
class _YouTubePanel extends ConsumerStatefulWidget {
  const _YouTubePanel({
    required this.videoId,
    required this.language,
    required this.onPlaying,
  });

  /// The video opened.
  final String videoId;

  /// The app's language, for YouTube's own controls and its captions. Read when the player
  /// is made: YouTube fixes both then.
  final String language;

  /// Told which video is playing, with its title as YouTube gives it (empty until it does),
  /// whenever YouTube says. Not always [videoId]: a related video the supporter chooses in
  /// the player plays here in its place.
  final void Function(String videoId, String title) onPlaying;

  @override
  ConsumerState<_YouTubePanel> createState() => _YouTubePanelState();
}

class _YouTubePanelState extends ConsumerState<_YouTubePanel>
    with AutomaticKeepAliveClientMixin {
  YoutubePlayerController? _controller;
  StreamSubscription<YoutubePlayerValue>? _changes;

  /// Whether YouTube's player has loaded. Until it has, the tifo says the video is coming;
  /// after, YouTube's own picture and controls do.
  bool _ready = false;

  _YouTubeFailure? _failure;

  /// The video playing, which a retry starts again: the one opened, or, from when YouTube
  /// says it is playing, a related video the supporter chose in the player.
  late String _videoId = widget.videoId;

  /// Where a retry picks up, and in which video: losing the supporter's place to a dropped
  /// connection would be a second failure on top of the first. Only that video picks it up;
  /// a related video chosen since starts from its beginning.
  ({String videoId, double seconds})? _resume;

  /// YouTube's clock when it said a different video was playing. Until the clock moves off
  /// it, it still tells the last video's time, which is no place in the new one.
  double? _clockAtSwitch;

  /// The deadline for the player to load, a timer of the panel's own so that leaving the
  /// screen cancels it.
  Timer? _deadline;

  late final AppLifecycleListener _lifecycle;

  /// Whether the video was playing when the app was hidden: it plays on when the app comes
  /// back, as a stream does.
  bool _playOnShow = false;

  /// Whether the player was let go because the app was hidden before it had loaded: it is
  /// made again when the app comes back.
  bool _restartOnShow = false;

  /// Kept when scrolled out of the list, whatever it shows. A long description scrolled
  /// past and back must not take the playing video, an error or a retry's place with it,
  /// and start the video again from the beginning.
  @override
  bool get wantKeepAlive => true;

  @override
  void initState() {
    super.initState();
    _lifecycle = AppLifecycleListener(onHide: _onHide, onShow: _onShow);
    _start();
  }

  @override
  void dispose() {
    _lifecycle.dispose();
    _release();
    super.dispose();
  }

  void _start() {
    final videoId = _videoId;
    final resumeAt = switch (_resume) {
      (videoId: final id, :final seconds) when id == videoId && seconds >= 1 =>
        // Whole seconds, so YouTube loads the video once, already at the place.
        seconds.floorToDouble(),
      _ => null,
    };
    final controller = YoutubePlayerController.fromVideoId(
      videoId: videoId,
      autoPlay: true,
      startSeconds: resumeAt,
      params: YoutubePlayerParams(
        interfaceLanguage: widget.language,
        captionLanguage: widget.language,
        // Captions as the supporter keeps them on YouTube rather than forced on: on a
        // highlight the automatic ones mostly transcribe the crowd.
        enableCaption: false,
        // Notes over the picture belong to old uploads.
        showVideoAnnotations: false,
        // When it ends, more from the same channel rather than anyone's videos.
        strictRelatedVideos: true,
        // The club's red on the timeline, not YouTube's white.
        color: ProgressBarColor.red,
      ),
      onNavigationRequest: _onNavigation,
    );
    _controller = controller;
    _ready = false;
    _clockAtSwitch = null;
    _changes = controller.listen(_onChange);
    _deadline = Timer(VideoPlayerScreen.startTimeout, () {
      _deadline = null;
      if (!mounted || !identical(_controller, controller) || _ready) return;
      debugPrint(
        'A YouTube video did not load within ${VideoPlayerScreen.startTimeout}',
      );
      _fail(_YouTubeFailure.transient);
    });
  }

  void _onChange(YoutubePlayerValue value) {
    final controller = _controller;
    if (!mounted || controller == null) return;
    // Which video this is comes first, so that a failure is put down to the right one.
    final playing = value.metaData;
    if (playing.videoId.isNotEmpty) {
      if (playing.videoId != _videoId) {
        _videoId = playing.videoId;
        _clockAtSwitch = controller.currentTime;
      }
      widget.onPlaying(playing.videoId, playing.title);
    }
    if (value.error != YoutubeError.none) {
      debugPrint('YouTube would not play a video: ${value.error}');
      _fail(switch (value.error) {
        YoutubeError.videoNotFound ||
        YoutubeError.notEmbeddable => _YouTubeFailure.unavailable,
        _ => _YouTubeFailure.transient,
      });
      return;
    }
    if (value.loadError case final error?) {
      debugPrint("YouTube's player did not load: ${error.description}");
      _fail(_YouTubeFailure.transient);
      return;
    }
    if (value.isReady && !_ready) {
      _deadline?.cancel();
      _deadline = null;
      setState(() => _ready = true);
    }
  }

  /// Where a tap on a link in YouTube's player goes: nowhere out of the app.
  ///
  /// Left to the package, every link but a related video would open in the YouTube app or
  /// the browser. Here a related video plays in place of this one, and any other link — the
  /// title, the channel, YouTube's logo, "Watch on YouTube", a share link, a pop-up — opens
  /// over the app in the in-app browser ([youTubeLinkOpenerProvider]). A tap on one of
  /// YouTube's own buttons (share, watch later) goes through, and its panel opens in the
  /// player. Nothing of YouTube's is hidden: its terms forbid it.
  NavigationDecision _onNavigation(NavigationRequest request) {
    final uri = request.uri;
    if (uri == null) return NavigationDecision.navigate;
    if (!mounted) return NavigationDecision.prevent;
    final related = _isRelated(request) ? youTubeVideoId(uri.toString()) : null;
    if (related != null) {
      _controller?.loadVideoById(videoId: related);
    } else {
      unawaited(_openLink(uri));
    }
    return NavigationDecision.prevent;
  }

  /// Whether a link in YouTube's player is to one of its related videos: a thumbnail on the
  /// pause or end screen, which YouTube marks with a `feature` of `emb_rel_pause`,
  /// `emb_rel_end` and the like.
  static bool _isRelated(NavigationRequest request) =>
      request.element == PlayerElement.relatedVideo ||
      RegExp(r'(?:^|&)feature=emb_rel').hasMatch(request.uri?.query ?? '');

  /// Opens [uri] over the app, with the video paused under it.
  Future<void> _openLink(Uri uri) async {
    // Only a web page opens over the app. Any other link belongs to another app, and would
    // take the supporter out of this one.
    if (!(uri.isScheme('https') || uri.isScheme('http'))) {
      debugPrint("A link in YouTube's player was not opened: $uri");
      return;
    }
    // The sound stops under the page, as it does when the app is hidden.
    _controller?.pauseVideo();
    final open = ref.read(youTubeLinkOpenerProvider);
    try {
      if (!await open(uri)) {
        debugPrint("A link in YouTube's player did not open: $uri");
      }
    } catch (error) {
      debugPrint("A link in YouTube's player did not open: $error");
    }
  }

  void _fail(_YouTubeFailure failure) {
    // The broken player goes now, so one that wakes up late cannot start talking under an
    // error message.
    _release();
    setState(() => _failure = failure);
  }

  void _retry() {
    setState(() => _failure = null);
    _start();
  }

  /// Lets the player go, keeping its place for a retry.
  void _release() {
    _deadline?.cancel();
    _deadline = null;
    final controller = _controller;
    _controller = null;
    if (controller == null) return;
    // Only a clock that has moved since this video started tells its own time.
    final time = controller.currentTime;
    if (time > 0 && time != _clockAtSwitch) {
      _resume = (videoId: _videoId, seconds: time);
    }
    unawaited(_changes?.cancel());
    _changes = null;
    controller.close();
  }

  void _onHide() {
    final controller = _controller;
    if (controller == null) return;
    if (!_ready) {
      // Still loading. Left to finish with the app away, it would start playing where
      // nobody asked for it, and its deadline would run out with nobody watching, to meet
      // the supporter coming back with a connection error that never was one. So it goes,
      // keeping its place, and is made again when the app is back.
      setState(() {
        _release();
        _restartOnShow = true;
      });
      return;
    }
    _playOnShow = controller.value.playerState.isActive;
    if (_playOnShow) controller.pauseVideo();
  }

  void _onShow() {
    if (_restartOnShow) {
      _restartOnShow = false;
      setState(_start);
      return;
    }
    if (_playOnShow) _controller?.playVideo();
    _playOnShow = false;
  }

  @override
  Widget build(BuildContext context) {
    super.build(context);
    final l10n = AppLocalizations.of(context)!;
    if (_failure case final failure?) {
      final unavailable = failure == _YouTubeFailure.unavailable;
      return _PlaybackFailed(
        message: unavailable ? l10n.videoUnavailable : l10n.videoPlaybackError,
        onRetry: unavailable ? null : _retry,
        withControls: false,
      );
    }
    final controller = _controller;
    return PopScope(
      // The sound stops as the screen starts to leave, not when it has finished going.
      onPopInvokedWithResult: (didPop, _) {
        if (didPop) _controller?.pauseVideo();
      },
      child: LayoutBuilder(
        builder: (context, constraints) {
          final width = constraints.maxWidth;
          // YouTube asks for a player at least 200 points each way. On the narrowest
          // phones a 16:9 frame is shorter than that, so there the picture is
          // letterboxed in a taller one.
          final aspect = width.isFinite && width > 0
              ? width / math.max(width * 9 / 16, _youTubeMinSide)
              : 16 / 9;
          return Stack(
            alignment: Alignment.center,
            children: [
              if (controller == null)
                // Let go while the app was hidden; made again when it is back.
                AspectRatio(
                  aspectRatio: aspect,
                  child: const ColoredBox(color: Colors.black),
                )
              else
                YoutubePlayer(
                  // A retry's player is a new one, with a view of its own.
                  key: ObjectKey(controller),
                  controller: controller,
                  aspectRatio: aspect,
                  backgroundColor: Colors.black,
                  gestureRecognizers: _youTubeGestures,
                  // It plays as soon as YouTube's player is ready, as a stream does. The
                  // package can wait until half the player is on screen, but it looks
                  // once, as the screen arrives: on iOS the screen slides in from the
                  // edge, and the player would be judged off screen and never start. It is
                  // the first thing on a screen opened to watch it, and on screen by the
                  // time it plays.
                  autoPlayWhenVisible: false,
                ),
              if (!_ready)
                Semantics(
                  // Its own node, so the announcement is not merged into the page around
                  // it.
                  container: true,
                  liveRegion: true,
                  label: l10n.videoLoading,
                  child: const TifoLoader(excludeSemantics: true),
                ),
            ],
          );
        },
      ),
    );
  }
}

/// The smallest player YouTube allows, in points, across and down.
const _youTubeMinSide = 200.0;

/// What YouTube's player wins from the page around it: a drag across the picture, so its
/// timeline follows the finger. Otherwise the page's scrolling holds every touch until the
/// finger lifts, and a scrub lands only on release. A drag up or down still scrolls.
const Set<Factory<OneSequenceGestureRecognizer>> _youTubeGestures = {
  Factory<HorizontalDragGestureRecognizer>(HorizontalDragGestureRecognizer.new),
};

/// The 16:9 frame: the picture letterboxed inside it, the tifo while it loads or waits,
/// and the big play mark while it is paused.
class _Picture extends StatelessWidget {
  const _Picture({
    required this.playback,
    required this.value,
    required this.onToggle,
  });

  final VideoPlayback playback;
  final VideoPlayerValue value;
  final VoidCallback onToggle;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final ready = value.isInitialized;
    final waiting = !ready || value.isBuffering;
    // A stream with no picture size yet (or audio only) keeps the frame's own shape.
    final aspect = ready && value.size.width > 0 && value.size.height > 0
        ? value.aspectRatio
        : 16 / 9;

    return AspectRatio(
      aspectRatio: 16 / 9,
      child: Stack(
        fit: StackFit.expand,
        children: [
          const ColoredBox(color: Colors.black),
          if (ready)
            Center(
              child: AspectRatio(aspectRatio: aspect, child: playback.view()),
            ),
          // Tapping the picture plays and pauses it, as on every player. Silent to a
          // screen reader: the play button below says the same and says what it does.
          if (ready)
            ExcludeSemantics(
              child: GestureDetector(
                behavior: HitTestBehavior.opaque,
                onTap: onToggle,
              ),
            ),
          if (waiting)
            Center(
              child: Semantics(
                // Its own node, so the announcement is not merged into the page around it.
                container: true,
                liveRegion: true,
                label: l10n.videoLoading,
                child: const TifoLoader(excludeSemantics: true),
              ),
            )
          else if (!value.isPlaying)
            Center(
              child: _BigPlay(
                icon: value.isCompleted
                    ? Icons.replay_rounded
                    : Icons.play_arrow_rounded,
                onPressed: onToggle,
              ),
            ),
        ],
      ),
    );
  }
}

class _BigPlay extends StatelessWidget {
  const _BigPlay({required this.icon, required this.onPressed});

  final IconData icon;
  final VoidCallback onPressed;

  static const double size = 64;

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
    child: Material(
      color: Colors.black.withValues(alpha: 0.55),
      shape: const CircleBorder(),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onPressed,
        child: SizedBox(
          width: size,
          height: size,
          child: Icon(icon, size: SakhninTokens.iconLg, color: Colors.white),
        ),
      ),
    ),
  );
}

/// The control row's height: one touch target, and the step beneath it.
const _controlsHeight = kMinInteractiveDimension + SakhninTokens.space1;

/// Play or pause, the clock, and the scrubber. Left to right in every language: media time
/// never mirrors.
class _Controls extends StatelessWidget {
  const _Controls({
    required this.value,
    required this.recorded,
    required this.scrubbing,
    required this.onToggle,
    required this.onScrub,
    required this.onScrubEnd,
  });

  final VideoPlayerValue value;

  /// The length the club recorded, shown until the stream says its own.
  final Duration recorded;
  final double? scrubbing;
  final VoidCallback onToggle;
  final ValueChanged<double> onScrub;
  final ValueChanged<double> onScrubEnd;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final ready = value.isInitialized;

    // The stream's own length once it is known, to the nearest second, so a 634.6-second
    // stream reads 10:35 like its card.
    final total = ready && value.duration > Duration.zero
        ? Duration(seconds: (value.duration.inMilliseconds / 1000).round())
        : recorded;
    final seekable = ready && value.duration > Duration.zero;
    final maxMs = math.max(
      1.0,
      (seekable ? value.duration : total).inMilliseconds.toDouble(),
    );
    final positionMs = scrubbing ?? value.position.inMilliseconds.toDouble();
    final buffered = value.buffered.fold<int>(
      0,
      (end, range) => math.max(end, range.end.inMilliseconds),
    );

    final figures = theme.textTheme.labelMedium!.copyWith(
      fontFamily: SakhninTokens.fontFamilyLatin.first,
      fontFamilyFallback: SakhninTokens.fontFamilyLatin.skip(1).toList(),
      fontFeatures: const [FontFeature.tabularFigures()],
      color: scheme.onSurface,
    );
    // Both clocks get the room of the longest reading, so the scrubber does not twitch as
    // 9:59 becomes 10:00.
    final room = _widthOf(
      context,
      videoClock(total).replaceAll(RegExp(r'\d'), '0'),
      figures,
    );

    final String toggleLabel;
    final IconData toggleIcon;
    if (value.isPlaying) {
      toggleLabel = l10n.videoPause;
      toggleIcon = Icons.pause_rounded;
    } else if (value.isCompleted) {
      toggleLabel = l10n.videoReplay;
      toggleIcon = Icons.replay_rounded;
    } else {
      toggleLabel = l10n.videoPlay;
      toggleIcon = Icons.play_arrow_rounded;
    }

    return Directionality(
      textDirection: TextDirection.ltr,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: _controlsHeight),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(
            SakhninTokens.space1,
            0,
            SakhninTokens.space4,
            SakhninTokens.space1,
          ),
          child: Row(
            children: [
              IconButton(
                tooltip: toggleLabel,
                onPressed: ready ? onToggle : null,
                color: scheme.onSurface,
                icon: Icon(toggleIcon),
              ),
              ExcludeSemantics(
                child: SizedBox(
                  width: room,
                  child: Text(
                    videoClock(Duration(milliseconds: positionMs.round())),
                    textAlign: TextAlign.end,
                    maxLines: 1,
                    softWrap: false,
                    style: figures,
                  ),
                ),
              ),
              Expanded(
                child: SliderTheme(
                  data: SliderTheme.of(context).copyWith(
                    activeTrackColor: scheme.primary,
                    thumbColor: scheme.primary,
                    inactiveTrackColor: scheme.onSurface.withValues(
                      alpha: 0.24,
                    ),
                    secondaryActiveTrackColor: scheme.onSurface.withValues(
                      alpha: 0.5,
                    ),
                    overlayColor: scheme.primary.withValues(alpha: 0.16),
                    // The clock beside it already says where the thumb is.
                    showValueIndicator: ShowValueIndicator.never,
                  ),
                  child: Slider(
                    // The slider's own label, so its name and its value are one node to a
                    // screen reader rather than two things read separately.
                    label: l10n.videoSeek,
                    value: positionMs.clamp(0, maxMs),
                    max: maxMs,
                    secondaryTrackValue: buffered.toDouble().clamp(0, maxMs),
                    onChanged: seekable ? onScrub : null,
                    onChangeEnd: seekable ? onScrubEnd : null,
                    semanticFormatterCallback: (ms) => l10n.videoPositionOf(
                      spokenVideoDuration(
                        l10n,
                        Duration(milliseconds: ms.round()),
                      ),
                      spokenVideoDuration(l10n, total),
                    ),
                  ),
                ),
              ),
              ExcludeSemantics(
                child: SizedBox(
                  width: room,
                  child: Text(
                    videoClock(total),
                    maxLines: 1,
                    softWrap: false,
                    style: figures.copyWith(
                      color: theme.extension<SakhninColours>()!.onSurfaceMuted,
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  static double _widthOf(BuildContext context, String text, TextStyle style) {
    final painter = TextPainter(
      text: TextSpan(text: text, style: style),
      textDirection: TextDirection.ltr,
      textScaler: MediaQuery.textScalerOf(context),
      maxLines: 1,
    )..layout();
    final width = painter.width.ceilToDouble() + 1;
    painter.dispose();
    return width;
  }
}

/// In place of the picture when it will not play: what happened, and the way on.
///
/// At least as tall as what it replaces — the picture and its controls together, or
/// YouTube's player alone — so the page below does not jump when a video fails mid-play,
/// and taller when the supporter's text size needs it: the message is never clipped to fit
/// a shape.
class _PlaybackFailed extends StatelessWidget {
  const _PlaybackFailed({
    required this.message,
    required this.onRetry,
    this.withControls = true,
  });

  final String message;

  /// Null when trying again cannot help, as with a video YouTube says is gone: a button
  /// that only fails again is worse than none.
  final VoidCallback? onRetry;

  /// Whether it replaces a stream's picture and the app's control row below it. YouTube's
  /// player has its controls on the picture, and is never shorter than YouTube's smallest.
  final bool withControls;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    return LayoutBuilder(
      builder: (context, constraints) => ConstrainedBox(
        constraints: BoxConstraints(
          // As tall as what it replaces, so the page below does not move.
          minHeight: withControls
              ? constraints.maxWidth * 9 / 16 + _controlsHeight
              : math.max(constraints.maxWidth * 9 / 16, _youTubeMinSide),
        ),
        child: Center(
          child: Padding(
            padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  Icons.error_outline,
                  color: theme.colorScheme.error,
                  size: SakhninTokens.iconLg,
                ),
                const SizedBox(height: SakhninTokens.space2),
                Semantics(
                  liveRegion: true,
                  child: Text(
                    message,
                    textAlign: TextAlign.center,
                    style: theme.textTheme.bodyMedium,
                  ),
                ),
                if (onRetry case final retry?) ...[
                  const SizedBox(height: SakhninTokens.space3),
                  OutlinedButton(
                    onPressed: retry,
                    child: Text(l10n.actionRetry),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// What the video is: its title, when it was published, and the club's words about it.
class _VideoDetails extends StatelessWidget {
  const _VideoDetails({required this.video});

  final Video video;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final l10n = AppLocalizations.of(context)!;
    final description = video.description?.trim() ?? '';
    // The month by name, in the app's language, with Western digits, as the article byline
    // sets its date.
    final date = Kickoff.westernDigits(
      DateFormat.yMMMd(
        Localizations.localeOf(context).languageCode,
      ).format(video.publishedAt.toLocal()),
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(video.title, style: theme.textTheme.headlineSmall),
        const SizedBox(height: SakhninTokens.space2),
        Wrap(
          spacing: SakhninTokens.space2,
          runSpacing: SakhninTokens.space1,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            Text(
              date,
              style: theme.textTheme.labelMedium?.copyWith(
                color: colours.onSurfaceMuted,
              ),
            ),
            if (video.isFeatured)
              Text(
                l10n.featured,
                style: theme.textTheme.labelMedium?.copyWith(
                  color: theme.colorScheme.primary,
                  fontWeight: FontWeight.w700,
                ),
              ),
          ],
        ),
        if (video.isFallbackLocale) ...[
          const SizedBox(height: SakhninTokens.space2),
          // Said out loud rather than left to look like a bug, as the news does.
          Row(
            children: [
              Icon(
                Icons.translate,
                size: SakhninTokens.iconXs,
                color: colours.onSurfaceMuted,
              ),
              const SizedBox(width: SakhninTokens.space1),
              Flexible(
                child: Text(
                  l10n.notAvailableInYourLanguage,
                  style: theme.textTheme.labelSmall?.copyWith(
                    color: colours.onSurfaceMuted,
                  ),
                ),
              ),
            ],
          ),
        ],
        if (description.isNotEmpty) ...[
          const SizedBox(height: SakhninTokens.space4),
          Text(description, style: theme.textTheme.bodyLarge),
        ],
      ],
    );
  }
}

/// What a related video chosen in YouTube's player is, as far as YouTube says: its title,
/// or nothing until YouTube gives one. The date, the club's words and the rest are the
/// opened highlight's, and under another video they would say it was that one.
class _RelatedDetails extends StatelessWidget {
  const _RelatedDetails({required this.title});

  final String title;

  @override
  Widget build(BuildContext context) => title.isEmpty
      ? const SizedBox.shrink()
      : Text(title, style: Theme.of(context).textTheme.headlineSmall);
}
