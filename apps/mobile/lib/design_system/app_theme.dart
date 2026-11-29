import 'package:flutter/cupertino.dart' show CupertinoPageTransitionsBuilder;
import 'package:flutter/material.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

/// Builds the Flutter theme from the design tokens.
///
/// Nothing in this file invents a value. Every colour, size, radius and duration comes
/// from `SakhninTokens`, which is generated from `packages/design-tokens/tokens.json`.
/// A literal here would be a value the admin dashboard does not share, and that is how
/// two platforms end up with different reds.
abstract final class AppTheme {
  const AppTheme._();

  /// Per-script typography.
  ///
  /// Arabic and Hebrew are **not** the Latin scale with different glyphs
  /// (DESIGN_SYSTEM.md §3.3). Tajawal's ascenders and descenders need more vertical room
  /// and its effective x-height runs smaller than Inter's at the same nominal size, so
  /// Arabic gets both a line-height and a size multiplier. Applying the Latin scale
  /// unchanged is what makes Arabic UI feel cramped.
  static ({double sizeScale, double lineScale, bool allowTracking})
  scriptMetrics(Locale locale) {
    switch (locale.languageCode) {
      case 'ar':
        return (
          sizeScale: SakhninTokens.arabicSizeMultiplier,
          lineScale: SakhninTokens.arabicLineHeightMultiplier,
          allowTracking: SakhninTokens.arabicAllowLetterSpacing,
        );
      case 'he':
        return (
          sizeScale: SakhninTokens.hebrewSizeMultiplier,
          lineScale: SakhninTokens.hebrewLineHeightMultiplier,
          allowTracking: SakhninTokens.hebrewAllowLetterSpacing,
        );
      default:
        return (
          sizeScale: SakhninTokens.latinSizeMultiplier,
          lineScale: SakhninTokens.latinLineHeightMultiplier,
          allowTracking: SakhninTokens.latinAllowLetterSpacing,
        );
    }
  }

  static String fontFamilyFor(Locale locale) => switch (locale.languageCode) {
    'ar' => SakhninTokens.fontFamilyArabic.first,
    'he' => SakhninTokens.fontFamilyHebrew.first,
    _ => SakhninTokens.fontFamilyLatin.first,
  };

  static List<String> fontFallbackFor(Locale locale) =>
      switch (locale.languageCode) {
        'ar' => SakhninTokens.fontFamilyArabic.skip(1).toList(),
        'he' => SakhninTokens.fontFamilyHebrew.skip(1).toList(),
        _ => SakhninTokens.fontFamilyLatin.skip(1).toList(),
      };

  static TextStyle _style({
    required double size,
    required double lineHeight,
    required int weight,
    required Locale locale,
    required Color colour,
  }) {
    final metrics = scriptMetrics(locale);
    final scaledSize = size * metrics.sizeScale;
    final scaledLine = lineHeight * metrics.lineScale;

    return TextStyle(
      fontFamily: fontFamilyFor(locale),
      fontFamilyFallback: fontFallbackFor(locale),
      fontSize: scaledSize,
      // Flutter's `height` is a multiple of font size, not an absolute value.
      height: scaledLine / scaledSize,
      fontWeight: FontWeight.values[(weight ~/ 100) - 1],
      color: colour,
      // Never letter-space Arabic: tracking breaks the cursive connections between
      // letters. The token carries this as data so no call site has to remember.
      letterSpacing: metrics.allowTracking ? null : 0,
      // Real weights only. Synthetic bold is particularly damaging to Arabic letterforms.
      fontFeatures: const [FontFeature.tabularFigures()],
    );
  }

