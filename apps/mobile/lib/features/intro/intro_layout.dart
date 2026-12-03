import 'dart:math' as math;
import 'dart:ui' show lerpDouble;

import 'package:flutter/animation.dart' show Curves;
import 'package:flutter/foundation.dart' show immutable;
import 'package:flutter/painting.dart';
import 'package:flutter/widgets.dart' show Matrix4;

import 'intro_script.dart';

/// Where things are inside the club's own images, as fractions of each image.
///
/// Measured from the bundled assets, not guessed: the crest's horse and ball from
/// `crest.png` (512 × 512), and the horse's joints from `horse.png` (593 × 405), which is the
/// crest's horse at twice the size. The tests check the crest's numbers against its pixels.
abstract final class IntroGeometry {
  const IntroGeometry._();

  /// `horse.png`'s width over its height.
  static const horseAspect = 593 / 405;

  /// The raised foreleg, as a polygon in the silhouette's own box (0 to 1 both ways).
  ///
  /// It follows the gap between the two forelegs, so the standing leg and its hoof stay
  /// planted while the raised one kicks. A rectangle could not: below the knee the raised
  /// hoof reaches to within a few pixels of the standing leg.
  static const legOutline = <Offset>[
    Offset(0.15, 0.585),
    Offset(0.33, 0.585),
    Offset(0.315, 0.66),
    Offset(0.33, 0.74),
    Offset(0.385, 0.78),
    Offset(0.39, 0.90),
    Offset(0.30, 0.90),
    Offset(0.15, 0.80),
  ];

  /// The shoulder, where the raised leg leaves the body: the leg turns about it.
  static const legPivot = Offset(0.265, 0.585);

  /// The round of the shoulder that the leg carries with it, as a fraction of the
  /// silhouette's width: it closes the joint as the leg swings, under the body.
  static const shoulderRadius = 0.04;

  /// The knee, at the bend of the raised leg: the shin turns about it. The leg is cut
  /// across here, the forearm above and the shin below.
  static const knee = Offset(0.215, 0.715);

  /// The round of the knee, as a fraction of the silhouette's width: half the leg's width
  /// across the bend, so the joint stays closed as the shin straightens.
  static const kneeRadius = 0.03;

  /// The underside of the raised hoof. Folded, it faces down and back; with the leg
  /// straightened into a kick it faces up, and it is what plays the ball.
  static const toe = Offset(0.31, 0.858);

  /// Outward from the hoof's underside at [toe], in the silhouette's own pixels: the way
  /// the ball leaves it.
  static const toeNormal = Offset(-0.5, 0.87);

  /// The top of the head, between the ears: what heads the ball.
  static const headTop = Offset(0.143, 0.002);

  /// Between the hind hooves, on the ground: the body rocks about it.
  static const hindPivot = Offset(0.73, 0.98);

  /// The ground the hooves stand on.
  static const ground = 0.99;

  /// The horse inside `crest.png`, as a fraction of the crest.
  static const crestHorse = Rect.fromLTWH(0.2090, 0.0801, 0.5801, 0.3945);

  /// The ball inside `crest.png`: its centre, and its radius out to the edge of its red
  /// ring, as fractions of the crest's side.
  static const crestBall = Offset(0.5127, 0.6191);
  static const crestBallRadius = 0.1777;
}

/// A touch of the ball, laid out on the screen: where the ball's centre is at that moment,
/// and the way it is played — a unit vector from the point of contact to the centre.
@immutable
class IntroContact {
  const IntroContact({
    required this.touch,
    required this.centre,
    required this.normal,
  });

  final IntroTouch touch;
  final Offset centre;
  final Offset normal;

  /// Where the ball and what plays it meet, for a ball of [radius].
  Offset point(double radius) => centre - normal * radius;
}

/// The ball at one moment of the juggle.
@immutable
class JuggleBall {
  const JuggleBall({
    required this.centre,
    required this.spin,
    required this.squash,
    required this.normal,
  });

  /// Its centre, on its path. Squashed, it is drawn flattened against what is playing it,
  /// so its far side is where it would be and its near side meets the hoof.
  final Offset centre;

  /// How far it has turned, in radians.
  final double spin;

  /// How flat it is pressed, from 0 (round) up; and the way it is pressed, from the point
  /// of contact towards its centre.
  final double squash;
  final Offset normal;
}

