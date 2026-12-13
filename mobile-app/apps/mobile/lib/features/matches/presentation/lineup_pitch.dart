import 'dart:collection';
import 'dart:math' as math;

import 'package:cached_network_image/cached_network_image.dart';
// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/cache/player_photo_cache.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/floodlight.dart';
import '../../../l10n/app_localizations.dart';
import '../data/match_detail.dart';

/// One side's starting eleven, in lines from the goalkeeper up.
///
/// The live data feed places each starter on a grid ("2:4": the second line, fourth from
/// the team's left), and where it has, the players stand exactly there — a 4-2-3-1 draws as
/// four lines of outfield players, not three. A lineup without places (an operator's, or a
/// provider that sent none) is drawn by position instead: goalkeeper, defence, midfield,
/// attack. One that cannot be drawn either way honestly — positions missing, so that a
/// single line would hold most of the team — has no shape, and the view lists it.
class LineupShape {
  const LineupShape._(this.lines, this.formation, {required this.placed});

  /// From the goalkeeper's line (first) to the most advanced (last); each line from the
  /// team's left to its right, as the team attacks.
  final List<List<LineupEntry>> lines;

  /// "4-2-3-1". The feed's own name for the shape when the players stand where it put
  /// them; otherwise counted from the lines as drawn, so the label never disagrees with
  /// the picture above it.
  final String? formation;

  /// Whether every starter stands where the feed placed them.
  final bool placed;

  /// The most players any line can hold and still be drawn on a phone.
  static const maxLine = 6;

  static LineupShape? of(List<LineupEntry> lineup, {String? formation}) {
    final starters = [
      for (final entry in lineup)
        if (entry.isStarting) entry,
    ];
    if (starters.isEmpty) return null;

    final placed = _placedOnGrid(starters);
    final lines = placed ? _byGrid(starters) : _byPosition(starters);
    if (lines == null || lines.any((line) => line.length > maxLine)) {
      return null;
    }

    // The goalkeeper is not part of a formation's name.
    final keeperFirst = placed || _isGoalkeeper(lines.first.first);
    final outfield = keeperFirst ? lines.skip(1) : lines;
    final counted = outfield.isEmpty
        ? null
        : outfield.map((line) => line.length).join('-');
    return LineupShape._(
      lines,
      placed ? (formation ?? counted) : counted,
      placed: placed,
    );
  }

  /// Every starter has a place and no two share one: a feed that put two players on one
  /// spot is not trusted with any of them.
  static bool _placedOnGrid(List<LineupEntry> starters) {
    final seen = <(int, int)>{};
    for (final entry in starters) {
      final grid = entry.grid;
      if (grid == null || !seen.add((grid.row, grid.column))) return false;
    }
    return true;
  }

  static List<List<LineupEntry>> _byGrid(List<LineupEntry> starters) {
    final rows = SplayTreeMap<int, List<LineupEntry>>();
    for (final entry in starters) {
      (rows[entry.grid!.row] ??= []).add(entry);
    }
    return [
      for (final row in rows.values)
        row..sort((a, b) => a.grid!.column.compareTo(b.grid!.column)),
    ];
  }

  static const _order = ['goalkeeper', 'defender', 'midfielder', 'forward'];

  static List<List<LineupEntry>>? _byPosition(List<LineupEntry> starters) {
    final lines = [for (final _ in _order) <LineupEntry>[]];
    var unknown = 0;
    for (final entry in starters) {
      final index = _order.indexOf(entry.position?.toLowerCase() ?? '');
      if (index < 0) unknown += 1;
      // A player without a position stands in midfield, where a guess is least wrong.
      lines[index < 0 ? 2 : index].add(entry);
    }
    // Mostly unknown is not a shape: it would be one long line in the middle of the pitch.
    if (unknown * 2 > starters.length) return null;
    return [
      for (final line in lines)
        if (line.isNotEmpty) line,
    ];
  }

  static bool _isGoalkeeper(LineupEntry entry) =>
      entry.position?.toLowerCase() == 'goalkeeper';
}

/// The name under a player on the pitch, as a stadium announcer would call it.
///
/// The feed writes most names as an initial and a surname ("E. Dasa"); there is room for
/// the surname only, so the initial goes. A name written any other way — "Pedro Brazão",
/// or a squad player's short name in the reader's language — is kept whole, and the full
/// name is still what a screen reader hears.
String pitchName(String name) {
  final trimmed = name.trim();
  return _initial.firstMatch(trimmed)?.group(1) ?? trimmed;
}

