import 'dart:math' as math;

// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import 'app_theme.dart';
import 'floodlight.dart';

/// A section title with a seat-row rule running from it to the far edge.
///
/// One mark, everywhere a screen introduces a group: matches fixtures/results, the squad's
/// position groups, the lineups, the league table, the news stream. It lived as private
/// copies in three screens before a fourth needed it — this is the promotion, not a new
/// invention.
///
/// It used to lean on a short club-red bar. In the Floodlight & Tifo world red owns whole
/// fields at the top of a screen, and a red tick beside every heading below them spends the
/// colour on accents; the heading now carries its own weight, and the stand's seat-row
/// hairline after it says where the group begins.
class SectionHeading extends StatelessWidget {
  const SectionHeading(this.text, {super.key, this.trailing});

  final String text;

  /// Muted context on the far edge — a season tag, a count.
  final String? trailing;

  /// The shortest the rule may get before the heading wraps instead.
  static const _minimumRule = SakhninTokens.space6;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final heading = Text(text, style: theme.textTheme.headlineSmall);
    final tagStyle = theme.textTheme.bodySmall?.copyWith(
      color: theme.extension<SakhninColours>()!.onSurfaceMuted,
    );
    final tag = trailing == null
        ? null
        : Text(trailing!, style: tagStyle, maxLines: 1);

    return LayoutBuilder(
      builder: (context, constraints) {
        if (!constraints.hasBoundedWidth) {
          return Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              heading,
              if (tag != null) ...[
                const SizedBox(width: SakhninTokens.space3),
                tag,
              ],
            ],
          );
        }

        // The rule takes whatever the words leave, and the words wrap before the rule
        // shrinks below its minimum. The tag is measured rather than guessed, so a long
        // Arabic heading beside a season tag still fits a 320-point phone.
        var tagWidth = 0.0;
        if (trailing != null) {
          final painter = TextPainter(
            text: TextSpan(text: trailing, style: tagStyle),
            textDirection: Directionality.of(context),
            textScaler: MediaQuery.textScalerOf(context),
            maxLines: 1,
          )..layout();
          tagWidth = painter.width + SakhninTokens.space3;
          painter.dispose();
        }
        final headingCap = math.max(
          0.0,
          constraints.maxWidth - SakhninTokens.space3 - _minimumRule - tagWidth,
        );

        return Row(
          children: [
            ConstrainedBox(
              constraints: BoxConstraints(maxWidth: headingCap),
              child: heading,
            ),
            const SizedBox(width: SakhninTokens.space3),
            const Expanded(child: SeatRowDivider()),
            if (tag != null) ...[
              const SizedBox(width: SakhninTokens.space3),
              tag,
            ],
          ],
        );
      },
    );
  }
}
