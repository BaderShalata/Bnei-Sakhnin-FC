// THESIS: The app is the Doha Stadium stand under floodlights: club red owns whole fields, lit rather than flat. It refuses the white-card sports feed and the black-and-gold VIP app.
// OWN-WORLD: Lacquered club red (#C3291C, the first app's RedSakh, deepening to #62130F) under a cool floodlight sheen; night is stand black #0E0E10, day is sunlit concrete #F7F7F8; tifo card mosaics (small rounded tiles, tight gutters) carry the intro and loading; seat-row hairlines separate; numerals are floodlit scoreboard figures (Inter 800, tabular). No gold, no glass.
// STORY: A supporter sees the club under lights, knows at once when the next match is and how long until kick-off, and moves between five sections without hunting.
// FIRST VIEWPORT: A lit red header (crest, wordmark, account avatar); the floodlit scoreboard counting down to the next match; the lead story below; a floating five-seat stand rail at the bottom.
// FORM: Floodlight & Tifo, grounded list position 3 of 7; seed f7132474.
// FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, and DESIGN.md
//
// WORLD NOTES — for every agent building on this file.
//
// Nothing below needs a literal colour, size or duration: values come from SakhninTokens
// (packages/design-tokens) and SakhninColours.of(context); durations from Motion.
//
// Headers: every AppBar is already field red (SakhninColours.fieldTop) through the theme.
//   For the lit look give it `flexibleSpace: const LitField()`. A header that continues
//   below the bar (crest, wordmark, avatar, then the scoreboard) is one LitField holding
//   it all; an AppBar placed inside a field is themed transparent for exactly that.
// Stand rail (shell navigation, five seats): SakhninTokens.railHeight, railInset,
//   railRadius, railSeatRadius, railElevation; StandRailStyle.footprint is the room it
//   takes above the bottom safe area. Surface: StandRailStyle.decorationOf(context)
//   (railSurface, elevation.3's offset shadow by day, a hairline at night). The selected
//   seat is a small LitField clipped to StandRailStyle.seatRadius with its icon in
//   onField; the others use colorScheme.onSurfaceVariant. The seat glides in
//   Motion.seatGlide (SakhninTokens.durationSeatGlide). 48dp targets; the order mirrors
//   in right-to-left.
// Intro: features/intro — LaunchIntro over the app, IntroScript for the timeline,
//   IntroLayout for the geometry, IntroScene to paint it. The crest's horse (the vector
//   horseOutline, cut at the shoulder and the knee) juggles the ball on a white stage under
//   two lights and volleys it into the crest; the dark theme plays it on the dark page.
//   No photographs. Timing: Motion.introFull (SakhninTokens.durationIntroFull) on every
//   cold start, a tap skipping it; Motion.introShort (durationIntroShort) when the full
//   show cannot be drawn. Reduce Motion gets a still crossfade of the crest.
//   TifoMosaic (TifoGrid, TifoSilhouette, TifoPattern, Motion.tileTurn) is the card
//   mosaic the news feed uses, not the intro. The crest is always the real image (Crest,
//   BrandAsset.crest): never tiles, never recoloured, never mirrored.
// Scoreboard (next-match countdown): on a LitField, so its numerals land on the deep end
//   of the lacquer (12:1 and up). Figures are ScoreboardFigure, or Scoreboard.hero() and
//   Scoreboard.compact() on a Text: Inter 800, tabular, left-to-right in every locale, the
//   units laid out in reading order around them (sizes: SakhninTokens.fontSizeScoreboardHero,
//   fontSizeScoreboardCompact). Digits roll in Motion.digitRoll (durationDigitRoll). A
//   button inside the field is themed for it (a white card with a red label).
// List rows: ListTile is themed as a seat row; separate rows with SeatRows, or
//   SeatRows.separator in ListView.separated; title a group with SectionHeading. No
//   coloured start strips or side borders above 1px: mark the club's own rows by weight
//   or by a word.
// Loading: SkeletonCard and SkeletonList for known shapes and Shimmer for a custom
//   silhouette (motion.dart) are cut into tifo cards with a quiet wave of lit cards
//   stepping across; TifoLoader is the compact indicator (LoadingView uses it). All of
//   them hold still under Reduce Motion and announce stateLoading.
// Sheen: FloodlightSheen is static. There is no shimmer loop on a routine surface.

import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart' show ValueListenable, listEquals;
// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show SystemUiOverlayStyle, rootBundle;
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../l10n/app_localizations.dart';
import 'app_theme.dart';

/// Status-bar icons over a field: light, whatever the theme. Only the status bar is set,
/// so Android's navigation bar keeps the app's own style.
const _statusBarOnField = SystemUiOverlayStyle(
  statusBarColor: Colors.transparent,
  statusBarIconBrightness: Brightness.light,
  statusBarBrightness: Brightness.dark,
);

// ---------------------------------------------------------------------------------------
// The lit field
// ---------------------------------------------------------------------------------------

/// The committed red surface: the top of a screen, a hero, the scoreboard.
///
/// Use it wherever the club's colour owns a whole region — the shell's header, the
/// next-match scoreboard, the lead story — and not where it would be one accent among
/// many: a feed in which every card is lit has no lit card. Under an app bar, give the bar
/// `flexibleSpace: const LitField()`; the theme already paints every bar in
/// [SakhninColours.fieldTop], so a field continued below it joins without a seam.
///
/// Back to front it paints the crest-red lacquer deepening downwards (red.500 to red.800 by
/// day, red.700 to red.900 at night — the night rendition, never a grey bar), optional
/// seat-row hairlines across its lower part, at night the faint shaft of a floodlight, and
/// the static [FloodlightSheen] from the top-start corner, which mirrors with the reading
/// direction.
///
/// Content on it is legible by construction. The child is built in [LitField.themeOf], a
/// copy of the theme whose text, icons, muted colour, dividers and buttons are the field's
/// own pairs, each clearing 4.5:1 at the field's lightest point (the token invariants
/// measure them there). `Theme.of(context).textTheme.*` inside a field is white, and a
/// `FilledButton` is a white card with a red label.
///
/// With no [child] it fills its parent, which must then be bounded: an app bar's
/// flexibleSpace, a `Positioned.fill`.
class LitField extends StatelessWidget {
  const LitField({
    super.key,
    this.child,
    this.padding,
    this.borderRadius,
    this.depth = 1,
    this.seatRows = false,
    this.sheen = true,
  });

  final Widget? child;
  final EdgeInsetsGeometry? padding;

  /// Rounds and clips the field, for a hero card. Null for a full-bleed header.
  final BorderRadiusGeometry? borderRadius;

  /// How far down the lacquer the field reaches, from 0 (flat [SakhninColours.fieldTop])
  /// to 1 (the full fall to [SakhninColours.fieldBottom]). A field the height of an app
  /// bar looks best around 0.4; a header holding the scoreboard wants the whole fall, so
  /// the figures land on the deep end.
  final double depth;

  /// Seat-row hairlines across the lower part of the field: the stand, receding as it
  /// climbs. For large fields (the header, the scoreboard); a small field is cleaner bare.
  final bool seatRows;

  /// The floodlight sheen. Off only where something else already lights the surface.
  final bool sheen;