final _initial = RegExp(r'^[^\s.]{1,2}\.\s*(\S.*)$');

/// One player's position in the app's language, or null for one the squad has no name for.
String? positionLabel(AppLocalizations l10n, String? position) =>
    switch (position?.toLowerCase()) {
      'goalkeeper' => l10n.lineupPositionGoalkeeper,
      'defender' => l10n.lineupPositionDefender,
      'midfielder' => l10n.lineupPositionMidfielder,
      'forward' => l10n.lineupPositionForward,
      _ => null,
    };

/// What a screen reader says for one player: number, full name, position, the armband,
/// then their match in the order it happened — on, goals, cards, off.
String playerSemantics(AppLocalizations l10n, LineupEntry entry) {
  final number = entry.squadNumber;
  return [
    if (number != null) l10n.lineupShirtNumber(number),
    entry.playerName,
    ?positionLabel(l10n, entry.position),
    if (entry.isCaptain) l10n.lineupCaptain,
    if (entry.subOnMinute case final minute?) l10n.lineupCameOn(minute),
    if (entry.goals > 0) l10n.lineupGoals(entry.goals),
    if (entry.yellowCards > 0) l10n.eventYellowCard,
    if (entry.redCard) l10n.eventRedCard,
    if (entry.subOffMinute case final minute?) l10n.lineupWentOff(minute),
  ].join(', ');
}

/// A country's flag as the phone's emoji font draws it.
///
/// Two-letter codes become a pair of regional indicators ("IL" is 🇮🇱). England, Scotland
/// and Wales have flags of their own as tag sequences; Northern Ireland has none in emoji,
/// so it carries the United Kingdom's.
String flagEmoji(String code) => switch (code) {
  'GB-ENG' => _subdivisionFlag('gbeng'),
  'GB-SCT' => _subdivisionFlag('gbsct'),
  'GB-WLS' => _subdivisionFlag('gbwls'),
  'GB-NIR' => flagEmoji('GB'),
  _ => String.fromCharCodes([
    for (final unit in code.codeUnits) 0x1F1E6 + unit - 0x41,
  ]),
};

/// A black flag, the region's code in tag letters, and the tag that ends it.
String _subdivisionFlag(String region) => String.fromCharCodes([
  0x1F3F4,
  for (final unit in region.codeUnits) 0xE0000 + unit,
  0xE007F,
]);

/// A starting eleven on a pitch: the goalkeeper at the bottom, the team attacking up the
/// screen, each player on a photo disc with the shirt number on it and the name beneath.
///
/// Never mirrored. A left-back stands on the left of the pitch in Arabic and Hebrew too:
/// this is a picture of where people stand, not a row of text, and turning it round would
/// put every player on the wrong wing. Only the words in it follow the language.
class LineupPitch extends StatelessWidget {
  const LineupPitch({super.key, required this.shape, required this.club});

  final LineupShape shape;

  /// The club's own side, whose discs without a photo wear the club's red.
  final bool club;

  /// Height over width: much shorter than a real pitch (105 by 68), which would leave the
  /// lines far apart and the keeper below the fold of a phone.
  static const aspect = 1.22;

