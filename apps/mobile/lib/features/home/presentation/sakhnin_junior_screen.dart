// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../design_system/app_theme.dart';
import '../../../design_system/brand.dart';
import '../../../design_system/floodlight.dart';
import '../../../l10n/app_localizations.dart';
import '../../news/data/news_repository.dart';
import '../../news/presentation/news_feed_screen.dart';

/// Sakhnin Junior, from the More sheet: the club's page for its youngest supporters.
///
/// The stories the club files under Sakhnin Junior, laid out as the News feed lays its
/// stories out — written from Club admin → Sakhnin Junior. Until the first one is
/// published the page says so honestly, under the club's horse — the way every empty place
/// in the app does — rather than leaving the row out or showing a blank screen.
class SakhninJuniorScreen extends StatelessWidget {
  const SakhninJuniorScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    return Scaffold(
      appBar: AppBar(
        title: Text(l10n.sakhninJuniorTitle),
        flexibleSpace: const LitField(depth: 0.4),
      ),
      body: const NewsFeedScreen(
        category: juniorCategorySlug,
        empty: _NothingYet(),
      ),
    );
  }
}

/// No Junior stories yet: the horse, and a line saying the page opens soon.
class _NothingYet extends StatelessWidget {
  const _NothingYet();

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    return Padding(
      padding: const EdgeInsets.all(SakhninTokens.space8),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const HorseWatermark(
            opacity: 0.22,
            size: 168,
            alignment: Alignment.center,
          ),
          const SizedBox(height: SakhninTokens.space6),
          Text(
            l10n.sakhninJuniorNotOpenYet,
            textAlign: TextAlign.center,
            style: theme.textTheme.titleLarge?.copyWith(
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: SakhninTokens.space2),
          Text(
            l10n.postFeedOpensLater,
            textAlign: TextAlign.center,
            style: theme.textTheme.bodyMedium?.copyWith(
              color: colours.onSurfaceMuted,
            ),
          ),
        ],
      ),
    );
  }
}
