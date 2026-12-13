// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../design_system/app_theme.dart';
import '../../../design_system/avatar.dart';
import '../../../design_system/floodlight.dart';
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

/// The shirt number as a scoreboard figure, in a column of its own.
///
/// The number is the identifier supporters actually use, so it gets the world's numerals —
/// Inter at its heaviest, tabular — rather than sitting as another line of grey text. It is
/// set in the page's own ink, not the club red: down a team sheet the red would be one
/// accent per row, and red in this world belongs to whole fields.
///
/// The column is a fixed width so names line up under one another whether the number has
/// one digit or two. A player without a number keeps the column, with a quiet dash that a
/// screen reader skips.
class ShirtNumber extends StatelessWidget {
  const ShirtNumber({super.key, this.number});

  final int? number;

  /// Wide enough for two of the compact figures side by side.
  static const double width = SakhninTokens.space10;

  @override
  Widget build(BuildContext context) {
    final number = this.number;
    return SizedBox(
      width: width,
      child: number == null
          ? ExcludeSemantics(
              child: ScoreboardFigure(
                '–',
                compact: true,
                colour: SakhninColours.of(context).border,
              ),
            )
          : FittedBox(
              // Two digits at a large text size would otherwise run into the avatar.
              fit: BoxFit.scaleDown,
              child: ScoreboardFigure('$number', compact: true),
            ),
    );
  }
}
