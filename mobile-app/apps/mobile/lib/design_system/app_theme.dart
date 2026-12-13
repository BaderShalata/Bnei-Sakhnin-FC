// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/cupertino.dart' show CupertinoPageTransitionsBuilder;
// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show SystemUiOverlayStyle;
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

/// Builds the Flutter theme from the design tokens.
///
/// Nothing in this file invents a value. Every colour, size, radius and duration comes
/// from `SakhninTokens`, which is generated from `packages/design-tokens/tokens.json`.
/// A literal here would be a value the admin dashboard does not share, and that is how
/// two platforms end up with different reds.
///
/// The theme is the Floodlight & Tifo world (see `floodlight.dart` for the contract): the
/// page is the stand — sunlit concrete by day, stand black at night — and the top of every
/// screen is the club's lit red field. That is a Committed colour strategy, and it is set
/// here rather than per screen so a screen nobody has redesigned yet still moves into the
/// world: its app bar turns field red, its cards sit on concrete, its buttons are lacquer.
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

  /// All fifteen Material slots, each in the script's own family.
  ///
  /// This used to define twelve. The other three — `displaySmall`, `headlineSmall`,
  /// `titleSmall` — fell through to Material's default typography, which is Roboto with
  /// none of the script corrections, and ten call sites in the shop and the community were
  /// rendering Arabic product names and post titles in it. Display moments (the three
  /// `display` slots and the small headline) carry the heavy weights; body text never does.
  static TextTheme _textTheme(Locale locale, Color onSurface) {
    TextStyle style(double size, double lineHeight, int weight) => _style(
      size: size,
      lineHeight: lineHeight,
      weight: weight,
      locale: locale,
      colour: onSurface,
    );

    return TextTheme(
      displayLarge: style(
        SakhninTokens.fontSizeDisplayLg,
        SakhninTokens.lineHeightDisplayLg,
        SakhninTokens.fontWeightDisplayLg,
      ),
      displayMedium: style(
        SakhninTokens.fontSizeDisplayMd,
        SakhninTokens.lineHeightDisplayMd,
        SakhninTokens.fontWeightDisplayMd,
      ),
      // The heading-xl size at display weight: a display moment that has to fit a phone.
      displaySmall: style(
        SakhninTokens.fontSizeHeadingXl,
        SakhninTokens.lineHeightHeadingXl,
        SakhninTokens.fontWeightDisplayMd,
      ),
      headlineLarge: style(
        SakhninTokens.fontSizeHeadingXl,
        SakhninTokens.lineHeightHeadingXl,
        SakhninTokens.fontWeightHeadingXl,
      ),
      headlineMedium: style(
        SakhninTokens.fontSizeHeadingLg,
        SakhninTokens.lineHeightHeadingLg,
        SakhninTokens.fontWeightHeadingLg,
      ),
      // heading-md at headline weight: section headings and dialog titles, which want
      // to read as headings rather than as the bolder end of a title.
      headlineSmall: style(
        SakhninTokens.fontSizeHeadingMd,
        SakhninTokens.lineHeightHeadingMd,
        SakhninTokens.fontWeightHeadingLg,
      ),
      titleLarge: style(
        SakhninTokens.fontSizeHeadingMd,
        SakhninTokens.lineHeightHeadingMd,
        SakhninTokens.fontWeightHeadingMd,
      ),
      titleMedium: style(
        SakhninTokens.fontSizeHeadingSm,
        SakhninTokens.lineHeightHeadingSm,
        SakhninTokens.fontWeightHeadingSm,
      ),
      titleSmall: style(
        SakhninTokens.fontSizeLabelLg,
        SakhninTokens.lineHeightLabelLg,
        SakhninTokens.fontWeightLabelLg,
      ),
      bodyLarge: style(
        SakhninTokens.fontSizeBodyLg,
        SakhninTokens.lineHeightBodyLg,
        SakhninTokens.fontWeightBodyLg,
      ),
      bodyMedium: style(
        SakhninTokens.fontSizeBodyMd,
        SakhninTokens.lineHeightBodyMd,
        SakhninTokens.fontWeightBodyMd,
      ),
      bodySmall: style(
        SakhninTokens.fontSizeBodySm,
        SakhninTokens.lineHeightBodySm,
        SakhninTokens.fontWeightBodySm,
      ),
      labelLarge: style(
        SakhninTokens.fontSizeLabelLg,
        SakhninTokens.lineHeightLabelLg,
        SakhninTokens.fontWeightLabelLg,
      ),
      labelMedium: style(
        SakhninTokens.fontSizeLabelMd,
        SakhninTokens.lineHeightLabelMd,
        SakhninTokens.fontWeightLabelMd,
      ),
      labelSmall: style(
        SakhninTokens.fontSizeLabelSm,
        SakhninTokens.lineHeightLabelSm,
        SakhninTokens.fontWeightLabelSm,
      ),
    );
  }

  static ThemeData light(Locale locale) => _build(locale, _World.day);

  static ThemeData dark(Locale locale) => _build(locale, _World.night);

  static ThemeData _build(Locale locale, _World w) {
    final day = w.brightness == Brightness.light;
    final text = _textTheme(locale, w.onSurface);
    final radiusMd = BorderRadius.circular(SakhninTokens.radiusMd);
    const touch = Size(
      SakhninTokens.touchTargetMinimum,
      SakhninTokens.touchTargetMinimum,
    );

    final scheme = ColorScheme(
      brightness: w.brightness,
      primary: w.primary,
      onPrimary: w.onPrimary,
      primaryContainer: w.tint,
      onPrimaryContainer: w.onTint,
      // Secondary and tertiary are the primary again, on purpose. A Committed strategy
      // has one colour; a second hue invented to fill Material's slots would be the
      // first thing on screen that is not the club's.
      secondary: w.primary,
      onSecondary: w.onPrimary,
      secondaryContainer: w.tint,
      onSecondaryContainer: w.onTint,
      tertiary: w.primary,
      onTertiary: w.onPrimary,
      tertiaryContainer: w.tint,
      onTertiaryContainer: w.onTint,
      error: w.danger,
      onError: w.onDanger,
      // A tint, not a solid block. In an app whose brand is red, a solid red notice is
      // indistinguishable from a brand surface; the tinted container with the danger ink
      // reads as a warning, and both pairs clear 4.5:1.
      errorContainer: w.dangerTint,
      onErrorContainer: w.onDangerTint,
      surface: w.page,
      onSurface: w.onSurface,
      onSurfaceVariant: w.onSurfaceMuted,
      surfaceDim: day ? w.highest : w.page,
      surfaceBright: day ? w.raised : w.highest,
      // By day everything raised is white on the concrete; at night elevation is tone,
      // each step a little lighter than the stand it sits on.
      surfaceContainerLowest: day ? w.raised : w.page,
      surfaceContainerLow: day ? w.raised : w.surfaceLow,
      surfaceContainer: day ? w.raised : w.surfaceLow,
      surfaceContainerHigh: w.raised,
      surfaceContainerHighest: w.highest,
      outline: w.outline,
      outlineVariant: w.border,
      shadow: SakhninTokens.ink900,
      scrim: SakhninTokens.standPageDark,
      inverseSurface: w.inverse,
      onInverseSurface: w.onInverse,
      inversePrimary: w.inverseAction,
      // Material 3 tints raised surfaces with the primary. Here that would wash every
      // card and sheet pink; elevation is shadow by day and tone at night instead.
      surfaceTint: Colors.transparent,
    );

    OutlineInputBorder inputBorder(Color colour, {double width = 1}) =>
        OutlineInputBorder(
          borderRadius: radiusMd,
          borderSide: BorderSide(color: colour, width: width),
        );

    return ThemeData(
      useMaterial3: true,
      brightness: w.brightness,
      colorScheme: scheme,
      // The family on ThemeData as well as on every text style, so text Material draws
      // from its own defaults (a tooltip, a date picker) is not quietly Roboto.
      fontFamily: fontFamilyFor(locale),
      fontFamilyFallback: fontFallbackFor(locale),
      textTheme: text,
      scaffoldBackgroundColor: w.page,
      canvasColor: w.page,
      cardColor: w.raised,
      dividerColor: w.border,
      hintColor: w.onSurfaceMuted,
      shadowColor: SakhninTokens.ink900,
      iconTheme: IconThemeData(color: w.onSurface, size: SakhninTokens.iconMd),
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
      // The lit field across the top of every screen, in both themes.
      //
      // At night this used to be a raised grey bar, which put the one colour the club
      // owns nowhere on a dark screen. The night field is the same red under floodlights
      // (red.700 deepening to red.900), and white on it clears AA with room to spare.
      //
      // A theme can only give an app bar one flat colour, so this is the field's top — a
      // screen that adds `flexibleSpace: const LitField()` gets the lacquer, the sheen and
      // the seat rows, and joins a field below it without a seam. The status-bar icons
      // are stated rather than estimated from the colour; only the status bar is touched,
      // so Android's navigation bar keeps the app's own setting.
      appBarTheme: AppBarThemeData(
        backgroundColor: w.fieldTop,
        foregroundColor: w.onField,
        elevation: 0,
        scrolledUnderElevation: 0,
        surfaceTintColor: Colors.transparent,
        shadowColor: Colors.transparent,
        centerTitle: false,
        titleTextStyle: text.headlineMedium?.copyWith(color: w.onField),
        toolbarTextStyle: text.bodyMedium?.copyWith(color: w.onField),
        iconTheme: IconThemeData(color: w.onField, size: SakhninTokens.iconMd),
        actionsIconTheme: IconThemeData(
          color: w.onField,
          size: SakhninTokens.iconMd,
        ),
        systemOverlayStyle: const SystemUiOverlayStyle(
          statusBarColor: Colors.transparent,
          statusBarIconBrightness: Brightness.light,
          statusBarBrightness: Brightness.dark,
        ),
      ),
      // The only TabBar in the app sits inside the AppBar, whose foreground is white in
      // both modes — and Material's default tab label is onSurface, which on the club-red
      // bar rendered the match-detail tabs as dark red on red. Nobody had seen it: the
      // ten-shot sweep never opened a match.
      tabBarTheme: TabBarThemeData(
        labelColor: w.onField,
        unselectedLabelColor: w.onFieldMuted,
        labelStyle: text.labelLarge,
        unselectedLabelStyle: text.labelLarge,
        indicatorColor: w.onField,
        dividerColor: Colors.transparent,
      ),
      // A card is a seat on the concrete: white with a soft shadow that has a direction
      // (the light is overhead), never a zero-offset glow. At night a shadow is invisible
      // on stand black, so elevation is a lighter tone instead and nothing is outlined.
      cardTheme: CardThemeData(
        color: w.raised,
        elevation: day ? 1 : 0,
        shadowColor: day
            ? SakhninTokens.ink900.withValues(alpha: 0.4)
            : Colors.transparent,
        surfaceTintColor: Colors.transparent,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(SakhninTokens.radiusLg),
        ),
      ),
      listTileTheme: ListTileThemeData(
        textColor: w.onSurface,
        iconColor: w.onSurfaceMuted,
        selectedColor: w.primary,
        titleTextStyle: text.bodyLarge,
        subtitleTextStyle: text.bodySmall?.copyWith(color: w.onSurfaceMuted),
        leadingAndTrailingTextStyle: text.labelLarge?.copyWith(
          color: w.onSurfaceMuted,
        ),
        // A seat row: one comfortable thumb's height, the content inset to the gutter.
        minTileHeight: SakhninTokens.touchTargetMinimum + SakhninTokens.space2,
        minVerticalPadding: SakhninTokens.space2,
        contentPadding: const EdgeInsetsDirectional.symmetric(
          horizontal: SakhninTokens.space4,
        ),
        horizontalTitleGap: SakhninTokens.space3,
        minLeadingWidth: SakhninTokens.iconMd,
      ),
      dividerTheme: DividerThemeData(color: w.border, thickness: 1, space: 1),
      // Chips are small cards, cut like the tifo's: a tight radius, not a pill. Selected
      // is the club red with the light label, and keeps its checkmark so the state is
      // never carried by colour alone.
      chipTheme: ChipThemeData(
        color: WidgetStateProperty.resolveWith((states) {
          if (states.contains(WidgetState.disabled)) return w.highest;
          if (states.contains(WidgetState.selected)) return w.primary;
          return w.raised;
        }),
        side: WidgetStateBorderSide.resolveWith(
          (states) => states.contains(WidgetState.selected)
              ? const BorderSide(color: Colors.transparent)
              : BorderSide(color: w.border),
        ),
        labelStyle: text.labelLarge?.copyWith(
          color: WidgetStateColor.resolveWith((states) {
            if (states.contains(WidgetState.disabled)) return w.onSurfaceMuted;
            if (states.contains(WidgetState.selected)) return w.onPrimary;
            return w.onSurface;
          }),
        ),
        checkmarkColor: w.onPrimary,
        iconTheme: IconThemeData(
          color: w.onSurfaceMuted,
          size: SakhninTokens.iconSm,
        ),
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        pressElevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(SakhninTokens.radiusSm),
        ),
      ),
      // The primary button is lacquer, not flat paint: the field's red, lit from above.
      //
      // `backgroundBuilder` paints it through an `Ink`, so the splash still lands on top
      // of the colour instead of underneath it. Pressed, the light goes out of the top and
      // the button sits at its deep end. At night the lacquer is the dark-theme primary
      // pair — the light reds with the deep-red label — because the night field's own reds
      // would vanish against stand black.
      //
      // The lacquer carries the button's own corner radius. `FilledButton` passes
      // `Clip.none` to its Material, so nothing clips what the builder paints: without the
      // radius here the lacquer had square corners over a rounded button.
      //
      // The theme style applies to `FilledButton.tonal` too (Flutter gives both variants
      // one theme). Nothing in the app uses tonal; if something starts to, give it a style
      // of its own.
      filledButtonTheme: FilledButtonThemeData(
        style: ButtonStyle(
          backgroundColor: WidgetStateProperty.resolveWith(
            (states) =>
                states.contains(WidgetState.disabled) ? w.highest : w.primary,
          ),
          foregroundColor: WidgetStateProperty.resolveWith(
            (states) => states.contains(WidgetState.disabled)
                ? w.onSurfaceMuted
                : w.onPrimary,
          ),
          overlayColor: WidgetStateProperty.resolveWith((states) {
            if (states.contains(WidgetState.pressed)) {
              return w.onPrimary.withValues(alpha: 0.12);
            }
            if (states.contains(WidgetState.hovered) ||
                states.contains(WidgetState.focused)) {
              return w.onPrimary.withValues(alpha: 0.08);
            }
            return null;
          }),
          backgroundBuilder: (context, states, child) {
            if (states.contains(WidgetState.disabled)) {
              return child ?? const SizedBox.shrink();
            }
            final pressed = states.contains(WidgetState.pressed);
            return Ink(
              decoration: BoxDecoration(
                borderRadius: radiusMd,
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  // The first stop is the rim light: the top edge of the lacquer
                  // catching the floodlights, a few points deep and gone. Lit, not
                  // glazed — there is no gloss band across the middle.
                  colors: pressed
                      ? [w.lacquerBottom, w.lacquerBottom]
                      : [
                          Color.alphaBlend(w.lacquerRim, w.lacquerTop),
                          w.lacquerTop,
                          w.lacquerBottom,
                        ],
                  stops: pressed ? null : const [0, 0.08, 1],
                ),
              ),
              child: child,
            );
          },
          textStyle: WidgetStatePropertyAll(text.labelLarge),
          // Enforced here rather than per-button, so no screen can accidentally ship a
          // control smaller than the minimum.
          minimumSize: const WidgetStatePropertyAll(touch),
          padding: const WidgetStatePropertyAll(
            EdgeInsetsDirectional.symmetric(horizontal: SakhninTokens.space5),
          ),
          shape: WidgetStatePropertyAll(
            RoundedRectangleBorder(borderRadius: radiusMd),
          ),
          elevation: const WidgetStatePropertyAll(0),
        ),
      ),
      // Secondary actions are the same shape and size as the primary, drawn in the
      // primary's own colour with a softened rule — one family, two weights.
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: ButtonStyle(
          foregroundColor: WidgetStateProperty.resolveWith(
            (states) => states.contains(WidgetState.disabled)
                ? w.onSurfaceMuted
                : w.primary,
          ),
          overlayColor: WidgetStateProperty.resolveWith(
            (states) => states.contains(WidgetState.pressed)
                ? w.primary.withValues(alpha: 0.10)
                : null,
          ),
          side: WidgetStateProperty.resolveWith(
            (states) => BorderSide(
              color: states.contains(WidgetState.disabled)
                  ? w.border
                  : w.primary.withValues(alpha: 0.45),
            ),
          ),
          textStyle: WidgetStatePropertyAll(text.labelLarge),
          minimumSize: const WidgetStatePropertyAll(touch),
          padding: const WidgetStatePropertyAll(
            EdgeInsetsDirectional.symmetric(horizontal: SakhninTokens.space5),
          ),
          shape: WidgetStatePropertyAll(
            RoundedRectangleBorder(borderRadius: radiusMd),
          ),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: ButtonStyle(
          foregroundColor: WidgetStateProperty.resolveWith(
            (states) => states.contains(WidgetState.disabled)
                ? w.onSurfaceMuted
                : w.primary,
          ),
          textStyle: WidgetStatePropertyAll(text.labelLarge),
          minimumSize: const WidgetStatePropertyAll(touch),
          shape: WidgetStatePropertyAll(
            RoundedRectangleBorder(borderRadius: radiusMd),
          ),
        ),
      ),
      segmentedButtonTheme: SegmentedButtonThemeData(
        style: ButtonStyle(
          backgroundColor: WidgetStateProperty.resolveWith(
            (states) => states.contains(WidgetState.selected)
                ? w.tint
                : Colors.transparent,
          ),
          foregroundColor: WidgetStateProperty.resolveWith((states) {
            if (states.contains(WidgetState.disabled)) return w.onSurfaceMuted;
            if (states.contains(WidgetState.selected)) return w.onTint;
            return w.onSurface;
          }),
          side: WidgetStatePropertyAll(BorderSide(color: w.outline)),
          textStyle: WidgetStatePropertyAll(text.labelLarge),
          minimumSize: const WidgetStatePropertyAll(touch),
          shape: WidgetStatePropertyAll(
            RoundedRectangleBorder(borderRadius: radiusMd),
          ),
        ),
      ),
      floatingActionButtonTheme: FloatingActionButtonThemeData(
        backgroundColor: w.primary,
        foregroundColor: w.onPrimary,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(SakhninTokens.radiusLg),
        ),
      ),
      // Inputs are filled seats with a rule that clears 3:1 against the page — the
      // boundary of a field a supporter must find is not decoration. Focus is the primary
      // at double weight; an error is the danger colour, in the label as well as the rule.
      inputDecorationTheme: InputDecorationThemeData(
        filled: true,
        fillColor: day ? w.raised : w.surfaceLow,
        border: inputBorder(w.outline),
        enabledBorder: inputBorder(w.outline),
        disabledBorder: inputBorder(w.border),
        focusedBorder: inputBorder(w.primary, width: 2),
        errorBorder: inputBorder(w.danger),
        focusedErrorBorder: inputBorder(w.danger, width: 2),
        labelStyle: text.bodyLarge?.copyWith(color: w.onSurfaceMuted),
        floatingLabelStyle: WidgetStateTextStyle.resolveWith(
          (states) => text.bodyMedium!.copyWith(
            color: states.contains(WidgetState.error)
                ? w.danger
                : states.contains(WidgetState.focused)
                ? w.primary
                : w.onSurfaceMuted,
          ),
        ),
        hintStyle: text.bodyLarge?.copyWith(color: w.onSurfaceMuted),
        helperStyle: text.bodySmall?.copyWith(color: w.onSurfaceMuted),
        errorStyle: text.bodySmall?.copyWith(color: w.danger),
        prefixIconColor: w.onSurfaceMuted,
        suffixIconColor: w.onSurfaceMuted,
      ),
      // Floating by default so no call site has to remember it — the fixed variant sits
      // under the navigation bar on the phones this app targets. Inverse in both themes,
      // so a message is the one surface on screen that does not match the page.
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        backgroundColor: w.inverse,
        contentTextStyle: text.bodyMedium?.copyWith(color: w.onInverse),
        actionTextColor: w.inverseAction,
        closeIconColor: w.onInverse,
        shape: RoundedRectangleBorder(borderRadius: radiusMd),
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: w.raised,
        surfaceTintColor: Colors.transparent,
        barrierColor: SakhninTokens.standPageDark.withValues(alpha: 0.55),
        titleTextStyle: text.headlineSmall,
        contentTextStyle: text.bodyMedium?.copyWith(color: w.onSurfaceMuted),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(SakhninTokens.radiusXl),
        ),
      ),
      bottomSheetTheme: BottomSheetThemeData(
        backgroundColor: day ? w.raised : w.surfaceLow,
        modalBackgroundColor: day ? w.raised : w.surfaceLow,
        surfaceTintColor: Colors.transparent,
        modalBarrierColor: SakhninTokens.standPageDark.withValues(alpha: 0.55),
        dragHandleColor: w.outline,
        clipBehavior: Clip.antiAlias,
        shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(
            top: Radius.circular(SakhninTokens.radiusXl),
          ),
        ),
      ),
      popupMenuTheme: PopupMenuThemeData(
        color: w.raised,
        surfaceTintColor: Colors.transparent,
        textStyle: text.bodyLarge,
        shape: RoundedRectangleBorder(borderRadius: radiusMd),
      ),
      tooltipTheme: TooltipThemeData(
        decoration: BoxDecoration(
          color: w.inverse,
          borderRadius: BorderRadius.circular(SakhninTokens.radiusSm),
        ),
        textStyle: text.bodySmall?.copyWith(color: w.onInverse),
      ),
      progressIndicatorTheme: ProgressIndicatorThemeData(
        color: w.primary,
        linearTrackColor: w.tint,
        circularTrackColor: Colors.transparent,
        refreshBackgroundColor: w.raised,
      ),
      // Kept in the world for any screen still on the stock bar; the floating stand rail
      // (see `floodlight.dart`) is the shell's navigation. Labels show for the selected
      // destination only, which is what kept six of them from wrapping.
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: w.rail,
        indicatorColor: w.tint,
        elevation: day ? 3 : 0,
        shadowColor: SakhninTokens.ink900.withValues(alpha: 0.4),
        surfaceTintColor: Colors.transparent,
        height: SakhninTokens.railHeight,
        labelBehavior: NavigationDestinationLabelBehavior.onlyShowSelected,
        labelTextStyle: WidgetStateProperty.resolveWith(
          (states) => text.labelSmall?.copyWith(
            color: states.contains(WidgetState.selected)
                ? w.primary
                : w.onSurfaceMuted,
          ),
        ),
        iconTheme: WidgetStateProperty.resolveWith(
          (states) => IconThemeData(
            size: SakhninTokens.iconMd,
            color: states.contains(WidgetState.selected)
                ? w.onTint
                : w.onSurfaceMuted,
          ),
        ),
      ),
      extensions: <ThemeExtension<dynamic>>[
        SakhninColours(
          surfaceRaised: w.raised,
          border: w.border,
          onSurfaceMuted: w.onSurfaceMuted,
          success: day
              ? SakhninTokens.semanticSuccessLight
              : SakhninTokens.semanticSuccessDark,
          warning: day
              ? SakhninTokens.semanticWarningLight
              : SakhninTokens.semanticWarningDark,
          info: day
              ? SakhninTokens.semanticInfoLight
              : SakhninTokens.semanticInfoDark,
          formWin: day ? SakhninTokens.formWinLight : SakhninTokens.formWinDark,
          formDraw: day
              ? SakhninTokens.formDrawLight
              : SakhninTokens.formDrawDark,
          formLoss: day
              ? SakhninTokens.formLossLight
              : SakhninTokens.formLossDark,
          cardYellow: day
              ? SakhninTokens.cardYellowLight
              : SakhninTokens.cardYellowDark,
          cardRed: day ? SakhninTokens.cardRedLight : SakhninTokens.cardRedDark,
          cardOutline: day
              ? SakhninTokens.cardOutlineLight
              : SakhninTokens.cardOutlineDark,
          brandPrimary: day
              ? SakhninTokens.brandPrimaryLight
              : SakhninTokens.brandPrimaryDark,
          brandOnPrimary: day
              ? SakhninTokens.brandOnPrimaryLight
              : SakhninTokens.brandOnPrimaryDark,
          page: w.page,
          fieldTop: w.fieldTop,
          fieldBottom: w.fieldBottom,
          onField: w.onField,
          onFieldMuted: w.onFieldMuted,
          fieldHairline: w.fieldHairline,
          sheen: w.sheen,
          beam: w.beam,
          railSurface: w.rail,
        ),
      ],
    );
  }
}

