import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart' show ValueListenable;
// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../design_system/app_theme.dart';
import '../../design_system/brand.dart';
import '../../design_system/motion.dart';
import 'intro_horse.dart';
import 'intro_layout.dart';
import 'intro_memory.dart';
import 'intro_script.dart';

/// The crest's ball, drawn: a red pentagon at its centre, five more around its edge, the
/// seams between, in a circle of radius 1 — the same ball as the crest's, sharp at the
/// size of a fingertip and at twice the size of the crest's.
abstract final class _Ball {
  static final circle = Path()
    ..addOval(Rect.fromCircle(center: Offset.zero, radius: 1));

  static Path _pentagon(Offset at, double radius, double turn) =>
      Path()..addPolygon([
        for (var k = 0; k < 5; k++)
          at +
              Offset(
                    math.cos(turn + 2 * math.pi * k / 5),
                    math.sin(turn + 2 * math.pi * k / 5),
                  ) *
                  radius,
      ], true);

  static double _around(int k) => -math.pi / 2 + 2 * math.pi * k / 5;
  static Offset _out(double direction, double distance) =>
      Offset(math.cos(direction), math.sin(direction)) * distance;

  static const _centreRadius = 0.34;
  static const _ringDistance = 0.86;
  static const _ringRadius = 0.30;

  static final centre = _pentagon(Offset.zero, _centreRadius, -math.pi / 2);

  /// The five around the edge, each with a corner pointing back at the centre.
  static final ring = () {
    final path = Path();
    for (var k = 0; k < 5; k++) {
      final direction = _around(k);
      path.addPath(
        _pentagon(
          _out(direction, _ringDistance),
          _ringRadius,
          direction + math.pi,
        ),
        Offset.zero,
      );
    }
    return path;
  }();

  /// From each corner of the centre out to the pentagon beyond it, and between each pair
  /// of neighbouring edge pentagons: the outlines of the white panels.
  static final seams = () {
    final path = Path();
    Offset corner(int k, int m) {
      final direction = _around(k % 5);
      return _out(direction, _ringDistance) +
          _out(direction + math.pi + 2 * math.pi * m / 5, _ringRadius);
    }

    for (var k = 0; k < 5; k++) {
      final direction = _around(k);
      final from = _out(direction, _centreRadius);
      final to = _out(direction, _ringDistance - _ringRadius);
      path
        ..moveTo(from.dx, from.dy)
        ..lineTo(to.dx, to.dy);
      final a = corner(k, 4), b = corner(k + 1, 1);
      path
        ..moveTo(a.dx, a.dy)
        ..lineTo(b.dx, b.dy);
    }
    return path;
  }();
}

/// The club's initials on the stage wall, B S F C, drawn as shapes rather than set as text:
/// block capitals with clipped corners, as the letters on a shirt are, each on a grid 6
/// wide and 10 tall. As shapes they stay sharp at any size and cost nothing to scale as
/// they pop in, and they are the same in every language.
abstract final class _Letters {
  static const width = 6.0;
  static const height = 10.0;

  /// The space between one letter and the next, in the grid's units.
  static const gap = 1.6;

  static Path _shape(
    List<(double, double)> points, [
    List<List<(double, double)>> holes = const [],
  ]) {
    final path = Path()
      ..fillType = PathFillType.evenOdd
      ..addPolygon([for (final (x, y) in points) Offset(x, y)], true);
    for (final hole in holes) {
      path.addPolygon([for (final (x, y) in hole) Offset(x, y)], true);
    }
    return path;
  }

  static final Map<String, Path> shapes = {
    'B': _shape(
      const [
        (0, 0), (4.6, 0), (6, 1.4), (6, 3.9), (5.1, 5), (6, 6.1), //
        (6, 8.6), (4.6, 10), (0, 10),
      ],
      const [
        [(2.1, 2), (3.9, 2), (3.9, 4), (2.1, 4)],
        [(2.1, 6), (3.9, 6), (3.9, 8), (2.1, 8)],
      ],
    ),
    'S': _shape(const [
      (0, 1.4), (1.4, 0), (4.6, 0), (6, 1.4), (6, 3), (3.9, 3), //
      (3.9, 2), (2.1, 2), (2.1, 4), (4.6, 4), (6, 5.4), (6, 8.6),
      (4.6, 10), (1.4, 10), (0, 8.6), (0, 7), (2.1, 7), (2.1, 8),
      (3.9, 8), (3.9, 6), (1.4, 6), (0, 4.6),
    ]),
    'F': _shape(const [
      (0, 0), (6, 0), (6, 2), (2.1, 2), (2.1, 4), (5, 4), //
      (5, 6), (2.1, 6), (2.1, 10), (0, 10),
    ]),
    'C': _shape(const [
      (0, 1.4), (1.4, 0), (4.6, 0), (6, 1.4), (6, 3), (3.9, 3), //
      (3.9, 2), (2.1, 2), (2.1, 8), (3.9, 8), (3.9, 7), (6, 7),
      (6, 8.6), (4.6, 10), (1.4, 10), (0, 8.6),
    ]),
  };
}

/// A glint: a four-pointed star of radius 1, the sparkle a touch throws off the ball.
abstract final class _Glint {
  static final star = Path()
    ..addPolygon([
      for (var k = 0; k < 8; k++)
        Offset(
              math.cos(-math.pi / 2 + k * math.pi / 4),
              math.sin(-math.pi / 2 + k * math.pi / 4),
            ) *
            (k.isEven ? 1.0 : 0.28),
    ], true);
}

/// The intro's colours.
///
/// The show is a white stage under two lights — never a black screen. By day it starts on
/// the white page the launch window shows; the lights strike and the stage takes on a
/// little depth, a wall greying towards its top and a warm floor in a pool of light; and
/// it clears back to the page at the end. At night the same stage is the dark page.
@immutable
class IntroPalette {
  const IntroPalette._({
    required this.darkTheme,
    required this.ground,
    required this.page,
    required this.horse,
    required this.horseTop,
    required this.horseBottom,
    required this.wallTop,
    required this.wall,
    required this.floor,
    required this.floorEdge,
    required this.light,
    required this.beam,
    required this.pool,
    required this.shadow,
    required this.vignette,
    required this.dust,
    required this.ghost,
    required this.initials,
    required this.confetti,
  });