  /// The theme content on a field is built in, derived from [theme] once and cached.
  ///
  /// Text and icons take [SakhninColours.onField]; muted text, [SakhninColours.onFieldMuted]
  /// (also through `SakhninColours.onSurfaceMuted`, which feature code reads); dividers and
  /// borders, a translucent rule of the same light. The field's primary is that light, so a
  /// `FilledButton` is a white card whose label is the field's own red, and an
  /// `OutlinedButton` is a white rule. An `AppBar` inside a field is transparent.
  static ThemeData themeOf(ThemeData theme) =>
      _themes[theme] ??= _fieldTheme(theme);

  static final Expando<ThemeData> _themes = Expando<ThemeData>(
    'LitField.themeOf',
  );

  static ThemeData _fieldTheme(ThemeData theme) {
    final colours = theme.extension<SakhninColours>()!;
    final on = colours.onField;
    final muted = colours.onFieldMuted;
    final red = colours.fieldTop;
    final rule = on.withValues(alpha: 0.24);
    final text = theme.textTheme.apply(bodyColor: on, displayColor: on);

    ButtonStyle onFieldButton({
      required WidgetStateProperty<Color?> background,
      required WidgetStateProperty<Color?> foreground,
      WidgetStateProperty<BorderSide?>? side,
    }) => ButtonStyle(
      backgroundColor: background,
      foregroundColor: foreground,
      overlayColor: WidgetStatePropertyAll(red.withValues(alpha: 0.10)),
      side: side,
      textStyle: WidgetStatePropertyAll(text.labelLarge),
      minimumSize: const WidgetStatePropertyAll(
        Size(
          SakhninTokens.touchTargetMinimum,
          SakhninTokens.touchTargetMinimum,
        ),
      ),
      padding: const WidgetStatePropertyAll(
        EdgeInsetsDirectional.symmetric(horizontal: SakhninTokens.space5),
      ),
      shape: WidgetStatePropertyAll(
        RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(SakhninTokens.radiusMd),
        ),
      ),
      elevation: const WidgetStatePropertyAll(0),
    );

    Color quietWhenDisabled(Set<WidgetState> states, Color colour) =>
        states.contains(WidgetState.disabled)
        ? muted.withValues(alpha: 0.6)
        : colour;

