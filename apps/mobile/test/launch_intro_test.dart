import 'dart:io';
import 'dart:math' as math;
import 'dart:ui' as ui;

// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/design_system/app_theme.dart';
import 'package:sakhnin_mobile/design_system/brand.dart';
import 'package:sakhnin_mobile/design_system/motion.dart';
import 'package:sakhnin_mobile/features/intro/intro_horse.dart';
import 'package:sakhnin_mobile/features/intro/intro_layout.dart';
import 'package:sakhnin_mobile/features/intro/intro_memory.dart';
import 'package:sakhnin_mobile/features/intro/intro_scene.dart';
import 'package:sakhnin_mobile/features/intro/intro_script.dart';
import 'package:sakhnin_mobile/features/intro/launch_intro.dart';
import 'package:sakhnin_mobile/l10n/app_localizations.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

/// The launch intro: which cut plays, that it never holds the app back for longer than its
/// own length, that a tap skips it, that reduced motion gets the crossfade, and that it
/// hands off to the app, landing its crest on the header's when there is one.
///
/// The timeline and geometry are asserted as numbers; the widget tests drive the real
/// [LaunchIntro] with a fake memory in place of the keychain.

const _version = '2.4.0+31';

class _Memory implements IntroMemory {
  _Memory({this.seen, this.delay = Duration.zero, this.fails = false});

  final String? seen;
  final Duration delay;
  final bool fails;
  int reads = 0;
  final writes = <String>[];

  @override
  Future<String?> readSeenVersion() async {
    reads++;
    if (delay > Duration.zero) await Future<void>.delayed(delay);
    if (fails) throw PlatformException(code: 'keychain');
    return seen;
  }

  @override
  Future<void> writeSeenVersion(String version) async => writes.add(version);
}

/// A first screen with a header crest at a known place, as the shell has.
class _FakeShell extends StatelessWidget {
  const _FakeShell({required this.crestKey});

  final GlobalKey crestKey;

  @override
  Widget build(BuildContext context) => Stack(
    children: [
      Positioned(
        left: 16,
        top: 36,
        width: 32,
        height: 32,
        child: SizedBox(key: crestKey),
      ),
      const Center(child: Text('the app')),
    ],
  );
}

Widget _harness({
  required _Memory memory,
  required Widget intro,
  bool reduceMotion = false,
}) => ProviderScope(
  overrides: [
    introMemoryProvider.overrideWithValue(memory),
    introVersionProvider.overrideWithValue(_version),
  ],
  child: MaterialApp(
    theme: AppTheme.light(const Locale('en')),
    darkTheme: AppTheme.dark(const Locale('en')),
    locale: const Locale('en'),
    supportedLocales: AppLocalizations.supportedLocales,
    localizationsDelegates: AppLocalizations.localizationsDelegates,
    builder: (context, child) => MediaQuery(
      data: MediaQuery.of(context).copyWith(disableAnimations: reduceMotion),
      child: child!,
    ),
    home: intro,
  ),
);

/// Pumps [total] in steps of a frame or so, the way the device would.
Future<void> _play(WidgetTester tester, Duration total) async {
  const step = Duration(milliseconds: 16);
  var elapsed = Duration.zero;
  while (elapsed < total) {
    await tester.pump(step);
    elapsed += step;
  }
}

IntroCut? _cutOnScreen(WidgetTester tester) {
  final scene = find.byType(IntroScene);
  if (scene.evaluate().isEmpty) return null;
  return tester.widget<IntroScene>(scene).cut;
}

Finder get _overlay => find.byKey(LaunchIntro.overlayKey);

/// The intro's crest: the crest image that is not cut into the ball.
Finder get _introCrest => find.descendant(
  of: find.byType(IntroScene),
  matching: find.byWidgetPredicate(
    (w) =>
        w is Image &&
        w.image is AssetImage &&
        (w.image as AssetImage).assetName == BrandAsset.crest &&
        w.fit == BoxFit.contain,
  ),
);

