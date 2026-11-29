import 'package:flutter/material.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../design_system/avatar.dart';
import '../data/player.dart';

/// A player's avatar, tagged so it flies between the squad list and his page.
///
/// The same tag on both ends turns the push into one photo moving rather than two
/// screens swapping. Material-wrapped because the flight happens in the overlay, above
/// any Material the page provides — without it the initial-letter fallback renders with
/// debug text artifacts mid-flight.
class PlayerAvatarHero extends StatelessWidget {
  const PlayerAvatarHero({super.key, required this.player, this.size = 44});

  final Player player;
  final double size;

  @override
  Widget build(BuildContext context) {
    return Hero(
      tag: 'player-avatar-${player.slug}',
      child: Material(
        type: MaterialType.transparency,
        child: PersonAvatar(
          name: player.fullName,
          photo: player.photo,
          size: size,
        ),
      ),
    );
  }
}

/// The shirt number, set on a wash of the club red.
///
/// The number is the identifier supporters actually use, so it gets a mark of its own
/// rather than sitting as another line of grey text.
class ShirtNumber extends StatelessWidget {
  const ShirtNumber({super.key, this.number});

  final int? number;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Container(
      width: SakhninTokens.space10,
      height: SakhninTokens.space10,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        // The same 12% wash the avatar fallback uses, in the brand red: visible on the
        // card in both themes without shouting over the name beside it.
        color: theme.colorScheme.primary.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(SakhninTokens.radiusMd),
      ),
      child: Text(
        number?.toString() ?? '—',
        style: theme.textTheme.titleLarge?.copyWith(
          color: theme.colorScheme.primary,
          fontFeatures: const [FontFeature.tabularFigures()],
        ),
      ),
    );
  }
}