    return theme.copyWith(
      colorScheme: theme.colorScheme.copyWith(
        primary: on,
        onPrimary: red,
        secondary: on,
        onSecondary: red,
        surface: red,
        onSurface: on,
        onSurfaceVariant: muted,
        outline: muted,
        outlineVariant: rule,
      ),
      textTheme: text,
      iconTheme: theme.iconTheme.copyWith(color: on),
      dividerTheme: theme.dividerTheme.copyWith(color: rule),
      appBarTheme: theme.appBarTheme.copyWith(
        backgroundColor: Colors.transparent,
      ),
      progressIndicatorTheme: theme.progressIndicatorTheme.copyWith(
        color: on,
        linearTrackColor: rule,
        refreshBackgroundColor: red,
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: onFieldButton(
          background: WidgetStateProperty.resolveWith(
            (states) => states.contains(WidgetState.disabled) ? rule : on,
          ),
          foreground: WidgetStateProperty.resolveWith(
            (states) => quietWhenDisabled(states, red),
          ),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: onFieldButton(
          background: const WidgetStatePropertyAll(Colors.transparent),
          foreground: WidgetStateProperty.resolveWith(
            (states) => quietWhenDisabled(states, on),
          ),
          side: WidgetStateProperty.resolveWith(
            (states) => BorderSide(
              color: states.contains(WidgetState.disabled)
                  ? rule
                  : on.withValues(alpha: 0.72),
            ),
          ),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: onFieldButton(
          background: const WidgetStatePropertyAll(Colors.transparent),
          foreground: WidgetStateProperty.resolveWith(
            (states) => quietWhenDisabled(states, on),
          ),
        ),
      ),
      iconButtonTheme: IconButtonThemeData(
        style: ButtonStyle(foregroundColor: WidgetStatePropertyAll(on)),
      ),
      extensions: <ThemeExtension<dynamic>>[
        colours.copyWith(
          onSurfaceMuted: muted,
          border: rule,
          brandPrimary: on,
          brandOnPrimary: red,
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final direction = Directionality.of(context);
    final colours = theme.extension<SakhninColours>()!;

    Widget content = child ?? const SizedBox.expand();
    if (padding != null) content = Padding(padding: padding!, child: content);

    Widget field = CustomPaint(
      painter: _LitFieldPainter(
        colours: colours,
        night: theme.brightness == Brightness.dark,
        direction: direction,
        depth: depth,
        seatRows: seatRows,
        sheen: sheen,
      ),
      child: Theme(
        data: themeOf(theme),
        child: DefaultTextStyle.merge(
          style: TextStyle(color: colours.onField),
          child: content,
        ),
      ),
    );
    if (borderRadius != null) {
      field = ClipRRect(
        borderRadius: borderRadius!.resolve(direction),
        child: field,
      );
    }
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: _statusBarOnField,
      child: field,
    );
  }
}

class _LitFieldPainter extends CustomPainter {
  const _LitFieldPainter({
    required this.colours,
    required this.night,
    required this.direction,
    required this.depth,
    required this.seatRows,
    required this.sheen,
  });

  final SakhninColours colours;
  final bool night;
  final TextDirection direction;
  final double depth;
  final bool seatRows;
  final bool sheen;

  @override
  void paint(Canvas canvas, Size size) {
    if (size.isEmpty) return;
    final rect = Offset.zero & size;
    final deep = Color.lerp(
      colours.fieldTop,
      colours.fieldBottom,
      depth.clamp(0.0, 1.0),
    )!;

    // Everything stays inside the field: the beam's soft edge and the sheen's pool would
    // otherwise paint over whatever sits beside a field with no clip of its own.
    canvas.save();
    canvas.clipRect(rect);
    canvas.drawRect(
      rect,
      Paint()
        ..shader = LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          // Lacquer keeps its light near the top and deepens faster towards the base,
          // the way a lit surface falls off away from the lamp. A straight two-stop ramp
          // reads as a gradient fill rather than as a lit object.
          colors: [
            colours.fieldTop,
            Color.lerp(colours.fieldTop, deep, 0.35)!,
            deep,
          ],
          stops: const [0, 0.45, 1],
        ).createShader(rect),
    );
    if (seatRows) _paintSeatRows(canvas, size);
    if (night) {
      FloodlightSheen.paintBeam(canvas, rect, colours.beam, direction);
    }
    if (sheen) {
      FloodlightSheen.paintSheen(canvas, rect, colours.sheen, direction);
    }
    canvas.restore();
  }

  void _paintSeatRows(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = colours.fieldHairline
      ..style = PaintingStyle.stroke
      // Zero is a true hairline: one device pixel at any density.
      ..strokeWidth = 0;
    // From the base upwards, each row a little closer than the one below: a stand seen
    // from the pitch, receding as it climbs. They keep to the lower part of the field and
    // never close up tighter than a spacing step, so they read as rows behind the
    // content — not as scan lines through a scoreboard's figures.
    var gap = SakhninTokens.space3;
    var y = size.height - gap;
    final limit = size.height * 0.55;
    while (y > limit) {
      canvas.drawLine(Offset(0, y), Offset(size.width, y), paint);
      gap = math.max(SakhninTokens.space2, gap * 0.9);
      y -= gap;
    }
  }

  @override
  bool shouldRepaint(_LitFieldPainter old) =>
      old.colours != colours ||
      old.night != night ||
      old.direction != direction ||
      old.depth != depth ||
      old.seatRows != seatRows ||
      old.sheen != sheen;
}

/// The static floodlight highlight laid over the club's red.
///
/// A cool pool of light from the top-start corner — directional, so in Arabic and Hebrew
/// it falls from the top right — strongest at that edge and gone well before the far
/// corner. [LitField] already paints it; use this to light something that is not a field
/// (a photograph standing in for a hero, a frame around the scoreboard). It never moves.
/// There is no shimmer loop in this world: a lit surface is simply lit.
///
/// Decorative only: it ignores pointers and is excluded from semantics. With a [child] it
/// is laid over the child; without one it fills its (bounded) parent.
class FloodlightSheen extends StatelessWidget {
  const FloodlightSheen({super.key, this.strength = 1, this.child});

  /// A multiplier on the theme's sheen, from 0 to 1. The theme's value is the strength the
  /// contrast invariants were measured at, so a field's own text never sits under more.
  final double strength;
  final Widget? child;

  /// Where the light comes from on a surface of [size]: a little inside the start edge and
  /// a little above the top, so the brightest point on the surface is its top-start edge.
  static Offset originFor(Size size, TextDirection direction) => Offset(
    direction == TextDirection.rtl ? size.width * 0.88 : size.width * 0.12,
    -size.height * 0.12,
  );

  /// How strong the sheen is at [point] on a surface of [size], from 0 to 1 of its peak:
  /// the pool [paintSheen] paints, for checking that what sits under it stays readable.
  static double strengthAt(Offset point, Size size, TextDirection direction) {
    final origin = originFor(size, direction);
    final rx = math.max(size.width * 0.9, 1.0);
    final ry = math.max(math.min(size.height * 0.95, size.width * 0.75), 1.0);
    final d = point - origin;
    final t =
        math.sqrt(d.dx * d.dx + math.pow(d.dy * rx / ry, 2).toDouble()) / rx;
    // The gradient's stops: full at the origin, 0.45 of it at 0.45, gone at 1.
    if (t >= 1) return 0;
    if (t <= 0.45) return 1 - 0.55 * (t / 0.45);
    return 0.45 * (1 - (t - 0.45) / 0.55);
  }

  /// Paints the sheen into [rect] — for a custom painter that needs the same light.
  ///
  /// [colour] is the sheen at its peak, opacity included ([SakhninColours.sheen]).
  static void paintSheen(
    Canvas canvas,
    Rect rect,
    Color colour,
    TextDirection direction, {
    double strength = 1,
  }) {
    if (rect.isEmpty || colour.a == 0 || strength <= 0) return;
    final size = rect.size;
    final origin = rect.topLeft + originFor(size, direction);
    final rx = math.max(size.width * 0.9, 1.0);
    final ry = math.max(math.min(size.height * 0.95, size.width * 0.75), 1.0);
    final peak = colour.withValues(
      alpha: (colour.a * strength.clamp(0.0, 1.0)).toDouble(),
    );
    // A circle of radius rx around the origin, squashed vertically into an ellipse: the
    // pool a lamp throws on a surface it lights at an angle.
    final squash = ry / rx;
    final matrix = Float64List.fromList(<double>[
      1, 0, 0, 0, //
      0, squash, 0, 0, //
      0, 0, 1, 0, //
      0, origin.dy * (1 - squash), 0, 1,
    ]);
    canvas.drawRect(
      rect,
      Paint()
        ..shader = ui.Gradient.radial(
          origin,
          rx,
          [
            peak,
            peak.withValues(alpha: peak.a * 0.45),
            peak.withValues(alpha: 0),
          ],
          const [0, 0.45, 1],
          TileMode.clamp,
          matrix,
        ),
    );
  }

  /// Paints the night field's floodlight shaft into [rect]: a soft band from the light's
  /// origin down across the field towards the far side, at the beam opacity the tokens
  /// set. Day fields carry none — sunlight does not show as a shaft.
  static void paintBeam(
    Canvas canvas,
    Rect rect,
    Color beam,
    TextDirection direction,
  ) {
    if (rect.isEmpty) return;
    final size = rect.size;
    final origin = rect.topLeft + originFor(size, direction);
    final width = math.max(size.shortestSide * 0.35, SakhninTokens.space8);
    final length = size.longestSide * 1.4;
    final angle = math.atan2(size.height, size.width * 0.9);
    final band = Rect.fromLTWH(0, -width / 2, length, width);
    const alpha = SakhninTokens.opacityBeam;

    canvas.save();
    canvas.translate(origin.dx, origin.dy);
    canvas.rotate(direction == TextDirection.rtl ? math.pi - angle : angle);
    canvas.drawRect(
      band,
      Paint()
        ..shader = LinearGradient(
          colors: [
            beam.withValues(alpha: alpha),
            beam.withValues(alpha: alpha * 0.4),
            beam.withValues(alpha: 0),
          ],
          stops: const [0, 0.5, 1],
        ).createShader(band)
        ..maskFilter = MaskFilter.blur(BlurStyle.normal, width * 0.3),
    );
    canvas.restore();
  }

  @override
  Widget build(BuildContext context) {
    final painter = _SheenPainter(
      colour: SakhninColours.of(context).sheen,
      strength: strength,
      direction: Directionality.of(context),
    );
    if (child != null) {
      return CustomPaint(foregroundPainter: painter, child: child);
    }
    return IgnorePointer(
      child: ExcludeSemantics(
        child: SizedBox.expand(child: CustomPaint(painter: painter)),
      ),
    );
  }
}

class _SheenPainter extends CustomPainter {
  const _SheenPainter({
    required this.colour,
    required this.strength,
    required this.direction,
  });

  final Color colour;
  final double strength;
  final TextDirection direction;

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    canvas.save();
    canvas.clipRect(rect);
    FloodlightSheen.paintSheen(
      canvas,
      rect,
      colour,
      direction,
      strength: strength,
    );
    canvas.restore();
  }

  @override
  bool shouldRepaint(_SheenPainter old) =>
      old.colour != colour ||
      old.strength != strength ||
      old.direction != direction;
}

// ---------------------------------------------------------------------------------------
// Seat rows
// ---------------------------------------------------------------------------------------

/// The separator rhythm of the stand: rows divided the way seat rows divide a stand.
///
/// Use it for a run of rows on one surface — the account list, a fixture list, settings —
/// in place of `Divider`s between `ListTile`s. Each break is a [SeatRowDivider]. Nothing is
/// drawn above the first row or below the last: the surface's own edge does that job.
class SeatRows extends StatelessWidget {
  const SeatRows({
    super.key,
    required this.children,
    this.indent = 0,
    this.endIndent = 0,
  });

  final List<Widget> children;

  /// Inset of each break from the reading start. Set it to where a row's text starts
  /// (past a leading icon) so the breaks line up with the words, as grouped lists do.
  final double indent;
  final double endIndent;

