import 'dart:math' as math;

import 'package:flutter/widgets.dart';

// Lines that wrap between words, never through one: how wide a text's widest word is, for
// a layout to plan a line around before it is laid out, and the text size that keeps every
// word whole on a line too narrow for it at the supporter's own size.

/// How wide the widest word of [text] is, set in [style] as a [Text] here draws it, at the
/// supporter's text size: the narrowest line that wraps [text] between its words rather
/// than through one.
double widestWord(BuildContext context, String? text, TextStyle? style) {
  if (text == null) return 0;
  final drawn = _drawnStyle(context, style);
  final scaler = MediaQuery.textScalerOf(context);
  var widest = 0.0;
  for (final word in _words(text)) {
    widest = math.max(widest, _wordWidth(context, word, drawn, scaler));
  }
  return widest;
}

/// The text size for [text] on lines [width] wide: the supporter's own, unless at that
/// size its widest word would not fit on a line and break through the middle. Then only
/// as much smaller as keeps every word whole, and never smaller than the app's own size.
TextScaler wholeWordScaler(
  BuildContext context,
  String? text,
  TextStyle? style,
  double width,
) {
  final scaler = MediaQuery.textScalerOf(context);
  if (text == null || widestWord(context, text, style) <= width) return scaler;
  // A word's letters grow with the text size, but the spacing between them stays as it
  // is. So, word by word, the largest size at which it fits the line, a pixel short of it.
  final drawn = _drawnStyle(context, style);
  final letters = drawn.copyWith(letterSpacing: 0);
  var fits = double.infinity;
  for (final word in _words(text)) {
    final glyphs = _wordWidth(context, word, letters, TextScaler.noScaling);
    if (glyphs <= 0) continue;
    final spacing =
        _wordWidth(context, word, drawn, TextScaler.noScaling) - glyphs;
    fits = math.min(fits, (width - 1 - spacing) / glyphs);
  }
  return scaler.clamp(maxScaleFactor: math.max(1, fits));
}

/// The words of [text], where a line may break between them.
Iterable<String> _words(String text) =>
    text.split(RegExp(r'\s+')).where((word) => word.isNotEmpty);

/// How wide [word] is, set in [style] here at [textScaler].
double _wordWidth(
  BuildContext context,
  String word,
  TextStyle style,
  TextScaler textScaler,
) {
  final painter = TextPainter(
    text: TextSpan(text: word, style: style),
    textDirection: Directionality.of(context),
    textScaler: textScaler,
    locale: Localizations.maybeLocaleOf(context),
    maxLines: 1,
  )..layout();
  final width = painter.width;
  painter.dispose();
  return width;
}

/// The style a [Text] here gives [style]: over the surrounding default, and bold where
/// the supporter's phone asks for bold text, so a word is measured as it will be drawn.
TextStyle _drawnStyle(BuildContext context, TextStyle? style) {
  var drawn = style == null || style.inherit
      ? DefaultTextStyle.of(context).style.merge(style)
      : style;
  if (MediaQuery.boldTextOf(context)) {
    drawn = drawn.merge(const TextStyle(fontWeight: FontWeight.bold));
  }
  return drawn;
}
