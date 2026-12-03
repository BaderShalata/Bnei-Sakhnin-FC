import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui' as ui;

// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../l10n/app_localizations.dart';
import 'app_theme.dart';

/// How this app moves: quickly, briefly, and only to explain a change.
///
/// A supporter checks a score on a bus. Motion here confirms that a tap landed or that
/// content just arrived — it is never the show. The one authored moment is the launch
/// intro; everything else is quiet. Every widget in this file goes still (or renders
/// instantly) when the OS asks for reduced motion, so feature code that uses these
/// primitives gets that behaviour without writing it.
///
/// Widget-test note: [PulsingDot] and [Shimmer] (and therefore [SkeletonCard] /
/// [SkeletonList]) repeat forever, as does `TifoLoader` (and therefore `LoadingView`), so
/// `pumpAndSettle` never settles while one is on screen — pump fixed durations instead.
/// [Entrance] and [Pressable] settle normally.

/// The shared motion vocabulary: durations from the design tokens, curves for entrances
/// and state changes, and the stagger rule for lists.
///
/// Use these instead of literal `Duration`s or ad-hoc curves so every screen accelerates
/// and settles the same way.
abstract final class Motion {
  const Motion._();

  /// Press feedback, hovers, anything the finger is still touching.
  static const Duration fast = SakhninTokens.durationFast;

  /// The default for entrances and state changes. When in doubt, this one.
  static const Duration base = SakhninTokens.durationNormal;

  /// Large-surface moves: sheets, heroes, anything spanning most of the screen.
  static const Duration slow = SakhninTokens.durationSlow;

  /// One cycle of a repeating effect ([PulsingDot]).
  static const Duration pulse = SakhninTokens.durationCelebration;

  /// One tifo card turning over: the unit every tifo timeline is built from.
  static const Duration tileTurn = SakhninTokens.durationTileTurn;

  /// A scoreboard digit rolling to its next value.
  static const Duration digitRoll = SakhninTokens.durationDigitRoll;

  /// The stand rail's lit seat gliding to the destination just chosen.
  static const Duration seatGlide = SakhninTokens.durationSeatGlide;

  /// The launch intro on the first launch after install or update.
  static const Duration introFull = SakhninTokens.durationIntroFull;

  /// The launch intro on every later launch.
  static const Duration introShort = SakhninTokens.durationIntroShort;

  /// [duration], or the reduced-motion cap when the OS asks for less motion — for a
  /// hand-rolled animation that should still happen, only faster. A moment that should
  /// not play at all under reduced motion (the intro) checks
  /// `MediaQuery.disableAnimationsOf` and does something else instead.
  static Duration adapt(BuildContext context, Duration duration) =>
      MediaQuery.disableAnimationsOf(context)
      ? SakhninTokens.durationReducedMotionCap
      : duration;

  /// Entrances: fast start, gentle landing (Material's emphasized-decelerate).
  static const Curve enter = Easing.emphasizedDecelerate;

  /// Everything that is not an entrance: symmetric, no overshoot.
  static const Curve standard = Easing.standard;

  /// How far apart consecutive list items begin their entrance.
  static const Duration staggerStep = Duration(milliseconds: 40);

  /// The most any item may wait. Item 30 must not sit invisible for over a second.
  static const Duration staggerCap = Duration(milliseconds: 400);

  /// How far a [Pressable] shrinks while held.
  static const double pressedScale = 0.97;

  /// The entrance delay for the item at [index]: `index * staggerStep`, capped at
  /// [staggerCap]. [Entrance] applies this itself — call it directly only when driving
  /// a hand-rolled controller.
  static Duration stagger(int index) {
    final delay = staggerStep * index;
    return delay > staggerCap ? staggerCap : delay;
  }
}

/// Fades a child in with a small slide-up when it first mounts.
///
/// Wrap cards, rows and sections that appear as a screen or its data arrives; pass the
/// item's list [index] so a column of them cascades instead of landing as one block.
/// Under reduced motion the child renders in place instantly.
class Entrance extends StatefulWidget {
  const Entrance({super.key, required this.child, this.index = 0});