/// Where everything in the intro sits on a screen of a given size.
///
/// Pure geometry, worked out once per screen size: the stage, the horse on it, its joints
/// in any pose, every touch of the ball and the arcs between them, the volley into the
/// crest, and the crest, laid out on the safe area.
@immutable
class IntroLayout {
  IntroLayout._({
    required this.size,
    required this.safe,
    required this.crest,
    required this.horse,
    required this.ballRadius,
    required this.ground,
  });

  factory IntroLayout.of(Size size, EdgeInsets padding) {
    final safe = padding.deflateRect(Offset.zero & size);

    // The crest at rest, on its own and large: the picture the show ends on, most of the
    // safe area's width on a phone, held by its height on a short or wide screen, and a
    // little above the middle, where the eye settles.
    final side = math
        .min(safe.width * 0.8, safe.height * 0.46)
        .clamp(140.0, 420.0)
        .toDouble();
    final top = safe.top + math.max(0.0, (safe.height - side) * 0.44);
    final crest = Rect.fromLTWH(safe.center.dx - side / 2, top, side, side);

    // The horse on the stage floor, a little past the middle: the ball is played in front
    // of it, on the reading-independent left where its head faces. Laid out on the whole
    // screen, not its safe area: on Android the insets can arrive a frame after the first,
    // and the horse must not move under them. The floor is high enough that the juggle,
    // which climbs well above the horse's head, sits in the middle of the screen.
    final width = math.min(
      size.width * 0.62,
      size.height * 0.22 * IntroGeometry.horseAspect,
    );
    final height = width / IntroGeometry.horseAspect;
    final ground = size.height * 0.78;
    final horse = Rect.fromLTWH(
      size.width * 0.58 - width / 2,
      ground - IntroGeometry.ground * height,
      width,
      height,
    );

    return IntroLayout._(
      size: size,
      safe: safe,
      crest: crest,
      horse: horse,
      // Larger than a football beside a horse would be: the ball is the subject, and it
      // has to read at the size of a fingertip.
      ballRadius: width * 0.085,
      ground: ground,
    );
  }

  final Size size;

  /// The screen inside its safe-area insets.
  final Rect safe;

  /// The crest at rest.
  final Rect crest;

  /// The horse standing on the stage, on screen.
  final Rect horse;

  final double ballRadius;

  /// The stage floor the horse stands on, on screen.
  final double ground;

  /// The horse's own box, from its top-left corner, in its own pixels: the space its
  /// paths are cut in.
  Offset local(Offset fraction) =>
      Offset(fraction.dx * horse.width, fraction.dy * horse.height);

  /// The horse's body in [pose], standing in [box]: from its own pixels to the screen.
  ///
  /// It rocks about its hind hooves, squashes down onto the floor and lifts off it — in
  /// that order, so a squash is always about the floor and a hop always straight up.
  Matrix4 bodyAt(Rect box, HorsePose pose) {
    final scale = box.width / horse.width;
    final hind = local(IntroGeometry.hindPivot);
    final floor = IntroGeometry.ground * horse.height;
    return Matrix4.translationValues(
        box.left,
        box.top - pose.hop * box.height,
        0,
      )
      ..multiply(Matrix4.diagonal3Values(scale, scale, 1))
      ..multiply(
        _about(Offset(0, floor), Matrix4.diagonal3Values(1, pose.squash, 1)),
      )
      ..multiply(_about(hind, Matrix4.rotationZ(pose.lean)));
  }

  /// The raised leg's forearm in [pose]: the body's, turned about the shoulder.
  Matrix4 forearmAt(Rect box, HorsePose pose) => bodyAt(box, pose)
    ..multiply(
      _about(local(IntroGeometry.legPivot), Matrix4.rotationZ(pose.leg)),
    );

  /// The raised leg's shin in [pose]: the forearm's, turned about the knee.
  Matrix4 shinAt(Rect box, HorsePose pose) => forearmAt(box, pose)
    ..multiply(_about(local(IntroGeometry.knee), Matrix4.rotationZ(pose.knee)));

  /// Every touch of the ball, laid out.
  late final List<IntroContact> contacts = [
    for (final touch in IntroScript.touches) _contact(touch),
  ];

