import 'dart:math' as math;
import 'dart:typed_data';

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/design_system/brand.dart' show BrandAsset;
import 'package:sakhnin_mobile/design_system/floodlight.dart';

/// The tifo mosaic: the world's material for the intro and for loading.
///
/// Asserted as geometry and timing rather than as pixels. The intro is built on exactly
/// these properties — a horse sampled the right way round, a wave that runs the way the
/// supporter reads, a leg that moves as one body — and each can be checked without a
/// golden image, which would go red on another machine for reasons unrelated to any of
/// them.

/// RGBA pixels, opaque wherever [opaque] says so.
ByteData _pixels(int width, int height, bool Function(int x, int y) opaque) {
  final data = ByteData(width * height * 4);
  for (var y = 0; y < height; y++) {
    for (var x = 0; x < width; x++) {
      if (opaque(x, y)) data.setUint8((y * width + x) * 4 + 3, 255);
    }
  }
  return data;
}

Widget _directed(Widget child, TextDirection direction) => Directionality(
  textDirection: direction,
  child: Center(child: child),
);

void main() {
  group('grid', () {
    test('fits whole cards into a size, with no gutter after the last', () {
      // 30 cards of 10 with 2 between them is 358 wide: the 360-point phone.
      final grid = TifoGrid.fit(const Size(360, 100));
      expect(grid.columns, 30);
      expect(grid.rows, 8);
      expect(grid.size.width, 30 * grid.pitch - grid.gutter);
      expect(grid.size.width, lessThanOrEqualTo(360));
    });

    test('places a card by its column and row', () {
      const grid = TifoGrid(columns: 4, rows: 3);
      expect(grid.indexOf(2, 1), 6);
      expect(grid.rectOf(6).topLeft, Offset(2 * grid.pitch, grid.pitch));
      expect(grid.rectOf(6).width, grid.tile);
    });
  });

  group('silhouette', () {
    test('samples the alpha channel into the cards it covers', () {
      // The left half of an image as wide as the grid is opaque.
      final shape = TifoSilhouette.sample(
        _pixels(8, 4, (x, _) => x < 4),
        width: 8,
        height: 4,
        columns: 4,
        rows: 2,
      );
      for (var row = 0; row < 2; row++) {
        expect(shape.contains(0, row), isTrue);
        expect(shape.contains(1, row), isTrue);
        expect(shape.contains(2, row), isFalse);
        expect(shape.contains(3, row), isFalse);
      }
    });

    test('keeps the image in proportion rather than stretching it', () {
      // A 2:1 image in a square grid fills the middle two rows, not all four.
      final shape = TifoSilhouette.sample(
        _pixels(8, 4, (_, _) => true),
        width: 8,
        height: 4,
        columns: 4,
        rows: 4,
      );
      expect(shape.count(), 8);
      expect(shape.contains(0, 0), isFalse);
      expect(shape.contains(0, 1), isTrue);
      expect(shape.contains(0, 2), isTrue);
      expect(shape.contains(0, 3), isFalse);
    });

    test('lands inside the region it is given', () {
      final shape = TifoSilhouette.sample(
        _pixels(8, 4, (_, _) => true),
        width: 8,
        height: 4,
        columns: 10,
        rows: 10,
        region: const Rect.fromLTWH(2, 2, 4, 2),
      );
      expect(shape.count(), 8);
      expect(shape.bounds(), const Rect.fromLTRB(2, 2, 6, 4));
    });

    test('draws the ball as an honest disc', () {
      final ball = TifoSilhouette.disc(
        columns: 9,
        rows: 9,
        centre: const Offset(4.5, 4.5),
        radius: 3,
      );
      expect(ball.coverageAt(4, 4), 1);
      expect(ball.coverageAt(0, 0), 0);
      // About pi * r^2 cards are at least half inside.
      expect(ball.count(), inInclusiveRange(24, 32));
      expect(ball.bounds()!.center, const Offset(4.5, 4.5));
    });

    test('a part of a shape keeps only the cards inside it', () {
      final ball = TifoSilhouette.disc(
        columns: 9,
        rows: 9,
        centre: const Offset(4.5, 4.5),
        radius: 3,
      );
      final left = ball.within(const Rect.fromLTWH(0, 0, 4.5, 9));
      expect(left.count(), lessThan(ball.count()));
      for (var row = 0; row < 9; row++) {
        for (var column = 5; column < 9; column++) {
          expect(left.contains(column, row), isFalse);
        }
      }
    });

    testWidgets('the club horse samples the right way round', (tester) async {
      // The real asset, decoded for real. The crest's horse faces the start of a
      // left-to-right line with its ears at the top-left; a sampler that mirrored or
      // stretched it would put the first card of the top row on the right, or change
      // the horse's proportions.
      final horse = await tester.runAsync(
        () => TifoSilhouette.fromAsset(BrandAsset.horse, columns: 40, rows: 28),
      );
      expect(horse, isNotNull);
      final shape = horse!;
      final cells = shape.columns * shape.rows;
      expect(
        shape.count() / cells,
        inInclusiveRange(0.2, 0.6),
        reason: 'a silhouette, not a blank grid or a filled one',
      );

      final bounds = shape.bounds()!;
      // horse.png is 593 x 405.
      expect(bounds.width / bounds.height, closeTo(593 / 405, 0.2));

      final top = bounds.top.toInt();
      var first = -1;
      for (var column = 0; column < shape.columns; column++) {
        if (shape.contains(column, top)) {
          first = column;
          break;
        }
      }
      expect(
        first - bounds.left,
        lessThan(bounds.width * 0.3),
        reason: 'the ears, the top of the horse, are at its left',
      );
    });
  });

  group('pattern', () {
    final grid = const TifoGrid(columns: 4, rows: 2);
    final leftHalf = TifoSilhouette.fromCoverage(
      columns: 4,
      rows: 2,
      coverage: const [1, 1, 0, 0, 1, 1, 0, 0],
    );

    test('paints a shape onto the face that turns towards the stand', () {
      final pattern = TifoPattern(grid).withBack(leftHalf, face: 1);
      expect(pattern.backAt(0), 1);
      expect(pattern.backAt(5), 1);
      expect(pattern.backAt(2), 0);
      expect(pattern.frontAt(0), 0, reason: 'the front stays blank');
    });

    test('collects a group so it can move as one body', () {
      final pattern = TifoPattern(grid).withGroup(2, leftHalf);
      expect(pattern.groups, [0, 2]);
      expect(pattern.membersOf(2), [0, 1, 4, 5]);
      expect(pattern.membersOf(0), [2, 3, 6, 7]);
      expect(pattern.membersOf(9), isEmpty);
    });
  });

  group('wave', () {
    const row = TifoGrid(columns: 10, rows: 1);

    test('a sweep from the start runs the way the supporter reads', () {
      const wave = TifoWave.sweep(jitter: 0);
      final ltr = wave.delaysFor(row, TextDirection.ltr);
      final rtl = wave.delaysFor(row, TextDirection.rtl);
      expect(ltr.first, 0);
      expect(ltr.last, 1);
      expect(rtl.first, 1, reason: 'in Arabic the wave starts at the right');
      expect(rtl.last, 0);
      for (var i = 1; i < ltr.length; i++) {
        expect(ltr[i], greaterThan(ltr[i - 1]));
      }
    });

    test('a ripple spreads from its origin', () {
      const square = TifoGrid(columns: 5, rows: 5);
      final delays = const TifoWave.ripple(
        jitter: 0,
      ).delaysFor(square, TextDirection.ltr);
      // Float32 storage: the far corners are 1 to within a rounding step.
      expect(delays[square.indexOf(2, 2)], 0);
      expect(delays[square.indexOf(0, 0)], closeTo(1, 1e-6));
      expect(delays[square.indexOf(4, 4)], closeTo(1, 1e-6));
    });

    test('jitter is the same every time, so a replay is the same intro', () {
      const wave = TifoWave.sweep();
      final a = wave.delaysFor(row, TextDirection.ltr);
      final b = wave.delaysFor(row, TextDirection.ltr);
      expect(a, b);
      expect(a.every((d) => d >= 0 && d <= 1), isTrue);
    });
  });

  group('a card turning', () {
    test('starts flat on its front and ends flat on its back', () {
      final start = TifoCardState.at(t: 0, delay: 0);
      expect(start.showsBack, isFalse);
      expect(start.width, closeTo(1, 1e-9));

      final end = TifoCardState.at(t: 1, delay: 1);
      expect(end.showsBack, isTrue);
      expect(end.width, closeTo(1, 1e-9));
    });

    test('passes edge-on halfway, where the light catches it', () {
      // With the default spread a card starting at 0 turns over the first 40% of the
      // timeline; its midpoint is at 20%.
      final mid = TifoCardState.at(t: 0.2, delay: 0);
      expect(mid.width, lessThan(0.05));
      expect(mid.edge, greaterThan(0.95));
    });

    test('waits for its turn', () {
      final late = TifoCardState.at(t: 0.5, delay: 1);
      expect(late.showsBack, isFalse);
      expect(late.width, closeTo(1, 1e-9));
    });

    test('the crowd wave turns back again, so it can loop', () {
      final end = TifoCardState.at(t: 1, delay: 0.5, turn: TifoTurn.wave);
      expect(end.showsBack, isFalse);
      final mid = TifoCardState.at(t: 0.5, delay: 0.5, turn: TifoTurn.wave);
      // Delay 0.5 at spread 0.6 starts at 0.3 and turns over 0.4: halfway is 0.5,
      // where the back faces the stand.
      expect(mid.showsBack, isTrue);
    });
  });

  group('mosaic', () {
    final grid = const TifoGrid(columns: 12, rows: 6);
    final shape = TifoSilhouette.disc(
      columns: 12,
      rows: 6,
      centre: const Offset(6, 3),
      radius: 2.5,
    );
    final pattern = TifoPattern(
      grid,
    ).withBack(shape, face: 1).withGroup(1, shape);
    const palette = [Color(0x22FFFFFF), Color(0xFFFFFFFF)];

    for (final direction in TextDirection.values) {
      testWidgets('paints every card through one painter, ${direction.name}', (
        tester,
      ) async {
        final controller = AnimationController(
          vsync: tester,
          duration: const Duration(milliseconds: 300),
        );

        await tester.pumpWidget(
          _directed(
            TifoMosaic(
              pattern: pattern,
              palette: palette,
              progress: controller,
              flash: const Color(0xFFF5F8FF),
              motions: {
                1: TifoMotion(
                  pivot: const Offset(6, 3),
                  angle: controller.drive(Tween<double>(begin: 0, end: -0.5)),
                ),
              },
            ),
            direction,
          ),
        );
        controller.forward();
        // Frame by frame through the turn and the kick, then to the end.
        for (var i = 0; i < 6; i++) {
          await tester.pump(const Duration(milliseconds: 60));
        }
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
        // Disposed here, not in a tear-down: the ticker check runs before tear-downs.
        controller.dispose();

        final paints = find.descendant(
          of: find.byType(TifoMosaic),
          matching: find.byType(CustomPaint),
        );
        expect(paints, findsOneWidget, reason: 'never one widget per card');
        expect(tester.getSize(paints), grid.size);
      });
    }

    testWidgets('is silent unless it is given a label', (tester) async {
      final handle = tester.ensureSemantics();
      await tester.pumpWidget(
        _directed(
          TifoMosaic(pattern: pattern, palette: palette),
          TextDirection.ltr,
        ),
      );
      expect(find.bySemanticsLabel('Bnei Sakhnin'), findsNothing);

      await tester.pumpWidget(
        _directed(
          TifoMosaic(
            pattern: pattern,
            palette: palette,
            semanticLabel: 'Bnei Sakhnin',
          ),
          TextDirection.ltr,
        ),
      );
      expect(find.bySemanticsLabel('Bnei Sakhnin'), findsOneWidget);
      handle.dispose();
    });
  });

  test('the noise behind the jitter stays inside its range', () {
    // A quick property check over many cards: jitter must never push a start outside
    // the timeline, or a card would turn before the intro began.
    const wave = TifoWave.ripple(jitter: 0.2);
    final delays = wave.delaysFor(
      const TifoGrid(columns: 60, rows: 60),
      TextDirection.ltr,
    );
    expect(delays.reduce(math.min), greaterThanOrEqualTo(0));
    expect(delays.reduce(math.max), lessThanOrEqualTo(1));
  });
}