/// The world's colours for one brightness, resolved from the tokens once.
///
/// Day is the stand in the sun; night is the stand under floodlights. Every pair here is
/// a token pair; the only arithmetic is the opacity the tokens name for the sheen and the
/// seat-row hairlines, applied where the colour is resolved so no widget repeats it.
@immutable
class _World {
  const _World({
    required this.brightness,
    required this.page,
    required this.surfaceLow,
    required this.raised,
    required this.highest,
    required this.rail,
    required this.border,
    required this.outline,
    required this.onSurface,
    required this.onSurfaceMuted,
    required this.primary,
    required this.onPrimary,
    required this.tint,
    required this.onTint,
    required this.danger,
    required this.onDanger,
    required this.dangerTint,
    required this.onDangerTint,
    required this.fieldTop,
    required this.fieldBottom,
    required this.onField,
    required this.onFieldMuted,
    required this.fieldHairline,
    required this.sheen,
    required this.beam,
    required this.inverse,
    required this.onInverse,
    required this.inverseAction,
    required this.lacquerTop,
    required this.lacquerBottom,
    required this.lacquerRim,
  });

  final Brightness brightness;

  /// The stand: sunlit concrete, or stand black.
  final Color page;
  final Color surfaceLow;
  final Color raised;
  final Color highest;
  final Color rail;

