import 'package:flutter/animation.dart';
import 'package:flutter/foundation.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../design_system/motion.dart';
import 'intro_memory.dart';

/// How the horse holds itself at one moment.
///
/// The horse is the crest's own silhouette cut into three: the body, and the raised
/// foreleg in two at the knee, so that the leg can straighten into a kick instead of
/// swinging stiffly from the shoulder. Every angle is in radians, clockwise on screen,
/// as `Canvas.rotate` turns.
@immutable
class HorsePose {
  const HorsePose({
    this.leg = 0,
    this.knee = 0,
    this.lean = 0,
    this.hop = 0,
    this.squash = 1,
  });

  /// Standing as the crest shows it.
  static const rest = HorsePose();

  /// The raised foreleg's turn about the shoulder: forward is positive.
  final double leg;

  /// The shin's turn about the knee, on top of the leg's: positive straightens the leg,
  /// negative folds it further.
  final double knee;

  /// The whole horse rocked about its hind hooves: positive lifts the front, as in rearing.
  final double lean;

  /// How far it is off the ground, as a fraction of its own height.
  final double hop;

  /// Its height over its height at rest, squashed down about its hooves as it lands.
  final double squash;

  @override
  bool operator ==(Object other) =>
      other is HorsePose &&
      other.leg == leg &&
      other.knee == knee &&
      other.lean == lean &&
      other.hop == hop &&
      other.squash == squash;

  @override
  int get hashCode => Object.hash(leg, knee, lean, hop, squash);

  @override
  String toString() =>
      'HorsePose(leg: $leg, knee: $knee, lean: $lean, hop: $hop, squash: $squash)';
}

/// What plays the ball at a touch.
enum IntroTouchKind {
  /// The stage floor: the ball's one bounce as it comes in.
  floor,

  /// The raised hoof, flicking it up.
  toe,

  /// The top of the head, as the horse rears up to meet it.
  head,

  /// The hoof again, struck through the ball: the volley into the crest.
  strike,
}

/// A touch of the ball: when, and what plays it. The layout works out where.
@immutable
class IntroTouch {
  const IntroTouch(this.ms, this.kind);

  /// Milliseconds into the full cut's show.
  final int ms;
  final IntroTouchKind kind;

  @override
  String toString() => 'IntroTouch($ms, ${kind.name})';
}

/// One moment of the intro: how far along each of its parts is.
///
/// Every value is a plain number the scene reads, from 0 (not started) to 1 (finished)
/// unless it says otherwise, so a frame can be checked in a test without painting it.
@immutable
class IntroFrame {
  const IntroFrame({
    this.lights = 0,
    this.leap = 0,
    this.dust = 0,
    this.leg = 0,
    this.knee = 0,
    this.lean = 0,
    this.hop = 0,
    this.squash = 1,
    this.zoom = 1,
    this.clock = 0,
    this.impact = 0,
    this.shock = 0,
    this.flight = 0,
    this.pull = 0,
    this.clear = 0,
    this.crest = 0,
    this.crestScale = 1,
    this.settle = 0,
    this.ripple = 0,
    this.confetti = 0,
    this.shine = 0,
    this.ball = false,
  });

  /// The stage's lights striking, one after the other, on the white page.
  final double lights;

  /// The horse leaping in from the side, in time.
  final double leap;

  /// The dust it throws up as it lands.
  final double dust;

  /// The horse's pose: see [HorsePose].
  final double leg;
  final double knee;
  final double lean;
  final double hop;
  final double squash;

  /// How far the camera has pushed in on the horse and the ball: 1 is the whole stage.
  final double zoom;

  /// The show's clock, in milliseconds, while the ball is being played: the layout turns
  /// it into the ball's place, and the scene into the marks each touch leaves. It stops
  /// when the ball lands in the crest.
  final double clock;

  /// The flash where the hoof strikes the ball for the volley: up to 1 and away.
  final double impact;

  /// The ring thrown off by the volley, from the ball outwards.
  final double shock;

  /// The ball's lob from the hoof into its place in the crest, in time; the layout gives
  /// it its arc and its rise towards the camera.
  final double flight;

  /// The horse drawing back into the crest's horse, in time.
  final double pull;

  /// The stage clearing away to the page as the horse goes into the crest.
  final double clear;

  /// The crest: its opacity and its scale as it settles.
  final double crest;
  final double crestScale;