  /// From the pitch's edge to the outer lines, and from the outer lines to the players.
  static const _margin = 10.0;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final night = Theme.of(context).brightness == Brightness.dark;
    // Names on the pitch grow with the reader's text size, to a point: past it they would
    // run into the next line's faces. The bench below, and the screen reader, carry the
    // names at any size.
    return MediaQuery.withClampedTextScaling(
      maxScaleFactor: 1.4,
      child: LayoutBuilder(
        builder: (context, constraints) {
          final width = constraints.maxWidth;
          final height = width * aspect;
          final labelStyle = _labelStyle(context);
          final labelHeight = MediaQuery.textScalerOf(
            context,
          ).scale(labelStyle.fontSize! * labelStyle.height!);

          final lines = shape.lines;
          final widest = lines.map((line) => line.length).reduce(math.max);
          final count = lines.length;
          // The disc's room: across, a share of the widest line; up and down, a share of
          // the gap between lines once each line's name has been set aside. A line of five
          // or six takes more of each slot, so a back five's discs come out about the size
          // of a back four's, and the two sides of a match look alike.
          final share = widest >= 5 ? 0.64 : 0.5;
          final across = width / math.max(widest, 3) * share;
          final usable = height - 2 * _margin - count * (labelHeight + 4);
          final down = count > 1 ? usable / count * 0.78 : usable * 0.5;
          final disc = math.min(56.0, math.min(across, down)).clamp(30.0, 56.0);
          final badge = (disc * 0.4).clamp(16.0, 24.0);

          // The goalkeeper's disc sits above their name at the bottom; the front line's
          // sits low enough that its badges clear the top edge.
          final bottom = height - _margin - labelHeight - 4 - disc / 2 - 6;
          final top = _margin + badge * 0.4 + disc / 2 + 6;
          double lineY(int index) => count == 1
              ? height / 2
              : bottom - index * (bottom - top) / (count - 1);

          final players = <Widget>[];
          var order = 0;
          for (final (index, line) in lines.indexed) {
            final slot = width / line.length;
            final tokenWidth = math.min(slot - 4, 132.0);
            for (final (place, entry) in line.indexed) {
              final x = slot * (place + 0.5);
              players.add(
                Positioned(
                  // Physical left, not start: see the class comment.
                  left: x - tokenWidth / 2,
                  top: lineY(index) - disc / 2,
                  width: tokenWidth,
                  child: Semantics(
                    // Goalkeeper first, then line by line from the team's left: the order
                    // a lineup is read out in, whatever the language reads across.
                    sortKey: OrdinalSortKey(order.toDouble()),
                    child: _PitchPlayer(
                      entry: entry,
                      club: club,
                      width: tokenWidth,
                      disc: disc,
                      badge: badge,
                      labelStyle: labelStyle,
                    ),
                  ),
                ),
              );
              order += 1;
            }
          }

          final formation = shape.formation;
          return Semantics(
            explicitChildNodes: true,
            child: SizedBox(
              width: width,
              height: height,
              child: Stack(
                clipBehavior: Clip.hardEdge,
                children: [
                  Positioned.fill(
                    child: CustomPaint(painter: _PitchPainter(night: night)),
                  ),
                  ...players,
                  if (formation != null)
                    Positioned(
                      left: _margin + 6,
                      bottom: _margin + 6,
                      child: Semantics(
                        sortKey: const OrdinalSortKey(-1),
                        label: l10n.lineupFormation(formation),
                        excludeSemantics: true,
                        child: _FormationChip(formation: formation),
                      ),
                    ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  static TextStyle _labelStyle(BuildContext context) {
    final base = Theme.of(context).textTheme.labelMedium!;
    return base.copyWith(
      color: SakhninTokens.white,
      fontWeight: FontWeight.w700,
      height: 1.25,
      // On grass, white needs a shadow to stay legible over the light stripes.
      shadows: [
        Shadow(
          color: Colors.black.withValues(alpha: 0.55),
          blurRadius: 4,
          offset: const Offset(0, 1),
        ),
      ],
    );
  }
}

class _PitchPlayer extends StatelessWidget {
  const _PitchPlayer({
    required this.entry,
    required this.club,
    required this.width,
    required this.disc,
    required this.badge,
    required this.labelStyle,
  });

  final LineupEntry entry;
  final bool club;

  /// The player's slot across the pitch, which the name and its marks share.
  final double width;
  final double disc;
  final double badge;
  final TextStyle labelStyle;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final number = entry.squadNumber;
    final nationality = entry.nationality;
    // Badges hang just off the disc, as on a sticker album page.
    final overhang = badge * 0.22;
    return Semantics(
      container: true,
      label: playerSemantics(l10n, entry),
      excludeSemantics: true,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          SizedBox.square(
            dimension: disc,
            child: Stack(
              clipBehavior: Clip.none,
              children: [
                Positioned.fill(
                  child: PlayerDisc(entry: entry, club: club, raised: true),
                ),
                // On a photo the number needs a badge; without one it is the disc's face.
                if (entry.photoUrl != null && number != null)
                  Positioned(
                    left: -overhang,
                    top: -overhang,
                    child: ShirtNumberBadge(number: number, size: badge),
                  ),
                if (nationality != null)
                  Positioned(
                    right: -overhang,
                    top: -overhang,
                    child: _Flag(code: nationality, size: badge),
                  ),
                // Off, and when: the corner left free, so the four never cover each
                // other's faces. The armband is drawn after it and stays whole.
                if (entry.subOffMinute case final minute?)
                  Positioned(
                    left: -overhang,
                    bottom: -overhang * 0.5,
                    child: SubstitutionBadge(
                      minute: minute,
                      cameOn: false,
                      height: badge,
                      onPitch: true,
                    ),
                  ),
                if (entry.isCaptain)
                  Positioned(
                    right: -overhang,
                    bottom: -overhang * 0.5,
                    child: CaptainBadge(size: badge),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 4),
          // The name, then a ball for each goal and the card shown, if any. The name gives
          // way first: it is cut short before a goal is.
          Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Flexible(
                child: Text(
                  pitchName(entry.playerName),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  textAlign: TextAlign.center,
                  style: labelStyle,
                ),
              ),
              if (PlayerMarks.any(entry)) ...[
                const SizedBox(width: 3),
                // Never more than most of the space: on a crowded line, at a large text
                // size, the marks shrink rather than push the token past its slot.
                ConstrainedBox(
                  constraints: BoxConstraints(maxWidth: width * 0.6),
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    child: PlayerMarks(
                      entry: entry,
                      size: MediaQuery.textScalerOf(
                        context,
                      ).scale(labelStyle.fontSize!),
                      onPitch: true,
                    ),
                  ),
                ),
              ],
            ],
          ),
        ],
      ),
    );
  }
}

/// When a player came on or went off: an arrow and the minute on a small pill — green and
/// up for on, red and down for off, as every scores app draws it.
///
/// On the pitch the pill is white, like the number and the flag beside it; on a card it is
/// a tint of its own colour, so it does not vanish into the white.
class SubstitutionBadge extends StatelessWidget {
  const SubstitutionBadge({
    super.key,
    required this.minute,
    required this.cameOn,
    required this.height,
    this.onPitch = false,
  });

  final int minute;
  final bool cameOn;
  final double height;
  final bool onPitch;

  @override
  Widget build(BuildContext context) {
    final Color arrow;
    final Color fill;
    final Color figures;
    if (onPitch) {
      // White by day and by night, so always the colours that read on white.
      arrow = cameOn
          ? SakhninTokens.semanticSuccessLight
          : SakhninTokens.semanticDangerLight;
      fill = SakhninTokens.white;
      figures = SakhninTokens.ink900;
    } else {
      final scheme = Theme.of(context).colorScheme;
      arrow = cameOn ? SakhninColours.of(context).success : scheme.error;
      fill = arrow.withValues(alpha: 0.12);
      figures = scheme.onSurface;
    }
    return Container(
      height: height,
      padding: EdgeInsets.only(left: height * 0.1, right: height * 0.3),
      decoration: BoxDecoration(
        color: fill,
        borderRadius: BorderRadius.circular(height / 2),
        boxShadow: onPitch
            ? [
                BoxShadow(
                  color: Colors.black.withValues(alpha: 0.22),
                  blurRadius: 3,
                  offset: const Offset(0, 1),
                ),
              ]
            : null,
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        // An arrow and a minute, left to right in every language, like the timeline's.
        textDirection: TextDirection.ltr,
        children: [
          Icon(
            cameOn ? Icons.arrow_upward : Icons.arrow_downward,
            size: height * 0.72,
            color: arrow,
          ),
          Text(
            "$minute'",
            textDirection: TextDirection.ltr,
            textScaler: TextScaler.noScaling,
            style: Scoreboard.compact(
              colour: figures,
            ).copyWith(fontSize: height * 0.56, height: 1),
          ),
        ],
      ),
    );
  }
}

/// A player's goals and card beside their name: a ball for each goal (three at most, then
/// one ball and the count), and the card they were shown — yellow, red, or both for a
/// second yellow.
///
/// Silent to a screen reader: the player's own label says it in words.
class PlayerMarks extends StatelessWidget {
  const PlayerMarks({
    super.key,
    required this.entry,
    required this.size,
    this.onPitch = false,
  });

  final LineupEntry entry;
  final double size;

  /// White on the grass, with a shadow; ink on a card.
  final bool onPitch;

  /// Whether the player did anything this draws.
  static bool any(LineupEntry entry) =>
      entry.goals > 0 || entry.yellowCards > 0 || entry.redCard;

  @override
  Widget build(BuildContext context) {
    final colours = SakhninColours.of(context);
    final ink = onPitch
        ? SakhninTokens.white
        : Theme.of(context).colorScheme.onSurface;
    final shadows = onPitch
        ? [Shadow(color: Colors.black.withValues(alpha: 0.55), blurRadius: 3)]
        : null;
    final goals = entry.goals;

    Widget ball() =>
        Icon(Icons.sports_soccer, size: size, color: ink, shadows: shadows);

    Widget card(Color colour) => Container(
      width: size * 0.62,
      height: size * 0.86,
      decoration: BoxDecoration(
        color: colour,
        border: Border.all(color: colours.cardOutline, width: 1),
        borderRadius: BorderRadius.circular(SakhninTokens.tifoRadius),
      ),
    );

    return ExcludeSemantics(
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (goals > 3) ...[
            ball(),
            Text(
              '$goals',
              textDirection: TextDirection.ltr,
              textScaler: TextScaler.noScaling,
              style: Scoreboard.compact(
                colour: ink,
              ).copyWith(fontSize: size * 0.8, height: 1, shadows: shadows),
            ),
          ] else
            for (var i = 0; i < goals; i++) ball(),
          if (entry.yellowCards > 0 || entry.redCard) ...[
            if (goals > 0) SizedBox(width: size * 0.2),
            if (entry.yellowCards > 0) card(colours.cardYellow),
            if (entry.yellowCards > 0 && entry.redCard)
              SizedBox(width: size * 0.12),
            if (entry.redCard) card(colours.cardRed),
          ],
        ],
      ),
    );
  }
}

/// A player's face in a ring — white on the pitch, grey on a card — or, with no photo,
/// their shirt number on the club's red (the club's side) or on white (the opponents').
///
/// Photos come from the API's own copies, kept on the phone once seen. While one loads, or
/// if it cannot, the disc shows a plain silhouette rather than a broken image; the number
/// is on its badge either way.
class PlayerDisc extends StatelessWidget {
  const PlayerDisc({
    super.key,
    required this.entry,
    required this.club,
    this.raised = false,
  });

  final LineupEntry entry;
  final bool club;

  /// A shadow under the disc, for the pitch; a list row sits flat on its card.
  final bool raised;

  @override
  Widget build(BuildContext context) {
    final url = entry.photoUrl;
    // On the grass a white ring sets the face off; on a card the ring and the ground behind
    // the photo are a quiet grey, or a photo cut out on white or on nothing would float on
    // the card as a head without a circle.
    final ground = raised
        ? SakhninTokens.white
        : Theme.of(context).colorScheme.surfaceContainerHighest;
    return Container(
      padding: const EdgeInsets.all(2),
      decoration: BoxDecoration(
        color: ground,
        shape: BoxShape.circle,
        boxShadow: raised
            ? [
                BoxShadow(
                  color: Colors.black.withValues(alpha: 0.28),
                  blurRadius: 8,
                  offset: const Offset(0, 3),
                ),
              ]
            : null,
      ),
      child: ClipOval(
        child: url == null
            ? _NumberFace(number: entry.squadNumber, club: club)
            : _photo(context, url),
      ),
    );
  }

  /// How far a kit photo is enlarged: the club's studio shots are half-body, and at this
  /// zoom the face fills the circle as in the feed's headshots of the opponents.
  static const kitZoom = 2.7;

  /// Where the face sits in a kit photo, as a share of its height from the top: the studio
  /// shots put the head in the top third, centred across.
  static const kitFaceY = 0.23;

  /// The point to enlarge about so that the circle is centred on the face: scaling about
  /// a point at share f keeps f fixed, so the window starts at f − f/zoom, which is set to
  /// the face less half the window.
  static Alignment get _kitAlignment {
    final f = (kitFaceY - 0.5 / kitZoom) / (1 - 1 / kitZoom);
    return Alignment(0, 2 * f.clamp(0.0, 1.0) - 1);
  }

  Widget _photo(BuildContext context, String url) {
    final image = CachedNetworkImage(
      imageUrl: url,
      cacheManager: playerPhotoCacheManager,
      fit: BoxFit.cover,
      // Head and shoulders: a photo cropped to the circle keeps the face.
      alignment: Alignment.topCenter,
      fadeInDuration: MediaQuery.disableAnimationsOf(context)
          ? Duration.zero
          : SakhninTokens.durationFast,
      fadeOutDuration: Duration.zero,
      placeholder: (context, url) => const _Silhouette(),
      errorWidget: (context, url, error) => const _Silhouette(),
    );
    if (!entry.kitPhoto) return image;
    return Transform.scale(
      scale: kitZoom,
      alignment: _kitAlignment,
      child: image,
    );
  }
}

class _NumberFace extends StatelessWidget {
  const _NumberFace({required this.number, required this.club});

  final int? number;
  final bool club;

  @override
  Widget build(BuildContext context) {
    return ColoredBox(
      color: club ? SakhninTokens.red500 : SakhninTokens.white,
      child: LayoutBuilder(
        builder: (context, constraints) => Center(
          child: Text(
            number?.toString() ?? '',
            textDirection: TextDirection.ltr,
            textScaler: TextScaler.noScaling,
            style: Scoreboard.compact(
              colour: club ? SakhninTokens.white : SakhninTokens.ink900,
            ).copyWith(fontSize: constraints.maxWidth * 0.42, height: 1),
          ),
        ),
      ),
    );
  }
}

class _Silhouette extends StatelessWidget {
  const _Silhouette();

  @override
  Widget build(BuildContext context) {
    return ColoredBox(
      color: SakhninTokens.ink100,
      child: LayoutBuilder(
        builder: (context, constraints) => Align(
          alignment: Alignment.bottomCenter,
          child: Icon(
            Icons.person_rounded,
            size: constraints.maxWidth * 0.9,
            color: SakhninTokens.ink300,
          ),
        ),
      ),
    );
  }
}

/// A shirt number on a small white disc, hung on the corner of a player's photo.
class ShirtNumberBadge extends StatelessWidget {
  const ShirtNumberBadge({super.key, required this.number, required this.size});

  final int number;
  final double size;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: SakhninTokens.white,
        shape: BoxShape.circle,
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.22),
            blurRadius: 3,
            offset: const Offset(0, 1),
          ),
        ],
      ),
      child: Text(
        '$number',
        textDirection: TextDirection.ltr,
        textScaler: TextScaler.noScaling,
        style: Scoreboard.compact(
          colour: SakhninTokens.ink900,
        ).copyWith(fontSize: size * (number > 9 ? 0.46 : 0.54), height: 1),
      ),
    );
  }
}

