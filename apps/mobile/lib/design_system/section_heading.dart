import 'package:flutter/material.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import 'app_theme.dart';

/// A section title anchored by a short club-red bar.
///
/// One mark, everywhere a screen introduces a group: matches fixtures/results, the squad's
/// position groups, the lineups, the league table, the news stream. It lived as private
/// copies in three screens before a fourth needed it — this is the promotion, not a new
/// invention.
class SectionHeading extends StatelessWidget {
  const SectionHeading(this.text, {super.key, this.trailing});

  final String text;

  /// Muted context on the far edge — a season tag, a count.
  final String? trailing;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Row(
      children: [
        Container(
          width: SakhninTokens.space1,
          height: SakhninTokens.space5,
          decoration: BoxDecoration(
            color: theme.colorScheme.primary,
            borderRadius: BorderRadius.circular(SakhninTokens.radiusFull),
          ),
        ),
        const SizedBox(width: SakhninTokens.space2),
        Expanded(child: Text(text, style: theme.textTheme.titleLarge)),
        if (trailing != null)
          Text(
            trailing!,
            style: theme.textTheme.bodySmall?.copyWith(
              color: theme.extension<SakhninColours>()!.onSurfaceMuted,
            ),
          ),
      ],
    );
  }
}
