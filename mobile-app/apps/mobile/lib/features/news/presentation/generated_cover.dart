// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../design_system/brand.dart';

/// A cover for a story that has no photograph.
///
/// Almost nothing the club publishes arrives with a picture, and the feed was built around
/// one — so every card rendered as a white rectangle and the page read as a failure to load
/// rather than as a page of text. This draws something in that space instead.
///
/// It is deliberately *not* a fake photograph. It is the club's own marks on the club's own
/// colours, and it varies per article so a column of them has rhythm rather than looking
/// like the same card repeated. The variation is derived from the article id, so a story
/// keeps its cover between launches, between the feed and the article screen, and on both
/// ends of a hero flight — a cover that changed mid-flight would be worse than none.
class GeneratedCover extends StatelessWidget {
  const GeneratedCover({
    super.key,
    required this.seed,
    this.dimmed = false,
    this.fill = false,
  });

  /// The article id. Any stable string works; the same string always paints the same cover.
  final String seed;

  /// Slightly darker, for the article screen where a headline is laid over it.
  final bool dimmed;

  /// Fill whatever box the parent gives instead of imposing the feed band's shape.
  /// Used by the compact thumbnail, whose square is sized by the row it sits in.
  final bool fill;

  /// Four ways through the club's reds. Each end is a real step on the token ramp rather
  /// than an interpolation, so none of them drift off-brand.
  ///
  /// All four stay *inside* the reds. One of them originally ran to `ink900`, and on the
  /// device that card read as a charcoal placeholder sitting between two red ones — the
  /// club's colour is the whole point of drawing anything here.
  static const _ramps = <List<Color>>[
    [SakhninTokens.red500, SakhninTokens.red800],
    [SakhninTokens.red600, SakhninTokens.red900],
    [SakhninTokens.red700, SakhninTokens.red900],
    [SakhninTokens.red800, SakhninTokens.red500],
  ];

  /// A small stable hash. `String.hashCode` is not guaranteed stable across Dart releases
  /// or platforms, and a cover that changes when the toolchain does is a cover that changes
  /// for no reason a reader can see.
  int get _hash {
    var h = 0;
    for (final unit in seed.codeUnits) {
      h = (h * 31 + unit) & 0x7fffffff;
    }
    // Then mixed, and that step is not decoration. A multiply-by-31 hash leaves its low
    // bits barely stirred, and every selector below takes the result modulo a small
    // number — so "a1", "b2", "c3"… all landed on the same value mod 4 and produced one
    // identical cover for the whole feed. The avalanche spreads the entropy downwards.
    h ^= h >> 15;
    h = (h * 0x2545F491) & 0x7fffffff;
    h ^= h >> 13;
    return h;
  }

  @override
  Widget build(BuildContext context) {
    final h = _hash;
    final ramp = _ramps[h % _ramps.length];
    // Three placements and three sizes, so neighbouring cards rarely match.
    final placement = (h ~/ 7) % 3;
    final scale = 0.82 + ((h ~/ 13) % 3) * 0.22;

    final panel = ClipRect(
      child: Stack(
        fit: StackFit.expand,
        children: [
          DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                // Directional, so the dark end stays under the text in Arabic too.
                begin: AlignmentDirectional.topStart,
                end: AlignmentDirectional.bottomEnd,
                colors: dimmed
                    ? [ramp.first.withValues(alpha: 0.92), ramp.last]
                    : ramp,
              ),
            ),
          ),
          // Diagonal banding, at the angle of the crest's own ribbon. Barely there: it
          // gives the surface texture without becoming a pattern anybody has to look at.
          Positioned.fill(
            child: CustomPaint(painter: _Bands(offset: (h % 5) * 6.0)),
          ),
          PositionedDirectional(
            bottom: placement == 2 ? -18 : -10,
            end: placement == 0 ? -24 : null,
            start: placement == 1 ? -24 : null,
            child: HorseWatermark(
              opacity: 0.20,
              size: 104 * scale,
              tint: SakhninTokens.white,
              alignment: Alignment.center,
            ),
          ),
        ],
      ),
    );

    if (fill) return panel;

    return AspectRatio(
      // A band, not a picture slot. At 16:9 — the shape a real photograph wants — a feed of
      // these fitted barely one and a half cards on a phone, and a generated graphic is not
      // worth that much of somebody's screen. Shallower, it gives the card colour and an
      // identity while the headline stays the thing you see first.
      aspectRatio: 2.8,
      child: panel,
    );
  }
}

/// Soft diagonal bands. Painted rather than an asset so it scales to any card width.
class _Bands extends CustomPainter {
  const _Bands({required this.offset});

  final double offset;

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = SakhninTokens.white.withValues(alpha: 0.05)
      ..strokeWidth = 14;
    // Drawn past both edges so the diagonal never ends inside the box.
    for (var x = -size.height + offset; x < size.width + size.height; x += 46) {
      canvas.drawLine(
        Offset(x, size.height),
        Offset(x + size.height, 0),
        paint,
      );
    }
  }

  @override
  bool shouldRepaint(_Bands oldDelegate) => oldDelegate.offset != offset;
}