  /// A separator for `ListView.separated(separatorBuilder: SeatRows.separator)`.
  static Widget separator(BuildContext context, int index) =>
      const SeatRowDivider();

  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      for (final (i, child) in children.indexed) ...[
        if (i > 0) SeatRowDivider(indent: indent, endIndent: endIndent),
        child,
      ],
    ],
  );
}

/// One seat-row break: a hairline groove, with the catch-light of a concrete step's edge
/// beneath it by day.
///
/// Two one-point lines, one above the other. On a white card the catch-light vanishes into
/// the card and the break is a plain hairline; on the concrete page it reads as the edge of
/// a step. At night the groove alone does the work. Inside a [LitField] the groove is the
/// field's translucent rule and there is no catch-light. (Device-pixel lines were tried and
/// all but disappeared on concrete at three times density.)
class SeatRowDivider extends StatelessWidget {
  const SeatRowDivider({super.key, this.indent = 0, this.endIndent = 0});

  /// Its height: the groove and the catch-light under it.
  static const double height = 2;

  final double indent;
  final double endIndent;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final groove =
        theme.dividerTheme.color ?? SakhninColours.of(context).border;
    final day = theme.brightness == Brightness.light;
    return SizedBox(
      height: height,
      width: double.infinity,
      child: CustomPaint(
        painter: _SeatRowPainter(
          groove: groove,
          // A translucent groove means a field; light catching a step edge belongs to
          // the concrete, not to the club's red.
          catchLight: day && groove.a == 1
              ? SakhninTokens.white.withValues(alpha: 0.85)
              : null,
          indent: indent,
          endIndent: endIndent,
          direction: Directionality.of(context),
        ),
      ),
    );
  }
}

class _SeatRowPainter extends CustomPainter {
  const _SeatRowPainter({
    required this.groove,
    required this.catchLight,
    required this.indent,
    required this.endIndent,
    required this.direction,
  });

  final Color groove;
  final Color? catchLight;
  final double indent;
  final double endIndent;
  final TextDirection direction;

  @override
  void paint(Canvas canvas, Size size) {
    final rtl = direction == TextDirection.rtl;
    final start = rtl ? size.width - indent : indent;
    final end = rtl ? endIndent : size.width - endIndent;
    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1;
    canvas.drawLine(
      Offset(start, 0.5),
      Offset(end, 0.5),
      paint..color = groove,
    );
    if (catchLight != null) {
      canvas.drawLine(
        Offset(start, 1.5),
        Offset(end, 1.5),
        paint..color = catchLight!,
      );
    }
  }

  @override
  bool shouldRepaint(_SeatRowPainter old) =>
      old.groove != groove ||
      old.catchLight != catchLight ||
      old.indent != indent ||
      old.endIndent != endIndent ||
      old.direction != direction;
}

// ---------------------------------------------------------------------------------------
// Scoreboard figures
// ---------------------------------------------------------------------------------------

/// Scoreboard figures: the countdown, the live score, the minute.
///
/// Inter at weight 800 with tabular figures in every locale: numerals are Inter even inside
/// Arabic text, and a scoreboard's digits must not change width as they tick. They never
/// take the script multipliers — they are not script — and they never mirror.
///
/// [hero] is the scoreboard itself; [compact] is for a countdown or a score that shares the
/// screen with more (a header, a match row's hero). Both scale with the supporter's text
/// size like any other text; give a hero row a `FittedBox` if four units must fit a phone
/// at 200%.
abstract final class Scoreboard {
  const Scoreboard._();

  static TextStyle hero({Color? colour}) => _figures(
    size: SakhninTokens.fontSizeScoreboardHero,
    lineHeight: SakhninTokens.lineHeightScoreboardHero,
    weight: SakhninTokens.fontWeightScoreboardHero,
    colour: colour,
    // Inter's figures sit loosely at display sizes; a touch of negative tracking closes
    // them into one block, well above the -0.04em floor.
    trackingEm: -0.02,
  );

  static TextStyle compact({Color? colour}) => _figures(
    size: SakhninTokens.fontSizeScoreboardCompact,
    lineHeight: SakhninTokens.lineHeightScoreboardCompact,
    weight: SakhninTokens.fontWeightScoreboardCompact,
    colour: colour,
    trackingEm: 0,
  );

  static TextStyle _figures({
    required double size,
    required double lineHeight,
    required int weight,
    required Color? colour,
    required double trackingEm,
  }) => TextStyle(
    fontFamily: SakhninTokens.fontFamilyLatin.first,
    fontFamilyFallback: SakhninTokens.fontFamilyLatin.skip(1).toList(),
    fontSize: size,
    height: lineHeight / size,
    leadingDistribution: TextLeadingDistribution.even,
    fontWeight: FontWeight.values[(weight ~/ 100) - 1],
    letterSpacing: size * trackingEm,
    color: colour,
    fontFeatures: const [FontFeature.tabularFigures()],
  );
}

/// A run of scoreboard figures — "07", "2", "45'" — laid out left-to-right in any locale.
///
/// One unit per widget: a countdown is a row of these in the reading order (days at the
/// start), and a scoreline is the home figure beside the home team and the away figure
/// beside the away team, never one "2 – 1" string, which reads backwards in Arabic. The
/// colour defaults to the theme's `onSurface`, which inside a [LitField] is the field's
/// white.
class ScoreboardFigure extends StatelessWidget {
  const ScoreboardFigure(
    this.figures, {
    super.key,
    this.compact = false,
    this.colour,
    this.semanticsLabel,
  });

  final String figures;
  final bool compact;
  final Color? colour;

  /// What a screen reader says instead of the bare figures ("7 days").
  final String? semanticsLabel;

  @override
  Widget build(BuildContext context) {
    final colour = this.colour ?? Theme.of(context).colorScheme.onSurface;
    return Text(
      figures,
      textDirection: TextDirection.ltr,
      textAlign: TextAlign.center,
      maxLines: 1,
      softWrap: false,
      semanticsLabel: semanticsLabel,
      style: compact
          ? Scoreboard.compact(colour: colour)
          : Scoreboard.hero(colour: colour),
    );
  }
}

// ---------------------------------------------------------------------------------------
// The stand rail's surface
// ---------------------------------------------------------------------------------------

/// The floating stand rail's surface and seat, for the shell's navigation.
///
/// Style only: the rail widget itself belongs to the shell.
abstract final class StandRailStyle {
  const StandRailStyle._();

  /// The room the rail takes above the bottom safe area: its height and its inset. A
  /// scrolling page pads its end by this (plus the safe area, unless the rail is the
  /// Scaffold's `bottomNavigationBar` with `extendBody`, which already counts it).
  static const double footprint =
      SakhninTokens.railHeight + SakhninTokens.railInset;

  /// The selected seat's corners. Paint the seat as
  /// `LitField(borderRadius: StandRailStyle.seatRadius, ...)`.
  static const BorderRadius seatRadius = BorderRadius.all(
    Radius.circular(SakhninTokens.railSeatRadius),
  );