  final Widget child;

  /// Position in a list, for staggering. Leave at 0 for a lone widget.
  final int index;

  @override
  State<Entrance> createState() => _EntranceState();
}

class _EntranceState extends State<Entrance>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late final Animation<double> _t;
  bool _started = false;

  @override
  void initState() {
    super.initState();
    final delay = Motion.stagger(widget.index);
    final total = delay + Motion.base;
    _controller = AnimationController(vsync: this, duration: total);
    // The delay is the leading silent stretch of one controller rather than a timer, so
    // disposal is a single dispose and tests can settle it.
    _t = CurvedAnimation(
      parent: _controller,
      curve: Interval(
        delay.inMilliseconds / total.inMilliseconds,
        1,
        curve: Motion.enter,
      ),
    );
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    if (MediaQuery.disableAnimationsOf(context)) {
      _controller.value = 1;
    } else {
      _controller.forward();
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return FadeTransition(
      opacity: _t,
      child: AnimatedBuilder(
        animation: _t,
        // A vertical slide only, so it needs no mirroring under RTL.
        builder: (context, child) => Transform.translate(
          offset: Offset(0, (1 - _t.value) * SakhninTokens.space6),
          child: child,
        ),
        child: widget.child,
      ),
    );
  }
}

/// Shrinks its child slightly while a pointer is down, confirming the touch registered.
///
/// Wrap any tappable card or tile — around the `InkWell`/`GestureDetector`, not inside
/// it. A [Listener] never enters the gesture arena, so the child's taps, long-presses and
/// ink ripples all behave exactly as before.
class Pressable extends StatefulWidget {
  const Pressable({super.key, required this.child});

  final Widget child;

  @override
  State<Pressable> createState() => _PressableState();
}

class _PressableState extends State<Pressable> {
  bool _down = false;

  @override
  Widget build(BuildContext context) {
    if (MediaQuery.disableAnimationsOf(context)) return widget.child;
    return Listener(
      onPointerDown: (_) => setState(() => _down = true),
      onPointerUp: (_) => setState(() => _down = false),
      onPointerCancel: (_) => setState(() => _down = false),
      child: AnimatedScale(
        scale: _down ? Motion.pressedScale : 1.0,
        duration: Motion.fast,
        curve: Motion.standard,
        child: widget.child,
      ),
    );
  }
}

/// A small circle that softly pulses its opacity — the "this is happening now" mark.
///
/// Place it beside a LIVE label or an in-progress score; the caller supplies any text, the
/// dot is deliberately silent to screen readers. Under reduced motion it holds steady at
/// full opacity.
class PulsingDot extends StatefulWidget {
  const PulsingDot({super.key, this.size = SakhninTokens.space2, this.color});

  final double size;

  /// Defaults to the theme's primary — the club red in both themes.
  final Color? color;

  @override
  State<PulsingDot> createState() => _PulsingDotState();
}

class _PulsingDotState extends State<PulsingDot>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late final Animation<double> _opacity;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(vsync: this, duration: Motion.pulse);
    _opacity = Tween<double>(
      begin: 0.35,
      end: 1,
    ).animate(CurvedAnimation(parent: _controller, curve: Motion.standard));
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // Checked on every dependency change, not once: reduced motion can be toggled while
    // the dot is on screen, and a pulse that keeps going after that is a broken promise.
    if (MediaQuery.disableAnimationsOf(context)) {
      _controller.stop();
      _controller.value = 1;
    } else if (!_controller.isAnimating) {
      _controller.repeat(reverse: true);
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ExcludeSemantics(
      child: FadeTransition(
        opacity: _opacity,
        child: Container(
          width: widget.size,
          height: widget.size,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: widget.color ?? Theme.of(context).colorScheme.primary,
          ),
        ),
      ),
    );
  }
}

