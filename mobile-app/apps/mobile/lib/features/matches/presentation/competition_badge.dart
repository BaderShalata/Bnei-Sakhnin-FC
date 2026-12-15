// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../design_system/app_theme.dart';

/// The badge the club website shows for a competition, by the competition's key, for the
/// competitions it has one for: the league (Ligat Ha'Al) and the State Cup.
///
/// The marks are the competitions' own, copied from the website's assets
/// (`public/assets/leagues`), which shows them on its match cards and its match page. Any
/// other competition, the Toto Cup among them, has none there either.
String? competitionBadgeAsset(String? slug) => switch (slug) {
  'israeli-premier-league' => 'assets/brand/competition_ligat_haal.png',
  'state-cup' => 'assets/brand/competition_state_cup.jpg',
  _ => null,
};

/// The box at the start of a competition's line, drawn as the website draws it: a white
/// box in the website's shape (66 by 40 there) holding the competition's badge, or, for a
/// competition with no badge, a trophy in the website's grey. One shape for every
/// competition, so the names beside it line up from card to card.
///
/// It grows with the text, as the line beside it does, up to twice its size ([maxScale]):
/// it is decorative, and past that it would only take the name's room.
///
/// Decorative: the competition's name always stands beside it, so it adds nothing for a
/// screen reader.
class CompetitionMark extends StatelessWidget {
  const CompetitionMark({super.key, required this.slug});

  final String? slug;

  /// The most the mark grows with the supporter's text size.
  static const double maxScale = 2;

  /// The website's box, 66 by 40, as a ratio of its height.
  static const _aspect = 66 / 40;

  /// The website's trophy, 23 in its 40-high box, as a share of the box's height.
  static const _trophyShare = 23 / 40;

  /// How wide the mark is at the supporter's text size, for a line to plan around it
  /// before it is laid out.
  static double widthOf(BuildContext context) => _height(context) * _aspect;

  static double _height(BuildContext context) => MediaQuery.textScalerOf(
    context,
  ).clamp(maxScaleFactor: maxScale).scale(SakhninTokens.space10);

  @override
  Widget build(BuildContext context) {
    final colours = SakhninColours.of(context);
    final box = _height(context);
    final asset = competitionBadgeAsset(slug);
    return Container(
      key: ValueKey('competition-badge-$slug'),
      width: widthOf(context),
      height: box,
      padding: const EdgeInsetsDirectional.all(SakhninTokens.space1),
      decoration: BoxDecoration(
        // White in both themes: the badges are drawn for white, as the website shows them.
        color: Colors.white,
        borderRadius: const BorderRadius.all(
          Radius.circular(SakhninTokens.radiusSm),
        ),
        border: Border.all(color: colours.border),
      ),
      child: asset == null
          ? Icon(
              Icons.emoji_events_outlined,
              size: box * _trophyShare,
              // On the box's white in both themes, as the website's grey trophy is.
              color: SakhninTokens.ink500,
            )
          : Image.asset(asset, fit: BoxFit.contain, excludeFromSemantics: true),
    );
  }
}

/// Whether a line [width] wide holds the competition's mark with [needs] of room beside
/// it, past the gap between them. Below that, the mark takes a line of its own and what
/// would have stood beside it runs the full width under it.
bool roomBesideMark(BuildContext context, double width, double needs) =>
    width - CompetitionMark.widthOf(context) - SakhninTokens.space3 >= needs;