  /// The rail itself: [SakhninColours.railSurface] at the rail radius, with elevation.3's
  /// shadow by day — a real offset and blur, the light overhead — and at night, where a
  /// shadow is invisible on stand black, a hairline around the lighter tone instead.
  static BoxDecoration decorationOf(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final day = theme.brightness == Brightness.light;
    return BoxDecoration(
      color: colours.railSurface,
      borderRadius: BorderRadius.circular(SakhninTokens.railRadius),
      border: day ? null : Border.all(color: colours.border),
      boxShadow: day
          ? [
              for (final shadow in SakhninTokens.elevation3Light)
                BoxShadow(
                  color: shadow.color,
                  offset: shadow.offset,
                  blurRadius: shadow.blurRadius,
                ),
            ]
          : null,
    );
  }
}

// ---------------------------------------------------------------------------------------
// Tifo mosaics
// ---------------------------------------------------------------------------------------

/// The geometry of a tifo: how many cards, how big, how far apart.
///
/// Cards are square, [tile] on a side, [gutter] apart, with [radius] corners — the world's
/// tokens by default. Geometry only: what the cards show is a [TifoPattern].
@immutable
class TifoGrid {
  const TifoGrid({
    required this.columns,
    required this.rows,
    this.tile = SakhninTokens.tifoTile,
    this.gutter = SakhninTokens.tifoGutter,
    this.radius = SakhninTokens.tifoRadius,
  }) : assert(columns > 0),
       assert(rows > 0);

  /// As many whole cards as fit in [size].
  factory TifoGrid.fit(
    Size size, {
    double tile = SakhninTokens.tifoTile,
    double gutter = SakhninTokens.tifoGutter,
    double radius = SakhninTokens.tifoRadius,
  }) {
    final pitch = tile + gutter;
    int count(double extent) =>
        extent.isFinite ? math.max(1, ((extent + gutter) / pitch).floor()) : 1;
    return TifoGrid(
      columns: count(size.width),
      rows: count(size.height),
      tile: tile,
      gutter: gutter,
      radius: radius,
    );
  }

  final int columns;
  final int rows;
  final double tile;
  final double gutter;
  final double radius;

  /// From one card's leading edge to the next.
  double get pitch => tile + gutter;

  int get length => columns * rows;

  /// The mosaic's size: whole cards, no gutter after the last.
  Size get size => Size(columns * pitch - gutter, rows * pitch - gutter);

  int indexOf(int column, int row) => row * columns + column;

  Rect rectOf(int index) => Rect.fromLTWH(
    (index % columns) * pitch,
    (index ~/ columns) * pitch,
    tile,
    tile,
  );

  @override
  bool operator ==(Object other) =>
      other is TifoGrid &&
      other.columns == columns &&
      other.rows == rows &&
      other.tile == tile &&
      other.gutter == gutter &&
      other.radius == radius;

  @override
  int get hashCode => Object.hash(columns, rows, tile, gutter, radius);
}

/// A shape sampled into cards: how much of each card of a [columns] × [rows] grid the shape
/// covers, from 0 to 1.
///
/// Sample the club's horse with [fromAsset]; draw the ball with [disc]. A card counts as
/// inside the shape at half coverage — the way a stand decides who holds up the red side.
/// The shape is placed into the grid as it is (fit, never stretched) and is never mirrored:
/// the horse faces the way the crest's horse faces in every language.
@immutable
class TifoSilhouette {
  TifoSilhouette.fromCoverage({
    required this.columns,
    required this.rows,
    required List<double> coverage,
  }) : assert(coverage.length == columns * rows),
       _coverage = Float32List.fromList(coverage);

  const TifoSilhouette._(this.columns, this.rows, this._coverage);

  /// A disc (the ball) centred on [centre] with [radius], both in cards. Edge cards are
  /// sampled four by four, so a card half inside the ball is honestly half.
  factory TifoSilhouette.disc({
    required int columns,
    required int rows,
    required Offset centre,
    required double radius,
  }) {
    const samples = _samplesPerSide;
    final coverage = Float32List(columns * rows);
    for (var row = 0; row < rows; row++) {
      for (var column = 0; column < columns; column++) {
        var hits = 0;
        for (var j = 0; j < samples; j++) {
          for (var i = 0; i < samples; i++) {
            final point = Offset(
              column + (i + 0.5) / samples,
              row + (j + 0.5) / samples,
            );
            if ((point - centre).distance <= radius) hits++;
          }
        }
        coverage[row * columns + column] = hits / (samples * samples);
      }
    }
    return TifoSilhouette._(columns, rows, coverage);
  }

  /// Samples the alpha channel of RGBA pixels ([width] × [height]) into the grid.
  ///
  /// The image is fitted into [region] (in cards; the whole grid by default) with [fit]
  /// and [alignment], so it keeps its proportions. Cards outside the fitted image are
  /// empty. Synchronous and pure, so it can be tested without decoding anything.
  factory TifoSilhouette.sample(
    ByteData rgba, {
    required int width,
    required int height,
    required int columns,
    required int rows,
    Rect? region,
    BoxFit fit = BoxFit.contain,
    Alignment alignment = Alignment.center,
  }) {
    assert(rgba.lengthInBytes >= width * height * 4);
    const samples = _samplesPerSide;
    final coverage = Float32List(columns * rows);
    final image = Size(width.toDouble(), height.toDouble());
    final area =
        region ?? Rect.fromLTWH(0, 0, columns.toDouble(), rows.toDouble());
    final fitted = applyBoxFit(fit, image, area.size);
    final source = alignment.inscribe(fitted.source, Offset.zero & image);
    final target = alignment.inscribe(fitted.destination, area);
    if (target.isEmpty) return TifoSilhouette._(columns, rows, coverage);

    final firstColumn = math.max(0, target.left.floor());
    final lastColumn = math.min(columns, target.right.ceil());
    final firstRow = math.max(0, target.top.floor());
    final lastRow = math.min(rows, target.bottom.ceil());
    for (var row = firstRow; row < lastRow; row++) {
      for (var column = firstColumn; column < lastColumn; column++) {
        var hits = 0;
        for (var j = 0; j < samples; j++) {
          for (var i = 0; i < samples; i++) {
            final u =
                (column + (i + 0.5) / samples - target.left) / target.width;
            final v = (row + (j + 0.5) / samples - target.top) / target.height;
            if (u < 0 || u >= 1 || v < 0 || v >= 1) continue;
            final x = math.min(
              width - 1,
              (source.left + u * source.width).floor(),
            );
            final y = math.min(
              height - 1,
              (source.top + v * source.height).floor(),
            );
            if (rgba.getUint8((y * width + x) * 4 + 3) >= 128) hits++;
          }
        }
        coverage[row * columns + column] = hits / (samples * samples);
      }
    }
    return TifoSilhouette._(columns, rows, coverage);
  }

  /// Samples a decoded image. See [TifoSilhouette.sample] for placement.
  static Future<TifoSilhouette> fromImage(
    ui.Image image, {
    required int columns,
    required int rows,
    Rect? region,
    BoxFit fit = BoxFit.contain,
    Alignment alignment = Alignment.center,
  }) async {
    final rgba = await image.toByteData(format: ui.ImageByteFormat.rawRgba);
    if (rgba == null) {
      throw StateError('The image has no pixels to sample.');
    }
    return TifoSilhouette.sample(
      rgba,
      width: image.width,
      height: image.height,
      columns: columns,
      rows: rows,
      region: region,
      fit: fit,
      alignment: alignment,
    );
  }