  /// The drawn horse and ball giving way to the crest's own, beneath it.
  final double settle;

  /// The ring that runs out from the crest as the ball lands in it.
  final double ripple;

  /// Tifo cards thrown up from behind the crest, falling away.
  final double confetti;

  /// The light running across the crest once it has settled.
  final double shine;

  /// Whether the ball is in play: from dropping in until the crest has taken it over.
  final bool ball;

  HorsePose get pose =>
      HorsePose(leg: leg, knee: knee, lean: lean, hop: hop, squash: squash);

  /// Where every cut ends, and where a tap jumps to: the crest, alone on the page.
  static const end = IntroFrame(
    lights: 1,
    leap: 1,
    dust: 1,
    clock: IntroScript.landing * 1.0,
    shock: 1,
    flight: 1,
    pull: 1,
    clear: 1,
    crest: 1,
    settle: 1,
    ripple: 1,
    confetti: 1,
    shine: 1,
  );

  /// Whether the crest stands alone on the page, with nothing of the stage left.
  bool get assembled => crest >= 1 && settle >= 1 && flight >= 1;

  IntroFrame copyWith({
    double? crest,
    double? crestScale,
    double? shine,
  }) => IntroFrame(
    lights: lights,
    leap: leap,
    dust: dust,
    leg: leg,
    knee: knee,
    lean: lean,
    hop: hop,
    squash: squash,
    zoom: zoom,
    clock: clock,
    impact: impact,
    shock: shock,
    flight: flight,
    pull: pull,
    clear: clear,
    crest: crest ?? this.crest,
    crestScale: crestScale ?? this.crestScale,
    settle: settle,
    ripple: ripple,
    confetti: confetti,
    shine: shine ?? this.shine,
    ball: ball,
  );

  List<Object> get _values => [
    lights,
    leap,
    dust,
    leg,
    knee,
    lean,
    hop,
    squash,
    zoom,
    clock,
    impact,
    shock,
    flight,
    pull,
    clear,
    crest,
    crestScale,
    settle,
    ripple,
    confetti,
    shine,
    ball,
  ];

  @override
  bool operator ==(Object other) =>
      other is IntroFrame && listEquals(other._values, _values);

  @override
  int get hashCode => Object.hashAll(_values);
}

/// The intro's timeline: which part of the sequence plays when, for each cut.
///
/// Times are milliseconds from the start of the cut's show — the sequence before the
/// hand-off to the app. The full and short cuts' show and hand-off add up to the intro
/// durations in the tokens (`duration.introFull`, `duration.introShort`), so the intro never
/// holds the app back for longer than its own length. The still cut is shorter than either:
/// nothing in it moves, so there is nothing to wait for beyond seeing the crest.
///
/// The full cut is the crest's horse doing keepy-uppy on a white stage. Beat by beat: the
/// stage's two lights strike on the white page; a ball drops in from above and bounces
/// once; the horse leaps in from the side and lands under it; it flicks the ball up off its
/// hoof, twice; rears up and heads it high; flicks it once more as it comes down; winds its
/// leg back and volleys it, up towards the camera, while it draws back into the crest and
/// the stage clears to the page, until the ball drops into the crest's ball; the crest
/// forms around them, large, a ring runs out and tifo cards are thrown up behind it, and a
/// light runs across it — held for a moment before the app.
abstract final class IntroScript {
  const IntroScript._();

  /// The part of the cut before the hand-off.
  static Duration show(IntroCut cut) => switch (cut) {
    IntroCut.full => Motion.introFull - handOff(cut),
    IntroCut.short => Motion.introShort - handOff(cut),
    // Long enough for the crest to be seen, not so long that a supporter who turned motion
    // off sits through a still picture for the length of the short cut.
    IntroCut.still => Motion.slow,
  };

  /// The crest travelling to the header, or the crossfade into the app. Under reduced motion
  /// it is a crossfade at the reduced-motion length.
  static Duration handOff(IntroCut cut) => cut == IntroCut.still
      ? SakhninTokens.durationReducedMotionCap
      : Motion.slow;

  /// How long the page stays blank before anything happens. Waiting for the device happens
  /// inside this beat, not after it.
  static Duration darkBeat(IntroCut cut) => switch (cut) {
    IntroCut.full => const Duration(milliseconds: _fullBlank),
    IntroCut.short => const Duration(milliseconds: _shortBlank),
    IntroCut.still => Duration.zero,
  };