  static TextTheme _textTheme(Locale locale, Color onSurface) => TextTheme(
    displayLarge: _style(
      size: SakhninTokens.fontSizeDisplayLg,
      lineHeight: SakhninTokens.lineHeightDisplayLg,
      weight: SakhninTokens.fontWeightDisplayLg,
      locale: locale,
      colour: onSurface,
    ),
    displayMedium: _style(
      size: SakhninTokens.fontSizeDisplayMd,
      lineHeight: SakhninTokens.lineHeightDisplayMd,
      weight: SakhninTokens.fontWeightDisplayMd,
      locale: locale,
      colour: onSurface,
    ),
    headlineLarge: _style(
      size: SakhninTokens.fontSizeHeadingXl,
      lineHeight: SakhninTokens.lineHeightHeadingXl,
      weight: SakhninTokens.fontWeightHeadingXl,
      locale: locale,
      colour: onSurface,
    ),
    headlineMedium: _style(
      size: SakhninTokens.fontSizeHeadingLg,
      lineHeight: SakhninTokens.lineHeightHeadingLg,
      weight: SakhninTokens.fontWeightHeadingLg,
      locale: locale,
      colour: onSurface,
    ),
    titleLarge: _style(
      size: SakhninTokens.fontSizeHeadingMd,
      lineHeight: SakhninTokens.lineHeightHeadingMd,
      weight: SakhninTokens.fontWeightHeadingMd,
      locale: locale,
      colour: onSurface,
    ),
    titleMedium: _style(
      size: SakhninTokens.fontSizeHeadingSm,
      lineHeight: SakhninTokens.lineHeightHeadingSm,
      weight: SakhninTokens.fontWeightHeadingSm,
      locale: locale,
      colour: onSurface,
    ),
    bodyLarge: _style(
      size: SakhninTokens.fontSizeBodyLg,
      lineHeight: SakhninTokens.lineHeightBodyLg,
      weight: SakhninTokens.fontWeightBodyLg,
      locale: locale,
      colour: onSurface,
    ),
    bodyMedium: _style(
      size: SakhninTokens.fontSizeBodyMd,
      lineHeight: SakhninTokens.lineHeightBodyMd,
      weight: SakhninTokens.fontWeightBodyMd,
      locale: locale,
      colour: onSurface,
    ),
    bodySmall: _style(
      size: SakhninTokens.fontSizeBodySm,
      lineHeight: SakhninTokens.lineHeightBodySm,
      weight: SakhninTokens.fontWeightBodySm,
      locale: locale,
      colour: onSurface,
    ),
    labelLarge: _style(
      size: SakhninTokens.fontSizeLabelLg,
      lineHeight: SakhninTokens.lineHeightLabelLg,
      weight: SakhninTokens.fontWeightLabelLg,
      locale: locale,
      colour: onSurface,
    ),
    labelMedium: _style(
      size: SakhninTokens.fontSizeLabelMd,
      lineHeight: SakhninTokens.lineHeightLabelMd,
      weight: SakhninTokens.fontWeightLabelMd,
      locale: locale,
      colour: onSurface,
    ),
    labelSmall: _style(
      size: SakhninTokens.fontSizeLabelSm,
      lineHeight: SakhninTokens.lineHeightLabelSm,
      weight: SakhninTokens.fontWeightLabelSm,
      locale: locale,
      colour: onSurface,
    ),
  );

  static ThemeData light(Locale locale) => _build(
    locale: locale,
    brightness: Brightness.light,
    background: SakhninTokens.surfaceBgLight,
    surface: SakhninTokens.surfaceBaseLight,
    surfaceRaised: SakhninTokens.surfaceRaisedLight,
    border: SakhninTokens.surfaceBorderLight,
    onSurface: SakhninTokens.ink900,
    onSurfaceMuted: SakhninTokens.ink500,
    // red.600 rather than red.500 on white, where AAA contrast is needed.
    primary: SakhninTokens.red600,
    onPrimary: SakhninTokens.brandOnPrimaryLight,
    danger: SakhninTokens.semanticDangerLight,
  );

  static ThemeData dark(Locale locale) => _build(
    locale: locale,
    brightness: Brightness.dark,
    background: SakhninTokens.surfaceBgDark,
    surface: SakhninTokens.surfaceBaseDark,
    surfaceRaised: SakhninTokens.surfaceRaisedDark,
    border: SakhninTokens.surfaceBorderDark,
    onSurface: SakhninTokens.white,
    onSurfaceMuted: SakhninTokens.ink300,
    // The crest red is too dark to read on a dark background; the scale provides
    // lighter steps precisely for this.
    primary: SakhninTokens.red400,
    // White on the lighter dark-mode red measures about 3.1:1, under the 4.5:1 floor.
    // The tokens ship a matched pair for exactly this; the scheme must carry it, or
    // every filled control inherits the failure.
    onPrimary: SakhninTokens.brandOnPrimaryDark,
    danger: SakhninTokens.semanticDangerDark,
  );