  /// Decodes and samples a bundled image, such as `BrandAsset.horse`.
  ///
  /// The last few results are cached by their arguments, so a mosaic rebuilt on a rotation
  /// or a second screen asking for the same horse does not decode it again.
  static Future<TifoSilhouette> fromAsset(
    String asset, {
    required int columns,
    required int rows,
    Rect? region,
    BoxFit fit = BoxFit.contain,
    Alignment alignment = Alignment.center,
    AssetBundle? bundle,
  }) {
    final key =
        '$asset|$columns|$rows|$region|$fit|$alignment|${identityHashCode(bundle)}';
    final cached = _cache.remove(key);
    if (cached != null) return _cache[key] = cached;

    final decoding = _decode(
      asset,
      bundle ?? rootBundle,
      columns: columns,
      rows: rows,
      region: region,
      fit: fit,
      alignment: alignment,
    );
    _cache[key] = decoding;
    if (_cache.length > _cacheSize) _cache.remove(_cache.keys.first);
    // A failed decode must not stay cached as the answer; the caller still sees the error.
    decoding.then<void>(
      (_) {},
      onError: (Object error, StackTrace stack) => _cache.remove(key),
    );
    return decoding;
  }

  static const _samplesPerSide = 4;
  static const _cacheSize = 8;
  static final Map<String, Future<TifoSilhouette>> _cache =
      <String, Future<TifoSilhouette>>{};

  static Future<TifoSilhouette> _decode(
    String asset,
    AssetBundle bundle, {
    required int columns,
    required int rows,
    required Rect? region,
    required BoxFit fit,
    required Alignment alignment,
  }) async {
    final bytes = await bundle.load(asset);
    final codec = await ui.instantiateImageCodec(
      bytes.buffer.asUint8List(bytes.offsetInBytes, bytes.lengthInBytes),
    );
    try {
      final frame = await codec.getNextFrame();
      try {
        return await fromImage(
          frame.image,
          columns: columns,
          rows: rows,
          region: region,
          fit: fit,
          alignment: alignment,
        );
      } finally {
        frame.image.dispose();
      }
    } finally {
      codec.dispose();
    }
  }

  final int columns;
  final int rows;
  final Float32List _coverage;

  double coverageAt(int column, int row) => _coverage[row * columns + column];

  bool contains(int column, int row, {double threshold = 0.5}) =>
      coverageAt(column, row) >= threshold;

  /// How many cards are inside the shape.
  int count({double threshold = 0.5}) {
    var n = 0;
    for (final value in _coverage) {
      if (value >= threshold) n++;
    }
    return n;
  }

  /// The cards the shape occupies, as a rectangle in cards (left, top inclusive; right,
  /// bottom exclusive), or null for an empty shape. Use it to find a part of the shape —
  /// the horse's raised leg is a fraction of these bounds — and pass that to [within].
  Rect? bounds({double threshold = 0.5}) {
    var left = columns, top = rows, right = -1, bottom = -1;
    for (var row = 0; row < rows; row++) {
      for (var column = 0; column < columns; column++) {
        if (!contains(column, row, threshold: threshold)) continue;
        left = math.min(left, column);
        right = math.max(right, column);
        top = math.min(top, row);
        bottom = math.max(bottom, row);
      }
    }
    if (right < 0) return null;
    return Rect.fromLTRB(
      left.toDouble(),
      top.toDouble(),
      right + 1.0,
      bottom + 1.0,
    );
  }

  /// The part of the shape whose cards' centres fall inside [cards] (in cards).
  TifoSilhouette within(Rect cards) {
    final coverage = Float32List(columns * rows);
    for (var row = 0; row < rows; row++) {
      for (var column = 0; column < columns; column++) {
        if (cards.contains(Offset(column + 0.5, row + 0.5))) {
          coverage[row * columns + column] = coverageAt(column, row);
        }
      }
    }
    return TifoSilhouette._(columns, rows, coverage);
  }
}

/// What every card of a [TifoGrid] shows on its two faces, and which cards move together.
///
/// Faces are indices into the palette a [TifoMosaic] is given, so one pattern serves both
/// themes. Build it once, when the shapes are known — never per frame:
///
/// ```dart
/// final pattern = TifoPattern(grid)        // every card on face 0, both sides
///     .withBack(horse, face: 1)            // the horse appears as the cards turn
///     .withGroup(1, horse.within(leg));    // the kicking leg moves as one
/// ```
@immutable
class TifoPattern {
  TifoPattern(this.grid, {int front = 0, int back = 0})
    : _front = Uint8List(grid.length)..fillRange(0, grid.length, front),
      _back = Uint8List(grid.length)..fillRange(0, grid.length, back),
      _groups = Uint8List(grid.length);

  TifoPattern._(this.grid, this._front, this._back, this._groups);

  final TifoGrid grid;
  final Uint8List _front;
  final Uint8List _back;
  final Uint8List _groups;

  /// The cards inside [shape] show [face] on their front.
  TifoPattern withFront(
    TifoSilhouette shape, {
    required int face,
    double threshold = 0.5,
  }) => TifoPattern._(
    grid,
    _paint(_front, shape, face, threshold),
    _back,
    _groups,
  );

  /// The cards inside [shape] show [face] on their back: what appears as they turn.
  TifoPattern withBack(
    TifoSilhouette shape, {
    required int face,
    double threshold = 0.5,
  }) => TifoPattern._(
    grid,
    _front,
    _paint(_back, shape, face, threshold),
    _groups,
  );

  /// The cards inside [shape] join [group] (1–255), to be moved together by a
  /// [TifoMotion]. Group 0 is every card that never moves.
  TifoPattern withGroup(
    int group,
    TifoSilhouette shape, {
    double threshold = 0.5,
  }) {
    assert(group > 0 && group < 256, 'Groups are 1 to 255; 0 never moves.');
    return TifoPattern._(
      grid,
      _front,
      _back,
      _paint(_groups, shape, group, threshold),
    );
  }

  Uint8List _paint(
    Uint8List faces,
    TifoSilhouette shape,
    int value,
    double threshold,
  ) {
    assert(
      shape.columns == grid.columns && shape.rows == grid.rows,
      'A silhouette must be sampled at the grid it paints.',
    );
    final out = Uint8List.fromList(faces);
    for (var row = 0; row < grid.rows; row++) {
      for (var column = 0; column < grid.columns; column++) {
        if (shape.contains(column, row, threshold: threshold)) {
          out[grid.indexOf(column, row)] = value;
        }
      }
    }
    return out;
  }

  int frontAt(int index) => _front[index];
  int backAt(int index) => _back[index];
  int groupAt(int index) => _groups[index];

  /// Every group in use, ascending; 0 (the cards that never move) first.
  late final List<int> groups = _members.keys.toList()..sort();

  /// The cards of [group], in grid order.
  Int32List membersOf(int group) => _members[group] ?? Int32List(0);

  late final Map<int, Int32List> _members = () {
    final lists = <int, List<int>>{};
    for (var i = 0; i < _groups.length; i++) {
      (lists[_groups[i]] ??= <int>[]).add(i);
    }
    return {
      for (final entry in lists.entries)
        entry.key: Int32List.fromList(entry.value),
    };
  }();
}