/// The armband: the language's letter for captain on the club's red.
class CaptainBadge extends StatelessWidget {
  const CaptainBadge({super.key, required this.size});

  final double size;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: SakhninTokens.red500,
        shape: BoxShape.circle,
        border: Border.all(color: SakhninTokens.white, width: 1.5),
      ),
      child: Text(
        l10n.lineupCaptainShort,
        textScaler: TextScaler.noScaling,
        style: Theme.of(context).textTheme.labelSmall?.copyWith(
          color: SakhninTokens.white,
          fontWeight: FontWeight.w800,
          fontSize: size * 0.5,
          height: 1,
        ),
      ),
    );
  }
}

/// A country's flag, cut round, from its code.
class _Flag extends StatelessWidget {
  const _Flag({required this.code, required this.size});

  final String code;
  final double size;

  @override
  Widget build(BuildContext context) {
    final flag = flagEmoji(code);
    return Container(
      width: size,
      height: size,
      padding: const EdgeInsets.all(1.5),
      decoration: const BoxDecoration(
        color: SakhninTokens.white,
        shape: BoxShape.circle,
      ),
      child: ClipOval(
        child: FittedBox(
          fit: BoxFit.cover,
          child: Text(
            flag,
            textScaler: TextScaler.noScaling,
            style: const TextStyle(height: 1),
          ),
        ),
      ),
    );
  }
}

