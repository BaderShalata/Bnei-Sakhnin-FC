import 'dart:async';
import 'dart:math' as math;

// The framework's bundled Material library is deprecated in favour of package:material_ui.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
// DateFormat alone: intl's own TextDirection would shadow the framework's.
import 'package:intl/intl.dart' show DateFormat;
import 'package:sakhnin_tokens/sakhnin_tokens.dart';
import 'package:video_player/video_player.dart';

import '../../../design_system/app_theme.dart';
import '../../../design_system/floodlight.dart';
import '../../../l10n/app_localizations.dart';
import '../../matches/presentation/next_match.dart' show Kickoff;
import '../data/video.dart';
import 'video_time.dart';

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
class VideoPlayerScreen extends StatefulWidget {
  const VideoPlayerScreen({
    super.key,
    required this.video,
    this.playbackFor = VideoPlayback.network,
  });

  final Video video;

  /// Makes the player for a stream: the platform's in the app, a fake in tests.
  final VideoPlayback Function(Uri source) playbackFor;

  /// How long a stream may take to start before the screen says it will not.
  static const startTimeout = Duration(seconds: 25);

  /// How long playback may wait for more of the stream before it counts as stalled.
  static const stallTimeout = Duration(seconds: 20);

  @override
  State<VideoPlayerScreen> createState() => _VideoPlayerScreenState();
}

class _VideoPlayerScreenState extends State<VideoPlayerScreen> {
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
    _start();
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

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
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
            bottom: MediaQuery.paddingOf(context).bottom + SakhninTokens.space6,
          ),
          children: [
            Theme(
              data: _screenTheme(context),
              child: Material(
                color: SakhninTokens.standPageDark,
                child: _failed
                    ? _PlaybackFailed(onRetry: _retry)
                    : _panel(context),
              ),
            ),
            Padding(
              padding: const EdgeInsetsDirectional.fromSTEB(
                SakhninTokens.space4,
                SakhninTokens.space5,
                SakhninTokens.space4,
                0,
              ),
              child: _VideoDetails(video: widget.video),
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
              recorded: widget.video.duration,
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
/// At least as tall as the picture and its controls together, so the page below does not
/// jump when a video fails mid-play, and taller when the supporter's text size needs it:
/// the message is never clipped to fit a shape.
class _PlaybackFailed extends StatelessWidget {
  const _PlaybackFailed({required this.onRetry});

  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    return LayoutBuilder(
      builder: (context, constraints) => ConstrainedBox(
        constraints: BoxConstraints(
          minHeight: constraints.maxWidth * 9 / 16 + _controlsHeight,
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
                    l10n.videoPlaybackError,
                    textAlign: TextAlign.center,
                    style: theme.textTheme.bodyMedium,
                  ),
                ),
                const SizedBox(height: SakhninTokens.space3),
                OutlinedButton(
                  onPressed: onRetry,
                  child: Text(l10n.actionRetry),
                ),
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