/// The order in which a stand turns its cards.
///
/// A [TifoWave.sweep] travels from an edge or corner across the grid — directional, so a
/// sweep from the start edge runs right to left in Arabic, like any progress. A
/// [TifoWave.ripple] spreads from a point. [jitter] lets each card start a little early or
/// late, deterministically: a real stand is never perfectly together, and a perfectly
/// even wave reads as a computer.
@immutable
class TifoWave {
  const TifoWave.sweep({
    this.origin = AlignmentDirectional.centerStart,
    this.jitter = 0.05,
  }) : radial = false;

  const TifoWave.ripple({this.origin = Alignment.center, this.jitter = 0.05})
    : radial = true;

  final AlignmentGeometry origin;
  final bool radial;
  final double jitter;

  /// Each card's start, from 0 (first) to 1 (last), for [grid] read in [direction].
  Float32List delaysFor(TifoGrid grid, TextDirection direction) {
    final o = origin.resolve(direction);
    final size = grid.size;
    final from = Offset(
      (o.x + 1) / 2 * size.width,
      (o.y + 1) / 2 * size.height,
    );
    var axis = size.center(Offset.zero) - from;
    final ripple = radial || axis.distance < 1e-6;
    if (!ripple) axis = axis / axis.distance;

    final delays = Float32List(grid.length);
    var lo = double.infinity;
    var hi = double.negativeInfinity;
    for (var i = 0; i < grid.length; i++) {
      final offset = grid.rectOf(i).center - from;
      final d = ripple
          ? offset.distance
          : offset.dx * axis.dx + offset.dy * axis.dy;
      delays[i] = d;
      lo = math.min(lo, d);
      hi = math.max(hi, d);
    }
    final span = hi - lo;
    for (var i = 0; i < delays.length; i++) {
      var t = span > 0 ? (delays[i] - lo) / span : 0.0;
      if (jitter > 0) t += (_noise(i) - 0.5) * jitter;
      delays[i] = t.clamp(0.0, 1.0).toDouble();
    }
    return delays;
  }

  /// A stable pseudo-random number in [0, 1) for card [i]: the same card is always early
  /// or late by the same amount, so a replayed intro is the same intro.
  static double _noise(int i) {
    var h = (i * 0x9E3779B1) & 0xFFFFFFFF;
    h ^= h >> 15;
    h = (h * 0x85EBCA77) & 0xFFFFFFFF;
    h ^= h >> 13;
    return (h & 0xFFFF) / 0x10000;
  }

  @override
  bool operator ==(Object other) =>
      other is TifoWave &&
      other.origin == origin &&
      other.radial == radial &&
      other.jitter == jitter;

  @override
  int get hashCode => Object.hash(origin, radial, jitter);
}

/// How the cards turn as the wave passes.
enum TifoTurn {
  /// Front to back, once: a reveal. The mosaic ends on its back faces.
  once,

  /// Front, back and front again: the crowd wave. It ends where it began, so it loops.
  wave,
}

/// One card at one moment: which face the stand sees, and how far it has turned.
///
/// The mosaic's painter uses exactly this; it is public so the timing can be reasoned
/// about (and tested) without painting.
@immutable
class TifoCardState {
  const TifoCardState._(this.showsBack, this.width, this.edge);

  /// Whether the back face is towards the stand.
  final bool showsBack;

  /// The card's visible width, from 1 (flat) to 0 (edge-on).
  final double width;

  /// How close to edge-on, from 0 to 1: the moment a turning card catches the light.
  final double edge;

  /// The card whose wave start is [delay] (0–1, from [TifoWave.delaysFor]) at time [t]
  /// (0–1). [spread] is how much of the timeline the starts are spread over; each card
  /// turns in the rest, so every card has finished by `t == 1`.
  static TifoCardState at({
    required double t,
    required double delay,
    double spread = 0.6,
    TifoTurn turn = TifoTurn.once,
  }) {
    final s = spread.clamp(0.0, 0.95).toDouble();
    final p = ((t - delay * s) / (1 - s)).clamp(0.0, 1.0).toDouble();
    final angle =
        Curves.easeInOut.transform(p) *
        (turn == TifoTurn.once ? math.pi : 2 * math.pi);
    final c = math.cos(angle);
    return TifoCardState._(c < 0, c.abs(), 1 - c.abs());
  }
}

/// Moves one group of a [TifoPattern] as a single body: the kicking leg, the ball in flight.
///
/// The group turns by [angle] (radians, clockwise on screen) about [pivot] and is moved by
/// [shift]; both are in cards (column, row), and either can be an `Animation` — it is
/// listened to, and the mosaic repaints as it changes. Card space is never mirrored: the
/// horse kicks the same way in every language, as the crest's horse faces the same way.
@immutable
class TifoMotion {
  const TifoMotion({required this.pivot, this.angle, this.shift});

  final Offset pivot;
  final ValueListenable<double>? angle;
  final ValueListenable<Offset>? shift;

  Listenable get listenable => Listenable.merge(<Listenable?>[angle, shift]);

  /// Applies the motion's current transform to [canvas], in [grid]'s card space.
  void applyTo(Canvas canvas, TifoGrid grid) {
    final p = pivot * grid.pitch;
    final s = (shift?.value ?? Offset.zero) * grid.pitch;
    canvas.translate(p.dx + s.dx, p.dy + s.dy);
    canvas.rotate(angle?.value ?? 0);
    canvas.translate(-p.dx, -p.dy);
  }
}

/// A tifo: a grid of cards that turn in a wave, painted by one painter.
///
/// The world's material for the intro and for loading. One [CustomPaint] draws every card
/// — never a widget per card — and the per-card start times are worked out once per grid,
/// wave and reading direction, not per frame.
///
/// * [pattern] says what each card shows on its two faces and which cards move together.
/// * [palette] colours the faces (index 0 is conventionally the blank card; a transparent
///   colour means no card on that side).
/// * [progress] (0 to 1) drives the turn; any `Animation<double>` works. Without it the
///   mosaic shows its end state: back faces for [TifoTurn.once], fronts for
///   [TifoTurn.wave].
/// * [flash] tints a card as it passes edge-on — the floodlights catching it. Pass
///   [SakhninColours.beam] for the intro.
/// * [motions] move whole groups ([TifoMotion]).
///
/// The mosaic is [TifoGrid.size] big; place it, or build the grid with [TifoGrid.fit].
/// It is decorative unless given a [semanticLabel]. It does not check Reduce Motion itself:
/// the caller owns the timeline and decides what reduced motion means for it (the intro
/// crossfades; [TifoLoader] freezes).
class TifoMosaic extends StatefulWidget {
  const TifoMosaic({
    super.key,
    required this.pattern,
    required this.palette,
    this.progress,
    this.wave = const TifoWave.sweep(),
    this.spread = 0.6,
    this.turn = TifoTurn.once,
    this.flash,
    this.motions = const <int, TifoMotion>{},
    this.semanticLabel,
  });

  final TifoPattern pattern;
  final List<Color> palette;
  final ValueListenable<double>? progress;
  final TifoWave wave;
  final double spread;
  final TifoTurn turn;
  final Color? flash;
  final Map<int, TifoMotion> motions;
  final String? semanticLabel;

  @override
  State<TifoMosaic> createState() => _TifoMosaicState();
}

