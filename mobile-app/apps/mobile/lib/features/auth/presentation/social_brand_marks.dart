import 'dart:math' as math;

import 'package:flutter/widgets.dart';

/// The two providers' marks, drawn as vectors from the providers' own artwork.
///
/// Neither may be redrawn by eye. Apple's guidelines say to use only the downloadable
/// artwork and never to create a custom Apple logo; Google's say the "G" must be the
/// standard colour version at a fixed proportion. So every coordinate below is copied from
/// the official files — Apple's "Logo - SIWA - Left-aligned - Medium.svg" from the Sign in
/// with Apple resources, and the "G" from Google's pre-approved Sign in with Google assets
/// (`signin-assets.zip`) — rather than approximated. Painting them, instead of shipping
/// the SVGs, avoids adding an SVG package to the app for two small shapes.
///
/// Both are excluded from semantics: the button carrying a mark is labelled with its full
/// title, and a screen reader announcing "image" before it would be noise.
///
/// Neither is mirrored in right-to-left layouts. A `CustomPaint` never is, which is the
/// point: an Apple logo with its bite on the wrong side is not the Apple logo. The button
/// moves the mark to the start edge; the mark itself stays as drawn.

/// Apple's logo, laid out exactly as the official artwork for a button with a title.
///
/// The artwork is a 31 × 44 box with the glyph inside it, and the padding is part of the
/// design: Apple asks for the logo file to be as tall as the button, never cropped, and
/// never given extra vertical padding. So [height] is the button's height and the width
/// follows from the artwork's own proportions.
class AppleLogo extends StatelessWidget {
  const AppleLogo({super.key, required this.height, required this.colour});

  final double height;

  /// Black or white only. Apple does not allow the logo in any other colour.
  final Color colour;

  /// The artwork's width for a given [height].
  static double widthFor(double height) =>
      height * _AppleLogoPainter.boxWidth / _AppleLogoPainter.boxHeight;

  /// How far the glyph's centre sits from the artwork's leading edge, for a given
  /// [height]. Apple lets a button adjust the space before its logo to line it up with
  /// other providers' logos; this is what lining up is measured by.
  static double glyphCentreFor(double height) =>
      height * _AppleLogoPainter.glyphCentreX / _AppleLogoPainter.boxHeight;

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
    child: SizedBox(
      width: widthFor(height),
      height: height,
      child: CustomPaint(painter: _AppleLogoPainter(colour)),
    ),
  );
}

class _AppleLogoPainter extends CustomPainter {
  const _AppleLogoPainter(this.colour);

  final Color colour;

  static const boxWidth = 31.0;
  static const boxHeight = 44.0;

  /// Midway between the glyph's leftmost point (7.75) and rightmost (23.2109).
  static const glyphCentreX = 15.4805;

  /// The "Medium" left-aligned glyph, in the artwork's own 31 × 44 coordinates. The leaf
  /// first, then the body.
  static final Path _glyph = Path()
    ..moveTo(15.7099, 14.8846)
    ..cubicTo(16.5675, 14.8846, 17.6426, 14.3048, 18.2827, 13.5318)
    ..cubicTo(18.8625, 12.8312, 19.2853, 11.8528, 19.2853, 10.8744)
    ..cubicTo(19.2853, 10.7416, 19.2732, 10.6087, 19.249, 10.5)
    ..cubicTo(18.2948, 10.5362, 17.1473, 11.1402, 16.4588, 11.9495)
    ..cubicTo(15.9153, 12.5655, 15.4201, 13.5318, 15.4201, 14.5223)
    ..cubicTo(15.4201, 14.6672, 15.4442, 14.8121, 15.4563, 14.8605)
    ..cubicTo(15.5167, 14.8725, 15.6133, 14.8846, 15.7099, 14.8846)
    ..close()
    ..moveTo(12.6902, 29.5)
    ..cubicTo(13.8619, 29.5, 14.3813, 28.7149, 15.8428, 28.7149)
    ..cubicTo(17.3285, 28.7149, 17.6546, 29.4758, 18.9592, 29.4758)
    ..cubicTo(20.2395, 29.4758, 21.0971, 28.2921, 21.9064, 27.1325)
    ..cubicTo(22.8123, 25.8039, 23.1867, 24.4994, 23.2109, 24.439)
    ..cubicTo(23.1264, 24.4148, 20.6743, 23.4123, 20.6743, 20.5979)
    ..cubicTo(20.6743, 18.158, 22.607, 17.0588, 22.7157, 16.9743)
    ..cubicTo(21.4353, 15.1383, 19.4906, 15.09, 18.9592, 15.09)
    ..cubicTo(17.5218, 15.09, 16.3501, 15.9596, 15.6133, 15.9596)
    ..cubicTo(14.8161, 15.9596, 13.7653, 15.1383, 12.5211, 15.1383)
    ..cubicTo(10.1537, 15.1383, 7.75, 17.095, 7.75, 20.7912)
    ..cubicTo(7.75, 23.0861, 8.6438, 25.514, 9.743, 27.0842)
    ..cubicTo(10.6852, 28.4129, 11.5065, 29.5, 12.6902, 29.5)
    ..close();