/// Turns placeholder shapes into blank tifo cards and passes a quiet wave across them, to
/// say "content is on its way".
///
/// The skeleton rendition of the tifo mosaic. Wrap a subtree of boxes painted in
/// [Shimmer.baseColorOf]: the boxes are cut into the world's cards (the tifo tile and
/// gutter tokens) and, while loading, a band of lit cards steps across them one column at a
/// time from the reading start — a stand practising its wave — then rests before the next
/// pass. It mirrors under RTL, where the cards also hang from the right edge so a line of
/// them starts where an Arabic line starts. Under reduced motion the cards stay and the
/// wave does not.
///
/// It used to be a soft highlight sweeping in a loop. That is the generic skeleton, and a
/// shimmer loop on routine surfaces is exactly what this world refuses: loading here is
/// carried by the cards. Prefer [SkeletonCard]/[SkeletonList], whose bars sit exactly on
/// the card rows; reach for this directly when a screen needs its own silhouette.
class Shimmer extends StatefulWidget {
  const Shimmer({super.key, required this.child});

  final Widget child;

  /// The fill for placeholder shapes: the blank card. Solid (pre-blended onto the raised
  /// surface), so the wave can recolour it cleanly in either theme.
  static Color baseColorOf(BuildContext context) {
    final colours = Theme.of(context).extension<SakhninColours>()!;
    return Color.alphaBlend(
      // The same 12% muted wash the avatar placeholder uses: it separates from pure
      // white and near-black alike, where a surface-on-surface fill would vanish.
      colours.onSurfaceMuted.withValues(alpha: 0.12),
      colours.surfaceRaised,
    );
  }

  /// The lit face of a turning card: the club's red as a quiet wash over the raised
  /// surface, so the wave reads as cards turning rather than as a flash.
  static Color highlightColorOf(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    return Color.alphaBlend(
      theme.colorScheme.primary.withValues(alpha: 0.14),
      colours.surfaceRaised,
    );
  }

  @override
  State<Shimmer> createState() => _ShimmerState();
}

class _ShimmerState extends State<Shimmer> with SingleTickerProviderStateMixin {
  /// One pass and its rest. Long on purpose: the wave steps a card column at a time, and
  /// at this pace each step reads as cards turning rather than as a sweep.
  static final Duration _cycle = Motion.tileTurn * 10;

  /// The part of the cycle the wave is crossing; the rest is the pause between passes.
  static const _moving = 0.7;

  /// How many columns of cards are lit at once.
  static const _band = 3;

  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: _cycle,
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (MediaQuery.disableAnimationsOf(context)) {
      _controller.stop();
    } else if (!_controller.isAnimating) {
      _controller.repeat();
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final direction = Directionality.of(context);
    final cards = _TifoCardMask.at(MediaQuery.devicePixelRatioOf(context));

    var result = widget.child;
    if (!MediaQuery.disableAnimationsOf(context)) {
      final blank = Shimmer.baseColorOf(context);
      final lit = Shimmer.highlightColorOf(context);
      result = AnimatedBuilder(
        animation: _controller,
        builder: (context, child) => ShaderMask(
          blendMode: BlendMode.srcATop,
          shaderCallback: (bounds) =>
              _wave(bounds, _controller.value, direction, blank, lit),
          child: child,
        ),
        child: result,
      );
    }
    if (cards == null) return result;
    return ShaderMask(
      blendMode: BlendMode.dstIn,
      shaderCallback: (bounds) => cards.shaderFor(bounds, direction),
      child: result,
    );
  }

