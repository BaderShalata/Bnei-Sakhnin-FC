import 'dart:async';

import 'package:flutter/foundation.dart' show ValueListenable;
// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter/services.dart'
    show HapticFeedback, SystemUiOverlayStyle;
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../design_system/brand.dart';
import '../../l10n/app_localizations.dart';
import 'intro_layout.dart';
import 'intro_memory.dart';
import 'intro_scene.dart';
import 'intro_script.dart';

/// The launch intro, laid over the app while the session restores.
///
/// [child] is the app's first screen, built underneath from the start, so that whatever it
/// fetches is on its way while the intro plays; it is kept off the screen until the
/// hand-off, so the intro's frames are the only ones drawn. The intro plays its own length
/// and no longer: if the session is known early ([ready]), the intro still finishes; if it
/// is not known when the intro ends, the intro rests on the crest and the club's name,
/// which is the splash, until it is. Then it hands off: the crest travels to the header's
/// crest ([crestTarget], a key on the shell's [HeaderCrest]) as the app shows through, or,
/// with no target (the sign-in screen has no header crest), the intro crossfades away.
///
/// A tap anywhere skips to the end. Reduce Motion and Remove animations get the still cut:
/// the crest crossfades in and the app crossfades in after it, with nothing moving.
///
/// The child keeps its place in the tree for the life of the app, so removing the intro
/// does not rebuild the screen beneath it.
class LaunchIntro extends ConsumerStatefulWidget {
  const LaunchIntro({
    super.key,
    required this.ready,
    this.crestTarget,
    required this.child,
    this.fullEveryLaunch = introPlaysFullEveryLaunch,
  });

  /// Plays the full cut on every cold start without waiting for the device's memory of
  /// which build last saw it. See [introPlaysFullEveryLaunch].
  final bool fullEveryLaunch;

  /// Whether the app beneath is ready to be shown: the session has been restored, or found
  /// to be absent.
  final bool ready;

  /// The header crest the intro's crest lands on. Null for a first screen without one.
  final GlobalKey? crestTarget;

  final Widget child;

  /// On the intro's layer while it is on screen.
  static const overlayKey = ValueKey<String>('launch.intro');

  /// How long the intro waits to learn which build last played the full cut. Spent inside
  /// the blank beat at the start, so a quick answer costs nothing; only a keychain slower
  /// than this gets the short cut.
  ///
  /// A second, not a frame or two. The first read of encrypted storage on Android sets up
  /// the keystore and routinely takes several hundred milliseconds — exactly on the fresh
  /// install the full cut exists for. At 160ms the emulator timed out on every launch, so
  /// the horse never kicked for anyone, and nothing was recorded to make the next launch
  /// different. A longer stand at the start once is the cheaper failure.
  static const memoryBudget = Duration(seconds: 1);

  @override
  ConsumerState<LaunchIntro> createState() => _LaunchIntroState();
}