  IntroContact _contact(IntroTouch touch) {
    final pose = IntroScript.poseAt(touch.ms.toDouble());
    final r = ballRadius;
    switch (touch.kind) {
      case IntroTouchKind.floor:
        // In front of the hoof that plays it next, so it bounces up to it.
        final next = _contact(
          IntroScript.touches[IntroScript.touches.indexOf(touch) + 1],
        );
        return IntroContact(
          touch: touch,
          centre: Offset(next.centre.dx - 1.4 * r, ground - r),
          normal: const Offset(0, -1),
        );
      case IntroTouchKind.head:
        final m = bodyAt(horse, pose);
        final at = MatrixUtils.transformPoint(m, local(IntroGeometry.headTop));
        final normal = rotate(const Offset(0, -1), pose.lean);
        return IntroContact(
          touch: touch,
          centre: at + normal * r,
          normal: normal,
        );
      case IntroTouchKind.toe:
      case IntroTouchKind.strike:
        final m = shinAt(horse, pose);
        final toe = local(IntroGeometry.toe);
        final at = MatrixUtils.transformPoint(m, toe);
        final out =
            MatrixUtils.transformPoint(m, toe + IntroGeometry.toeNormal) - at;
        final normal = out / out.distance;
        return IntroContact(
          touch: touch,
          centre: at + normal * r,
          normal: normal,
        );
    }
  }

  /// Where the ball drops in from: above the top of the screen, a little ahead of where
  /// it bounces, so it comes in on a slant.
  Offset get ballFrom {
    final bounce = contacts.first.centre;
    return Offset(bounce.dx - size.width * 0.16, -2 * ballRadius);
  }

  /// Where the volley meets the ball: the start of its lob into the crest.
  Offset get ballRest => contacts.last.centre;

  /// The ball's spin as it is volleyed, from everything it turned before.
  double get launchSpin => IntroScript.spins.fold(0.0, (a, b) => a + b);

  /// The ball [ms] milliseconds into the full cut's show, from the moment it drops in until
  /// the volley; null outside that, when it is not in play or is in its lob ([flightAt]).
  ///
  /// Between one touch and the next it flies a parabola — straight across at a steady
  /// pace, and up and down under the script's one gravity — so every arc has the same
  /// weight, and it meets each touch exactly where the layout put it.
  JuggleBall? ballAt(double ms) {
    if (ms < IntroScript.ballStart || ms > IntroScript.launch) return null;
    final keys = <(double, Offset)>[
      (IntroScript.ballStart.toDouble(), ballFrom),
      for (final c in contacts) (c.touch.ms.toDouble(), c.centre),
    ];
    var k = 0;
    while (k < keys.length - 2 && ms > keys[k + 1].$1) {
      k++;
    }
    final (t0, from) = keys[k];
    final (t1, to) = keys[k + 1];
    final u = ((ms - t0) / (t1 - t0)).clamp(0.0, 1.0);
    final seconds = (t1 - t0) / 1000;
    final bulge = IntroScript.gravity * horse.height * seconds * seconds / 8;
    final centre = Offset(
      lerpDouble(from.dx, to.dx, u)!,
      lerpDouble(from.dy, to.dy, u)! - 4 * bulge * u * (1 - u),
    );
    var spin = 0.0;
    for (var i = 0; i < k; i++) {
      spin += IntroScript.spins[i];
    }
    spin += IntroScript.spins[k] * u;

    // Pressed flat for a moment either side of each touch, hardest for the volley.
    var squash = 0.0;
    var normal = const Offset(0, -1);
    for (final c in contacts) {
      final dt = (ms - c.touch.ms).abs();
      if (dt >= _squashWindow) continue;
      final most = switch (c.touch.kind) {
        IntroTouchKind.floor => 0.2,
        IntroTouchKind.strike => 0.22,
        _ => 0.14,
      };
      final t = 1 - dt / _squashWindow;
      squash = most * t * t;
      normal = c.normal;
    }
    return JuggleBall(
      centre: centre,
      spin: spin,
      squash: squash,
      normal: normal,
    );
  }

  static const _squashWindow = 55.0;

  /// The horse [leap] (0 to 1, in time) of the way through its leap in from the side. It
  /// comes from off the screen's right edge — the way it faces is left, so it leaps
  /// forwards — high over the stage, and slows as it lands.
  Rect leapAt(double leap) {
    final t = leap.clamp(0.0, 1.0);
    final e = Curves.easeOutCubic.transform(t);
    return horse.translate(
      size.width * 0.9 * (1 - e),
      -4 * t * (1 - t) * horse.height * 0.95,
    );
  }