class _TifoMosaicState extends State<TifoMosaic> {
  Float32List? _delays;
  ({TifoGrid grid, TifoWave wave, TextDirection direction})? _delaysKey;

  Float32List _delaysFor(TextDirection direction) {
    final key = (
      grid: widget.pattern.grid,
      wave: widget.wave,
      direction: direction,
    );
    if (_delays == null || _delaysKey != key) {
      _delays = widget.wave.delaysFor(widget.pattern.grid, direction);
      _delaysKey = key;
    }
    return _delays!;
  }

  @override
  Widget build(BuildContext context) {
    // Constant, so an idle mosaic rebuilt by its parent compares equal and does not
    // repaint two thousand cards for nothing.
    final progress =
        widget.progress ??
        (widget.turn == TifoTurn.once
            ? const AlwaysStoppedAnimation<double>(1)
            : const AlwaysStoppedAnimation<double>(0));
    final repaint = Listenable.merge(<Listenable?>[
      progress,
      for (final motion in widget.motions.values) motion.listenable,
    ]);

    final mosaic = RepaintBoundary(
      child: CustomPaint(
        size: widget.pattern.grid.size,
        isComplex: true,
        willChange: widget.progress != null || widget.motions.isNotEmpty,
        painter: _TifoPainter(
          pattern: widget.pattern,
          palette: widget.palette,
          delays: _delaysFor(Directionality.of(context)),
          progress: progress,
          spread: widget.spread,
          turn: widget.turn,
          flash: widget.flash,
          motions: widget.motions,
          repaint: repaint,
        ),
      ),
    );

    if (widget.semanticLabel == null) return ExcludeSemantics(child: mosaic);
    return Semantics(
      image: true,
      label: widget.semanticLabel,
      child: ExcludeSemantics(child: mosaic),
    );
  }
}

class _TifoPainter extends CustomPainter {
  _TifoPainter({
    required this.pattern,
    required this.palette,
    required this.delays,
    required this.progress,
    required this.spread,
    required this.turn,
    required this.flash,
    required this.motions,
    required Listenable repaint,
  }) : super(repaint: repaint);

  final TifoPattern pattern;
  final List<Color> palette;
  final Float32List delays;
  final ValueListenable<double> progress;
  final double spread;
  final TifoTurn turn;
  final Color? flash;
  final Map<int, TifoMotion> motions;

  /// How far a card edge-on is tinted toward the flash colour.
  static const _flashStrength = 0.55;

  @override
  void paint(Canvas canvas, Size size) {
    final grid = pattern.grid;
    final t = progress.value;
    final paint = Paint()..isAntiAlias = true;

    void card(int i) {
      final state = TifoCardState.at(
        t: t,
        delay: delays[i],
        spread: spread,
        turn: turn,
      );
      final face = state.showsBack ? pattern.backAt(i) : pattern.frontAt(i);
      if (face >= palette.length) return;
      var colour = palette[face];
      if (colour.a == 0) return;
      if (flash != null && state.edge > 0) {
        colour = Color.lerp(colour, flash, state.edge * _flashStrength)!;
      }
      final rect = grid.rectOf(i);
      // A card edge-on is still a sliver, not nothing: it has a thickness, and the light
      // catches it.
      final width = math.max(rect.width * state.width, 1.0);
      final cx = rect.center.dx;
      canvas.drawRRect(
        RRect.fromLTRBR(
          cx - width / 2,
          rect.top,
          cx + width / 2,
          rect.bottom,
          Radius.circular(math.min(grid.radius, width / 2)),
        ),
        paint..color = colour,
      );
    }

    for (final group in pattern.groups) {
      final members = pattern.membersOf(group);
      final motion = group == 0 ? null : motions[group];
      if (motion == null) {
        for (final i in members) {
          card(i);
        }
        continue;
      }
      canvas.save();
      motion.applyTo(canvas, grid);
      for (final i in members) {
        card(i);
      }
      canvas.restore();
    }
  }

  @override
  bool shouldRepaint(_TifoPainter old) =>
      old.pattern != pattern ||
      !listEquals(old.palette, palette) ||
      old.delays != delays ||
      old.progress != progress ||
      old.spread != spread ||
      old.turn != turn ||
      old.flash != flash ||
      old.motions != motions;
}

/// The quiet loading variant: a small block of tifo cards with a wave passing through it.
///
/// For a compact "on its way" where no skeleton shape is known — [LoadingView] uses it, and
/// a skeleton can carry one where a spinner would have gone. A few cards turn to the club's
/// red and back at a time, sweeping from the reading start, then the block rests before the
/// next wave: a stand practising, not an alarm. Under Reduce Motion it holds still on one
/// frame of the wave. It announces [semanticLabel] (by default the "loading" string) unless
/// [excludeSemantics] — set that when an ancestor already announces the state.
class TifoLoader extends StatefulWidget {
  const TifoLoader({
    super.key,
    this.columns = 5,
    this.rows = 3,
    this.semanticLabel,
    this.excludeSemantics = false,
  });

  final int columns;
  final int rows;
  final String? semanticLabel;
  final bool excludeSemantics;

  @override
  State<TifoLoader> createState() => _TifoLoaderState();
}

class _TifoLoaderState extends State<TifoLoader>
    with SingleTickerProviderStateMixin {
  /// One wave and its rest: five card-turns long, so a wave never feels hurried.
  static final Duration _cycle = SakhninTokens.durationTileTurn * 5;

  /// The part of each cycle the wave is moving; the rest is the pause between waves.
  static const _moving = 0.72;

  /// The frame Reduce Motion holds: one column mid-turn, so the still block still reads
  /// as a wave rather than as a grid.
  static const _frozen = 0.25;

  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: _cycle,
  );
  late final Animation<double> _wave = CurvedAnimation(
    parent: _controller,
    curve: const Interval(0, _moving),
  );
  late TifoPattern _pattern = _patternFor(widget);

  static TifoPattern _patternFor(TifoLoader widget) => TifoPattern(
    TifoGrid(columns: widget.columns, rows: widget.rows),
    front: 0,
    back: 1,
  );

  @override
  void didUpdateWidget(TifoLoader oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.columns != widget.columns || oldWidget.rows != widget.rows) {
      _pattern = _patternFor(widget);
    }
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // Checked on every dependency change: Reduce Motion can be switched on while the
    // block is on screen, and a wave that keeps going after that is a broken promise.
    if (MediaQuery.disableAnimationsOf(context)) {
      _controller.stop();
      _controller.value = _frozen;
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
    final scheme = Theme.of(context).colorScheme;
    final mosaic = TifoMosaic(
      pattern: _pattern,
      // Translucent blanks, so the block sits on the page, a card or a field alike; the
      // turned face is the theme primary, which inside a field is the field's white.
      palette: [scheme.onSurface.withValues(alpha: 0.12), scheme.primary],
      progress: _wave,
      turn: TifoTurn.wave,
      spread: 0.7,
      wave: const TifoWave.sweep(jitter: 0.04),
    );
    if (widget.excludeSemantics) return mosaic;
    return Semantics(
      container: true,
      liveRegion: true,
      label: widget.semanticLabel ?? AppLocalizations.of(context)?.stateLoading,
      child: mosaic,
    );
  }
}
