import 'dart:async';
import 'dart:math' as math;

// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../design_system/app_theme.dart';
import '../../../design_system/floodlight.dart';
import '../../../design_system/motion.dart';
import '../../../l10n/app_localizations.dart';

/// What a countdown shows for the time left, and when that next changes.
///
/// Pure arithmetic, kept apart from the widget so its rules can be tested without pumping
/// frames:
///
///   - Every unit is on the board, days to seconds, from the first day of the count to the
///     last. The club's first app counted that way, and a board that drops a box as the days
///     run out reads as the layout changing rather than as time passing. Under reduced
///     motion the seconds go: a figure that changes every second is itself motion, so a
///     supporter who asked for less of it gets the count to the minute instead.
///   - The figures round **up** to the smallest unit on show. A kick-off exactly two and a
///     half hours away reads 00 02 30 00, and the count never shows all zeros while time
///     is still left — rounded down, the minute-only count read "0 minutes" for the whole
///     of the last minute, which says "now" when it is not.
///   - [untilNextChange] is how long the figures stay as they are, so the widget wakes
///     once per change rather than polling: once a second, or once a minute under reduced
///     motion.
@immutable
class CountdownReading {
  const CountdownReading._({
    required this.days,
    required this.hours,
    required this.minutes,
    required this.seconds,
    required this.showsSeconds,
    required this.untilNextChange,
  });

  /// Nothing left: kick-off.
  static const CountdownReading kickOff = CountdownReading._(
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    showsSeconds: false,
    untilNextChange: Duration.zero,
  );

  factory CountdownReading.of(
    Duration remaining, {
    required bool reducedMotion,
  }) {
    if (remaining <= Duration.zero) return kickOff;
    const second = Duration.microsecondsPerSecond;
    const minute = Duration.microsecondsPerMinute;
    final left = remaining.inMicroseconds;

    final showsSeconds = !reducedMotion;
    final unit = showsSeconds ? second : minute;
    final units = (left + unit - 1) ~/ unit;
    final total = units * unit ~/ second;

    return CountdownReading._(
      days: total ~/ Duration.secondsPerDay,
      hours: total % Duration.secondsPerDay ~/ Duration.secondsPerHour,
      minutes: total % Duration.secondsPerHour ~/ Duration.secondsPerMinute,
      seconds: total % Duration.secondsPerMinute,
      showsSeconds: showsSeconds,
      // The figures drop a step when the time left reaches the next whole unit down.
      untilNextChange: Duration(microseconds: left - (units - 1) * unit),
    );
  }

  final int days;
  final int hours;
  final int minutes;
  final int seconds;
  final bool showsSeconds;
  final Duration untilNextChange;

  bool get isKickOff => untilNextChange == Duration.zero;

  /// The sentence a screen reader hears: "Kick-off in 3 days, 4 hours".
  ///
  /// Two units at most and never the seconds, so it changes once a minute at the most —
  /// a label that changed every second would be read out every second to anyone resting
  /// on it.
  String spokenIn(AppLocalizations l10n) {
    final parts = <String>[
      if (days > 0) ...[
        l10n.countdownDays(days),
        if (hours > 0) l10n.countdownHours(hours),
      ] else if (hours > 0) ...[
        l10n.countdownHours(hours),
        if (minutes > 0) l10n.countdownMinutes(minutes),
      ] else if (minutes > 0)
        l10n.countdownMinutes(minutes)
      else
        l10n.countdownUnderAMinute,
    ];
    final time = parts.length == 2
        ? l10n.countdownPair(parts.first, parts.last)
        : parts.single;
    return l10n.countdownKickoffIn(time);
  }
}

/// Countdown to kick-off, on the club's digit boxes.
///
/// The legacy app's countdown was one of the six behaviours the Phase 0 audit judged worth
/// preserving, and the club's first app is the reference for how it looks: a row of white
/// rounded boxes — days, hours, minutes, seconds — each holding its figures in the club's
/// red with the unit's name beneath in a quiet ink. Only the digits that change roll over
/// as the clock ticks.
///
/// Built for a [LitField]: the boxes are white whatever the theme, so the figures and their
/// names are a fixed pair that clears AA on them by day and by night. Each number reads left
/// to right in every locale ("04", never "40"), while the boxes follow the reading order
/// around them — days at the start, so on the right in Arabic.
///
/// What it does deliberately:
///
///   - Wakes once per change of the figures, and only while it can be seen. A timer left
///     running is a battery drain nobody attributes to the app that caused it, so it stops
///     when its route is covered or its tab is hidden ([TickerMode]), when the app goes to
///     the background, at kick-off, and on dispose. Coming back, it recomputes from the
///     clock rather than catching up tick by tick.
///   - Uses tabular figures, so the digits do not jitter as they change width.
///   - Respects reduced motion: no rolling digits and no seconds; the count moves to the
///     minute instead.
///   - Speaks in a sentence ("kick-off in 3 days, 4 hours") rather than reading out a row
///     of figures, and never the seconds.
class Countdown extends StatefulWidget {
  const Countdown({
    super.key,
    required this.target,
    this.colour,
    this.compact = false,
    this.now = DateTime.now,
  });