  /// What the camera pushes in on: the juggle, in front of the horse's chest and up
  /// towards where the ball turns over.
  Offset get focus =>
      Offset(horse.left + horse.width * 0.35, ground - horse.height * 1.1);

  /// The camera at [zoom] (1 is the whole stage), pushed in on [focus].
  Matrix4 cameraAt(double zoom) => zoom == 1
      ? Matrix4.identity()
      : _about(focus, Matrix4.diagonal3Values(zoom, zoom, 1));

  /// How far the horse is off the floor in [box] and [pose], in its own heights.
  double liftOf(Rect box, HorsePose pose) =>
      (horse.top - box.top) / horse.height + pose.hop;

  /// The horse drawing back into the crest: [pull] (0 to 1, in time) of the way from the
  /// stage to the crest's horse. The scale moves geometrically, so it keeps one pace from
  /// start to end instead of rushing at first and crawling into place.
  Matrix4 pullAt(double pull) {
    if (pull <= 0) return Matrix4.identity();
    final e = Curves.easeInOutCubic.transform(pull.clamp(0.0, 1.0));
    final to = crestHorse;
    final scale = math.pow(to.width / horse.width, e).toDouble();
    final centre = Offset.lerp(horse.center, to.center, e)!;
    return Matrix4.translationValues(centre.dx, centre.dy, 0)
      ..multiply(Matrix4.diagonal3Values(scale, scale, 1))
      ..multiply(
        Matrix4.translationValues(-horse.center.dx, -horse.center.dy, 0),
      );
  }

  /// The horse inside the crest at rest, on screen: where the drawn horse ends.
  Rect get crestHorse => Rect.fromLTWH(
    crest.left + IntroGeometry.crestHorse.left * crest.width,
    crest.top + IntroGeometry.crestHorse.top * crest.height,
    IntroGeometry.crestHorse.width * crest.width,
    IntroGeometry.crestHorse.height * crest.height,
  );

  /// The ball inside the crest at rest, on screen: where the lob ends.
  Offset get crestBallCentre => Offset(
    crest.left + IntroGeometry.crestBall.dx * crest.width,
    crest.top + IntroGeometry.crestBall.dy * crest.height,
  );
  double get crestBallRadius => IntroGeometry.crestBallRadius * crest.width;

  /// The ball's centre [t] (0 to 1, in time) of the way through its lob, from the volley
  /// into the crest's ball: up over a high arc and down, quick off the foot and easing
  /// into its place.
  Offset flightAt(double t) {
    final e = 1 - math.pow(1 - t.clamp(0.0, 1.0), 1.7).toDouble();
    final from = ballRest;
    final to = crestBallCentre;
    final control = Offset(
      from.dx + (to.dx - from.dx) * 0.45,
      math.min(from.dy, to.dy) - size.height * 0.22,
    );
    final u = 1 - e;
    return from * (u * u) + control * (2 * u * e) + to * (e * e);
  }

  /// The ball's apparent radius [t] (0 to 1) through its lob, into the crest's ball: it
  /// comes towards the camera at the top of its arc and away again as it drops.
  double flightRadiusAt(double t) {
    final s = t.clamp(0.0, 1.0);
    return (ballRadius + (crestBallRadius - ballRadius) * s) *
        (1 + 0.9 * math.sin(math.pi * s));
  }

  static Offset at(Rect box, Offset fraction) => Offset(
    box.left + fraction.dx * box.width,
    box.top + fraction.dy * box.height,
  );

  /// [v] turned by [angle] radians, clockwise on screen, as `Canvas.rotate` turns it.
  static Offset rotate(Offset v, double angle) {
    final c = math.cos(angle), s = math.sin(angle);
    return Offset(v.dx * c - v.dy * s, v.dx * s + v.dy * c);
  }

  /// [m] applied about [centre] instead of the origin.
  static Matrix4 _about(Offset centre, Matrix4 m) =>
      Matrix4.translationValues(centre.dx, centre.dy, 0)
        ..multiply(m)
        ..multiply(Matrix4.translationValues(-centre.dx, -centre.dy, 0));

  @override
  bool operator ==(Object other) =>
      other is IntroLayout && other.size == size && other.safe == safe;

  @override
  int get hashCode => Object.hash(size, safe);
}