  @override
  void paint(Canvas canvas, Size size) {
    final scale = size.height / boxHeight;
    canvas
      ..save()
      ..scale(scale)
      ..drawPath(_glyph, Paint()..color = colour)
      ..restore();
  }

  @override
  bool shouldRepaint(_AppleLogoPainter oldDelegate) =>
      oldDelegate.colour != colour;
}

/// Google's standard colour "G".
///
/// Drawn the way Google's own artwork builds it: the "G" outline is a mask, and inside it
/// sit an angular gradient and six softly blurred ellipses that give the current mark its
/// blended colour. It is the same artwork on light and dark buttons, so it takes no colour.
class GoogleLogo extends StatelessWidget {
  const GoogleLogo({super.key, required this.size});

  /// The side of the square the "G" fills.
  final double size;

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
    child: SizedBox.square(
      dimension: size,
      child: const CustomPaint(painter: _GoogleLogoPainter()),
    ),
  );
}

class _GoogleLogoPainter extends CustomPainter {
  const _GoogleLogoPainter();

  /// The artwork's coordinates are a 20 × 20 box; everything below is in that space.
  static const _box = 20.0;

  /// The "G" itself, used as the mask everything else is painted through.
  static final Path _mark = Path()
    ..moveTo(19.3987, 8.1814)
    ..lineTo(9.9849, 8.1814)
    ..lineTo(9.9849, 12.0445)
    ..lineTo(15.3598, 12.0445)
    ..cubicTo(15.1286, 13.294, 14.4294, 14.3596, 13.3676, 15.0712)
    ..cubicTo(12.4746, 15.6716, 11.3266, 16.0211, 9.9849, 16.0211)
    ..cubicTo(7.3864, 16.0211, 5.1823, 14.2666, 4.3947, 11.9004)
    ..cubicTo(4.1952, 11.2989, 4.0853, 10.6599, 4.0853, 9.9983)
    ..cubicTo(4.0853, 9.3367, 4.1952, 8.6966, 4.3947, 8.0962)
    ..cubicTo(5.1823, 5.7311, 7.3864, 3.9755, 9.9849, 3.9755)
    ..cubicTo(11.4524, 3.9755, 12.767, 4.4816, 13.8039, 5.4713)
    ..lineTo(16.6653, 2.6057)
    ..cubicTo(14.936, 0.9908, 12.6786, 0.0, 9.9849, 0.0)
    ..cubicTo(6.0832, 0.0, 2.705, 2.2414, 1.0618, 5.5076)
    ..cubicTo(0.383, 6.8592, 0.0, 8.3834, 0.0, 9.9994)
    ..cubicTo(0.0, 11.6155, 0.383, 13.1396, 1.0618, 14.4913)
    ..cubicTo(2.705, 17.7597, 6.0832, 20.0, 9.9849, 20.0)
    ..cubicTo(12.6797, 20.0, 14.9485, 19.1137, 16.6018, 17.5861)
    ..cubicTo(18.4887, 15.8452, 19.5732, 13.2702, 19.5732, 10.2275)
    ..cubicTo(19.5732, 9.5182, 19.5131, 8.835, 19.3987, 8.1825)
    ..lineTo(19.3987, 8.1814)
    ..close();

  /// The disc the angular gradient is painted on. Larger than the "G", so the mask, not
  /// the disc's edge, is what the eye sees.
  static final Path _disc = Path()
    ..moveTo(-2.7408, 9.7927)
    ..cubicTo(-2.7408, 2.6759, 3.0209, -3.0933, 10.1283, -3.0933)
    ..cubicTo(17.2357, -3.0933, 22.9973, 2.6759, 22.9973, 9.7927)
    ..cubicTo(22.9973, 16.9094, 17.2357, 22.6786, 10.1283, 22.6786)
    ..cubicTo(3.0209, 22.6786, -2.7408, 16.9094, -2.7408, 9.7927)
    ..close();

  /// Where the angular gradient turns around.
  static const _gradientCentre = Offset(9.6819, 9.7927);

