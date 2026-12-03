import 'dart:math' as math;

// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

/// The category chip's two colour pairs, checked against the WCAG AA floor.
///
/// The chip went from a grey outline to a filled brand tint because it is the only colour
/// on a card in a feed that carries no photographs. A tint chosen to look calm is exactly
/// the kind that quietly stops being readable — and unlike the featured badge, this one is
/// a different pair in each theme, so both have to be checked.
///
/// The pairs are duplicated here deliberately: a test that imported them from the widget
/// would keep passing if someone changed the widget's colours, which is the failure this
/// project has already had once, in the featured badge.
const _pairs = <String, (Color foreground, Color background)>{
  'light': (SakhninTokens.red600, SakhninTokens.red50),
  'dark': (SakhninTokens.red200, SakhninTokens.red900),
};

double _luminance(Color c) {
  double channel(double component) => component <= 0.03928
      ? component / 12.92
      : math.pow((component + 0.055) / 1.055, 2.4).toDouble();
  return 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
}

double _contrast(Color a, Color b) {
  final la = _luminance(a);
  final lb = _luminance(b);
  return (math.max(la, lb) + 0.05) / (math.min(la, lb) + 0.05);
}

void main() {
  _pairs.forEach((theme, pair) {
    test('the category chip is legible in $theme', () {
      final ratio = _contrast(pair.$1, pair.$2);
      expect(
        ratio,
        greaterThanOrEqualTo(4.5),
        reason:
            'category chip in $theme is only ${ratio.toStringAsFixed(2)}:1 — '
            'the label is small text and 4.5:1 is the AA floor for it',
      );
    });
  });
}