  factory IntroPalette.of(ThemeData theme) {
    final colours = theme.extension<SakhninColours>()!;
    final dark = theme.brightness == Brightness.dark;
    return IntroPalette._(
      darkTheme: dark,
      ground: groundFor(theme.brightness, colours.page),
      page: colours.page,
      // The crest artwork's own red (crestArt, measured from crest.png), not the club red
      // the rest of the app is in: the horse and the ball become the crest image's, and
      // meet them without a change of colour. Lit from above, the horse is a shade lighter
      // over its back and darker under its belly until it settles into the crest.
      horse: SakhninTokens.crestArt,
      horseTop: const Color(0xFFEC2424),
      horseBottom: const Color(0xFFA80000),
      wallTop: dark ? const Color(0xFF09090B) : const Color(0xFFE4E4E9),
      wall: dark ? const Color(0xFF141418) : const Color(0xFFF7F7F9),
      floor: dark ? const Color(0xFF1B1B20) : const Color(0xFFEFEDE9),
      floorEdge: dark ? const Color(0xFF0B0B0D) : const Color(0xFFE0DDD7),
      light: SakhninTokens.white,
      beam: dark ? 0.07 : 0.62,
      pool: dark ? 0.1 : 0.9,
      shadow: dark ? const Color(0xFF000000) : const Color(0xFF3A2418),
      vignette: dark ? 0.45 : 0.07,
      dust: dark ? const Color(0xFF45454D) : const Color(0xFFD3CCC1),
      ghost: SakhninTokens.crestArt.withValues(alpha: dark ? 0.3 : 0.2),
      initials: dark ? 0.12 : 0.075,
      // Cards thrown up behind the crest: the club's reds, and white where there is a dark
      // page for white to show against.
      confetti: [
        SakhninTokens.red500,
        dark ? SakhninTokens.white : SakhninTokens.red700,
        SakhninTokens.red300,
      ],
    );
  }

  /// The colour the show starts on: pure white by day — the launch window's colour, so the
  /// system's splash runs on into the show — and the page itself in dark mode.
  static Color groundFor(Brightness brightness, Color page) =>
      brightness == Brightness.dark ? page : SakhninTokens.white;

  final bool darkTheme;

  /// The page the show starts on, and the page it ends on (the app's own).
  final Color ground;
  final Color page;

  final Color horse;
  final Color horseTop;
  final Color horseBottom;

  /// The stage under its lights: the wall at its top and at the horizon, and the floor
  /// there and at the bottom of the screen.
  final Color wallTop;
  final Color wall;
  final Color floor;
  final Color floorEdge;

  /// The lights' colour, and how strongly their beams and their pool on the floor show
  /// against the stage.
  final Color light;
  final double beam;
  final double pool;

  /// The shadows on the floor, and how dark the stage's corners fall.
  final Color shadow;
  final double vignette;

  final Color dust;

  /// The red of the ball's blur and of the hoof's swoosh, at its strongest.
  final Color ghost;

  /// How strongly the initials show on the stage wall once each has popped in: their fill;
  /// their outline is stronger.
  final double initials;

  final List<Color> confetti;

  @override
  bool operator ==(Object other) =>
      other is IntroPalette &&
      other.darkTheme == darkTheme &&
      other.ground == ground &&
      other.page == page;

  @override
  int get hashCode => Object.hash(darkTheme, ground, page);
}

/// The horse, cut to play: the body, and the raised foreleg in two at the knee.
///
/// The horse is the crest's own silhouette as an outline ([horseOutline], traced from
/// `horse.png`), so it is sharp at any size; it is cut once per screen size, in the
/// horse's own pixels. Each joint carries a round of the limb across it — the shoulder's
/// with the forearm, the knee's with the shin — and the parts are drawn shin, forearm,
/// body, so every round lies under the part it turns against and the joints stay closed.
class IntroAssets {
  IntroAssets._({
    required this.body,
    required this.forearm,
    required this.shin,
  });

  factory IntroAssets.of(IntroLayout layout) {
    final box = layout.horse.size;
    Path polygon(List<Offset> points) => Path()
      ..addPolygon([
        for (final p in points) Offset(p.dx * box.width, p.dy * box.height),
      ], true);
    Path round(Offset fraction, double radius) => Path()
      ..addOval(
        Rect.fromCircle(
          center: layout.local(fraction),
          radius: radius * box.width,
        ),
      );
    final horse = polygon(horseOutline);
    final cut = polygon(IntroGeometry.legOutline);
    final leg = Path.combine(PathOperation.intersect, horse, cut);
    final knee = layout.local(IntroGeometry.knee).dy;
    final above = Path()..addRect(Rect.fromLTRB(-1, -1, box.width + 1, knee));
    final below = Path()
      ..addRect(Rect.fromLTRB(-1, knee, box.width + 1, box.height + 1));
    return IntroAssets._(
      body: Path.combine(PathOperation.difference, horse, cut),
      forearm: Path.combine(
        PathOperation.union,
        Path.combine(PathOperation.intersect, leg, above),
        round(IntroGeometry.legPivot, IntroGeometry.shoulderRadius),
      ),
      shin: Path.combine(
        PathOperation.union,
        Path.combine(PathOperation.intersect, leg, below),
        round(IntroGeometry.knee, IntroGeometry.kneeRadius),
      ),
    );
  }

  /// The horse without its raised foreleg; the foreleg above the knee, with the round of
  /// its shoulder; and below it, with the round of its knee. All in the horse's own box,
  /// its top-left at the origin.
  final Path body;
  final Path forearm;
  final Path shin;
}

/// The intro's picture at one moment: the stage, the horse, the ball and the crest.
///
/// Everything here is driven by [frame]; the scene has no clock of its own, so a test can
/// show any moment by handing it a frame. The stage, the horse and the ball are one
/// painter that repaints on the frame without rebuilding anything. The crest is a widget
/// above it — the real image, as everywhere — and the show ends on it alone, large.
///
/// [handOff] (0 to 1) is the last part: the crest travelling to [landing] (in this
/// widget's coordinates) while the page fades and the app shows through; with no
/// [landing], the whole scene crossfades away instead.
class IntroScene extends StatelessWidget {
  const IntroScene({
    super.key,
    required this.layout,
    required this.cut,
    required this.frame,
    required this.palette,
    this.assets,
    this.handOff,
    this.landing,
  });

  final IntroLayout layout;

  /// Which rendition plays: only the full one has a stage.
  final IntroCut cut;

  final ValueListenable<IntroFrame> frame;
  final IntroPalette palette;

  /// The cut horse. Null when there is none: the stage then plays without it.
  final IntroAssets? assets;

  final ValueListenable<double>? handOff;
  final Rect? landing;

  @override
  Widget build(BuildContext context) {
    final handOff = this.handOff;
    final repaint = handOff == null
        ? frame
        : Listenable.merge([frame, handOff]);
    return Stack(
      fit: StackFit.expand,
      children: [
        RepaintBoundary(
          child: CustomPaint(
            painter: _StagePainter(
              repaint: repaint,
              layout: layout,
              cut: cut,
              frame: frame,
              handOff: handOff,
              landing: landing,
              palette: palette,
              assets: assets,
            ),
          ),
        ),
        ListenableBuilder(
          listenable: repaint,
          builder: (context, _) => _overlay(context),
        ),
      ],
    );
  }