  /// The moment of [cut] at [ms] milliseconds into its show.
  static IntroFrame at(IntroCut cut, double ms) => switch (cut) {
    IntroCut.full => _full(ms),
    IntroCut.short => _short(ms),
    IntroCut.still => _still(ms),
  };

  // The full cut.
  static const _fullBlank = 100;
  static const _lightsStart = 120;
  static const _lightsEnd = 640;

  /// The ball dropping in from above the screen.
  static const ballStart = 330;

  /// The horse's leap in from the side, and its landing.
  static const leapStart = 480;
  static const leapEnd = 960;

  /// Every time the ball is played, in order: once off the floor as it comes in, then the
  /// juggle, then the volley.
  static const touches = <IntroTouch>[
    IntroTouch(780, IntroTouchKind.floor),
    IntroTouch(1200, IntroTouchKind.toe),
    IntroTouch(1640, IntroTouchKind.toe),
    IntroTouch(2140, IntroTouchKind.head),
    IntroTouch(2720, IntroTouchKind.toe),
    IntroTouch(3260, IntroTouchKind.strike),
  ];

  /// How the ball turns between one touch and the next, in radians: the first is its fall
  /// from above to the floor. One more than the gaps between [touches].
  static const spins = <double>[5, -2.4, -2.8, -3.2, 3.6, -3.0];

  /// How hard the ball falls between touches, in the horse's heights per second squared.
  /// Faster than a real ball beside a real horse — an intro has five seconds, not fifty —
  /// and the same for every arc, so the juggle has one weight to it.
  static const gravity = 22.0;

  /// The ball's spin over its lob, in whole turns, so it lands the way up the crest's is.
  static const flightTurns = 3;

  /// The volley: the moment the hoof strikes the ball for the crest.
  static double get launch => touches.last.ms.toDouble();

  /// What the juggle spells on the stage wall, a letter for each touch of it: the club's
  /// initials, Bnei Sakhnin Football Club. Latin capitals in every language — they are the
  /// club's monogram, not a word to translate.
  static const word = 'BSFC';

  /// The touches of the juggle itself — not the bounce the ball comes in on, nor the
  /// volley — one for each letter of [word].
  static final juggle = [
    for (final touch in touches)
      if (touch.kind == IntroTouchKind.toe || touch.kind == IntroTouchKind.head)
        touch,
  ];

  /// How many letters of [word] are on the wall [ms] milliseconds in.
  static int lettersAt(double ms) => juggle.where((t) => t.ms <= ms).length;

  /// The touch that puts up letter [index] of [word], from 0.
  static IntroTouch lettered(int index) => juggle[index];

  /// When the ball lands in the crest, and the horse arrives in it.
  static const landing = 3980;

  /// When the horse starts to draw back into the crest: just after the strike, so the
  /// strike is seen.
  static double get pullStart => launch + 60;
  static const _clearEnd = 3880;
  static const crestStart = 3940;
  static const _crestShown = 4060;
  static const _settleStart = 4000;
  static const _settleEnd = 4120;
  static const _rippleEnd = 4340;
  static const _confettiStart = 3960;
  static const _confettiEnd = 4650;
  static const _shineStart = 4140;

  /// When the light has run across the crest: the show is the crest, held, from here.
  static const shineEnd = 4490;

  // The horse's pose, as keyframes: the time, the value, and the curve into it. The leg
  // reaches each touch on an ease-in, so it is moving fastest as it meets the ball, and
  // the touches fall exactly on keyframes, so the pose at a touch is exact.
  static const _ready = 0.22, _readyKnee = 0.32;

  static const _leg = _Track([
    (0, 0, Curves.linear),
    (leapStart, 0, Curves.linear),
    (720, 0.55, Curves.easeOut),
    (leapEnd, 0, Curves.easeIn),
    (1030, _ready, Curves.easeOut),
    (1200, 0.85, Curves.easeInQuad),
    (1270, 0.97, Curves.easeOut),
    (1440, _ready, Curves.easeInOut),
    (1470, _ready, Curves.linear),
    (1640, 0.95, Curves.easeInQuad),
    (1710, 1.07, Curves.easeOut),
    (1880, _ready, Curves.easeInOut),
    (1960, _ready, Curves.linear),
    (2140, 0.5, Curves.easeOut),
    (2380, _ready, Curves.easeInOut),
    (2550, _ready, Curves.linear),
    (2720, 0.9, Curves.easeInQuad),
    (2790, 1.02, Curves.easeOut),
    (2960, _ready, Curves.easeInOut),
    (3120, -0.42, Curves.easeInOut),
    (3260, 0.8, Curves.easeInQuad),
    (3330, 1.05, Curves.easeOut),
    (3800, 0, Curves.easeInOut),
  ]);