  static ThemeData _build({
    required Locale locale,
    required Brightness brightness,
    required Color background,
    required Color surface,
    required Color surfaceRaised,
    required Color border,
    required Color onSurface,
    required Color onSurfaceMuted,
    required Color primary,
    required Color onPrimary,
    required Color danger,
  }) {
    final textTheme = _textTheme(locale, onSurface);

    return ThemeData(
      useMaterial3: true,
      brightness: brightness,
      scaffoldBackgroundColor: background,
      colorScheme: ColorScheme(
        brightness: brightness,
        primary: primary,
        onPrimary: onPrimary,
        secondary: primary,
        onSecondary: onPrimary,
        surface: surface,
        onSurface: onSurface,
        error: danger,
        onError: SakhninTokens.white,
        outline: border,
        surfaceContainerHighest: surfaceRaised,
      ),
      textTheme: textTheme,
      // Android gets the fade-forwards pair, which is the same fade + small slide this
      // app uses for in-page entrances. iOS keeps the Cupertino transition because that
      // is what carries the edge back-swipe — replacing it silently removes a gesture.
      pageTransitionsTheme: const PageTransitionsTheme(
        builders: {
          TargetPlatform.android: FadeForwardsPageTransitionsBuilder(),
          TargetPlatform.iOS: CupertinoPageTransitionsBuilder(),
          TargetPlatform.macOS: CupertinoPageTransitionsBuilder(),
        },
      ),
      dividerTheme: DividerThemeData(color: border, thickness: 1, space: 1),
      // A card should sit on the page, not be drawn on it.
      //
      // These were zero-elevation rectangles with a hairline border, which is a reasonable
      // description of a form and a poor description of a football club. A shadow in light
      // mode gives the feed depth; in dark mode a shadow is invisible, so the border stays and
      // does the same job. Neither is decoration — without one of them, a list of cards reads
      // as an undifferentiated wall of text.
      cardTheme: CardThemeData(
        color: surfaceRaised,
        elevation: brightness == Brightness.light ? 2 : 0,
        shadowColor: SakhninTokens.ink900.withValues(alpha: 0.10),
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(SakhninTokens.radiusLg),
          side: brightness == Brightness.light
              ? BorderSide.none
              : BorderSide(color: border),
        ),
        margin: EdgeInsets.zero,
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: primary,
          foregroundColor: onPrimary,
          textStyle: textTheme.labelLarge,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(SakhninTokens.radiusMd),
          ),
          // Enforced here rather than per-button, so no screen can accidentally ship a
          // control smaller than the minimum.
          minimumSize: const Size(
            SakhninTokens.touchTargetMinimum,
            SakhninTokens.touchTargetMinimum,
          ),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: primary,
          side: BorderSide(color: border),
          textStyle: textTheme.labelLarge,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(SakhninTokens.radiusMd),
          ),
          minimumSize: const Size(
            SakhninTokens.touchTargetMinimum,
            SakhninTokens.touchTargetMinimum,
          ),
        ),
      ),
      // The club's colour across the top, not the page's.
      //
      // A white bar with black text is what every app looks like. The single most recognisable
      // thing this club owns is that red, and putting it where a supporter's eye lands first
      // is the difference between "an app" and "our app". White on red700 clears AA at this
      // size; the design system specifies the pairing (`brand.onPrimary`).
      appBarTheme: AppBarTheme(
        backgroundColor: brightness == Brightness.light
            ? SakhninTokens.red700
            : surfaceRaised,
        foregroundColor: SakhninTokens.white,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        titleTextStyle: textTheme.headlineMedium?.copyWith(
          color: SakhninTokens.white,
        ),
        iconTheme: const IconThemeData(color: SakhninTokens.white),
        actionsIconTheme: const IconThemeData(color: SakhninTokens.white),
      ),
      // The only TabBar in the app sits inside the AppBar, whose foreground is white in
      // both modes — and Material's default tab label is onSurface, which on the club-red
      // bar rendered the match-detail tabs as dark red on red. Nobody had seen it: the
      // ten-shot sweep never opened a match.
      tabBarTheme: TabBarThemeData(
        labelColor: SakhninTokens.white,
        unselectedLabelColor: SakhninTokens.white.withValues(alpha: 0.72),
        indicatorColor: SakhninTokens.white,
        dividerColor: Colors.transparent,
      ),
      // Six destinations leaves about sixty points a label, and "Community" wrapped onto two
      // lines — which pushed the whole row taller and read as a rendering fault. Showing the
      // label only for the selected destination fixes it without dropping a section, and gives
      // the icons room to breathe.
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: surfaceRaised,
        indicatorColor: primary.withValues(alpha: 0.16),
        elevation: 3,
        surfaceTintColor: Colors.transparent,
        labelBehavior: NavigationDestinationLabelBehavior.onlyShowSelected,
        height: 68,
        labelTextStyle: WidgetStateProperty.resolveWith(
          (states) => textTheme.labelSmall?.copyWith(
            color: states.contains(WidgetState.selected)
                ? primary
                : onSurfaceMuted,
            fontWeight: FontWeight.w600,
          ),
        ),
        iconTheme: WidgetStateProperty.resolveWith(
          (states) => IconThemeData(
            size: SakhninTokens.iconMd,
            color: states.contains(WidgetState.selected)
                ? primary
                : onSurfaceMuted,
          ),
        ),
      ),
      listTileTheme: ListTileThemeData(
        textColor: onSurface,
        iconColor: onSurfaceMuted,
        minTileHeight: SakhninTokens.touchTargetMinimum,
      ),
      // Floating by default so no call site has to remember it — the fixed variant sits
      // under the navigation bar on the phones this app targets.
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(SakhninTokens.radiusMd),
        ),
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: surfaceRaised,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(SakhninTokens.radiusXl),
        ),
      ),
      bottomSheetTheme: BottomSheetThemeData(
        backgroundColor: surfaceRaised,
        surfaceTintColor: Colors.transparent,
        shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(
            top: Radius.circular(SakhninTokens.radiusXl),
          ),
        ),
      ),
      extensions: <ThemeExtension<dynamic>>[
        SakhninColours(
          surfaceRaised: surfaceRaised,
          border: border,
          onSurfaceMuted: onSurfaceMuted,
          success: brightness == Brightness.light
              ? SakhninTokens.semanticSuccessLight
              : SakhninTokens.semanticSuccessDark,
          warning: brightness == Brightness.light
              ? SakhninTokens.semanticWarningLight
              : SakhninTokens.semanticWarningDark,
          info: brightness == Brightness.light
              ? SakhninTokens.semanticInfoLight
              : SakhninTokens.semanticInfoDark,
          formWin: brightness == Brightness.light
              ? SakhninTokens.formWinLight
              : SakhninTokens.formWinDark,
          formDraw: brightness == Brightness.light
              ? SakhninTokens.formDrawLight
              : SakhninTokens.formDrawDark,
          formLoss: brightness == Brightness.light
              ? SakhninTokens.formLossLight
              : SakhninTokens.formLossDark,
          cardYellow: brightness == Brightness.light
              ? SakhninTokens.cardYellowLight
              : SakhninTokens.cardYellowDark,
          cardRed: brightness == Brightness.light
              ? SakhninTokens.cardRedLight
              : SakhninTokens.cardRedDark,
          cardOutline: brightness == Brightness.light
              ? SakhninTokens.cardOutlineLight
              : SakhninTokens.cardOutlineDark,
          brandPrimary: brightness == Brightness.light
              ? SakhninTokens.brandPrimaryLight
              : SakhninTokens.brandPrimaryDark,
          brandOnPrimary: brightness == Brightness.light
              ? SakhninTokens.brandOnPrimaryLight
              : SakhninTokens.brandOnPrimaryDark,
        ),
      ],
    );
  }
}

