import 'dart:ui' as ui;

import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

/// Loads the app's own typefaces, so a word is as wide in a test as on a phone.
///
/// The test font draws every letter a full square, which makes an Arabic word wider than
/// any screen and says nothing about where a real line breaks. Call it from `setUpAll`:
/// once loaded, the typefaces serve the rest of the file.
Future<void> loadBundledFonts() async {
  const families = {
    'Tajawal': [400, 500, 700, 800],
    'Assistant': [400, 500, 600, 700, 800],
    'Inter': [400, 500, 600, 700, 800],
  };
  for (final MapEntry(key: family, value: weights) in families.entries) {
    final loader = FontLoader(family);
    for (final weight in weights) {
      loader.addFont(rootBundle.load('assets/fonts/$family-$weight.ttf'));
    }
    await loader.load();
  }
}

/// Fails when a word of [finder]'s text has its letters on two lines: broken through the
/// middle, as a line too narrow for the word breaks it.
///
/// A word an ellipsis has cut off is on no line at all, and passes.
void expectNoWordBroken(WidgetTester tester, Finder finder) {
  final paragraph = tester.renderObject<RenderParagraph>(finder);
  final text = paragraph.text.toPlainText();
  for (final word in RegExp(r'\S+').allMatches(text)) {
    final lines = {
      for (final box in paragraph.getBoxesForSelection(
        TextSelection(baseOffset: word.start, extentOffset: word.end),
        boxHeightStyle: ui.BoxHeightStyle.max,
      ))
        box.top.round(),
    };
    expect(
      lines.length,
      lessThanOrEqualTo(1),
      reason: '"${word[0]}" is on ${lines.length} lines',
    );
  }
}

/// How wide the widest word of [finder]'s text is drawn.
double widestDrawnWord(WidgetTester tester, Finder finder) {
  final paragraph = tester.renderObject<RenderParagraph>(finder);
  final text = paragraph.text.toPlainText();
  var widest = 0.0;
  for (final word in RegExp(r'\S+').allMatches(text)) {
    final boxes = paragraph.getBoxesForSelection(
      TextSelection(baseOffset: word.start, extentOffset: word.end),
    );
    if (boxes.isEmpty) continue;
    final left = boxes.map((box) => box.left).reduce((a, b) => a < b ? a : b);
    final right = boxes.map((box) => box.right).reduce((a, b) => a > b ? a : b);
    if (right - left > widest) widest = right - left;
  }
  return widest;
}