  static const _knee = _Track([
    (0, 0, Curves.linear),
    (leapStart, 0, Curves.linear),
    (720, -0.45, Curves.easeOut),
    (leapEnd, 0, Curves.easeIn),
    (1030, _readyKnee, Curves.easeOut),
    (1200, 1.3, Curves.easeInQuad),
    (1270, 1.38, Curves.easeOut),
    (1440, _readyKnee, Curves.easeInOut),
    (1470, _readyKnee, Curves.linear),
    (1640, 1.4, Curves.easeInQuad),
    (1710, 1.48, Curves.easeOut),
    (1880, _readyKnee, Curves.easeInOut),
    (1960, _readyKnee, Curves.linear),
    (2140, -0.35, Curves.easeOut),
    (2380, _readyKnee, Curves.easeInOut),
    (2550, _readyKnee, Curves.linear),
    (2720, 1.35, Curves.easeInQuad),
    (2790, 1.43, Curves.easeOut),
    (2960, _readyKnee, Curves.easeInOut),
    (3120, -0.3, Curves.easeInOut),
    (3260, 1.5, Curves.easeInQuad),
    (3330, 1.58, Curves.easeOut),
    (3800, 0, Curves.easeInOut),
  ]);

  static const _lean = _Track([
    (0, 0, Curves.linear),
    (leapStart, 0, Curves.linear),
    // Nose up off the ground, nose down for the landing.
    (600, 0.12, Curves.easeOut),
    (840, -0.1, Curves.easeInOut),
    (leapEnd, 0, Curves.easeOut),
    (1030, 0, Curves.linear),
    (1200, 0.02, Curves.easeIn),
    (1440, 0, Curves.easeInOut),
    (1470, 0, Curves.linear),
    (1640, 0.02, Curves.easeIn),
    (1880, 0, Curves.easeInOut),
    // Rearing up for the header, and down again.
    (1960, 0, Curves.linear),
    (2180, 0.13, Curves.easeOutQuad),
    (2380, 0, Curves.easeInQuad),
    (2550, 0, Curves.linear),
    (2720, 0.02, Curves.easeIn),
    (2960, 0, Curves.easeInOut),
    // Back as the leg winds, forward into the volley.
    (3120, 0.035, Curves.easeInOut),
    (3260, -0.03, Curves.easeIn),
    (3600, 0, Curves.easeInOut),
  ]);

  static const _hop = _Track([
    (0, 0, Curves.linear),
    (1960, 0, Curves.linear),
    (2180, 0.1, Curves.easeOutQuad),
    (2380, 0, Curves.easeInQuad),
  ]);

  static const _squash = _Track([
    (0, 1, Curves.linear),
    (leapEnd, 1, Curves.linear),
    (1000, 0.93, Curves.easeOut),
    (1080, 1.025, Curves.easeInOut),
    (1160, 1, Curves.easeInOut),
    (2380, 1, Curves.linear),
    (2410, 0.96, Curves.easeOut),
    (2520, 1, Curves.easeInOut),
  ]);

  // The camera: still while the stage lights and the horse arrives, pushing in slowly on
  // the juggle, kicking in with the volley and drawing back to the whole page as the ball
  // flies to the crest — back at rest before the crest forms, so the crest is where it is.
  static const _zoom = _Track([
    (0, 1, Curves.linear),
    (leapEnd, 1, Curves.linear),
    (2400, 1.06, Curves.easeInOut),
    (3200, 1.075, Curves.linear),
    (3275, 1.11, Curves.easeOutCubic),
    (3800, 1, Curves.easeInOutCubic),
  ]);