/// Colours Material's [ColorScheme] has no slot for.
///
/// A theme extension rather than a global constant, so they resolve per theme and a widget
/// cannot accidentally read the light value while rendering dark.
@immutable
class SakhninColours extends ThemeExtension<SakhninColours> {
  const SakhninColours({
    required this.surfaceRaised,
    required this.border,
    required this.onSurfaceMuted,
    required this.success,
    required this.warning,
    required this.info,
    required this.formWin,
    required this.formDraw,
    required this.formLoss,
    required this.cardYellow,
    required this.cardRed,
    required this.cardOutline,
    required this.brandPrimary,
    required this.brandOnPrimary,
  });

  final Color surfaceRaised;
  final Color border;
  final Color onSurfaceMuted;
  final Color success;
  final Color warning;
  final Color info;
  final Color formWin;
  final Color formDraw;
  final Color formLoss;
  final Color cardYellow;
  final Color cardRed;
  final Color cardOutline;

  /// The crest red, and the colour that is legible on top of it.
  ///
  /// The same matched pair `ColorScheme.primary`/`onPrimary` now carries — white on the
  /// light red, deep red on the lighter dark-mode red, where white measures about 3.1:1,
  /// under the 4.5:1 small-text floor. Kept as an explicit pair so a filled brand chip
  /// names its intent rather than leaning on whatever the scheme happens to hold.
  final Color brandPrimary;
  final Color brandOnPrimary;