  final DateTime target;

  /// The figures' colour. The club's red when null — the AAA step, since the figures sit
  /// on white boxes in both themes.
  final Color? colour;

  /// The card size, for the next-match card on Home and Fixtures, which shares its field
  /// with the two clubs. The full size is the match screen's header.
  final bool compact;

  /// The clock, injectable for tests.
  ///
  /// `tester.pump(duration)` advances Flutter's fake async clock so timers fire, but
  /// `DateTime.now()` keeps returning real wall time — so without this there is no way to
  /// test what happens when the clock runs out, which is the only moment that matters.
  /// The API services take an injectable `now` for the same reason.
  final DateTime Function() now;

  @override
  State<Countdown> createState() => _CountdownState();
}

class _CountdownState extends State<Countdown> with WidgetsBindingObserver {
  Timer? _timer;
  CountdownReading _reading = CountdownReading.kickOff;
  bool _reduced = false;
  bool _tickersEnabled = true;
  bool _appVisible = true;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _appVisible = _visible(WidgetsBinding.instance.lifecycleState);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // Both are dependencies, so a covered route, a hidden tab or a Reduce Motion switch
    // brings us back here — and each changes whether, and how often, the clock is read.
    _reduced = MediaQuery.disableAnimationsOf(context);
    _tickersEnabled = TickerMode.valuesOf(context).enabled;
    _reread(rebuild: false);
  }

  @override
  void didUpdateWidget(Countdown oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.target != widget.target || oldWidget.now != widget.now) {
      _reread(rebuild: false);
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    final visible = _visible(state);
    if (visible == _appVisible) return;
    _appVisible = visible;
    if (visible) {
      _reread(rebuild: true);
    } else {
      _cancel();
    }
  }

  /// Inactive still counts as seen: an incoming call's banner or the app switcher covers
  /// the screen only in part.
  static bool _visible(AppLifecycleState? state) =>
      state == null ||
      state == AppLifecycleState.resumed ||
      state == AppLifecycleState.inactive;

  bool get _running => _tickersEnabled && _appVisible;

  /// Reads the clock once and, while the countdown can be seen, sets the next wake-up.
  ///
  /// Hidden, it neither reads nor wakes: the figures it would compute are figures nobody
  /// sees, and it recomputes the moment it is back.
  void _reread({required bool rebuild}) {
    _cancel();
    if (!_running && _reading != CountdownReading.kickOff) return;
    final reading = _readClock();
    if (rebuild) {
      setState(() => _reading = reading);
    } else {
      _reading = reading;
    }
    _schedule();
  }

  CountdownReading _readClock() => CountdownReading.of(
    widget.target.difference(widget.now()),
    reducedMotion: _reduced,
  );

  void _schedule() {
    // Once it reaches kick-off there is nothing left to count, and a timer that keeps
    // firing for the rest of the match is exactly the battery drain this widget avoids.
    // On match day the screen stays open for ninety minutes, so this is not a rounding
    // error.
    if (!_running || _reading.isKickOff) return;
    _timer = Timer(_reading.untilNextChange, _tick);
  }

  void _tick() {
    _timer = null;
    if (!mounted) return;
    setState(() => _reading = _readClock());
    _schedule();
  }

  void _cancel() {
    _timer?.cancel();
    _timer = null;
  }

  @override
  void dispose() {
    _cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final colour = widget.colour ?? SakhninTokens.brandPrimaryLight;
    final reading = _reading;

    if (reading.isKickOff) {
      // Announced once as it happens: this is the moment the screen exists for.
      return Semantics(
        liveRegion: true,
        child: _KickOffPlate(
          word: l10n.kickOffNow,
          colour: colour,
          compact: widget.compact,
        ),
      );
    }

    final units = <({int value, String label})>[
      (value: reading.days, label: l10n.unitDays),
      (value: reading.hours, label: l10n.unitHours),
      (value: reading.minutes, label: l10n.unitMinutes),
      if (reading.showsSeconds)
        (value: reading.seconds, label: l10n.unitSeconds),
    ];
    final roll = !_reduced;

    return Semantics(
      label: reading.spokenIn(l10n),
      child: ExcludeSemantics(
        // Its own layer: the figures repaint every second and a roll paints for a few
        // frames, and none of that should repaint the lit field behind them.
        child: RepaintBoundary(
          child: _BoxRow(
            compact: widget.compact,
            children: [
              for (final unit in units)
                _BoxFrame(
                  compact: widget.compact,
                  label: unit.label,
                  figures: _Figures(
                    value: unit.value,
                    style: _figureStyle(widget.compact, colour),
                    roll: roll,
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

/// The board's silhouette while the match it counts down to is still on its way.
///
/// The same boxes at the same size, in the field's translucent light rather than white and
/// with nothing in them, so the card holding it keeps its shape when the figures arrive:
/// they fill boxes that were already there.
class CountdownSkeleton extends StatelessWidget {
  const CountdownSkeleton({super.key, this.compact = false});

  /// As [Countdown.compact].
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final light = SakhninColours.of(context).onField;
    return ExcludeSemantics(
      child: _BoxRow(
        compact: compact,
        children: [
          for (final label in [
            l10n.unitDays,
            l10n.unitHours,
            l10n.unitMinutes,
            // As many boxes as the board will have, Reduce Motion included.
            if (!MediaQuery.disableAnimationsOf(context)) l10n.unitSeconds,
          ])
            _BoxFrame(
              compact: compact,
              label: label,
              fill: light.withValues(alpha: 0.16),
              hidden: true,
              figures: Text(
                '00',
                textDirection: TextDirection.ltr,
                style: _figureStyle(compact, light),
              ),
            ),
        ],
      ),
    );
  }
}

/// The figures in a box. The hero figures are drawn to stand on the field by themselves; in
/// a box they step down to the display size with the scoreboard's tight leading, so four
/// boxes fit a phone's width without the row having to shrink.
TextStyle _figureStyle(bool compact, Color colour) {
  if (compact) return Scoreboard.compact(colour: colour);
  const size = SakhninTokens.fontSizeDisplayLg;
  return Scoreboard.hero(colour: colour).copyWith(
    fontSize: size,
    height:
        SakhninTokens.lineHeightScoreboardHero /
        SakhninTokens.fontSizeScoreboardHero,
    letterSpacing: size * -0.02,
  );
}

/// The widest a box may grow on a wide screen. Past it the board stops stretching and sits
/// centred, so a tablet gets four boxes rather than four bands.
double _boxCap(bool compact) => compact
    ? SakhninTokens.space20
    : SakhninTokens.space20 + SakhninTokens.space8;

double _boxGap(bool compact) =>
    compact ? SakhninTokens.space2 : SakhninTokens.space3;

/// Lays the boxes out in the reading order, each the same width: an even share of the line
/// up to [_boxCap]. A box whose figures need more takes more, and when the whole row is then
/// wider than the line — four units at 200% text on a narrow phone — the row shrinks to fit
/// rather than wrapping a number onto two lines.
class _BoxRow extends StatelessWidget {
  const _BoxRow({required this.compact, required this.children});

  final bool compact;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, constraints) {
      final gap = _boxGap(compact);
      final cap = _boxCap(compact);
      final share = constraints.hasBoundedWidth
          ? (constraints.maxWidth - gap * (children.length - 1)) /
                children.length
          : cap;
      final width = math.max(0.0, math.min(cap, share));
      // Centred with loose constraints: a scale-down box handed a tight width would stretch
      // its height to keep the row's shape.
      return Center(
        heightFactor: 1,
        child: FittedBox(
          fit: BoxFit.scaleDown,
          child: Row(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              for (final (i, child) in children.indexed) ...[
                if (i > 0) SizedBox(width: gap),
                ConstrainedBox(
                  constraints: BoxConstraints(minWidth: width),
                  child: child,
                ),
              ],
            ],
          ),
        ),
      );
    },
  );
}

/// One digit box: white, rounded, the figures in it and the unit's name beneath them.
///
/// The name is a fixed ink on the fixed white box, so the pair never changes with the
/// theme. [hidden] keeps the box's exact size with nothing drawn in it, for the skeleton
/// and for measuring.
class _BoxFrame extends StatelessWidget {
  const _BoxFrame({
    required this.compact,
    required this.figures,
    required this.label,
    this.fill = SakhninTokens.white,
    this.hidden = false,
  });

  final bool compact;
  final Widget figures;
  final String label;
  final Color fill;
  final bool hidden;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    Widget content = Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        figures,
        if (!compact) const SizedBox(height: SakhninTokens.space1),
        Text(
          label,
          maxLines: 1,
          softWrap: false,
          style:
              (compact
                      ? theme.textTheme.labelMedium
                      : theme.textTheme.labelLarge)
                  ?.copyWith(color: SakhninTokens.ink500),
        ),
      ],
    );
    if (hidden) content = Opacity(opacity: 0, child: content);

    return DecoratedBox(
      decoration: BoxDecoration(
        color: fill,
        borderRadius: BorderRadius.circular(SakhninTokens.radiusMd),
      ),
      child: Padding(
        padding: EdgeInsetsDirectional.symmetric(
          horizontal: compact ? SakhninTokens.space2 : SakhninTokens.space3,
          vertical: compact ? SakhninTokens.space2 : SakhninTokens.space3,
        ),
        child: content,
      ),
    );
  }
}

/// A unit's figures, two at least ("04"), each digit rolling on its own.
class _Figures extends StatelessWidget {
  const _Figures({
    required this.value,
    required this.style,
    required this.roll,
  });

  final int value;
  final TextStyle style;
  final bool roll;

  @override
  Widget build(BuildContext context) {
    final figures = value.toString().padLeft(2, '0');
    return Row(
      // A number reads left to right in every language: "04" in Arabic as well. The boxes
      // around it follow the reading order; the digits inside it never do.
      textDirection: TextDirection.ltr,
      mainAxisSize: MainAxisSize.min,
      children: [
        for (var i = 0; i < figures.length; i++)
          // Keyed by place, counted from the right, so the ones digit stays the ones digit
          // when the days go from 100 down to 99 and only it rolls.
          _RollingDigit(
            key: ValueKey<int>(figures.length - i),
            digit: figures[i],
            style: style,
            roll: roll,
          ),
      ],
    );
  }
}

/// What the board turns into when the count runs out: one white plate across the row with
/// the word on it, as tall as the boxes it replaces, so the card does not jump at the one
/// moment everybody is looking at it.
class _KickOffPlate extends StatelessWidget {
  const _KickOffPlate({
    required this.word,
    required this.colour,
    required this.compact,
  });

  final String word;
  final Color colour;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final l10n = AppLocalizations.of(context)!;
    final gap = _boxGap(compact);
    final full = _boxCap(compact) * 4 + gap * 3;

    return LayoutBuilder(
      builder: (context, constraints) => Center(
        heightFactor: 1,
        child: SizedBox(
          width: constraints.hasBoundedWidth
              ? math.min(constraints.maxWidth, full)
              : full,
          child: Stack(
            alignment: Alignment.center,
            children: [
              // The board's height, measured from an unseen box of its own.
              ExcludeSemantics(
                child: _BoxFrame(
                  compact: compact,
                  label: l10n.unitDays,
                  fill: SakhninTokens.white,
                  hidden: true,
                  figures: Text(
                    '00',
                    textDirection: TextDirection.ltr,
                    style: _figureStyle(compact, colour),
                  ),
                ),
              ),
              Positioned.fill(
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    color: SakhninTokens.white,
                    borderRadius: BorderRadius.circular(SakhninTokens.radiusMd),
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsetsDirectional.symmetric(
                  horizontal: SakhninTokens.space3,
                ),
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: Text(
                    word,
                    textAlign: TextAlign.center,
                    maxLines: 1,
                    style:
                        (compact
                                ? theme.textTheme.titleLarge
                                : theme.textTheme.headlineMedium)
                            ?.copyWith(
                              color: colour,
                              fontWeight: FontWeight.w800,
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
}

/// One scoreboard digit. When the digit changes it rolls: the new figure drops in from
/// above as the old one leaves through the bottom, the way a counting-down wheel turns,
/// inside the digit's own line so the box around it stays still.
class _RollingDigit extends StatefulWidget {
  const _RollingDigit({
    super.key,
    required this.digit,
    required this.style,
    required this.roll,
  });

  final String digit;
  final TextStyle style;
  final bool roll;

  @override
  State<_RollingDigit> createState() => _RollingDigitState();
}

class _RollingDigitState extends State<_RollingDigit>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: Motion.digitRoll,
    value: 1,
  );
  late final Animation<double> _progress = CurvedAnimation(
    parent: _controller,
    curve: Motion.enter,
  );
  String? _leaving;

  @override
  void didUpdateWidget(_RollingDigit oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.digit == widget.digit) return;
    if (!widget.roll) {
      _leaving = null;
      _controller.value = 1;
      return;
    }
    _leaving = oldWidget.digit;
    _controller.forward(from: 0);
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => ClipRect(
    child: AnimatedBuilder(
      animation: _progress,
      builder: (context, _) {
        final t = _progress.value;
        final arriving = Text(
          widget.digit,
          textDirection: TextDirection.ltr,
          style: widget.style,
        );
        if (_leaving == null || _controller.isCompleted) return arriving;
        return Stack(
          children: [
            FractionalTranslation(
              translation: Offset(0, t - 1),
              child: arriving,
            ),
            Positioned.fill(
              child: FractionalTranslation(
                translation: Offset(0, t),
                child: Text(
                  _leaving!,
                  textDirection: TextDirection.ltr,
                  style: widget.style,
                ),
              ),
            ),
          ],
        );
      },
    ),
  );
}