  /// The lit band at time [t]: whole card columns, hard-edged, so each step is a column of
  /// cards turning, never a gradient sliding.
  static Shader _wave(
    Rect bounds,
    double t,
    TextDirection direction,
    Color blank,
    Color lit,
  ) {
    if (bounds.width <= 0 || t >= _moving) {
      return LinearGradient(colors: [blank, blank]).createShader(bounds);
    }
    const pitch = SakhninTokens.tifoTile + SakhninTokens.tifoGutter;
    final columns = (bounds.width / pitch).ceil();
    final lead = (t / _moving * (columns + _band)).floor();
    var from = _unit(math.max(0, lead - _band) * pitch / bounds.width);
    var to = _unit(math.min(columns, lead) * pitch / bounds.width);
    if (direction == TextDirection.rtl) {
      final mirrored = 1 - to;
      to = 1 - from;
      from = mirrored;
    }
    return LinearGradient(
      colors: [blank, blank, lit, lit, blank, blank],
      stops: [0, from, from, to, to, 1],
    ).createShader(bounds);
  }

  static double _unit(double value) => value < 0 ? 0 : (value > 1 ? 1 : value);
}

/// One tifo card and its gutters as a tiny image, repeated across a skeleton to cut it
/// into cards.
///
/// Drawn once per screen density and kept: it is a few hundred bytes, and redrawing it per
/// frame would be the waste. If the engine cannot make it, skeletons simply go uncut — a
/// mask must never be the thing that takes a loading state down.
class _TifoCardMask {
  _TifoCardMask._(this.image, this.pixels);

  final ui.Image image;
  final int pixels;

  static const _pitch = SakhninTokens.tifoTile + SakhninTokens.tifoGutter;
  static final Map<int, _TifoCardMask?> _byPixels = <int, _TifoCardMask?>{};

  static _TifoCardMask? at(double devicePixelRatio) {
    final pixels = math.max(1, (_pitch * devicePixelRatio).round());
    return _byPixels.putIfAbsent(pixels, () => _draw(pixels));
  }

  static _TifoCardMask? _draw(int pixels) {
    try {
      final scale = pixels / _pitch;
      final recorder = ui.PictureRecorder();
      Canvas(recorder).drawRRect(
        RRect.fromRectAndRadius(
          Rect.fromLTWH(
            0,
            0,
            SakhninTokens.tifoTile * scale,
            SakhninTokens.tifoTile * scale,
          ),
          Radius.circular(SakhninTokens.tifoRadius * scale),
        ),
        Paint()..color = SakhninTokens.white,
      );
      final picture = recorder.endRecording();
      final image = picture.toImageSync(pixels, pixels);
      picture.dispose();
      return _TifoCardMask._(image, pixels);
    } on Object {
      return null;
    }
  }

  Shader shaderFor(Rect bounds, TextDirection direction) {
    final scale = _pitch / pixels;
    // Right-to-left, the cards hang from the right edge: the first whole card sits where
    // an Arabic line starts.
    final dx = direction == TextDirection.rtl
        ? (bounds.width - SakhninTokens.tifoTile) % _pitch
        : 0.0;
    return ImageShader(
      image,
      TileMode.repeated,
      TileMode.repeated,
      Float64List.fromList(<double>[
        scale, 0, 0, 0, //
        0, scale, 0, 0, //
        0, 0, 1, 0, //
        dx, 0, 0, 1,
      ]),
    );
  }
}

/// A card-shaped loading placeholder: the frame of a real card with rows of blank tifo
/// cards where its text will be.
///
/// Use one where a single known card is loading (a hero, a next-match panel); it keeps the
/// page's silhouette so content arriving does not reflow the screen. The frame is a themed
/// `Card`, so it matches the content card it stands in for in both themes.
///
/// Each bar is exactly one row of cards, and the bars land on every second card row, so
/// the [Shimmer] mask cuts every bar into one clean row — never a row and a sliver.
///
/// It drops bars to fit rather than overflowing: a short card standing in for a compact row
/// is a reasonable thing to ask for, and the first version answered it with a 26-pixel
/// yellow-striped overflow on a real screen. A placeholder that reports a layout error is
/// worse than no placeholder — it is the one widget guaranteed to be on screen while a
/// supporter waits.
class SkeletonCard extends StatelessWidget {
  const SkeletonCard({super.key, this.height = 96});