  /// Hairlines and dividers.
  final Color border;

  /// Boundaries a supporter has to find (inputs, unselected checkboxes): 3:1 or better.
  final Color outline;
  final Color onSurface;
  final Color onSurfaceMuted;
  final Color primary;
  final Color onPrimary;

  /// The primary's quiet container and the ink that reads on it.
  final Color tint;
  final Color onTint;
  final Color danger;
  final Color onDanger;
  final Color dangerTint;
  final Color onDangerTint;
  final Color fieldTop;
  final Color fieldBottom;
  final Color onField;
  final Color onFieldMuted;
  final Color fieldHairline;
  final Color sheen;
  final Color beam;
  final Color inverse;
  final Color onInverse;
  final Color inverseAction;

  /// The primary button's lacquer, top to bottom, and its rim light.
  final Color lacquerTop;
  final Color lacquerBottom;
  final Color lacquerRim;

  static final day = _World(
    brightness: Brightness.light,
    page: SakhninTokens.standPageLight,
    surfaceLow: SakhninTokens.surfaceRaisedLight,
    raised: SakhninTokens.surfaceRaisedLight,
    highest: SakhninTokens.ink100,
    rail: SakhninTokens.standRailLight,
    border: SakhninTokens.surfaceBorderLight,
    outline: SakhninTokens.ink500,
    onSurface: SakhninTokens.ink900,
    onSurfaceMuted: SakhninTokens.ink500,
    // red.600 rather than red.500 on concrete and white, where AAA contrast is needed.
    primary: SakhninTokens.brandPrimaryLight,
    onPrimary: SakhninTokens.brandOnPrimaryLight,
    tint: SakhninTokens.red100,
    onTint: SakhninTokens.red800,
    danger: SakhninTokens.semanticDangerLight,
    onDanger: SakhninTokens.white,
    dangerTint: SakhninTokens.red50,
    onDangerTint: SakhninTokens.semanticDangerLight,
    fieldTop: SakhninTokens.fieldTopLight,
    fieldBottom: SakhninTokens.fieldBottomLight,
    onField: SakhninTokens.fieldOnLight,
    onFieldMuted: SakhninTokens.fieldOnMutedLight,
    fieldHairline: SakhninTokens.fieldHairlineLight.withValues(
      alpha: SakhninTokens.opacityFieldHairlineLight,
    ),
    sheen: SakhninTokens.floodlightSheen.withValues(
      alpha: SakhninTokens.opacitySheenLight,
    ),
    beam: SakhninTokens.floodlightBeam,
    inverse: SakhninTokens.ink900,
    onInverse: SakhninTokens.white,
    inverseAction: SakhninTokens.red300,
    // The club red at the top, the AAA red at the base. The rim light is kept faint
    // enough that white still clears 4.5:1 on the red under it, the lightest point
    // (4.65:1); the club red carries more green and blue than a pure red, so it lightens
    // faster under white.
    lacquerTop: SakhninTokens.red500,
    lacquerBottom: SakhninTokens.red600,
    lacquerRim: SakhninTokens.white.withValues(alpha: 0.14),
  );

