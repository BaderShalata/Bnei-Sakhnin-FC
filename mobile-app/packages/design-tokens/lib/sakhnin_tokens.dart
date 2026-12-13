// GENERATED FILE — DO NOT EDIT.
//
// Source: packages/design-tokens/tokens.json
// Regenerate: npm run build -w @sakhnin/design-tokens
//
// Edits here are overwritten and will fail CI, which regenerates and diffs.

// ignore_for_file: constant_identifier_names

import 'dart:ui';

abstract final class SakhninTokens {
  const SakhninTokens._();

  // ---- Colour ----
  static const Color red50 = Color(0xFFFDF2F1);
  static const Color red100 = Color(0xFFFADFDC);
  static const Color red200 = Color(0xFFF4BDB7);
  static const Color red300 = Color(0xFFEB8A80);
  static const Color red400 = Color(0xFFE66453);
  static const Color red500 = Color(0xFFC3291C);
  static const Color red600 = Color(0xFFA3211A);
  static const Color red700 = Color(0xFF821A14);
  static const Color red800 = Color(0xFF62130F);
  static const Color red900 = Color(0xFF430D0A);
  static const Color ink50 = Color(0xFFF7F7F8);
  static const Color ink100 = Color(0xFFE9E9EF);
  static const Color ink200 = Color(0xFFD4D4DC);
  static const Color ink300 = Color(0xFFA1A1AE);
  static const Color ink500 = Color(0xFF5A5A66);
  static const Color ink700 = Color(0xFF2E2E36);
  static const Color ink900 = Color(0xFF121214);
  static const Color white = Color(0xFFFFFFFF);
  static const Color semanticSuccessLight = Color(0xFF0F7B3F);
  static const Color semanticSuccessDark = Color(0xFF3FD07E);
  static const Color semanticWarningLight = Color(0xFF8A5A00);
  static const Color semanticWarningDark = Color(0xFFF0B429);
  static const Color semanticDangerLight = Color(0xFFC11414);
  static const Color semanticDangerDark = Color(0xFFFF6B6B);
  static const Color semanticInfoLight = Color(0xFF0B5FA5);
  static const Color semanticInfoDark = Color(0xFF5BB3F0);
  static const Color surfaceBgLight = Color(0xFFFFFFFF);
  static const Color surfaceBgDark = Color(0xFF0E0E10);
  static const Color surfaceBaseLight = Color(0xFFF7F7F8);
  static const Color surfaceBaseDark = Color(0xFF1A1A1D);
  static const Color surfaceRaisedLight = Color(0xFFFFFFFF);
  static const Color surfaceRaisedDark = Color(0xFF232328);
  static const Color surfaceBorderLight = Color(0xFFE4E4EA);
  static const Color surfaceBorderDark = Color(0xFF2E2E36);
  static const Color formWinLight = Color(0xFF0F7B3F);
  static const Color formWinDark = Color(0xFF3FD07E);
  static const Color formDrawLight = Color(0xFF8A8A96);
  static const Color formDrawDark = Color(0xFFA1A1AE);
  static const Color formLossLight = Color(0xFFC11414);
  static const Color formLossDark = Color(0xFFFF6B6B);
  static const Color brandPrimaryLight = Color(0xFFA3211A);
  static const Color brandPrimaryDark = Color(0xFFE66453);
  static const Color brandOnPrimaryLight = Color(0xFFFFFFFF);
  static const Color brandOnPrimaryDark = Color(0xFF430D0A);
  static const Color cardYellowLight = Color(0xFFF5C518);
  static const Color cardYellowDark = Color(0xFFFFD84D);
  static const Color cardRedLight = Color(0xFFD32020);
  static const Color cardRedDark = Color(0xFFFF5A5A);
  static const Color cardOutlineLight = Color(0xFF121214);
  static const Color cardOutlineDark = Color(0xFF0E0E10);
  static const Color standPageLight = Color(0xFFF7F7F8);
  static const Color standPageDark = Color(0xFF0E0E10);
  static const Color standRailLight = Color(0xFFFFFFFF);
  static const Color standRailDark = Color(0xFF2A2A30);
  static const Color fieldTopLight = Color(0xFFC3291C);
  static const Color fieldTopDark = Color(0xFF821A14);
  static const Color fieldBottomLight = Color(0xFF62130F);
  static const Color fieldBottomDark = Color(0xFF430D0A);
  static const Color fieldOnLight = Color(0xFFFFFFFF);
  static const Color fieldOnDark = Color(0xFFFFFFFF);
  static const Color fieldOnMutedLight = Color(0xFFFDF2F1);
  static const Color fieldOnMutedDark = Color(0xFFFADFDC);
  static const Color fieldHairlineLight = Color(0xFF430D0A);
  static const Color fieldHairlineDark = Color(0xFFE8EEFF);
  static const Color floodlightSheen = Color(0xFFE8EEFF);
  static const Color floodlightBeam = Color(0xFFF5F8FF);
  static const Color crestArt = Color(0xFFD80000);