  final double height;

  /// The heading line, then the body: the rows dropped when space is tight are the least
  /// important ones.
  static const _widths = <double>[0.55, 0.9, 0.4];

  /// One row of cards.
  static const _bar = SakhninTokens.tifoTile;

  /// From one bar to the next: two card rows, so each bar starts on a row of the mask.
  static const _gap =
      (SakhninTokens.tifoTile + SakhninTokens.tifoGutter) * 2 - _bar;

  @override
  Widget build(BuildContext context) {
    const inset = SakhninTokens.space4;
    final available = height - inset * 2;

    // Nothing sensible to draw: the frame is shorter than its own padding. An empty frame
    // beats a clipped bar, and this is already a degenerate request.
    if (available <= 0) return SizedBox(height: height, child: const Card());

    var used = 0.0;
    var fits = 0;
    for (var i = 0; i < _widths.length; i++) {
      final next = used + (fits == 0 ? 0 : _gap) + _bar;
      if (next > available) break;
      used = next;
      fits++;
    }

    // Always draw something: below even one bar's worth of space, a single thin row of
    // cards scaled to what is left still reads as "loading" where an empty frame does not.
    final rows = fits == 0 ? 1 : fits;
    final barHeight = fits == 0 ? available.clamp(1.0, _bar) : _bar;

    return SizedBox(
      height: height,
      child: Card(
        child: Padding(
          padding: const EdgeInsetsDirectional.all(inset),
          child: LayoutBuilder(
            builder: (context, constraints) => Align(
              alignment: AlignmentDirectional.centerStart,
              child: Shimmer(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  // Anchored to the reading start, so the rows hang from the correct
                  // edge in Arabic and Hebrew.
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    for (var i = 0; i < rows; i++) ...[
                      if (i > 0) const SizedBox(height: _gap),
                      SizedBox(
                        width: _wholeCards(constraints.maxWidth * _widths[i]),
                        height: barHeight,
                        child: ColoredBox(color: Shimmer.baseColorOf(context)),
                      ),
                    ],
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  /// The widest run of whole cards that fits [width], so a row ends on a card's edge
  /// rather than on a sliver of one.
  static double _wholeCards(double width) {
    const pitch = SakhninTokens.tifoTile + SakhninTokens.tifoGutter;
    final cards = math.max(
      1,
      ((width + SakhninTokens.tifoGutter) / pitch).floor(),
    );
    return cards * pitch - SakhninTokens.tifoGutter;
  }
}

/// A column of [SkeletonCard]s standing in for a list that has not arrived yet.
///
/// Drop it exactly where the real list will render, matching [items], [itemHeight] and
/// [padding] to the expected layout so the swap to content is a fade, not a jump. Short
/// [itemHeight]s are fine — [SkeletonCard] drops bars to fit. It announces the existing
/// "loading" string to screen readers; the shapes themselves stay silent.
class SkeletonList extends StatelessWidget {
  const SkeletonList({
    super.key,
    this.items = 3,
    this.itemHeight = 96,
    this.padding,
  });

  final int items;
  final double itemHeight;

  /// Defaults to the screen-standard `space4` on all sides.
  final EdgeInsetsGeometry? padding;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    return Semantics(
      container: true,
      liveRegion: true,
      label: l10n.stateLoading,
      child: ExcludeSemantics(
        child: ListView.separated(
          padding:
              padding ?? const EdgeInsetsDirectional.all(SakhninTokens.space4),
          // Placeholders never scroll; shrink-wrapping also lets this sit inside an
          // existing scroll view without demanding bounded height.
          physics: const NeverScrollableScrollPhysics(),
          shrinkWrap: true,
          itemCount: items,
          separatorBuilder: (_, _) =>
              const SizedBox(height: SakhninTokens.space3),
          itemBuilder: (_, index) => Entrance(
            index: index,
            child: SkeletonCard(height: itemHeight),
          ),
        ),
      ),
    );
  }
}