  static final night = _World(
    brightness: Brightness.dark,
    page: SakhninTokens.standPageDark,
    surfaceLow: SakhninTokens.surfaceBaseDark,
    raised: SakhninTokens.surfaceRaisedDark,
    highest: SakhninTokens.elevation3Dark,
    rail: SakhninTokens.standRailDark,
    border: SakhninTokens.surfaceBorderDark,
    outline: SakhninTokens.ink300,
    onSurface: SakhninTokens.white,
    onSurfaceMuted: SakhninTokens.ink300,
    // The crest red is too dark to read on a dark background; the scale provides
    // lighter steps precisely for this.
    primary: SakhninTokens.brandPrimaryDark,
    // White on the lighter dark-mode red measures about 3.1:1, under the 4.5:1 floor.
    // The tokens ship a matched pair for exactly this; the scheme must carry it, or
    // every filled control inherits the failure.
    onPrimary: SakhninTokens.brandOnPrimaryDark,
    tint: SakhninTokens.red900,
    onTint: SakhninTokens.red100,
    danger: SakhninTokens.semanticDangerDark,
    onDanger: SakhninTokens.red900,
    dangerTint: SakhninTokens.red900,
    onDangerTint: SakhninTokens.semanticDangerDark,
    fieldTop: SakhninTokens.fieldTopDark,
    fieldBottom: SakhninTokens.fieldBottomDark,
    onField: SakhninTokens.fieldOnDark,
    onFieldMuted: SakhninTokens.fieldOnMutedDark,
    fieldHairline: SakhninTokens.fieldHairlineDark.withValues(
      alpha: SakhninTokens.opacityFieldHairlineDark,
    ),
    sheen: SakhninTokens.floodlightSheen.withValues(
      alpha: SakhninTokens.opacitySheenDark,
    ),
    beam: SakhninTokens.floodlightBeam,
    // A message at night is the one light surface on the stand, so it cannot be missed.
    inverse: SakhninTokens.ink100,
    onInverse: SakhninTokens.ink900,
    inverseAction: SakhninTokens.red600,
    // The dark-theme primary pair as lacquer: the deep-red label clears 4.9:1 at the
    // darker base and more at the top.
    lacquerTop: SakhninTokens.red300,
    lacquerBottom: SakhninTokens.red400,
    lacquerRim: SakhninTokens.white.withValues(alpha: 0.22),
  );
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
    required this.page,
    required this.fieldTop,
    required this.fieldBottom,
    required this.onField,
    required this.onFieldMuted,
    required this.fieldHairline,
    required this.sheen,
    required this.beam,
    required this.railSurface,
  });

  /// The colours of the nearest theme. Shorthand for
  /// `Theme.of(context).extension<SakhninColours>()!`.
  static SakhninColours of(BuildContext context) =>
      Theme.of(context).extension<SakhninColours>()!;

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

  /// The stand itself: sunlit concrete by day, stand black at night. Also the
  /// scaffold's background; named here for surfaces that must match the page exactly.
  final Color page;

  /// The lit field's lacquer, top and deep end. A [LitField] paints between them; a
  /// flat surface that must join a field without a seam uses [fieldTop].
  final Color fieldTop;
  final Color fieldBottom;

  /// Text and icons on a field, and secondary text there — tinted from the field's hue,
  /// never grey. Both clear 4.5:1 at the field's lightest point, under the sheen.
  final Color onField;
  final Color onFieldMuted;

  /// Seat-row hairlines across a field, with their opacity already applied.
  final Color fieldHairline;

  /// The floodlight sheen at its peak, opacity already applied. Fade it to transparent;
  /// never fill with it.
  final Color sheen;

  /// The floodlight itself, opaque: the intro's beams, the night field's shaft. The
  /// caller chooses the strength.
  final Color beam;

  /// The floating stand rail's surface.
  final Color railSurface;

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
    Color? page,
    Color? fieldTop,
    Color? fieldBottom,
    Color? onField,
    Color? onFieldMuted,
    Color? fieldHairline,
    Color? sheen,
    Color? beam,
    Color? railSurface,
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
    page: page ?? this.page,
    fieldTop: fieldTop ?? this.fieldTop,
    fieldBottom: fieldBottom ?? this.fieldBottom,
    onField: onField ?? this.onField,
    onFieldMuted: onFieldMuted ?? this.onFieldMuted,
    fieldHairline: fieldHairline ?? this.fieldHairline,
    sheen: sheen ?? this.sheen,
    beam: beam ?? this.beam,
    railSurface: railSurface ?? this.railSurface,
  );

  @override
  SakhninColours lerp(SakhninColours? other, double t) {
    if (other == null) return this;
    Color mix(Color a, Color b) => Color.lerp(a, b, t)!;
    return SakhninColours(
      surfaceRaised: mix(surfaceRaised, other.surfaceRaised),
      border: mix(border, other.border),
      onSurfaceMuted: mix(onSurfaceMuted, other.onSurfaceMuted),
      success: mix(success, other.success),
      warning: mix(warning, other.warning),
      info: mix(info, other.info),
      formWin: mix(formWin, other.formWin),
      formDraw: mix(formDraw, other.formDraw),
      formLoss: mix(formLoss, other.formLoss),
      cardYellow: mix(cardYellow, other.cardYellow),
      cardRed: mix(cardRed, other.cardRed),
      cardOutline: mix(cardOutline, other.cardOutline),
      brandPrimary: mix(brandPrimary, other.brandPrimary),
      brandOnPrimary: mix(brandOnPrimary, other.brandOnPrimary),
      page: mix(page, other.page),
      fieldTop: mix(fieldTop, other.fieldTop),
      fieldBottom: mix(fieldBottom, other.fieldBottom),
      onField: mix(onField, other.onField),
      onFieldMuted: mix(onFieldMuted, other.onFieldMuted),
      fieldHairline: mix(fieldHairline, other.fieldHairline),
      sheen: mix(sheen, other.sheen),
      beam: mix(beam, other.beam),
      railSurface: mix(railSurface, other.railSurface),
    );
  }
}