  Widget _overlay(BuildContext context) {
    final f = frame.value;
    final h = handOff?.value ?? 0;
    final flying = landing != null && h > 0;
    final crossfade = landing == null ? 1 - h : 1.0;

    var crestRect = layout.crest;
    if (f.crestScale != 1) {
      crestRect = Rect.fromCenter(
        center: crestRect.center,
        width: crestRect.width * f.crestScale,
        height: crestRect.height * f.crestScale,
      );
    }
    if (flying) {
      crestRect = Rect.lerp(crestRect, landing, Motion.standard.transform(h))!;
    }
    final crestOpacity = (f.crest * crossfade).clamp(0.0, 1.0);

    return Stack(
      fit: StackFit.expand,
      children: [
        if (crestOpacity > 0)
          Positioned.fromRect(
            rect: crestRect,
            child: Opacity(
              opacity: crestOpacity,
              child: _Crest(shine: flying ? 1 : f.shine),
            ),
          ),
      ],
    );
  }
}

/// The blank beat before the show, on the show's own ground.
///
/// Every kind of drawing the show will do is drawn here, for a frame, at the faintest
/// alpha — gradients, a ring, a turned and scaled path, a clip, a blurred layer — so the
/// GPU has prepared each of them before the show starts instead of in the first frame each
/// appears in, which is where a show stutters.
class IntroWarmUp extends StatelessWidget {
  const IntroWarmUp({super.key, required this.palette});

  final IntroPalette palette;

  @override
  Widget build(BuildContext context) => RepaintBoundary(
    child: CustomPaint(painter: _WarmUpPainter(palette), size: Size.infinite),
  );
}

class _WarmUpPainter extends CustomPainter {
  _WarmUpPainter(this.palette);

  final IntroPalette palette;

  static const _faint = Color(0x01808080);

  @override
  void paint(Canvas canvas, Size size) {
    canvas.drawRect(Offset.zero & size, Paint()..color = palette.ground);
    final c = size.center(Offset.zero);
    final band = Rect.fromCenter(center: c, width: 40, height: 20);
    canvas.drawCircle(
      c,
      24,
      Paint()
        ..shader = ui.Gradient.radial(c, 24, const [_faint, Color(0x00808080)]),
    );
    canvas.drawRect(
      band,
      Paint()
        ..shader = ui.Gradient.linear(
          band.topCenter,
          band.bottomCenter,
          const [_faint, Color(0x00808080), _faint],
          const [0, 0.5, 1],
        ),
    );
    canvas.drawCircle(
      c,
      12,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2
        ..color = _faint,
    );
    canvas.drawCircle(
      c,
      6,
      Paint()
        ..color = _faint
        ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 2.5),
    );
    canvas.drawLine(
      c,
      c + const Offset(10, 4),
      Paint()
        ..strokeCap = StrokeCap.round
        ..strokeWidth = 2
        ..color = _faint,
    );
    canvas.save();
    canvas.translate(c.dx, c.dy);
    canvas.rotate(0.3);
    canvas.scale(8, 6);
    canvas.drawPath(_Ball.centre, Paint()..color = _faint);
    canvas.restore();
    canvas.save();
    canvas.clipPath(Path()..addOval(Rect.fromCircle(center: c, radius: 30)));
    canvas.drawRect(band, Paint()..color = _faint);
    canvas.restore();
    canvas.saveLayer(
      band.inflate(8),
      Paint()
        ..color = _faint
        ..imageFilter = ui.ImageFilter.blur(sigmaX: 2.5, sigmaY: 2.5),
    );
    canvas.drawRect(band, Paint()..color = const Color(0xFF808080));
    canvas.restore();
    // A shape outlined, and one filled along a gradient: the initials and the streaks.
    final star = _Glint.star.transform(
      (Matrix4.translationValues(c.dx, c.dy, 0)
            ..multiply(Matrix4.diagonal3Values(9, 9, 1)))
          .storage,
    );
    canvas.drawPath(
      star,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.2
        ..color = _faint,
    );
    canvas.drawPath(
      star,
      Paint()
        ..shader = ui.Gradient.linear(c, c + const Offset(9, 9), const [
          Color(0x00808080),
          _faint,
        ]),
    );
  }

  @override
  bool shouldRepaint(_WarmUpPainter old) => old.palette != palette;
}

/// The real crest, with the light running across it while [shine] is between 0 and 1.
class _Crest extends StatelessWidget {
  const _Crest({required this.shine});

  final double shine;

  @override
  Widget build(BuildContext context) {
    // The real crest, as the asset has it: never tiles, never recoloured, never mirrored.
    // Its semantics are the screen's own label, not a second one.
    const crest = Image(
      image: AssetImage(BrandAsset.crest),
      fit: BoxFit.contain,
      excludeFromSemantics: true,
      gaplessPlayback: true,
      filterQuality: FilterQuality.medium,
    );
    if (shine <= 0 || shine >= 1) return crest;
    // A band of light crossing from the top-start corner, laid only over the crest's own
    // pixels: the gloss on an enamel badge as it turns to the light.
    final at = -0.25 + 1.5 * shine;
    return ShaderMask(
      blendMode: BlendMode.srcATop,
      shaderCallback: (bounds) => LinearGradient(
        begin: const Alignment(-1, -0.7),
        end: const Alignment(1, 0.7),
        colors: const [
          Color(0x00FFFFFF),
          Color(0x00FFFFFF),
          Color(0x8CFFFFFF),
          Color(0x00FFFFFF),
          Color(0x00FFFFFF),
        ],
        stops: [
          0,
          (at - 0.14).clamp(0.0, 1.0),
          at.clamp(0.0, 1.0),
          (at + 0.14).clamp(0.0, 1.0),
          1,
        ],
      ).createShader(bounds),
      child: crest,
    );
  }
}

/// The stage, the horse, the ball, the marks the touches leave, and the cards thrown up
/// behind the crest.
class _StagePainter extends CustomPainter {
  _StagePainter({
    required Listenable repaint,
    required this.layout,
    required this.cut,
    required this.frame,
    required this.handOff,
    required this.landing,
    required this.palette,
    required this.assets,
  }) : super(repaint: repaint);

  final IntroLayout layout;
  final IntroCut cut;
  final ValueListenable<IntroFrame> frame;
  final ValueListenable<double>? handOff;
  final Rect? landing;
  final IntroPalette palette;
  final IntroAssets? assets;