  /// The artwork's conic gradient: starting at three o'clock, turned 45° anticlockwise,
  /// sweeping clockwise. Stops are its degrees over 360.
  static const _gradient = SweepGradient(
    colors: [
      Color(0xFFFF4641),
      Color(0xFFFF4641),
      Color(0xFF3186FF),
      Color(0xFF3186FF),
      Color(0xFF00A5B7),
      Color(0xFF0EBC5F),
      Color(0xFF0EBC5F),
      Color(0xFF6CC400),
      Color(0xFFFFCC00),
      Color(0xFFFFD314),
      Color(0xFFFFCC00),
      Color(0xFFFF6A2B),
      Color(0xFFFD4641),
      Color(0xFFFF4641),
      Color(0xFFFF4641),
    ],
    stops: [
      0 / 360,
      4.14555 / 360,
      39.154 / 360,
      72.0044 / 360,
      96.7463 / 360,
      120.897 / 360,
      154.722 / 360,
      179.136 / 360,
      203.588 / 360,
      226.915 / 360,
      251.688 / 360,
      273.129 / 360,
      289.305 / 360,
      359.593 / 360,
      1,
    ],
    transform: GradientRotation(-math.pi / 4),
  );

  /// The blurred ellipses laid over the gradient, in the artwork's order — later ones sit
  /// on top. Rotation is in degrees, clockwise, about the ellipse's own centre.
  static const _ellipses =
      <({Offset centre, double rx, double ry, double degrees, Color colour})>[
        (
          centre: Offset(10.0496, 10.2413),
          rx: 5.39634,
          ry: 2.83537,
          degrees: 24.4473,
          colour: Color(0xFF3186FF),
        ),
        (
          centre: Offset(23.3538, 8.2155),
          rx: 7.43918,
          ry: 3.09357,
          degrees: 0,
          colour: Color(0xFF3186FF),
        ),
        (
          centre: Offset(15.2744, 6.2195),
          rx: 7.40854,
          ry: 2.37805,
          degrees: 0,
          colour: Color(0xFFFF4641),
        ),
        (
          centre: Offset(19.5427, 2.9268),
          rx: 7.40854,
          ry: 2.37805,
          degrees: 0,
          colour: Color(0xFFFF5B8B),
        ),
        (
          centre: Offset(14.4817, 9.878),
          rx: 8.5061,
          ry: 3.10976,
          degrees: 0,
          colour: Color(0xFF3186FF),
        ),
        (
          centre: Offset(15.1842, 4.0197),
          rx: 4.53882,
          ry: 2.37805,
          degrees: -28.6599,
          colour: Color(0xFFFF4641),
        ),
      ];

  /// The artwork's Gaussian blur, as a standard deviation in its own units.
  static const _blurSigma = 1.0;

  @override
  void paint(Canvas canvas, Size size) {
    final scale = size.shortestSide / _box;
    final origin = Offset(
      (size.width - _box * scale) / 2,
      (size.height - _box * scale) / 2,
    );

    // Geometry is scaled by hand rather than through `canvas.scale`, so the blur below can
    // be stated in logical pixels without depending on how a filter treats the transform.
    final toCanvas = Matrix4.identity()
      ..translateByDouble(origin.dx, origin.dy, 0, 1)
      ..scaleByDouble(scale, scale, 1, 1);
    Offset at(Offset p) => origin + p * scale;

    canvas
      ..save()
      ..clipPath(_mark.transform(toCanvas.storage));

    // The artwork also blurs this disc. Its edge lies wholly outside the "G", and drawn
    // sharp the result differs from Google's own PNG by about one level in 255 on average,
    // so the blur is not worth paying for with an offscreen layer.
    final centre = at(_gradientCentre);
    canvas.drawPath(
      _disc.transform(toCanvas.storage),
      Paint()
        ..shader = _gradient.createShader(
          // Square and centred on the turning point, so the rotation turns about it.
          Rect.fromCircle(center: centre, radius: _box * scale),
        ),
    );

    final blur = MaskFilter.blur(BlurStyle.normal, _blurSigma * scale);
    for (final e in _ellipses) {
      final c = at(e.centre);
      canvas
        ..save()
        ..translate(c.dx, c.dy)
        ..rotate(e.degrees * math.pi / 180)
        ..drawOval(
          Rect.fromCenter(
            center: Offset.zero,
            width: e.rx * 2 * scale,
            height: e.ry * 2 * scale,
          ),
          Paint()
            ..color = e.colour
            ..maskFilter = blur,
        )
        ..restore();
    }

    canvas.restore();
  }

  @override
  bool shouldRepaint(_GoogleLogoPainter oldDelegate) => false;
}
