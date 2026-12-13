// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart' show SemanticsRole;
import 'package:flutter/services.dart' show HapticFeedback;
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import 'app_theme.dart';
import 'motion.dart';

/// One choice in a [ClubSegmentedControl].
@immutable
class ClubSegment<T> {
  const ClubSegment({required this.value, required this.label, this.key});

  final T value;
  final String label;

  /// On the segment's touch target, so a test finds it in any language.
  final Key? key;
}

/// The club app's segmented control: a recessed track with a raised thumb that glides to
/// the chosen segment — Fixtures | Standings, Overview | Stats | Events.
///
/// The shape the club's first app used for these switches, kept because supporters know
/// it: the segments read as one object with one part lifted out of it, rather than as
/// tabs underlined on a bar. The thumb is white on the light page and the raised surface
/// at night, with a soft shadow by day only (a shadow on black reads as nothing).
///
/// Each segment is a tab to a screen reader, inside a tab bar. The order mirrors in
/// right-to-left. Under Reduce Motion the thumb moves at once.
class ClubSegmentedControl<T> extends StatelessWidget {
  const ClubSegmentedControl({
    super.key,
    required this.segments,
    required this.selected,
    required this.onChanged,
  }) : assert(segments.length > 1);

  final List<ClubSegment<T>> segments;
  final T selected;
  final ValueChanged<T> onChanged;

  /// The track's height at the default text size: a touch target's height less the
  /// track's own inset, so the control lines up with a row of 40-point buttons.
  static const double height = 40;

  static const double _inset = 3;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    final dark = theme.brightness == Brightness.dark;
    final reduce = MediaQuery.disableAnimationsOf(context);
    final index = segments.indexWhere((s) => s.value == selected);
    // Grows with the supporter's text size rather than clipping a scaled label.
    final textHeight = MediaQuery.textScalerOf(
      context,
    ).scale(theme.textTheme.labelLarge?.fontSize ?? 14);
    final trackHeight = height > textHeight + 22 ? height : textHeight + 22;

    final track = dark
        ? SakhninTokens.white.withValues(alpha: 0.08)
        : SakhninTokens.ink900.withValues(alpha: 0.06);
    final thumb = dark ? colours.surfaceRaised : SakhninTokens.white;

    // The track is drawn at its own height, but each segment answers a touch across the
    // full 48-point row around it: the control looks like the club's first app's and is
    // as easy to hit as the platform asks.
    final rowHeight = trackHeight > SakhninTokens.touchTargetMinimum
        ? trackHeight
        : SakhninTokens.touchTargetMinimum;
    final margin = (rowHeight - trackHeight) / 2;

    return Semantics(
      role: SemanticsRole.tabBar,
      container: true,
      explicitChildNodes: true,
      child: SizedBox(
        height: rowHeight,
        child: LayoutBuilder(
          builder: (context, constraints) {
            final cell = (constraints.maxWidth - _inset * 2) / segments.length;
            return Stack(
              children: [
                Positioned(
                  left: 0,
                  right: 0,
                  top: margin,
                  bottom: margin,
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      color: track,
                      borderRadius: BorderRadius.circular(
                        SakhninTokens.radiusMd + _inset,
                      ),
                    ),
                  ),
                ),
                if (index >= 0)
                  AnimatedPositionedDirectional(
                    duration: reduce ? Duration.zero : Motion.seatGlide,
                    curve: Motion.enter,
                    start: _inset + index * cell,
                    top: margin + _inset,
                    bottom: margin + _inset,
                    width: cell,
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        color: thumb,
                        borderRadius: BorderRadius.circular(
                          SakhninTokens.radiusMd,
                        ),
                        boxShadow: dark
                            ? null
                            : const [
                                BoxShadow(
                                  color: Color(0x1A000000),
                                  blurRadius: 6,
                                  offset: Offset(0, 2),
                                ),
                                BoxShadow(
                                  color: Color(0x0A000000),
                                  blurRadius: 1,
                                  offset: Offset(0, 0.5),
                                ),
                              ],
                      ),
                    ),
                  ),
                Positioned.fill(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: _inset),
                    child: Row(
                      children: [
                        for (final (i, segment) in segments.indexed)
                          Expanded(
                            child: _Segment(
                              key: segment.key,
                              label: segment.label,
                              selected: i == index,
                              index: i,
                              count: segments.length,
                              onTap: () {
                                if (segment.value == selected) return;
                                HapticFeedback.selectionClick();
                                onChanged(segment.value);
                              },
                            ),
                          ),
                      ],
                    ),
                  ),
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}

class _Segment extends StatelessWidget {
  const _Segment({
    super.key,
    required this.label,
    required this.selected,
    required this.index,
    required this.count,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final int index;
  final int count;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    final style = theme.textTheme.labelLarge?.copyWith(
      color: selected ? theme.colorScheme.onSurface : colours.onSurfaceMuted,
      fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
    );
    return MergeSemantics(
      child: Semantics(
        role: SemanticsRole.tab,
        selected: selected,
        button: true,
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(SakhninTokens.radiusMd),
          // No wash: the touch area is taller than the track, and the gliding thumb is
          // the answer to a press.
          splashColor: Colors.transparent,
          highlightColor: Colors.transparent,
          child: Center(
            child: Padding(
              padding: const EdgeInsetsDirectional.symmetric(
                horizontal: SakhninTokens.space2,
              ),
              child: AnimatedDefaultTextStyle(
                duration: Motion.seatGlide,
                curve: Motion.enter,
                style: style ?? const TextStyle(),
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: Text(label, maxLines: 1, softWrap: false),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