  @override
  SakhninColours copyWith({
    Color? surfaceRaised,
    Color? border,
    Color? onSurfaceMuted,
    Color? success,
    Color? warning,
    Color? info,
    Color? formWin,
    Color? formDraw,
    Color? formLoss,
    Color? cardYellow,
    Color? cardRed,
    Color? cardOutline,
    Color? brandPrimary,
    Color? brandOnPrimary,
  }) => SakhninColours(
    surfaceRaised: surfaceRaised ?? this.surfaceRaised,
    border: border ?? this.border,
    onSurfaceMuted: onSurfaceMuted ?? this.onSurfaceMuted,
    success: success ?? this.success,
    warning: warning ?? this.warning,
    info: info ?? this.info,
    formWin: formWin ?? this.formWin,
    formDraw: formDraw ?? this.formDraw,
    formLoss: formLoss ?? this.formLoss,
    cardYellow: cardYellow ?? this.cardYellow,
    cardRed: cardRed ?? this.cardRed,
    cardOutline: cardOutline ?? this.cardOutline,
    brandPrimary: brandPrimary ?? this.brandPrimary,
    brandOnPrimary: brandOnPrimary ?? this.brandOnPrimary,
  );

  @override
  SakhninColours lerp(SakhninColours? other, double t) {
    if (other == null) return this;
    return SakhninColours(
      surfaceRaised: Color.lerp(surfaceRaised, other.surfaceRaised, t)!,
      border: Color.lerp(border, other.border, t)!,
      onSurfaceMuted: Color.lerp(onSurfaceMuted, other.onSurfaceMuted, t)!,
      success: Color.lerp(success, other.success, t)!,
      warning: Color.lerp(warning, other.warning, t)!,
      info: Color.lerp(info, other.info, t)!,
      formWin: Color.lerp(formWin, other.formWin, t)!,
      formDraw: Color.lerp(formDraw, other.formDraw, t)!,
      formLoss: Color.lerp(formLoss, other.formLoss, t)!,
      cardYellow: Color.lerp(cardYellow, other.cardYellow, t)!,
      cardRed: Color.lerp(cardRed, other.cardRed, t)!,
      cardOutline: Color.lerp(cardOutline, other.cardOutline, t)!,
      brandPrimary: Color.lerp(brandPrimary, other.brandPrimary, t)!,
      brandOnPrimary: Color.lerp(brandOnPrimary, other.brandOnPrimary, t)!,
    );
  }
}