  // ---- Spacing ----
  static const double space0 = 0;
  static const double space1 = 4;
  static const double space2 = 8;
  static const double space3 = 12;
  static const double space4 = 16;
  static const double space5 = 20;
  static const double space6 = 24;
  static const double space8 = 32;
  static const double space10 = 40;
  static const double space12 = 48;
  static const double space16 = 64;
  static const double space20 = 80;

  // ---- Radius ----
  static const double radiusNone = 0;
  static const double radiusSm = 6;
  static const double radiusMd = 10;
  static const double radiusLg = 14;
  static const double radiusXl = 20;
  static const double radiusS2xl = 28;
  static const double radiusFull = 9999;

  // ---- Icon sizes ----
  static const double iconXs = 16;
  static const double iconSm = 20;
  static const double iconMd = 24;
  static const double iconLg = 32;
  static const double iconXl = 48;

  // ---- Touch target ----
  /// 48x48dp regardless of the icon inside. Exceeds Apple's 44pt guidance and matches Android's. Not negotiable — much usage is one-handed, in a crowd, at a stadium.
  static const double touchTargetMinimum = 48;

  // ---- Motion ----
  static const Duration durationInstant = Duration(milliseconds: 100);
  static const Duration durationFast = Duration(milliseconds: 180);
  static const Duration durationNormal = Duration(milliseconds: 250);
  static const Duration durationSlow = Duration(milliseconds: 400);
  static const Duration durationCelebration = Duration(milliseconds: 900);
  static const Duration durationTileTurn = Duration(milliseconds: 360);
  static const Duration durationDigitRoll = Duration(milliseconds: 180);
  static const Duration durationSeatGlide = Duration(milliseconds: 250);
  static const Duration durationIntroShort = Duration(milliseconds: 1300);
  static const Duration durationIntroFull = Duration(milliseconds: 5400);
  static const Duration durationReducedMotionCap = Duration(milliseconds: 100);

  // ---- Breakpoints ----
  static const double breakpointXs = 0;
  static const double breakpointSm = 360;
  static const double breakpointMd = 600;
  static const double breakpointLg = 905;
  static const double breakpointXl = 1240;
  static const double breakpointS2xl = 1440;

  // ---- Elevation ----
  static const List<Shadow> elevation0Light = <Shadow>[];
  static const List<Shadow> elevation1Light = <Shadow>[Shadow(color: Color(0x0F121214), offset: Offset(0, 1), blurRadius: 2)];
  static const List<Shadow> elevation2Light = <Shadow>[Shadow(color: Color(0x14121214), offset: Offset(0, 2), blurRadius: 8)];
  static const List<Shadow> elevation3Light = <Shadow>[Shadow(color: Color(0x1F121214), offset: Offset(0, 8), blurRadius: 24)];
  static const Color elevation3Dark = Color(0xFF2A2A30);
  static const List<Shadow> elevation4Light = <Shadow>[Shadow(color: Color(0x29121214), offset: Offset(0, 16), blurRadius: 40)];
  static const Color elevation4Dark = Color(0xFF32323A);