class _LaunchIntroState extends ConsumerState<LaunchIntro>
    with TickerProviderStateMixin {
  late final AnimationController _show = AnimationController(vsync: this)
    ..addListener(_tick)
    ..addStatusListener(_showStatus);
  late final AnimationController _handOff = AnimationController(vsync: this)
    ..addStatusListener(_handOffStatus);
  final ValueNotifier<IntroFrame> _frame = ValueNotifier(const IntroFrame());

  /// Null while the device is waited for.
  IntroCut? _cut;
  bool _started = false;
  bool _showDone = false;
  bool _handingOff = false;
  bool _done = false;
  bool _building = false;

  /// How many of the ball's touches have been felt.
  int _felt = 0;
  Rect? _landing;
  IntroLayout? _layout;
  IntroAssets? _assets;

  final Stopwatch _waited = Stopwatch();

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final layout = IntroLayout.of(
      MediaQuery.sizeOf(context),
      MediaQuery.paddingOf(context),
    );
    if (_started) {
      if (layout != _layout) {
        _layout = layout;
        // The screen changed under the show — the window's real size arriving after the
        // first frame, insets, a rotation: the horse is cut again for it, which is quick.
        if (_assets != null) _assets = IntroAssets.of(layout);
      }
      return;
    }
    _started = true;
    _layout = layout;
    _building = true;
    try {
      // The crest is in the last picture of the show; decoding it now means it is there
      // when the ball drops into it.
      precacheImage(const AssetImage(BrandAsset.crest), context);
      if (MediaQuery.disableAnimationsOf(context)) {
        _start(IntroCut.still);
        return;
      }
      _waited.start();
      if (widget.fullEveryLaunch) {
        // Nothing to ask the device: the show plays whatever was seen before. This first
        // frame is the white in which the GPU gets ready for it.
        WidgetsBinding.instance.addPostFrameCallback((_) => _startFull());
        return;
      }
      unawaited(_chooseCut());
    } finally {
      _building = false;
    }
  }

  Future<void> _chooseCut() async {
    final version = ref.read(introVersionProvider);
    String? seen;
    var answered = false;
    try {
      seen = await ref
          .read(introMemoryProvider)
          .readSeenVersion()
          .timeout(LaunchIntro.memoryBudget);
      answered = true;
    } on Object {
      // A slow or failing keychain: the short cut, and nothing recorded, so the next launch
      // asks again (see chooseIntroCut).
    }
    if (!mounted || _cut != null) return;
    final cut = chooseIntroCut(
      reduceMotion: false,
      memoryAnswered: answered,
      seenVersion: seen,
      version: version,
      everyLaunch: widget.fullEveryLaunch,
    );
    _start(cut);
    if (cut == IntroCut.full) {
      // Recorded as it starts, not as it ends: a supporter who skips it, or whose phone
      // rings halfway through, has seen it.
      unawaited(
        ref
            .read(introMemoryProvider)
            .writeSeenVersion(version)
            .catchError((Object _) {}),
      );
    }
  }

  /// Starts the full cut once the window has its size. On Android the first frame can come
  /// before the window has been given one; the show is laid out on the screen, so it waits
  /// for a real screen — a frame or two, inside the white — rather than being laid out on
  /// nothing. A window that never gets a size gets the short cut instead of no intro.
  void _startFull([int attempt = 0]) {
    if (!mounted || _cut != null) return;
    if (_layout!.size.isEmpty) {
      if (attempt > 60) {
        _start(IntroCut.short);
        return;
      }
      WidgetsBinding.instance.addPostFrameCallback(
        (_) => _startFull(attempt + 1),
      );
      WidgetsBinding.instance.ensureVisualUpdate();
      return;
    }
    _start(IntroCut.full);
  }


  void _start(IntroCut cut) {
    // The horse, cut for this screen: a few path operations, done once.
    if (cut == IntroCut.full) _assets = IntroAssets.of(_layout!);
    if (_building) {
      _cut = cut;
    } else {
      setState(() => _cut = cut);
    }
    final show = IntroScript.show(cut);
    _show.duration = show;
    _handOff.duration = IntroScript.handOff(cut);
    // The time already spent waiting is part of the blank beat, not added to it.
    final beat = IntroScript.darkBeat(cut);
    final waited = _waited.elapsed < beat ? _waited.elapsed : beat;
    _waited.stop();
    _show.forward(
      from: show.inMicroseconds == 0
          ? 0
          : waited.inMicroseconds / show.inMicroseconds,
    );
  }

  void _tick() {
    final cut = _cut;
    if (cut == null) return;
    final ms = _show.value * IntroScript.show(cut).inMilliseconds;
    _frame.value = IntroScript.at(cut, ms);
    if (cut != IntroCut.full) return;
    // Each touch of the ball, felt: a light tap for the juggle, a firm one for the volley.
    // A skip jumps past the rest without a burst of them.
    final touches = IntroScript.touches;
    if (_felt < touches.length && ms >= touches[_felt].ms) {
      final touch = touches[_felt];
      while (_felt < touches.length && ms >= touches[_felt].ms) {
        _felt++;
      }
      if (ms - touch.ms < 100) {
        switch (touch.kind) {
          case IntroTouchKind.floor:
            break;
          case IntroTouchKind.toe:
          case IntroTouchKind.head:
            unawaited(HapticFeedback.lightImpact());
          case IntroTouchKind.strike:
            unawaited(HapticFeedback.mediumImpact());
        }
      }
    }
  }

  void _showStatus(AnimationStatus status) {
    if (status != AnimationStatus.completed) return;
    _showDone = true;
    _maybeHandOff();
  }

  void _handOffStatus(AnimationStatus status) {
    if (status == AnimationStatus.completed && mounted) {
      setState(() => _done = true);
      _assets = null;
    }
  }

  @override
  void didUpdateWidget(LaunchIntro old) {
    super.didUpdateWidget(old);
    if (widget.ready && !old.ready) _maybeHandOff();
  }

  void _maybeHandOff() {
    if (!_showDone || !widget.ready || _handingOff || _done) return;
    // The app comes back on screen now, under the page, so it is laid out and painted by
    // the time the page starts to fade off it.
    setState(() => _handingOff = true);
    // After this frame, when the screen beneath has been laid out and its header crest has
    // a place to be found at.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      setState(() => _landing = _cut == IntroCut.still ? null : _findLanding());
      _handOff.forward();
    });
    WidgetsBinding.instance.ensureVisualUpdate();
  }

  /// Where the header crest sits, in the intro's own coordinates, or null if there is none
  /// on screen to land on.
  Rect? _findLanding() {
    final target = widget.crestTarget?.currentContext?.findRenderObject();
    final self = context.findRenderObject();
    if (target is! RenderBox || self is! RenderBox) return null;
    if (!target.attached || !target.hasSize || !self.hasSize) return null;
    final rect =
        target.localToGlobal(Offset.zero, ancestor: self) & target.size;
    if (!(Offset.zero & self.size).overlaps(rect)) return null;
    return rect;
  }

  /// A tap anywhere: straight to the end, and on to the app if it is ready.
  void _skip() {
    if (_done) return;
    if (_handingOff) {
      _handOff.value = 1;
      return;
    }
    if (_cut == null) _start(IntroCut.short);
    _show.value = 1;
  }

  @override
  void dispose() {
    _show.dispose();
    _handOff.dispose();
    _frame.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Stack(
      fit: StackFit.expand,
      children: [
        // Built, laid out and fetching from the first frame, but not drawn under an intro
        // that covers it.
        Offstage(offstage: !_handingOff && !_done, child: widget.child),
        if (!_done) _overlay(context),
      ],
    );
  }

  Widget _overlay(BuildContext context) {
    final theme = Theme.of(context);
    final l10n = AppLocalizations.of(context)!;
    final palette = IntroPalette.of(theme);
    final layout = _layout!;
    final cut = _cut;
    final dark = theme.brightness == Brightness.dark;

    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: (dark ? SystemUiOverlayStyle.light : SystemUiOverlayStyle.dark)
          .copyWith(statusBarColor: const Color(0x00000000)),
      // The app beneath is built but not yet the screen: nothing in it can be reached, by
      // touch or by a screen reader, until the intro has gone.
      child: BlockSemantics(
        child: Semantics(
          key: LaunchIntro.overlayKey,
          container: true,
          // One label for the screen, the club's name; the steps of the animation are not
          // announced. A double tap skips it, as a tap does.
          label: l10n.appTitle,
          onTap: _skip,
          child: ExcludeSemantics(
            child: GestureDetector(
              behavior: HitTestBehavior.opaque,
              onTap: _skip,
              child: cut == null
                  // The blank beat while the device is waited for: the show's own ground,
                  // the colour of the launch window before it.
                  ? IntroWarmUp(palette: palette)
                  : IntroScene(
                      layout: layout,
                      cut: cut,
                      frame: _frame,
                      palette: palette,
                      assets: _assets,
                      handOff: _handingOff ? _handOff : null,
                      landing: _landing,
                    ),
            ),
          ),
        ),
      ),
    );
  }
}

/// A [ValueListenable] that is always [value]: the frame of a scene shown outside the
/// launch, such as the design-system showcase or a test.
class IntroStill implements ValueListenable<IntroFrame> {
  const IntroStill(this.value);

  @override
  final IntroFrame value;

  @override
  void addListener(VoidCallback listener) {}

  @override
  void removeListener(VoidCallback listener) {}
}