  /// The camera's kick on each touch the horse gives the ball in the juggle: a push in, quick
  /// as the touch and gone in a fifth of a second, so every touch lands. The volley has the
  /// zoom track's own, larger one.
  static double kickAt(double ms) {
    var kick = 0.0;
    for (final touch in touches) {
      if (touch.kind == IntroTouchKind.floor ||
          touch.kind == IntroTouchKind.strike) {
        continue;
      }
      kick += _pulse(ms, touch.ms.toDouble(), 40, 200);
    }
    return _kick * kick;
  }

  static const _kick = 0.016;

  /// The horse's pose [ms] milliseconds into the full cut's show.
  static HorsePose poseAt(double ms) => HorsePose(
    leg: _leg.at(ms),
    knee: _knee.at(ms),
    lean: _lean.at(ms),
    hop: _hop.at(ms),
    squash: _squash.at(ms),
  );

  static IntroFrame _full(double ms) {
    final settle = _span(ms, _settleStart, _settleEnd);
    final pose = poseAt(ms);
    return IntroFrame(
      lights: _span(ms, _lightsStart, _lightsEnd),
      leap: _span(ms, leapStart, leapEnd),
      dust: _span(ms, leapEnd - 30, leapEnd + 520, Curves.easeOut),
      leg: pose.leg,
      knee: pose.knee,
      lean: pose.lean,
      hop: pose.hop,
      squash: pose.squash,
      zoom: _zoom.at(ms) + kickAt(ms),
      clock: ms < landing ? ms : landing * 1.0,
      impact: _pulse(ms, launch, 40, 260),
      shock: _span(ms, launch, launch + 420, Curves.easeOutCubic),
      flight: _span(ms, launch, landing),
      pull: _span(ms, pullStart, landing),
      clear: _span(ms, pullStart, _clearEnd, Curves.easeIn),
      crest: _span(ms, crestStart, _crestShown, Curves.easeOut),
      settle: settle,
      ripple: _span(ms, landing, _rippleEnd, Curves.easeOutCubic),
      confetti: _span(ms, _confettiStart, _confettiEnd),
      shine: _span(ms, _shineStart, shineEnd, Curves.easeInOut),
      // The ball stays until the crest has taken it over: by then they are the same ball.
      ball: ms >= ballStart && settle < 1,
    );
  }

  // The short cut: the page from the first frame, and the crest settling on it.
  static const _shortBlank = 40;

  static IntroFrame _short(double ms) {
    final settle = _span(ms, _shortBlank, 700, Motion.enter);
    return IntroFrame.end.copyWith(
      crest: _span(ms, _shortBlank, 300, Curves.easeOut),
      // Written as 1 plus what is left, so it lands on exactly 1.
      crestScale: 1 + 0.08 * (1 - settle),
      shine: _span(ms, 360, 800, Curves.easeInOut),
    );
  }

  // The still cut: the end frame from the first moment, with the crest faded in at the
  // reduced-motion length.
  static IntroFrame _still(double ms) {
    final fade = _span(
      ms,
      0,
      SakhninTokens.durationReducedMotionCap.inMilliseconds,
    );
    return IntroFrame.end.copyWith(crest: fade);
  }

  static double _span(
    double ms,
    num start,
    num end, [
    Curve curve = Curves.linear,
  ]) {
    if (ms <= start) return 0;
    if (ms >= end) return 1;
    return curve.transform(((ms - start) / (end - start)).clamp(0.0, 1.0));
  }

  /// Up to 1 over [rise] milliseconds from [at], then back to 0 over [fall].
  static double _pulse(double ms, double at, double rise, double fall) {
    if (ms <= at || ms >= at + rise + fall) return 0;
    if (ms < at + rise) {
      return Curves.easeOut.transform(((ms - at) / rise).clamp(0.0, 1.0));
    }
    return 1 -
        Curves.easeInCubic.transform(((ms - at - rise) / fall).clamp(0.0, 1.0));
  }
}

/// A value over time, as keyframes: each the time in milliseconds, the value, and the curve
/// it arrives on. Exactly the keyframe's value at its time.
class _Track {
  const _Track(this.keys);

  final List<(int, double, Curve)> keys;

  double at(double ms) {
    if (ms <= keys.first.$1) return keys.first.$2;
    for (var i = 1; i < keys.length; i++) {
      final (to, value, curve) = keys[i];
      if (ms < to) {
        final (from, start, _) = keys[i - 1];
        final t = ((ms - from) / (to - from)).clamp(0.0, 1.0);
        return start + (value - start) * curve.transform(t);
      }
    }
    return keys.last.$2;
  }
}