class _FormationChip extends StatelessWidget {
  const _FormationChip({required this.formation});

  final String formation;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: SakhninTokens.space3,
        vertical: SakhninTokens.space1,
      ),
      decoration: BoxDecoration(
        color: Colors.black.withValues(alpha: 0.34),
        borderRadius: BorderRadius.circular(SakhninTokens.radiusFull),
      ),
      child: Text(
        formation,
        textDirection: TextDirection.ltr,
        style: Scoreboard.compact(
          colour: SakhninTokens.white,
        ).copyWith(fontSize: 14, height: 1.3, letterSpacing: 1),
      ),
    );
  }
}

/// Grass in broad mown stripes, and the markings of a full pitch in thin white.
class _PitchPainter extends CustomPainter {
  const _PitchPainter({required this.night});

  final bool night;

  // A broadcast green, a shade quieter than real turf so it sits with the club's red; a
  // deeper one at night, when a bright field would glare off a dark screen.
  static const _day = (Color(0xFF2E8046), Color(0xFF358C4E));
  static const _night = (Color(0xFF1E5A30), Color(0xFF236536));

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final (dark, light) = night ? _night : _day;

    const stripes = 12;
    final stripe = h / stripes;
    final grass = Paint();
    for (var i = 0; i < stripes; i++) {
      grass.color = i.isEven ? dark : light;
      canvas.drawRect(Rect.fromLTWH(0, i * stripe, w, stripe + 0.5), grass);
    }