  // ---- Opacity ----
  static const double opacitySheenLight = 0.12;
  static const double opacitySheenDark = 0.2;
  static const double opacityFieldHairlineLight = 0.18;
  static const double opacityFieldHairlineDark = 0.05;
  static const double opacityBeam = 0.06;

  // ---- Tifo mosaic ----
  static const double tifoTile = 10;
  static const double tifoGutter = 2;
  static const double tifoRadius = 2;

  // ---- Stand rail ----
  static const double railHeight = 64;
  static const double railInset = 12;
  static const double railRadius = 24;
  static const double railSeatRadius = 16;
  static const double railElevation = 3;

  // ---- Type scale ----
  static const double fontSizeDisplayLg = 40;
  static const double lineHeightDisplayLg = 48;
  static const int fontWeightDisplayLg = 800;
  static const double fontSizeDisplayMd = 33;
  static const double lineHeightDisplayMd = 40;
  static const int fontWeightDisplayMd = 800;
  static const double fontSizeHeadingXl = 28;
  static const double lineHeightHeadingXl = 36;
  static const int fontWeightHeadingXl = 700;
  static const double fontSizeHeadingLg = 23;
  static const double lineHeightHeadingLg = 32;
  static const int fontWeightHeadingLg = 700;
  static const double fontSizeHeadingMd = 19;
  static const double lineHeightHeadingMd = 28;
  static const int fontWeightHeadingMd = 600;
  static const double fontSizeHeadingSm = 17;
  static const double lineHeightHeadingSm = 24;
  static const int fontWeightHeadingSm = 600;
  static const double fontSizeBodyLg = 17;
  static const double lineHeightBodyLg = 26;
  static const int fontWeightBodyLg = 400;
  static const double fontSizeBodyMd = 15;
  static const double lineHeightBodyMd = 22;
  static const int fontWeightBodyMd = 400;
  static const double fontSizeBodySm = 13;
  static const double lineHeightBodySm = 20;
  static const int fontWeightBodySm = 400;
  static const double fontSizeLabelLg = 15;
  static const double lineHeightLabelLg = 20;
  static const int fontWeightLabelLg = 600;
  static const double fontSizeLabelMd = 13;
  static const double lineHeightLabelMd = 16;
  static const int fontWeightLabelMd = 600;
  static const double fontSizeLabelSm = 11;
  static const double lineHeightLabelSm = 14;
  static const int fontWeightLabelSm = 600;
  static const double fontSizeCaption = 11;
  static const double lineHeightCaption = 16;
  static const int fontWeightCaption = 400;
  static const double fontSizeMonoMd = 15;
  static const double lineHeightMonoMd = 22;
  static const int fontWeightMonoMd = 500;
  static const double fontSizeScoreboardHero = 56;
  static const double lineHeightScoreboardHero = 60;
  static const int fontWeightScoreboardHero = 800;
  static const double fontSizeScoreboardCompact = 28;
  static const double lineHeightScoreboardCompact = 32;
  static const int fontWeightScoreboardCompact = 800;

  // ---- Per-script adjustments ----
  static const double arabicLineHeightMultiplier = 1.15;
  static const double arabicSizeMultiplier = 1.05;
  static const bool arabicAllowLetterSpacing = false;
  static const double hebrewLineHeightMultiplier = 1.08;
  static const double hebrewSizeMultiplier = 1;
  static const bool hebrewAllowLetterSpacing = true;
  static const double latinLineHeightMultiplier = 1;
  static const double latinSizeMultiplier = 1;
  static const bool latinAllowLetterSpacing = true;

  // ---- Font families ----
  static const List<String> fontFamilyArabic = <String>['Tajawal', 'Noto Sans Arabic', 'sans-serif'];
  static const List<String> fontFamilyHebrew = <String>['Assistant', 'Noto Sans Hebrew', 'sans-serif'];
  static const List<String> fontFamilyLatin = <String>['Inter', 'system-ui', 'sans-serif'];
  static const List<String> fontFamilyMono = <String>['JetBrains Mono', 'ui-monospace', 'monospace'];
}
