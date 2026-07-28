import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/state_views.dart';
import '../../../l10n/app_localizations.dart';
import '../data/article.dart';
import 'news_feed_screen.dart';

class ArticleScreen extends ConsumerStatefulWidget {
  const ArticleScreen({super.key, required this.slug});

  final String slug;

  @override
  ConsumerState<ArticleScreen> createState() => _ArticleScreenState();
}

class _ArticleScreenState extends ConsumerState<ArticleScreen> {
  ArticleDetail? _article;
  ApiException? _error;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final locale = Localizations.localeOf(context).languageCode;
      final article = await ref
          .read(newsRepositoryProvider)
          .bySlug(widget.slug, locale: locale);
      if (mounted) {
        setState(() {
          _article = article;
          _loading = false;
        });
      }
    } on ApiException catch (e) {
      if (mounted) {
        setState(() {
          _error = e;
          _loading = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final l10n = AppLocalizations.of(context)!;
    final article = _article;

    return Scaffold(
      appBar: AppBar(title: Text(article?.categoryName ?? '')),
      body: Builder(
        builder: (context) {
          if (_loading) return const LoadingView(height: 240);
          if (_error != null) {
            return Padding(
              padding: const EdgeInsets.all(SakhninTokens.space4),
              child: _error!.code == ApiErrorCode.offline
                  ? OfflineView(onRetry: _load)
                  : ErrorView(
                      onRetry: _load,
                      message: _error!.localizedMessage(context),
                    ),
            );
          }
          if (article == null) return EmptyView(message: l10n.stateEmpty);

          return ListView(
            padding: const EdgeInsets.all(SakhninTokens.space4),
            children: [
              Text(article.title, style: theme.textTheme.headlineLarge),
              const SizedBox(height: SakhninTokens.space2),
              if (article.publishedAt != null)
                Text(
                  '${article.publishedAt!.day}/${article.publishedAt!.month}/${article.publishedAt!.year}',
                  style: theme.textTheme.labelMedium?.copyWith(
                    color: colours.onSurfaceMuted,
                  ),
                ),
              if (article.isFallbackLocale) ...[
                const SizedBox(height: SakhninTokens.space3),
                Container(
                  padding: const EdgeInsets.all(SakhninTokens.space3),
                  decoration: BoxDecoration(
                    color: colours.surfaceRaised,
                    border: Border.all(color: colours.border),
                    borderRadius: BorderRadius.circular(SakhninTokens.radiusMd),
                  ),
                  child: Row(
                    children: [
                      Icon(
                        Icons.translate,
                        size: SakhninTokens.iconSm,
                        color: colours.onSurfaceMuted,
                      ),
                      const SizedBox(width: SakhninTokens.space2),
                      Expanded(
                        child: Text(
                          l10n.notAvailableInYourLanguage,
                          style: theme.textTheme.bodySmall,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
              const SizedBox(height: SakhninTokens.space4),
              // The article body renders in the locale actually served, which may differ
              // from the app's locale — so its direction is derived from the content, not
              // from the UI. Otherwise Arabic fallback text inside an English UI would
              // render left-to-right and be unreadable.
              Directionality(
                textDirection: _directionFor(article.locale),
                child: Text(article.body, style: theme.textTheme.bodyLarge),
              ),
              const SizedBox(height: SakhninTokens.space10),
            ],
          );
        },
      ),
    );
  }

  TextDirection _directionFor(String locale) =>
      (locale == 'ar' || locale == 'he')
      ? TextDirection.rtl
      : TextDirection.ltr;
}
