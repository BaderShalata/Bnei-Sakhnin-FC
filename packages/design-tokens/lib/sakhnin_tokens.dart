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
  static const Color red50 = Color(0xFFFFF1F1);
  static const Color red100 = Color(0xFFFFDCDC);
  static const Color red200 = Color(0xFFFFB8B8);
  static const Color red300 = Color(0xFFFF7A7A);
  static const Color red400 = Color(0xFFFF4D4D);
  static const Color red500 = Color(0xFFD80000);
  static const Color red600 = Color(0xFFB00000);
  static const Color red700 = Color(0xFF8F0000);
  static const Color red800 = Color(0xFF6B0000);
  static const Color red900 = Color(0xFF4A0000);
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
  static const Color brandPrimaryLight = Color(0xFFB00000);
  static const Color brandPrimaryDark = Color(0xFFFF4D4D);
  static const Color brandOnPrimaryLight = Color(0xFFFFFFFF);
  static const Color brandOnPrimaryDark = Color(0xFF4A0000);
  static const Color cardYellowLight = Color(0xFFF5C518);
  static const Color cardYellowDark = Color(0xFFFFD84D);
  static const Color cardRedLight = Color(0xFFD32020);
  static const Color cardRedDark = Color(0xFFFF5A5A);
  static const Color cardOutlineLight = Color(0xFF121214);
  static const Color cardOutlineDark = Color(0xFF0E0E10);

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
  static const Duration durationReducedMotionCap = Duration(milliseconds: 100);

  // ---- Breakpoints ----
  static const double breakpointXs = 0;
  static const double breakpointSm = 360;
  static const double breakpointMd = 600;
  static const double breakpointLg = 905;
  static const double breakpointXl = 1240;
  static const double breakpointS2xl = 1440;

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