    final line = Paint()
      ..color = Colors.white.withValues(alpha: night ? 0.4 : 0.55)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.5;
    final spot = Paint()..color = line.color;

    const inset = LineupPitch._margin;
    final field = Rect.fromLTRB(inset, inset, w - inset, h - inset);
    canvas.drawRect(field, line);

    // Halfway line, centre circle, centre spot.
    final centre = field.center;
    canvas.drawLine(
      Offset(field.left, centre.dy),
      Offset(field.right, centre.dy),
      line,
    );
    canvas.drawCircle(centre, field.width * 0.135, line);
    canvas.drawCircle(centre, 2.5, spot);

    // Both ends: penalty area, goal area, spot, the arc outside the area, the goal.
    for (final top in [true, false]) {
      final goalLine = top ? field.top : field.bottom;
      final inward = top ? 1.0 : -1.0;

      final boxWidth = field.width * 0.59;
      final boxDepth = field.height * 0.15;
      canvas.drawRect(
        Rect.fromLTRB(
          centre.dx - boxWidth / 2,
          math.min(goalLine, goalLine + inward * boxDepth),
          centre.dx + boxWidth / 2,
          math.max(goalLine, goalLine + inward * boxDepth),
        ),
        line,
      );

      final sixWidth = field.width * 0.27;
      final sixDepth = field.height * 0.052;
      canvas.drawRect(
        Rect.fromLTRB(
          centre.dx - sixWidth / 2,
          math.min(goalLine, goalLine + inward * sixDepth),
          centre.dx + sixWidth / 2,
          math.max(goalLine, goalLine + inward * sixDepth),
        ),
        line,
      );

      final penalty = Offset(centre.dx, goalLine + inward * field.height * 0.1);
      canvas.drawCircle(penalty, 2, spot);

      // The arc is the part of a circle round the spot that lies outside the area.
      final radius = field.width * 0.135;
      final reach = boxDepth - field.height * 0.1;
      if (reach < radius) {
        final half = math.acos(reach / radius);
        final facing = top ? math.pi / 2 : -math.pi / 2;
        canvas.drawArc(
          Rect.fromCircle(center: penalty, radius: radius),
          facing - half,
          2 * half,
          false,
          line,
        );
      }

      // The goal, just behind its line.
      final goalWidth = field.width * 0.11;
      canvas.drawRect(
        Rect.fromLTRB(
          centre.dx - goalWidth / 2,
          math.min(goalLine, goalLine - inward * 4),
          centre.dx + goalWidth / 2,
          math.max(goalLine, goalLine - inward * 4),
        ),
        line,
      );
    }

    // Corner arcs.
    const corner = 6.0;
    for (final (point, start) in [
      (field.topLeft, 0.0),
      (field.topRight, math.pi / 2),
      (field.bottomRight, math.pi),
      (field.bottomLeft, 3 * math.pi / 2),
    ]) {
      canvas.drawArc(
        Rect.fromCircle(center: point, radius: corner),
        start,
        math.pi / 2,
        false,
        line,
      );
    }
  }

  @override
  bool shouldRepaint(_PitchPainter oldDelegate) => oldDelegate.night != night;
}