  @override
  void paint(Canvas canvas, Size size) {
    final f = frame.value;
    final h = handOff?.value ?? 0;
    // The page fades as the app arrives: with the crest's travel, over its second part, so
    // the app is all there as the crest lands; with no crest to land, as one crossfade.
    final page = landing == null ? 1 - h : 1 - _pageFade.transform(h);

    if (cut == IntroCut.full && !f.assembled) {
      _show(canvas, size, f);
    } else {
      canvas.drawRect(
        Offset.zero & size,
        Paint()..color = palette.page.withValues(alpha: page.clamp(0.0, 1.0)),
      );
      if (f.ripple > 0 && f.ripple < 1 && h <= 0) _ripple(canvas, f);
    }
    if (f.confetti > 0 && f.confetti < 1 && h <= 0) _confetti(canvas, f);
  }

  void _show(Canvas canvas, Size size, IntroFrame f) {
    // The page under everything, and the camera over the stage and all that is on it.
    canvas.drawRect(
      Offset.zero & size,
      Paint()
        ..color = Color.lerp(
          palette.ground,
          palette.page,
          Curves.easeInOut.transform(f.pull),
        )!,
    );
    canvas.save();
    if (f.zoom != 1) canvas.transform(layout.cameraAt(f.zoom).storage);
    _shot(canvas, size, f);
    canvas.restore();
  }

  void _shot(Canvas canvas, Size size, IntroFrame f) {
    _stage(canvas, size, f);
    final box = layout.leapAt(f.leap);
    final pose = f.pose;
    final keep = 1 - f.clear;
    final ball = f.ball && f.flight <= 0 ? layout.ballAt(f.clock) : null;

    // The club's initials, on the wall behind it all.
    if (keep > 0) _word(canvas, f, keep);

    // What lies on the floor: shadows and dust, under everything standing on it.
    if (f.leap > 0) _horseShadow(canvas, box, pose, f);
    if (ball != null) _ballShadow(canvas, ball.centre, layout.ballRadius, keep);
    if (keep > 0) _floorDust(canvas, f, box, keep);

    if (keep > 0) _swooshes(canvas, f, keep);
    if (f.leap > 0) _horse(canvas, box, pose, f);
    if (keep > 0) _glints(canvas, f, keep);
    if (ball != null) _juggledBall(canvas, f, ball);
    if (f.impact > 0) _strike(canvas, f);
    _flight(canvas, f, keep);
    if (f.ripple > 0 && f.ripple < 1) _ripple(canvas, f);
  }

  /// The club's initials on the stage wall, spelt by the juggle: big and faint behind it,
  /// above the horse, each touch putting up the next letter — popping in larger and
  /// brighter for a moment, rising into its place, then settling back into the wall — until
  /// B S F C stands complete, and the whole word flares as the volley goes in.
  void _word(Canvas canvas, IntroFrame f, double keep) {
    final shown = IntroScript.lettersAt(f.clock);
    if (shown == 0) return;
    const word = IntroScript.word;
    final horse = layout.horse;
    const span =
        word.length * _Letters.width + (word.length - 1) * _Letters.gap;
    final scale = math.min(
      layout.size.width * 0.8 / span,
      horse.height * 0.72 / _Letters.height,
    );
    final centre = Offset(
      layout.size.width / 2,
      layout.ground - horse.height * 2.05,
    );
    final roll = Offset(0, horse.height * 0.16);
    final volley = (f.clock - IntroScript.launch) / _wordFlare;
    final flare = volley >= 0 && volley < 1 ? (1 - volley) * (1 - volley) : 0.0;
    for (var i = 0; i < shown; i++) {
      final since = f.clock - IntroScript.lettered(i).ms;
      final p = (since / _letterIn).clamp(0.0, 1.0);
      final enter = Curves.easeOut.transform((p * 3).clamp(0.0, 1.0));
      final x =
          (i * (_Letters.width + _Letters.gap) + _Letters.width / 2 - span / 2) *
          scale;
      _letter(
        canvas,
        _Letters.shapes[word[i]]!,
        centre + Offset(x, 0) + roll * (1 - enter),
        scale *
            (1 + 0.35 * (1 - Curves.easeOutBack.transform(p)) + 0.06 * flare),
        math.max((1 - p) * (1 - p), flare),
        enter * keep,
      );
    }
  }

  /// [shape] centred on [centre], [scale] pixels to its grid's unit, [flash] (0 to 1) of the
  /// way to its brightest, at [opacity].
  void _letter(
    Canvas canvas,
    Path shape,
    Offset centre,
    double scale,
    double flash,
    double opacity,
  ) {
    if (opacity <= 0) return;
    final base = palette.initials;
    canvas.save();
    canvas.translate(centre.dx, centre.dy);
    canvas.scale(scale);
    canvas.translate(-_Letters.width / 2, -_Letters.height / 2);
    canvas.drawPath(
      shape,
      Paint()
        ..color = palette.horse.withValues(
          alpha: ((base + 0.25 * flash) * opacity).clamp(0.0, 1.0),
        ),
    );
    canvas.drawPath(
      shape,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 0.12
        ..color = palette.horse.withValues(
          alpha: ((base * 4 + 0.4 * flash) * opacity).clamp(0.0, 1.0),
        ),
    );
    canvas.restore();
  }

  /// The swoosh into each touch: the path the toe — or for the header, the head — swept
  /// over the last moments before it met the ball, as a red stroke tapering back from it,
  /// the smear the eye sees on a quick kick. It runs on a little past the touch, then fades.
  void _swooshes(Canvas canvas, IntroFrame f, double keep) {
    final r = layout.ballRadius;
    canvas.save();
    if (f.pull > 0) canvas.transform(layout.pullAt(f.pull).storage);
    for (final contact in layout.contacts) {
      final kind = contact.touch.kind;
      if (kind == IntroTouchKind.floor) continue;
      final at = contact.touch.ms.toDouble();
      final strike = kind == IntroTouchKind.strike;
      final sweep = strike ? 170.0 : 130.0;
      final head = math.min(f.clock, at + _swooshFollow);
      final tail = math.max(head - sweep, at - sweep);
      final after = f.clock - at - _swooshFollow;
      if (head - tail < 20 || after >= _swooshFade) continue;
      final fade = after <= 0 ? 1.0 : 1 - after / _swooshFade;
      final grow = (head - tail) / sweep;

      final points = <Offset>[];
      for (var i = 0; i <= _swooshSamples; i++) {
        final ms = tail + (head - tail) * i / _swooshSamples;
        final pose = IntroScript.poseAt(ms);
        points.add(
          kind == IntroTouchKind.head
              ? MatrixUtils.transformPoint(
                  layout.bodyAt(layout.horse, pose),
                  layout.local(IntroGeometry.headTop),
                )
              : MatrixUtils.transformPoint(
                  layout.shinAt(layout.horse, pose),
                  layout.local(IntroGeometry.toe),
                ),
        );
      }
      _streak(
        canvas,
        points,
        r * (strike ? 0.95 : 0.65),
        palette.ghost.withValues(
          alpha: (palette.ghost.a * 2.2 * fade * grow * keep).clamp(0.0, 1.0),
        ),
        cap: true,
      );
    }
    canvas.restore();
  }

