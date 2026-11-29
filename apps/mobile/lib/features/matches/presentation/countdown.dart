import 'dart:async';

import 'package:flutter/material.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../l10n/app_localizations.dart';

/// Countdown to kick-off.
///
/// The legacy app's countdown was one of the six behaviours the Phase 0 audit judged
/// worth preserving, so this reproduces it rather than reinventing it.
///
/// Three things it does deliberately:
///
///   - Ticks once per second only while it is on screen, and stops on dispose. A timer
///     left running is a battery drain nobody attributes to the app that caused it.
///   - Uses tabular figures, so the digits do not jitter as they change width.
///   - Respects reduced motion: under that setting the seconds field stops updating every
///     second and refreshes each minute instead, because a constantly changing number is
///     itself motion.
class Countdown extends StatefulWidget {
  const Countdown({
    super.key,
    required this.target,
    required this.colour,
    this.now = DateTime.now,
  });

  final DateTime target;

  /// The clock, injectable for tests.
  ///
  /// `tester.pump(duration)` advances Flutter's fake async clock so timers fire, but
  /// `DateTime.now()` keeps returning real wall time — so without this there is no way to
  /// test what happens when the clock runs out, which is the only moment that matters.
  /// The API services take an injectable `now` for the same reason.
  final DateTime Function() now;

  /// Explicit rather than inherited.
  ///
  /// The text styles in the theme carry their own colour, so wrapping this in a
  /// DefaultTextStyle does nothing — the style wins and the digits render in the
  /// light-theme ink colour. On the match-day gradient that is near-black on near-black,
  /// which is how the countdown ended up invisible on its first build.
  final Color colour;

  @override
  State<Countdown> createState() => _CountdownState();
}

class _CountdownState extends State<Countdown> {
  Timer? _timer;
  late Duration _remaining;

  @override
  void initState() {
    super.initState();
    _remaining = _computeRemaining();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _timer?.cancel();
    // Nothing to count down to: do not start a timer at all.
    if (_remaining == Duration.zero) return;

    final reduced = MediaQuery.disableAnimationsOf(context);
    _timer = Timer.periodic(
      reduced ? const Duration(minutes: 1) : const Duration(seconds: 1),
      (timer) {
        if (!mounted) return;
        final remaining = _computeRemaining();
        setState(() => _remaining = remaining);
        // Once it reaches kick-off there is nothing left to count, and a timer that keeps
        // firing every second for the rest of the match is exactly the battery drain the
        // note above says this widget avoids. On match day the screen stays open for
        // ninety minutes, so this is not a rounding error.
        if (remaining == Duration.zero) timer.cancel();
      },
    );
  }

  Duration _computeRemaining() {
    final diff = widget.target.difference(widget.now());
    return diff.isNegative ? Duration.zero : diff;
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);

    if (_remaining == Duration.zero) {
      return Text(
        l10n.kickOffNow,
        style: theme.textTheme.titleLarge?.copyWith(color: widget.colour),
      );
    }

    final days = _remaining.inDays;
    final hours = _remaining.inHours % 24;
    final minutes = _remaining.inMinutes % 60;
    final seconds = _remaining.inSeconds % 60;

    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        if (days > 0)
          _Unit(value: days, label: l10n.unitDays, colour: widget.colour),
        _Unit(value: hours, label: l10n.unitHours, colour: widget.colour),
        _Unit(value: minutes, label: l10n.unitMinutes, colour: widget.colour),
        // Seconds are dropped beyond a day out: watching them tick toward a match
        // eleven days away is noise, not anticipation.
        if (days == 0)
          _Unit(value: seconds, label: l10n.unitSeconds, colour: widget.colour),
      ],
    );
  }
}

class _Unit extends StatelessWidget {
  const _Unit({required this.value, required this.label, required this.colour});

  final int value;
  final String label;
  final Color colour;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: SakhninTokens.space2),
      child: Column(
        children: [
          Text(
            value.toString().padLeft(2, '0'),
            style: theme.textTheme.displayMedium?.copyWith(
              color: colour,
              // Western Arabic numerals everywhere, including Arabic UI: scores and
              // times must be instantly scannable, and this matches the club website.
              fontFeatures: const [FontFeature.tabularFigures()],
            ),
          ),
          Text(
            label,
            style: theme.textTheme.labelSmall?.copyWith(color: colour),
          ),
        ],
      ),
    );
  }
}
