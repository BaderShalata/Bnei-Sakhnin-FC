import 'package:flutter/material.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../l10n/app_localizations.dart';
import 'app_theme.dart';

/// How this app moves: quickly, briefly, and only to explain a change.
///
/// A supporter checks a score on a bus. Motion here confirms that a tap landed or that
/// content just arrived — it is never the show. Every widget in this file goes still (or
/// renders instantly) when the OS asks for reduced motion, so feature code that uses these
/// primitives gets that behaviour without writing it.
///
/// Widget-test note: [PulsingDot] and [Shimmer] (and therefore [SkeletonCard] /
/// [SkeletonList]) repeat forever, so `pumpAndSettle` never settles while one is on
/// screen — pump fixed durations instead. [Entrance] and [Pressable] settle normally.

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

  /// One cycle of a repeating effect ([PulsingDot], the [Shimmer] sweep).
  static const Duration pulse = SakhninTokens.durationCelebration;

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

/// Sweeps a soft highlight across placeholder shapes to say "content is on its way".
///
/// Wrap a subtree of boxes painted in [Shimmer.baseColorOf]; the sweep recolours those
/// boxes only, travels start-to-end (so it mirrors under RTL), and stops — leaving the
/// static shapes — under reduced motion. Prefer [SkeletonCard]/[SkeletonList] and reach
/// for this directly only when a screen needs a custom skeleton silhouette.
class Shimmer extends StatefulWidget {
  const Shimmer({super.key, required this.child});

  final Widget child;

  /// The fill for placeholder shapes. Solid (pre-blended onto the raised surface), so the
  /// sweep can recolour it cleanly in either theme.
  static Color baseColorOf(BuildContext context) {
    final colours = Theme.of(context).extension<SakhninColours>()!;
    return Color.alphaBlend(
      // The same 12% muted wash the avatar placeholder uses: it separates from pure
      // white and near-black alike, where a surface-on-surface fill would vanish.
      colours.onSurfaceMuted.withValues(alpha: 0.12),
      colours.surfaceRaised,
    );
  }

  /// The travelling band: the same wash at half strength, so the sweep reads as a sheen
  /// rather than a flash.
  static Color highlightColorOf(BuildContext context) {
    final colours = Theme.of(context).extension<SakhninColours>()!;
    return Color.alphaBlend(
      colours.onSurfaceMuted.withValues(alpha: 0.06),
      colours.surfaceRaised,
    );
  }

  @override
  State<Shimmer> createState() => _ShimmerState();
}

class _ShimmerState extends State<Shimmer> with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(vsync: this, duration: Motion.pulse);
  }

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
    if (MediaQuery.disableAnimationsOf(context)) return widget.child;

    final base = Shimmer.baseColorOf(context);
    final highlight = Shimmer.highlightColorOf(context);
    // The sweep runs start-to-end: negating the slide under RTL is what makes the light
    // move the way the reader reads.
    final sign = Directionality.of(context) == TextDirection.rtl ? -1.0 : 1.0;

    return AnimatedBuilder(
      animation: _controller,
      builder: (context, child) => ShaderMask(
        blendMode: BlendMode.srcATop,
        shaderCallback: (bounds) => LinearGradient(
          colors: [base, highlight, base],
          stops: const [0.35, 0.5, 0.65],
          transform: _SlidingGradientTransform(
            (_controller.value * 3 - 1.5) * sign,
          ),
        ).createShader(bounds),
        child: child,
      ),
      child: widget.child,
    );
  }
}

class _SlidingGradientTransform extends GradientTransform {
  const _SlidingGradientTransform(this.percent);

  final double percent;

  @override
  Matrix4? transform(Rect bounds, {TextDirection? textDirection}) =>
      Matrix4.translationValues(bounds.width * percent, 0, 0);
}

/// A card-shaped loading placeholder: the frame of a real card with shimmering text bars.
///
/// Use one where a single known card is loading (a hero, a next-match panel); it keeps the
/// page's silhouette so content arriving does not reflow the screen.
///
/// It drops bars to fit rather than overflowing: a short card standing in for a compact row
/// is a reasonable thing to ask for, and the first version answered it with a 26-pixel
/// yellow-striped overflow on a real screen. A placeholder that reports a layout error is
/// worse than no placeholder — it is the one widget guaranteed to be on screen while a
/// supporter waits.
class SkeletonCard extends StatelessWidget {
  const SkeletonCard({super.key, this.height = 96});

  final double height;

  /// Tallest bar first, so the ones dropped when space is tight are the least important.
  static const _bars = <({double widthFactor, double height})>[
    (widthFactor: 0.55, height: SakhninTokens.space4),
    (widthFactor: 0.9, height: SakhninTokens.space3),
    (widthFactor: 0.4, height: SakhninTokens.space3),
  ];

  @override
  Widget build(BuildContext context) {
    final colours = Theme.of(context).extension<SakhninColours>()!;

    // How many bars fit inside the frame once padding *and border* are taken out. The
    // border is the easy one to forget: it is one pixel on each side, and leaving it out
    // of this sum is what produced a 2-pixel overflow rather than an obvious one.
    const gap = SakhninTokens.space2;
    const borderWidth = 1.0;
    final available = height - SakhninTokens.space4 * 2 - borderWidth * 2;

    var used = 0.0;
    var fits = 0;
    for (final bar in _bars) {
      final next = used + (fits == 0 ? 0 : gap) + bar.height;
      if (next > available) break;
      used = next;
      fits++;
    }

    // Nothing sensible to draw: the frame is shorter than its own padding. An empty frame
    // beats a clipped bar, and this is already a degenerate request.
    if (available <= 0) {
      return Container(
        height: height,
        decoration: BoxDecoration(
          color: colours.surfaceRaised,
          border: Border.all(color: colours.border),
          borderRadius: BorderRadius.circular(SakhninTokens.radiusLg),
        ),
      );
    }

    // Always draw something: below even one bar's worth of space, a single thin bar
    // scaled to what is left still reads as "loading" where an empty frame does not.
    final visible = _bars.take(fits == 0 ? 1 : fits).toList();

    return Container(
      height: height,
      padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
      decoration: BoxDecoration(
        color: colours.surfaceRaised,
        border: Border.all(color: colours.border),
        borderRadius: BorderRadius.circular(SakhninTokens.radiusLg),
      ),
      child: Shimmer(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            for (final (i, bar) in visible.indexed) ...[
              if (i > 0) const SizedBox(height: gap),
              _bar(
                context,
                widthFactor: bar.widthFactor,
                height: fits == 0
                    ? available.clamp(1.0, bar.height)
                    : bar.height,
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _bar(
    BuildContext context, {
    required double widthFactor,
    required double height,
  }) {
    return FractionallySizedBox(
      // Fractional and anchored to the reading start, so the bars hang from the correct
      // edge in Arabic and Hebrew.
      alignment: AlignmentDirectional.centerStart,
      widthFactor: widthFactor,
      child: Container(
        height: height,
        decoration: BoxDecoration(
          color: Shimmer.baseColorOf(context),
          borderRadius: BorderRadius.circular(SakhninTokens.radiusSm),
        ),
      ),
    );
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