  /// The sparkle each touch throws: a twinkle where the hoof or the head meets the ball, and
  /// glints flung out round it, away from what played it, turning and going out as they
  /// fall — all the way round, more of them and further, for the volley.
  void _glints(Canvas canvas, IntroFrame f, double keep) {
    final r = layout.ballRadius;
    final paint = Paint();
    for (var i = 0; i < layout.contacts.length; i++) {
      final contact = layout.contacts[i];
      if (contact.touch.kind == IntroTouchKind.floor) continue;
      final strike = contact.touch.kind == IntroTouchKind.strike;
      final since = f.clock - contact.touch.ms;
      final life = strike ? 640.0 : 480.0;
      if (since <= 0 || since >= life) continue;
      final t = since / life;
      final origin = contact.point(r);

      final twinkle = since / _twinkle;
      if (twinkle < 1) {
        paint.color = palette.horse.withValues(
          alpha: (0.9 * (1 - twinkle) * keep).clamp(0.0, 1.0),
        );
        _star(
          canvas,
          origin,
          r * (strike ? 1.9 : 1.3) * math.sin(math.pi * twinkle),
          math.pi / 4 * twinkle,
          paint,
        );
      }

      final count = strike ? 14 : 8;
      final reach = r * (strike ? 3.4 : 2.2);
      final out = Curves.easeOutCubic.transform(t);
      final facing = math.atan2(contact.normal.dy, contact.normal.dx);
      final life01 = t < 0.12
          ? t / 0.12
          : math.pow(1 - (t - 0.12) / 0.88, 1.4).toDouble();
      for (var j = 0; j < count; j++) {
        // Seeded by the touch and the glint: the same sparkle on every launch.
        final a = _hash(i * 31 + j), b = _hash(i * 57 + j * 7 + 3);
        final angle = strike
            ? 2 * math.pi * (j + 0.6 * a) / count
            : facing + (j / (count - 1) - 0.5) * 2.7 + (a - 0.5) * 0.35;
        final at =
            origin +
            Offset(math.cos(angle), math.sin(angle)) *
                (reach * (0.45 + 0.55 * b) * out) +
            Offset(0, r * 0.9 * t * t);
        final flicker = 0.7 + 0.3 * math.sin(t * 26 + j * 1.7);
        paint.color = palette.confetti[j % palette.confetti.length].withValues(
          alpha: (0.95 * life01 * keep).clamp(0.0, 1.0),
        );
        _star(
          canvas,
          at,
          r * (0.28 + 0.2 * a) * (strike ? 1.25 : 1) * life01 * flicker,
          a * math.pi + t * (2 + 3 * b) * (j.isEven ? 1 : -1),
          paint,
        );
      }
    }
  }

  /// A glint of [radius] at [at], turned by [turn], in [paint]'s colour — edged in white, a
  /// pixel wide, so it still shows where it crosses the red horse.
  void _star(Canvas canvas, Offset at, double radius, double turn, Paint paint) {
    if (radius <= 0.3) return;
    canvas.save();
    canvas.translate(at.dx, at.dy);
    canvas.rotate(turn);
    canvas.scale(radius);
    canvas.drawPath(_Glint.star, paint);
    canvas.drawPath(
      _Glint.star,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.1 / radius
        ..color = SakhninTokens.white.withValues(alpha: paint.color.a * 0.8),
    );
    canvas.restore();
  }

  /// A streak through [points], oldest first: [width] across at its newest, tapering to
  /// nothing at its oldest and fading with it; with [cap], rounded off at its newest. None
  /// when the points are too close together to make one.
  void _streak(
    Canvas canvas,
    List<Offset> points,
    double width,
    Color colour, {
    bool cap = false,
  }) {
    if (points.length < 2 || colour.a <= 0) return;
    var length = 0.0;
    for (var i = 1; i < points.length; i++) {
      length += (points[i] - points[i - 1]).distance;
    }
    if (length < width * 0.35) return;
    final from = points.first, to = points.last;
    // Faded along its length; doubled back on itself, half its strength throughout.
    final paint = (to - from).distance < 1
        ? (Paint()..color = colour.withValues(alpha: colour.a / 2))
        : (Paint()
            ..shader = ui.Gradient.linear(from, to, [
              colour.withValues(alpha: 0),
              colour,
            ]));
    canvas.drawPath(_ribbon(points, width, cap: cap), paint);
  }

  /// The outline of a ribbon through [points], [width] across at the last and tapering to
  /// a point at the first; with [cap], a half-round on the last.
  static Path _ribbon(List<Offset> points, double width, {bool cap = false}) {
    final n = points.length;
    final left = <Offset>[], right = <Offset>[];
    var across = const Offset(0, -1);
    for (var i = 0; i < n; i++) {
      final d = points[math.min(n - 1, i + 1)] - points[math.max(0, i - 1)];
      final length = d.distance;
      if (length > 1e-3) across = Offset(-d.dy, d.dx) / length;
      final half = width / 2 * math.pow(i / (n - 1), 0.8);
      left.add(points[i] + across * half);
      right.add(points[i] - across * half);
    }
    final ahead = Offset(across.dy, -across.dx);
    return Path()..addPolygon([
      ...left,
      if (cap)
        for (var k = 1; k < 6; k++)
          points.last +
              (across * math.cos(math.pi * k / 6) +
                      ahead * math.sin(math.pi * k / 6)) *
                  (width / 2),
      ...right.reversed,
    ], true);
  }

  static double _hash(int n) {
    final s = math.sin(n * 78.233 + 12.9898) * 43758.5453;
    return s - s.floorToDouble();
  }