void main() {
  group('choosing the cut', () {
    test(
      'the full cut on the first launch of a build, the short one after',
      () {
        expect(
          chooseIntroCut(
            everyLaunch: false,
            reduceMotion: false,
            memoryAnswered: true,
            seenVersion: null,
            version: _version,
          ),
          IntroCut.full,
        );
        expect(
          chooseIntroCut(
            everyLaunch: false,
            reduceMotion: false,
            memoryAnswered: true,
            seenVersion: '2.3.9+30',
            version: _version,
          ),
          IntroCut.full,
          reason: 'an update brings the full intro back',
        );
        expect(
          chooseIntroCut(
            everyLaunch: false,
            reduceMotion: false,
            memoryAnswered: true,
            seenVersion: _version,
            version: _version,
          ),
          IntroCut.short,
        );
      },
    );

    test('a keychain that does not answer gets the short cut', () {
      expect(
        chooseIntroCut(
          everyLaunch: false,
          reduceMotion: false,
          memoryAnswered: false,
          seenVersion: null,
          version: _version,
        ),
        IntroCut.short,
      );
    });

    test('reduced motion is the still cut whatever was seen', () {
      for (final seen in [null, _version]) {
        expect(
          chooseIntroCut(
            everyLaunch: false,
            reduceMotion: true,
            memoryAnswered: true,
            seenVersion: seen,
            version: _version,
          ),
          IntroCut.still,
        );
      }
    });

    test('by default every launch plays the full cut, whatever was seen', () {
      for (final answered in [true, false]) {
        for (final seen in [null, _version]) {
          expect(
            chooseIntroCut(
              reduceMotion: false,
              memoryAnswered: answered,
              seenVersion: seen,
              version: _version,
            ),
            IntroCut.full,
          );
        }
      }
      expect(
        chooseIntroCut(
          reduceMotion: true,
          memoryAnswered: true,
          seenVersion: null,
          version: _version,
        ),
        IntroCut.still,
        reason: 'Reduce Motion still wins',
      );
    });
  });

  group('the timeline', () {
    test('the full and short cuts last exactly the intro tokens', () {
      expect(
        IntroScript.show(IntroCut.full) + IntroScript.handOff(IntroCut.full),
        SakhninTokens.durationIntroFull,
      );
      expect(
        IntroScript.show(IntroCut.short) + IntroScript.handOff(IntroCut.short),
        SakhninTokens.durationIntroShort,
      );
    });

    test('the still cut is shorter than the short one and crossfades at the '
        'reduced-motion length', () {
      expect(
        IntroScript.show(IntroCut.still) + IntroScript.handOff(IntroCut.still),
        lessThan(SakhninTokens.durationIntroShort),
      );
      expect(
        IntroScript.handOff(IntroCut.still),
        SakhninTokens.durationReducedMotionCap,
      );
    });

    test('every cut ends on the end frame, where a tap jumps to', () {
      for (final cut in IntroCut.values) {
        final end = IntroScript.show(cut).inMilliseconds.toDouble();
        expect(IntroScript.at(cut, end), IntroFrame.end, reason: '$cut');
      }
    });

    test('the full cut plays its beats in order', () {
      IntroFrame at(double ms) => IntroScript.at(IntroCut.full, ms);
      expect(at(0).lights, 0, reason: 'a blank white page');
      expect(
        at(300).lights,
        inExclusiveRange(0, 1),
        reason: 'the lights strike',
      );
      expect(at(700).lights, 1);
      expect(at(IntroScript.ballStart - 1.0).ball, isFalse);
      expect(
        at(IntroScript.ballStart + 1.0).ball,
        isTrue,
        reason: 'it drops in',
      );
      expect(
        at(700).leap,
        inExclusiveRange(0, 1),
        reason: 'the horse leaps in',
      );
      expect(at(IntroScript.leapEnd.toDouble()).leap, 1, reason: 'and lands');
      expect(
        at(1100).dust,
        inExclusiveRange(0, 1),
        reason: 'in a puff of dust',
      );
      final header = IntroScript.touches.firstWhere(
        (t) => t.kind == IntroTouchKind.head,
      );
      expect(
        at(header.ms.toDouble()).lean,
        greaterThan(0.1),
        reason: 'it rears up to head the ball',
      );
      expect(at(header.ms.toDouble()).hop, greaterThan(0.05));
      expect(
        at(IntroScript.launch - 160).leg,
        lessThan(0),
        reason: 'the leg winds back for the volley',
      );
      expect(
        at(IntroScript.launch + 30).flight,
        greaterThan(0),
        reason: 'away',
      );
      expect(at(IntroScript.launch + 30).shock, inExclusiveRange(0, 1));
      expect(at(3600).pull, inExclusiveRange(0, 1), reason: 'into the crest');
      expect(
        at(3800).pose,
        HorsePose.rest,
        reason: 'standing as the crest has it before it gets there',
      );
      expect(at(3800).zoom, 1, reason: 'and the camera back at rest');
      final landed = at(IntroScript.landing.toDouble());
      expect(landed.flight, 1, reason: 'the ball is in the crest');
      expect(landed.pull, 1, reason: 'and the horse with it');
      expect(landed.clear, 1, reason: 'the stage has cleared');
      expect(at(4100).crest, 1);
      expect(at(4150).assembled, isTrue, reason: 'the crest on its own');
      expect(at(IntroScript.shineEnd.toDouble()).shine, 1);
      expect(
        IntroScript.show(IntroCut.full).inMilliseconds - IntroScript.shineEnd,
        greaterThanOrEqualTo(500),
        reason: 'held for a moment before the app',
      );
    });

    test(
      'the juggle: a bounce, three flicks and a header, then the volley',
      () {
        final touches = IntroScript.touches;
        expect(touches.map((t) => t.kind), [
          IntroTouchKind.floor,
          IntroTouchKind.toe,
          IntroTouchKind.toe,
          IntroTouchKind.head,
          IntroTouchKind.toe,
          IntroTouchKind.strike,
        ]);
        for (var i = 1; i < touches.length; i++) {
          expect(
            touches[i].ms - touches[i - 1].ms,
            greaterThanOrEqualTo(380),
            reason: 'time to see each arc',
          );
        }
        expect(touches.first.ms, greaterThan(IntroScript.ballStart));
        expect(IntroScript.spins, hasLength(touches.length));
        expect(IntroScript.launch, touches.last.ms);
        // The horse has landed before it first plays the ball.
        expect(touches[1].ms, greaterThan(IntroScript.leapEnd + 150));
      },
    );

    test('the leg meets the ball moving: it is fastest at each touch', () {
      for (final touch in IntroScript.touches.where(
        (t) => t.kind == IntroTouchKind.toe || t.kind == IntroTouchKind.strike,
      )) {
        double leg(double ms) => IntroScript.poseAt(ms).leg;
        final t = touch.ms.toDouble();
        final before = (leg(t) - leg(t - 10)) / 10;
        expect(before, greaterThan(0), reason: '$touch swings forward');
        expect(
          before,
          greaterThan((leg(t - 60) - leg(t - 70)) / 10),
          reason: '$touch speeds up into the ball',
        );
      }
    });

    test('the juggle spells B S F C, a letter a touch, not on the bounce, and '
        'the word is whole before the volley', () {
      expect(IntroScript.word, 'BSFC');
      expect(IntroScript.juggle, hasLength(IntroScript.word.length));
      expect(IntroScript.lettersAt(IntroScript.touches.first.ms + 10.0), 0);
      for (final (index, touch) in IntroScript.juggle.indexed) {
        expect(touch.kind, anyOf(IntroTouchKind.toe, IntroTouchKind.head));
        expect(IntroScript.lettersAt(touch.ms - 1.0), index);
        expect(IntroScript.lettersAt(touch.ms.toDouble()), index + 1);
        expect(IntroScript.lettered(index), touch);
      }
      expect(
        IntroScript.lettersAt(IntroScript.launch - 1),
        IntroScript.word.length,
      );
      expect(IntroScript.lettersAt(6000), IntroScript.word.length);
    });

    test('the camera kicks on each touch of the juggle and is still again '
        'before the next', () {
      double zoom(double ms) => IntroScript.at(IntroCut.full, ms).zoom;
      final juggle = IntroScript.touches.where(
        (t) => t.kind == IntroTouchKind.toe || t.kind == IntroTouchKind.head,
      );
      for (final touch in juggle) {
        final t = touch.ms.toDouble();
        expect(zoom(t + 40) - zoom(t), greaterThan(0.012), reason: '$touch');
        expect(IntroScript.kickAt(t), 0, reason: '$touch: kicks on the touch');
        expect(
          IntroScript.kickAt(t + 300),
          0,
          reason: '$touch: the kick is gone well before the next touch',
        );
      }
      for (final touch in IntroScript.touches.where(
        (t) => t.kind == IntroTouchKind.floor || t.kind == IntroTouchKind.strike,
      )) {
        expect(IntroScript.kickAt(touch.ms + 40.0), 0, reason: '$touch');
      }
    });

    test('the short cut is the page from the start, with no ball', () {
      for (var ms = 0.0; ms <= 900; ms += 50) {
        final frame = IntroScript.at(IntroCut.short, ms);
        expect(frame.ball, isFalse);
        expect(frame.pull, 1, reason: 'no stage to pull back from');
        expect(frame.settle, 1);
        expect(frame.zoom, 1);
      }
    });
  });

  group('the geometry', () {
    for (final size in const [Size(320, 568), Size(360, 800), Size(430, 932)]) {
      test('on $size the ball meets the hoof, the head and the floor exactly as '
          'they play it, drops into the crest, and the horse lands on the '
          "crest's horse", () {
        final layout = IntroLayout.of(
          size,
          const EdgeInsets.only(top: 24, bottom: 16),
        );
        final r = layout.ballRadius;
        final horse = layout.horse;

        for (final contact in layout.contacts) {
          final touch = contact.touch;
          final pose = IntroScript.poseAt(touch.ms.toDouble());
          // The ball is where the contact says at the moment of the touch.
          final ball = layout.ballAt(touch.ms.toDouble())!;
          expect((ball.centre - contact.centre).distance, closeTo(0, 0.01));
          // One radius off what plays it.
          final Offset played = switch (touch.kind) {
            IntroTouchKind.floor => Offset(contact.centre.dx, layout.ground),
            IntroTouchKind.head => MatrixUtils.transformPoint(
              layout.bodyAt(horse, pose),
              layout.local(IntroGeometry.headTop),
            ),
            _ => MatrixUtils.transformPoint(
              layout.shinAt(horse, pose),
              layout.local(IntroGeometry.toe),
            ),
          };
          expect(
            (contact.centre - played).distance,
            closeTo(r, 0.01),
            reason: '$touch',
          );
          expect(contact.point(r).dx, closeTo(played.dx, 0.01));
          expect(contact.point(r).dy, closeTo(played.dy, 0.01));
          // Played upwards: the ball leaves going up.
          expect(contact.normal.dy, lessThan(-0.5), reason: '$touch');
          final after = layout.ballAt(touch.ms + 30.0);
          if (after != null && touch.kind != IntroTouchKind.strike) {
            expect(after.centre.dy, lessThan(contact.centre.dy));
          }
        }

        // The juggle stays on the screen, under the status bar, and above the floor.
        for (
          var ms = IntroScript.ballStart + 60.0;
          ms <= IntroScript.launch;
          ms += 10
        ) {
          final ball = layout.ballAt(ms)!;
          expect(ball.centre.dx - r, greaterThan(0), reason: 'at $ms');
          expect(ball.centre.dx + r, lessThan(size.width), reason: 'at $ms');
          expect(ball.centre.dy + r, lessThanOrEqualTo(layout.ground + 0.01));
          if (ms > IntroScript.touches.first.ms) {
            expect(ball.centre.dy - r, greaterThan(layout.safe.top));
          }
        }
        expect(layout.ballFrom.dy + r, lessThan(0), reason: 'drops in');

        // The horse stands on the floor, inside the screen.
        expect(horse.left, greaterThanOrEqualTo(0));
        expect(horse.right, lessThanOrEqualTo(size.width));
        expect(
          horse.top + IntroGeometry.ground * horse.height,
          closeTo(layout.ground, 0.01),
        );

        // The lob: from the volley, up and towards the camera, down into the crest's ball.
        expect(layout.flightAt(0), layout.ballRest);
        expect(layout.ballRest, layout.contacts.last.centre);
        final end = layout.flightAt(1);
        expect(end.dx, closeTo(layout.crestBallCentre.dx, 0.01));
        expect(end.dy, closeTo(layout.crestBallCentre.dy, 0.01));
        expect(layout.flightRadiusAt(0), closeTo(r, 0.01));
        expect(layout.flightRadiusAt(1), closeTo(layout.crestBallRadius, 0.01));
        expect(
          layout.flightRadiusAt(0.5),
          greaterThan(math.max(r, layout.crestBallRadius) * 1.2),
          reason:
              'it rises towards the camera at the top of its arc, bigger '
              'than it leaves the hoof and than it lands in the crest',
        );

        // The horse draws back exactly onto the crest's horse.
        final landed = MatrixUtils.transformRect(layout.pullAt(1), horse);
        final target = layout.crestHorse;
        expect(landed.left, closeTo(target.left, 0.5));
        expect(landed.top, closeTo(target.top, 0.5));
        expect(landed.right, closeTo(target.right, 0.5));
        expect(landed.bottom, closeTo(target.bottom, 0.5));

        // It leaps in from off the screen and lands on its mark.
        expect(layout.leapAt(0).left, greaterThan(size.width));
        expect(layout.leapAt(1), horse);

        // The crest the show ends on, alone and large, inside the safe area.
        expect(layout.safe.contains(layout.crest.topLeft), isTrue);
        expect(layout.safe.contains(layout.crest.bottomRight), isTrue);
        expect(layout.crest.center.dx, closeTo(layout.safe.center.dx, 0.5));
        expect(
          layout.crest.width,
          greaterThanOrEqualTo(
            math.min(layout.safe.width * 0.8, layout.safe.height * 0.46) - 0.5,
          ),
          reason: 'most of the width on a phone',
        );
      });
    }

    test('the horse and the ball do not move when the insets arrive after the '
        'first frame', () {
      const size = Size(411, 914);
      final bare = IntroLayout.of(size, EdgeInsets.zero);
      final inset = IntroLayout.of(
        size,
        const EdgeInsets.only(top: 52, bottom: 24),
      );
      expect(inset.horse, bare.horse);
      expect(inset.ballRest, bare.ballRest);
      expect(
        inset.crest,
        isNot(bare.crest),
        reason: 'the crest is on the safe area',
      );
    });

    test('the crest measurements match the crest image', () async {
      final bytes = await rootBundle.load(BrandAsset.crest);
      final codec = await ui.instantiateImageCodec(bytes.buffer.asUint8List());
      final image = (await codec.getNextFrame()).image;
      final rgba = (await image.toByteData())!;
      final w = image.width, h = image.height;
      bool red(int x, int y) {
        final i = (y * w + x) * 4;
        return rgba.getUint8(i + 3) > 128 &&
            rgba.getUint8(i) > 150 &&
            rgba.getUint8(i + 1) < 90 &&
            rgba.getUint8(i + 2) < 90;
      }

      // Across the ball's middle, the red ring's outer edges.
      final cy = (IntroGeometry.crestBall.dy * h).round();
      final row = [
        for (var x = 0; x < w; x++)
          if (red(x, cy)) x,
      ];
      final left = row.first / w, right = (row.last + 1) / w;
      expect((left + right) / 2, closeTo(IntroGeometry.crestBall.dx, 0.005));
      expect((right - left) / 2, closeTo(IntroGeometry.crestBallRadius, 0.005));

      // The horse's top edge.
      var top = h;
      for (var y = 0; y < h && top == h; y++) {
        for (var x = 0; x < w; x++) {
          if (red(x, y)) {
            top = y;
            break;
          }
        }
      }
      expect(top / h, closeTo(IntroGeometry.crestHorse.top, 0.005));
      image.dispose();
      codec.dispose();
    });

    test('the traced outline is horse.png: same area, same box', () async {
      final bytes = await rootBundle.load(BrandAsset.horse);
      final codec = await ui.instantiateImageCodec(bytes.buffer.asUint8List());
      final image = (await codec.getNextFrame()).image;
      final rgba = (await image.toByteData())!;
      final w = image.width, h = image.height;
      var opaque = 0;
      for (var i = 0; i < w * h; i++) {
        if (rgba.getUint8(i * 4 + 3) >= 128) opaque++;
      }
      var twice = 0.0;
      for (var i = 0; i < horseOutline.length; i++) {
        final a = horseOutline[i];
        final b = horseOutline[(i + 1) % horseOutline.length];
        twice += a.dx * w * b.dy * h - b.dx * w * a.dy * h;
      }
      // If horse.png changes, the outline must be traced again: this is what says so.
      expect((twice / 2).abs(), closeTo(opaque.toDouble(), opaque * 0.005));
      expect(IntroGeometry.horseAspect, closeTo(w / h, 0.001));
      // The joints and the points that play the ball are on the horse.
      bool on(Offset fraction) {
        final x = (fraction.dx * w).round().clamp(0, w - 1);
        final y = (fraction.dy * h).round().clamp(0, h - 1);
        return rgba.getUint8((y * w + x) * 4 + 3) >= 128;
      }

      for (final (name, point) in [
        ('shoulder', IntroGeometry.legPivot),
        ('knee', IntroGeometry.knee),
        ('toe', IntroGeometry.toe),
        ('head', IntroGeometry.headTop + const Offset(0, 0.01)),
      ]) {
        expect(on(point), isTrue, reason: name);
      }
      image.dispose();
      codec.dispose();
    });

    test(
      'the cut horse: the forearm hangs from the shoulder, the shin from the '
      'knee, and at rest the parts are the whole horse',
      () {
        final layout = IntroLayout.of(
          const Size(360, 800),
          const EdgeInsets.only(top: 24),
        );
        final horse = IntroAssets.of(layout);
        final box = layout.horse.size;
        final shoulder = layout.local(IntroGeometry.legPivot);
        final knee = layout.local(IntroGeometry.knee);
        final forearm = horse.forearm.getBounds();
        final shin = horse.shin.getBounds();
        final body = horse.body.getBounds();
        expect(
          forearm.top,
          closeTo(shoulder.dy - IntroGeometry.shoulderRadius * box.width, 0.5),
        );
        expect(forearm.bottom, lessThan(knee.dy + 0.5));
        expect(
          shin.top,
          closeTo(knee.dy - IntroGeometry.kneeRadius * box.width, 0.5),
        );
        expect(shin.bottom, lessThan(box.height));
        expect(
          forearm.width + shin.width,
          lessThan(body.width / 2),
          reason: 'a leg, not the horse',
        );
        expect(body.width, closeTo(box.width, 2));
        // Every pixel of the horse is in one of the parts at rest.
        final whole = Path()
          ..addPolygon([
            for (final p in horseOutline)
              Offset(p.dx * box.width, p.dy * box.height),
          ], true);
        for (var y = 2.0; y < box.height; y += 3) {
          for (var x = 2.0; x < box.width; x += 3) {
            final p = Offset(x, y);
            if (!whole.contains(p)) continue;
            expect(
              horse.body.contains(p) ||
                  horse.forearm.contains(p) ||
                  horse.shin.contains(p),
              isTrue,
              reason: '$p',
            );
          }
        }
      },
    );
  });

  group('LaunchIntro', () {
    testWidgets('the full cut plays once per build, then hands off to the app '
        'with its crest landing on the header crest', (tester) async {
      final memory = _Memory(seen: '2.3.9+30');
      final crestKey = GlobalKey();
      await tester.pumpWidget(
        _harness(
          memory: memory,
          intro: LaunchIntro(
            fullEveryLaunch: false,
            ready: true,
            crestTarget: crestKey,
            child: _FakeShell(crestKey: crestKey),
          ),
        ),
      );
      await tester.pump();
      expect(_cutOnScreen(tester), IntroCut.full);
      expect(memory.writes, [_version], reason: 'recorded as it starts');

      // The show, then partway through the hand-off.
      await _play(tester, IntroScript.show(IntroCut.full));
      await _play(tester, const Duration(milliseconds: 64));
      final start = IntroLayout.of(
        tester.view.physicalSize / tester.view.devicePixelRatio,
        MediaQuery.paddingOf(tester.element(find.byType(IntroScene))),
      ).crest;
      await _play(tester, IntroScript.handOff(IntroCut.full) * 0.5);
      final flying = tester.getRect(_introCrest);
      expect(flying.width, lessThan(start.width));
      expect(flying.width, greaterThan(32));
      expect(flying.center.dx, lessThan(start.center.dx));
      expect(flying.center.dy, lessThan(start.center.dy));

      await _play(tester, IntroScript.handOff(IntroCut.full));
      expect(_overlay, findsNothing);
      expect(find.text('the app'), findsOneWidget);
    });

    testWidgets(
      'by default a build that has played the full cut plays it again',
      (tester) async {
        final memory = _Memory(seen: _version);
        await tester.pumpWidget(
          _harness(
            memory: memory,
            intro: const LaunchIntro(ready: true, child: Text('the app')),
          ),
        );
        await tester.pump();
        expect(_cutOnScreen(tester), IntroCut.full);
        await _play(tester, const Duration(seconds: 6));
        expect(_overlay, findsNothing);
      },
    );

    testWidgets('a build that has played the full cut plays the short one and '
        'records nothing', (tester) async {
      final memory = _Memory(seen: _version);
      await tester.pumpWidget(
        _harness(
          memory: memory,
          intro: const LaunchIntro(
            fullEveryLaunch: false,
            ready: true,
            child: Text('the app'),
          ),
        ),
      );
      await tester.pump();
      expect(_cutOnScreen(tester), IntroCut.short);
      expect(memory.writes, isEmpty);
      await _play(tester, SakhninTokens.durationIntroShort);
      await _play(tester, const Duration(milliseconds: 100));
      expect(_overlay, findsNothing);
    });

    testWidgets('a keychain slower than its budget gets the short cut', (
      tester,
    ) async {
      final memory = _Memory(delay: const Duration(seconds: 2));
      await tester.pumpWidget(
        _harness(
          memory: memory,
          intro: const LaunchIntro(
            fullEveryLaunch: false,
            ready: true,
            child: Text('the app'),
          ),
        ),
      );
      await tester.pump(LaunchIntro.memoryBudget);
      await tester.pump();
      expect(_cutOnScreen(tester), IntroCut.short);
      await _play(tester, const Duration(seconds: 3));
      expect(memory.writes, isEmpty);
      expect(_overlay, findsNothing);
    });

    testWidgets('a failing keychain does not stop the app', (tester) async {
      final memory = _Memory(fails: true);
      await tester.pumpWidget(
        _harness(
          memory: memory,
          intro: const LaunchIntro(
            fullEveryLaunch: false,
            ready: true,
            child: Text('the app'),
          ),
        ),
      );
      await _play(tester, const Duration(seconds: 2));
      expect(_overlay, findsNothing);
      expect(find.text('the app'), findsOneWidget);
    });

    testWidgets('it never holds the app back past its own length, and waits '
        'on the crest for a session that is slower', (tester) async {
      final memory = _Memory(seen: _version);
      Widget intro(bool ready) => _harness(
        memory: memory,
        intro: LaunchIntro(
          fullEveryLaunch: false,
          ready: ready,
          child: const Text('the app'),
        ),
      );
      await tester.pumpWidget(intro(false));
      await _play(tester, const Duration(seconds: 4));
      expect(_overlay, findsOneWidget, reason: 'the crest is the splash');
      expect(_introCrest, findsOneWidget);

      await tester.pumpWidget(intro(true));
      await _play(
        tester,
        IntroScript.handOff(IntroCut.short) + const Duration(milliseconds: 50),
      );
      expect(_overlay, findsNothing);
    });

    testWidgets('a session known early does not cut the intro short', (
      tester,
    ) async {
      final memory = _Memory();
      await tester.pumpWidget(
        _harness(
          memory: memory,
          intro: const LaunchIntro(
            fullEveryLaunch: false,
            ready: true,
            child: Text('the app'),
          ),
        ),
      );
      await _play(tester, const Duration(milliseconds: 3000));
      expect(_overlay, findsOneWidget);
      await _play(tester, const Duration(milliseconds: 3000));
      expect(_overlay, findsNothing);
    });

    testWidgets('a tap anywhere skips to the end and on to the app', (
      tester,
    ) async {
      final memory = _Memory();
      await tester.pumpWidget(
        _harness(
          memory: memory,
          intro: const LaunchIntro(
            fullEveryLaunch: false,
            ready: true,
            child: Text('the app'),
          ),
        ),
      );
      await _play(tester, const Duration(milliseconds: 300));
      expect(_cutOnScreen(tester), IntroCut.full);

      await tester.tapAt(
        tester.getCenter(find.byType(IntroScene)) + const Offset(0, 120),
      );
      await tester.pump();
      // At the end frame straight away: the crest alone, no tifo and no name under it.
      expect(_introCrest, findsOneWidget);
      expect(find.text('Bnei Sakhnin'), findsNothing);

      await _play(
        tester,
        IntroScript.handOff(IntroCut.full) + const Duration(milliseconds: 50),
      );
      expect(_overlay, findsNothing);
    });

    testWidgets('reduced motion crossfades the crest in and the app in after '
        'it, with nothing moving', (tester) async {
      final memory = _Memory();
      final crestKey = GlobalKey();
      await tester.pumpWidget(
        _harness(
          memory: memory,
          reduceMotion: true,
          intro: LaunchIntro(
            fullEveryLaunch: false,
            ready: true,
            crestTarget: crestKey,
            child: _FakeShell(crestKey: crestKey),
          ),
        ),
      );
      expect(_cutOnScreen(tester), IntroCut.still);
      expect(memory.reads, 0, reason: 'nothing to choose between');

      await tester.pump(const Duration(milliseconds: 16));
      var crestRect = tester.getRect(_introCrest);
      const step = Duration(milliseconds: 16);
      final total =
          IntroScript.show(IntroCut.still) +
          IntroScript.handOff(IntroCut.still);
      for (var t = Duration.zero; t < total; t += step) {
        await tester.pump(step);
        if (_introCrest.evaluate().isNotEmpty) {
          // A crossfade, not a flight: the crest stays where it is.
          expect(tester.getRect(_introCrest), crestRect);
          crestRect = tester.getRect(_introCrest);
        }
      }
      await _play(tester, const Duration(milliseconds: 50));
      expect(_overlay, findsNothing);
      expect(memory.writes, isEmpty);
    });

    testWidgets('the sign-in screen, which has no header crest, gets the '
        'crossfade', (tester) async {
      final memory = _Memory(seen: _version);
      await tester.pumpWidget(
        _harness(
          memory: memory,
          intro: const LaunchIntro(
            fullEveryLaunch: false,
            ready: true,
            child: Text('sign in'),
          ),
        ),
      );
      await _play(tester, IntroScript.show(IntroCut.short));
      await _play(tester, const Duration(milliseconds: 48));
      final start = tester.getRect(_introCrest);
      await _play(tester, IntroScript.handOff(IntroCut.short) * 0.5);
      expect(tester.getRect(_introCrest), start);
      final fading = tester.widget<Opacity>(
        find
            .descendant(
              of: find.byType(IntroScene),
              matching: find.byType(Opacity),
            )
            .first,
      );
      expect(fading.opacity, inExclusiveRange(0, 1));
    });

    testWidgets('one label for the screen, and nothing beneath it reachable', (
      tester,
    ) async {
      final semantics = tester.ensureSemantics();
      final memory = _Memory();
      await tester.pumpWidget(
        _harness(
          memory: memory,
          intro: LaunchIntro(
            fullEveryLaunch: false,
            ready: true,
            child: ElevatedButton(onPressed: () {}, child: const Text('buy')),
          ),
        ),
      );
      await _play(tester, const Duration(milliseconds: 5000));
      expect(find.bySemanticsLabel('Bnei Sakhnin'), findsOneWidget);
      expect(find.bySemanticsLabel('buy'), findsNothing);

      await _play(tester, const Duration(milliseconds: 1200));
      expect(find.bySemanticsLabel('buy'), findsOneWidget);
      semantics.dispose();
    });

    testWidgets('in dark mode it plays on the dark page, not on white', (
      tester,
    ) async {
      tester.platformDispatcher.platformBrightnessTestValue = Brightness.dark;
      addTearDown(tester.platformDispatcher.clearPlatformBrightnessTestValue);
      final memory = _Memory();
      await tester.pumpWidget(
        _harness(
          memory: memory,
          intro: const LaunchIntro(
            fullEveryLaunch: false,
            ready: true,
            child: SizedBox(),
          ),
        ),
      );
      await tester.pump();
      final scene = tester.widget<IntroScene>(find.byType(IntroScene));
      expect(scene.palette.darkTheme, isTrue);
      expect(scene.palette.ground, SakhninTokens.standPageDark);
      expect(scene.palette.page, SakhninTokens.standPageDark);
      expect(scene.palette.horse, SakhninTokens.crestArt);
      await _play(tester, const Duration(seconds: 6));
    });

    testWidgets('controllers are disposed if the app goes away mid-intro', (
      tester,
    ) async {
      final memory = _Memory();
      await tester.pumpWidget(
        _harness(
          memory: memory,
          intro: const LaunchIntro(
            fullEveryLaunch: false,
            ready: true,
            child: SizedBox(),
          ),
        ),
      );
      await _play(tester, const Duration(milliseconds: 500));
      await tester.pumpWidget(const SizedBox());
      await tester.pump(const Duration(seconds: 4));
      expect(tester.takeException(), isNull);
    });
  });

  test('the intro palette never puts the crest red on the field reds', () {
    // The horse is the crest artwork's red in both themes, never a field red: the
    // mosaic resolves into the crest image, whose horse does not change with the theme.
    for (final theme in [
      AppTheme.light(const Locale('ar')),
      AppTheme.dark(const Locale('ar')),
    ]) {
      expect(IntroPalette.of(theme).horse, SakhninTokens.crestArt);
    }
    expect(Motion.introFull, SakhninTokens.durationIntroFull);
  });

  test('by day the show plays on white, the launch window is white, and at '
      'night both are the dark page', () {
    String hex(Color c) => '#${c.toARGB32().toRadixString(16).toUpperCase()}';
    final light = IntroPalette.of(AppTheme.light(const Locale('ar')));
    final dark = IntroPalette.of(AppTheme.dark(const Locale('ar')));
    expect(light.ground, SakhninTokens.white);
    expect(dark.ground, SakhninTokens.standPageDark);
    // The system's splash runs on into the show; a window of another colour would flash.
    expect(
      File('android/app/src/main/res/values/colors.xml').readAsStringSync(),
      contains(hex(light.ground)),
    );
    expect(
      File(
        'android/app/src/main/res/values-night/colors.xml',
      ).readAsStringSync(),
      contains(hex(dark.ground)),
    );
  });

  for (final brightness in Brightness.values) {
    testWidgets('every moment of the show paints (${brightness.name})', (
      tester,
    ) async {
      const size = Size(390, 844);
      await tester.binding.setSurfaceSize(size);
      addTearDown(() => tester.binding.setSurfaceSize(null));
      final theme = brightness == Brightness.light
          ? AppTheme.light(const Locale('en'))
          : AppTheme.dark(const Locale('en'));
      final layout = IntroLayout.of(size, const EdgeInsets.only(top: 47));
      final assets = IntroAssets.of(layout);
      for (final ms in <double>[
        0,
        300,
        600,
        780,
        980,
        1200,
        1350,
        1640,
        2000,
        2140,
        2300,
        2400,
        2720,
        3000,
        3120,
        IntroScript.launch,
        IntroScript.launch + 30,
        3500,
        3800,
        3960,
        4060,
        4300,
        4700,
        5000,
      ]) {
        await tester.pumpWidget(
          MaterialApp(
            theme: theme,
            home: IntroScene(
              layout: layout,
              cut: IntroCut.full,
              frame: IntroStill(IntroScript.at(IntroCut.full, ms)),
              palette: IntroPalette.of(theme),
              assets: assets,
            ),
          ),
        );
        expect(tester.takeException(), isNull, reason: 'at ${ms}ms');
      }
    });
  }
}