  /// The white page becoming a stage as its two lights strike, one after the other, and
  /// clearing back to the page as the horse goes into the crest.
  void _stage(Canvas canvas, Size size, IntroFrame f) {
    final screen = Offset.zero & size;
    final keep = 1 - f.clear;
    final presence = (Curves.easeOut.transform(f.lights) * keep).clamp(
      0.0,
      1.0,
    );
    if (presence <= 0) return;

    // A cyclorama: the wall greying a little towards its top, and a warm floor beneath a
    // soft horizon a step behind the horse.
    final horizon = (layout.ground - size.height * 0.07) / size.height;
    final floor = math.min(layout.ground / size.height + 0.02, 0.99);
    canvas.drawRect(
      screen,
      Paint()
        ..shader = ui.Gradient.linear(
          screen.topCenter,
          screen.bottomCenter,
          [
            palette.wallTop.withValues(alpha: presence),
            palette.wall.withValues(alpha: presence),
            palette.floor.withValues(alpha: presence),
            palette.floorEdge.withValues(alpha: presence),
          ],
          [0, horizon, floor, 1],
        ),
    );

    // The two lights, from high in the corners, onto the horse's mark.
    final mark = Offset(layout.horse.center.dx, layout.ground);
    for (var i = 0; i < 2; i++) {
      final v = (f.lights * 1.9 - 0.9 * i).clamp(0.0, 1.0);
      if (v <= 0) continue;
      final level = Curves.easeOut.transform(v) * keep;
      final flare = 4 * v * (1 - v) * keep;
      final source = Offset(
        size.width * (i == 0 ? 0.04 : 0.96),
        -size.height * 0.03,
      );
      _beam(canvas, size, source, mark, level, flare);
    }

    // Their pool on the floor, round the horse's mark.
    final reach = layout.horse.width * 1.05;
    canvas.save();
    canvas.translate(mark.dx, mark.dy + layout.horse.height * 0.03);
    canvas.scale(1, 0.17);
    canvas.drawCircle(
      Offset.zero,
      reach,
      Paint()
        ..shader = ui.Gradient.radial(
          Offset.zero,
          reach,
          [
            palette.light.withValues(alpha: palette.pool * presence),
            palette.light.withValues(alpha: 0.5 * palette.pool * presence),
            palette.light.withValues(alpha: 0),
          ],
          const [0, 0.5, 1],
        ),
    );
    canvas.restore();

    // The corners falling away, so the eye goes to the middle.
    canvas.drawRect(
      screen,
      Paint()
        ..shader = ui.Gradient.radial(
          Offset(size.width / 2, size.height * 0.56),
          size.longestSide * 0.72,
          [
            palette.shadow.withValues(alpha: 0),
            palette.shadow.withValues(alpha: 0),
            palette.shadow.withValues(alpha: palette.vignette * presence),
          ],
          const [0, 0.5, 1],
        ),
    );
  }

  /// One light: its beam down onto the horse's mark, and the lamp at the top of it, which
  /// flares as it strikes.
  void _beam(
    Canvas canvas,
    Size size,
    Offset from,
    Offset to,
    double level,
    double flare,
  ) {
    final axis = to - from;
    final along = axis / axis.distance;
    final across = Offset(-along.dy, along.dx);
    final near = size.width * 0.025, far = layout.horse.width * 0.62;
    canvas.drawPath(
      Path()..addPolygon([
        from + across * near,
        to + across * far,
        to - across * far,
        from - across * near,
      ], true),
      Paint()
        ..shader = ui.Gradient.linear(
          from,
          to,
          [
            palette.light.withValues(alpha: palette.beam * level),
            palette.light.withValues(alpha: 0.3 * palette.beam * level),
            palette.light.withValues(alpha: 0),
          ],
          const [0, 0.55, 1],
        ),
    );
    final glow = size.width * (0.2 + 0.22 * flare);
    canvas.drawCircle(
      from,
      glow,
      Paint()
        ..shader = ui.Gradient.radial(from, glow, [
          palette.light.withValues(
            alpha: (0.85 * level + 0.15 * flare).clamp(0.0, 1.0),
          ),
          palette.light.withValues(alpha: 0),
        ]),
    );
  }

  /// The horse's shadow on the floor: a dark pool under its hooves, and its silhouette
  /// laid down towards the camera, softened — both lighter the higher it is off the floor.
  void _horseShadow(Canvas canvas, Rect box, HorsePose pose, IntroFrame f) {
    final keep = (1 - f.clear) * (1 - f.settle);
    if (keep <= 0 || assets == null) return;
    final lift = layout.liftOf(box, pose).clamp(0.0, 3.0);
    final strength = keep / (1 + 2.4 * lift);
    final ground = layout.ground;
    final grounded = box.translate(0, layout.horse.top - box.top);
    final flat = HorsePose(
      leg: pose.leg,
      knee: pose.knee,
      lean: pose.lean,
      squash: pose.squash,
    );

    canvas.save();
    canvas.transform(layout.pullAt(f.pull).storage);
    final reach = box.width * (0.5 + 0.12 * lift);
    canvas.save();
    canvas.translate(grounded.center.dx + box.width * 0.06, ground);
    canvas.scale(1, 0.1);
    canvas.drawCircle(
      Offset.zero,
      reach,
      Paint()
        ..shader = ui.Gradient.radial(
          Offset.zero,
          reach,
          [
            palette.shadow.withValues(alpha: 0.34 * strength),
            palette.shadow.withValues(alpha: 0.12 * strength),
            palette.shadow.withValues(alpha: 0),
          ],
          const [0, 0.55, 1],
        ),
    );
    canvas.restore();

    final bounds = Rect.fromLTRB(
      grounded.left - box.width * 0.2,
      ground - 6,
      grounded.right + box.width * 0.2,
      ground + box.height * 0.42,
    );
    canvas.saveLayer(
      bounds,
      Paint()
        ..color = Color.fromRGBO(0, 0, 0, (0.2 * strength).clamp(0.0, 1.0))
        ..imageFilter = ui.ImageFilter.blur(sigmaX: 2.5, sigmaY: 2.5),
    );
    canvas.translate(0, ground);
    canvas.scale(1, -0.3);
    canvas.translate(0, -ground);
    _drawHorse(canvas, grounded, flat, Paint()..color = palette.shadow);
    canvas.restore();
    canvas.restore();
  }

  void _ballShadow(Canvas canvas, Offset centre, double r, double keep) {
    if (keep <= 0) return;
    final height = math.max(0.0, layout.ground - r - centre.dy);
    final near = 1 / (1 + height / (layout.horse.height * 0.8));
    final reach = r * (0.9 + 0.7 * near);
    canvas.save();
    canvas.translate(centre.dx, layout.ground);
    canvas.scale(1, 0.26);
    canvas.drawCircle(
      Offset.zero,
      reach,
      Paint()
        ..shader = ui.Gradient.radial(Offset.zero, reach, [
          palette.shadow.withValues(alpha: 0.36 * near * keep),
          palette.shadow.withValues(alpha: 0),
        ]),
    );
    canvas.restore();
  }

  /// Dust off the floor: where the horse lands, where the ball bounces as it comes in, and
  /// where the horse comes down from the header.
  void _floorDust(Canvas canvas, IntroFrame f, Rect box, double keep) {
    if (f.dust > 0 && f.dust < 1) {
      _dust(
        canvas,
        Offset(box.center.dx, layout.ground),
        f.dust,
        box.width * 0.55,
        14,
        1,
        keep,
      );
    }
    final bounce = layout.contacts.first;
    final b = (f.clock - bounce.touch.ms) / 420;
    if (b > 0 && b < 1) {
      _dust(
        canvas,
        Offset(bounce.centre.dx, layout.ground),
        b,
        layout.ballRadius * 3.2,
        7,
        2,
        keep,
      );
    }
    final header = IntroScript.touches.firstWhere(
      (t) => t.kind == IntroTouchKind.head,
    );
    final d = (f.clock - header.ms - 240) / 460;
    if (d > 0 && d < 1) {
      _dust(
        canvas,
        Offset(box.left + box.width * 0.28, layout.ground),
        d,
        box.width * 0.3,
        8,
        3,
        keep,
      );
    }
  }

  /// A puff of dust [t] (0 to 1) of the way through, spreading along the floor from [at]
  /// and lifting a little off it. Seeded, so it is the same puff on every launch.
  void _dust(
    Canvas canvas,
    Offset at,
    double t,
    double spread,
    int count,
    int seed,
    double keep,
  ) {
    final out = Curves.easeOutCubic.transform(t);
    final fade = (1 - t) * keep;
    // Soft-edged, as dust is: a hard circle reads as a dot on the floor.
    final puff = Paint()
      ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 2.5);
    for (var i = 0; i < count; i++) {
      final s = math.sin((i + 1) * 78.233 * seed) * 43758.5453;
      final jitter = s - s.floorToDouble();
      final side = i.isEven ? -1.0 : 1.0;
      final p = Offset(
        at.dx + side * spread * (0.25 + 0.75 * jitter) * out,
        at.dy - spread * 0.22 * out * (0.4 + jitter),
      );
      puff.color = palette.dust.withValues(
        alpha: 0.55 * fade * (0.5 + jitter / 2),
      );
      canvas.drawCircle(p, 2.5 + spread * 0.07 * out * (0.6 + jitter), puff);
    }
  }

  void _horse(Canvas canvas, Rect box, HorsePose pose, IntroFrame f) {
    if (assets == null) return;
    final appear = 1 - f.settle;
    if (appear <= 0) return;
    canvas.save();
    canvas.transform(layout.pullAt(f.pull).storage);
    // Lit from above: lighter over its back, darker under its belly — until it settles
    // into the crest, where its red is flat.
    final flat = Curves.easeIn.transform(f.pull.clamp(0.0, 1.0));
    final paint = Paint()
      ..shader = ui.Gradient.linear(
        Offset.zero,
        Offset(0, layout.horse.height),
        [
          Color.lerp(
            palette.horseTop,
            palette.horse,
            flat,
          )!.withValues(alpha: appear),
          palette.horse.withValues(alpha: appear),
          Color.lerp(
            palette.horseBottom,
            palette.horse,
            flat,
          )!.withValues(alpha: appear),
        ],
        const [0, 0.45, 1],
      );
    _drawHorse(canvas, box, pose, paint);
    canvas.restore();
  }

  /// The horse's three parts in [box] and [pose]: the shin, the forearm, then the body
  /// over both.
  void _drawHorse(Canvas canvas, Rect box, HorsePose pose, Paint paint) {
    final horse = assets;
    if (horse == null) return;
    for (final (matrix, path) in [
      (layout.shinAt(box, pose), horse.shin),
      (layout.forearmAt(box, pose), horse.forearm),
      (layout.bodyAt(box, pose), horse.body),
    ]) {
      canvas.save();
      canvas.transform(matrix.storage);
      canvas.drawPath(path, paint);
      canvas.restore();
    }
  }

  void _juggledBall(Canvas canvas, IntroFrame f, JuggleBall ball) {
    final r = layout.ballRadius;
    // The eye's blur on something this quick: a streak behind it, tapering, which shows
    // only when it is moving fast — near the top of an arc it is all under the ball.
    final trail = <Offset>[
      for (var k = _trail; k >= 1; k--)
        ?layout.ballAt(f.clock - _trailStep * k)?.centre,
      ball.centre,
    ];
    _streak(canvas, trail, r * 1.8, palette.ghost);

    // Drawn out along its flight when it is quick, and round again by the time it meets
    // what plays it, where it squashes instead.
    var stretch = 0.0;
    var heading = const Offset(0, -1);
    final before = layout.ballAt(f.clock - _trailStep);
    if (before != null) {
      final velocity = (ball.centre - before.centre) / _trailStep;
      final speed = velocity.distance;
      if (speed > 0) {
        heading = velocity / speed;
        var near = double.infinity;
        for (final c in layout.contacts) {
          near = math.min(near, (f.clock - c.touch.ms).abs());
        }
        stretch =
            (speed * 2 / r).clamp(0.0, _stretch) *
            ((near - 20) / 50).clamp(0.0, 1.0);
      }
    }
    _ball(
      canvas,
      ball.centre,
      r,
      ball.spin,
      1,
      squash: ball.squash,
      normal: ball.normal,
      stretch: stretch,
      heading: heading,
    );
  }

  /// The volley: a flash of light where the hoof meets the ball. Its glints and swoosh are
  /// the juggle's, bigger; its speed lines go with the ball ([_flight]).
  void _strike(Canvas canvas, IntroFrame f) {
    final at = layout.ballRest;
    final glow = layout.ballRadius * 3.4;
    canvas.drawCircle(
      at,
      glow,
      Paint()
        ..shader = ui.Gradient.radial(
          at,
          glow,
          [
            palette.light.withValues(alpha: 0.9 * f.impact),
            palette.horse.withValues(alpha: 0.22 * f.impact),
            palette.horse.withValues(alpha: 0),
          ],
          const [0, 0.35, 1],
        ),
    );
  }

  void _flight(Canvas canvas, IntroFrame f, double keep) {
    if (!f.ball || f.flight <= 0) return;
    final from = layout.launchSpin;
    final upright =
        2 *
        math.pi *
        ((from / (2 * math.pi)).round() + IntroScript.flightTurns);
    // Off the foot spinning on from the juggle, and landing upright in whole turns.
    double spin(double t) =>
        from + (upright - from) * Curves.easeOut.transform(t.clamp(0.0, 1.0));

    final alpha = 1 - f.settle;
    if (alpha <= 0) return;
    final at = layout.flightAt(f.flight);
    final r = layout.flightRadiusAt(f.flight);
    _ballShadow(canvas, at, r, keep * (1 - f.flight));
    if (f.flight < 1) {
      _streak(
        canvas,
        [
          for (var k = _trail; k >= 1; k--)
            if (f.flight - 0.014 * k >= 0) layout.flightAt(f.flight - 0.014 * k),
          at,
        ],
        r * 1.8,
        palette.ghost.withValues(alpha: palette.ghost.a * alpha),
      );
    }
    // Speed lines off the volley, streaming back from the ball for its first moments.
    if (f.shock > 0 && f.shock < 1) {
      final ahead = layout.flightAt(math.min(1.0, f.flight + 0.02)) - at;
      if (ahead.distance > 0) {
        final d = ahead / ahead.distance;
        final side = Offset(-d.dy, d.dx);
        final fade = 1 - f.shock;
        final line = Paint()
          ..style = PaintingStyle.stroke
          ..strokeCap = StrokeCap.round
          ..strokeWidth = 2.4 * fade + 0.6
          ..color = palette.horse.withValues(alpha: 0.75 * fade * alpha);
        for (var j = -1; j <= 1; j++) {
          final from =
              at - d * (r * (1.5 + 0.5 * j.abs())) + side * (r * 0.95 * j);
          final reach = r * (1.4 + 1.4 * fade) * (j == 0 ? 1.3 : 1);
          canvas.drawLine(from, from - d * reach, line);
        }
      }
    }
    _ball(canvas, at, r, spin(f.flight), alpha);
  }

  /// The ring that runs out from the crest as the ball lands in it.
  void _ripple(Canvas canvas, IntroFrame f) {
    final t = f.ripple;
    canvas.drawCircle(
      layout.crest.center,
      layout.crest.width * (0.55 + 0.75 * t),
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 0.6 + 2.6 * (1 - t)
        ..color = palette.horse.withValues(alpha: 0.5 * (1 - t)),
    );
  }

  /// The ball at [centre], turned by [angle]; with [squash], flattened against what is
  /// playing it, its near side held where they meet and its centre pressed towards it; with
  /// [stretch], drawn out along [heading] and narrower across it, as quick things look.
  void _ball(
    Canvas canvas,
    Offset centre,
    double r,
    double angle,
    double opacity, {
    double squash = 0,
    Offset normal = const Offset(0, -1),
    double stretch = 0,
    Offset heading = const Offset(0, -1),
  }) {
    if (opacity <= 0 || r <= 0) return;
    final a = opacity.clamp(0.0, 1.0);
    final red = palette.horse.withValues(alpha: a);
    canvas.save();
    if (squash > 0) {
      final c = centre - normal * (r * squash);
      final along = math.atan2(normal.dy, normal.dx);
      canvas.translate(c.dx, c.dy);
      canvas.rotate(along);
      canvas.scale(1 - squash, 1 + 0.6 * squash);
      canvas.rotate(-along);
    } else {
      canvas.translate(centre.dx, centre.dy);
    }
    if (stretch > 0) {
      final along = math.atan2(heading.dy, heading.dx);
      canvas.rotate(along);
      canvas.scale(1 + stretch, 1 / (1 + stretch));
      canvas.rotate(-along);
    }
    canvas.rotate(angle);
    canvas.scale(r);
    canvas.drawCircle(
      Offset.zero,
      1,
      Paint()..color = SakhninTokens.white.withValues(alpha: a),
    );
    canvas.save();
    canvas.clipPath(_Ball.circle);
    final fill = Paint()..color = red;
    canvas.drawPath(_Ball.centre, fill);
    canvas.drawPath(_Ball.ring, fill);
    canvas.drawPath(
      _Ball.seams,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 0.035
        ..color = red,
    );
    canvas.restore();
    // Lit from above whichever way it has turned: the shading does not spin with it.
    canvas.rotate(-angle);
    canvas.drawCircle(
      Offset.zero,
      1,
      Paint()
        ..shader = ui.Gradient.radial(
          const Offset(-0.35, -0.42),
          1.65,
          [
            SakhninTokens.white.withValues(alpha: 0.32 * a),
            SakhninTokens.white.withValues(alpha: 0),
            const Color(0xFF000000).withValues(alpha: 0.24 * a),
          ],
          const [0, 0.42, 1],
        ),
    );
    canvas.drawCircle(
      Offset.zero,
      0.965,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 0.07
        ..color = red,
    );
    canvas.restore();
  }

  void _confetti(Canvas canvas, IntroFrame f) {
    final t = f.confetti;
    final origin = layout.crest.center;
    final reach = layout.size.shortestSide * 0.62;
    final fade = t < 0.12 ? t / 0.12 : (t > 0.55 ? 1 - (t - 0.55) / 0.45 : 1.0);
    final paint = Paint();
    for (var i = 0; i < _confettiCount; i++) {
      // Seeded by its index: the same burst on every launch.
      final s = math.sin(i * 12.9898) * 43758.5453;
      final jitter = s - s.floorToDouble();
      final angle = 2 * math.pi * i / _confettiCount + jitter * 0.5;
      final distance = reach * (0.45 + 0.55 * jitter);
      final out = Curves.easeOutCubic.transform(t);
      final at =
          origin +
          Offset(math.cos(angle), math.sin(angle)) * distance * out +
          Offset(0, 90 * t * t);
      canvas.save();
      canvas.translate(at.dx, at.dy);
      canvas.rotate(angle + t * (3 + jitter * 6));
      // Turning over as it falls, as a held-up card does once it is let go.
      canvas.scale(math.cos(t * (6 + jitter * 8)).abs().clamp(0.15, 1.0), 1);
      paint.color = palette.confetti[i % palette.confetti.length].withValues(
        alpha: fade.clamp(0.0, 1.0),
      );
      canvas.drawRect(
        Rect.fromCenter(center: Offset.zero, width: 6.5, height: 9),
        paint,
      );
      canvas.restore();
    }
  }

  static const _confettiCount = 22;

  /// The ball's streak: how many steps back it reaches, and how far apart in time they are,
  /// in milliseconds; and how far the ball draws out at its quickest.
  static const _trail = 7;
  static const _trailStep = 9.0;
  static const _stretch = 0.14;

  /// The initials: how long a letter takes to pop in, and how long the word flares for
  /// as the volley goes in, in milliseconds.
  static const _letterIn = 320.0;
  static const _wordFlare = 420.0;

  /// The swoosh: drawn from this many points along the hoof's path; running on this long
  /// past the touch, then fading over this long, in milliseconds.
  static const _swooshSamples = 9;
  static const _swooshFollow = 50.0;
  static const _swooshFade = 260.0;

  /// The twinkle where the ball is played, in milliseconds.
  static const _twinkle = 200.0;

  /// The page fades over the second part of the crest's travel, accelerating, so the app is
  /// fully there the moment the crest lands.
  static const _pageFade = Interval(0.4, 1, curve: Curves.easeIn);

  @override
  bool shouldRepaint(_StagePainter old) =>
      old.layout != layout ||
      old.cut != cut ||
      old.frame != frame ||
      old.handOff != handOff ||
      old.landing != landing ||
      old.palette != palette ||
      old.assets != assets;
}
