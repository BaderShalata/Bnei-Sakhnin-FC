import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/state_views.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/auth_controller.dart';
import '../data/article.dart';
import '../data/news_repository.dart';
import 'article_screen.dart';

final newsRepositoryProvider =
    Provider<NewsRepository>((ref) => NewsRepository(ref.watch(apiClientProvider)));

/// The news feed.
///
/// Ships all four states — loading, empty, error, offline — because a feature without
/// them is not finished. The offline case is distinct from the error case on purpose:
/// "no connection" is actionable by the supporter, "something went wrong" is not, and
/// telling them the wrong one wastes their time.
class NewsFeedScreen extends ConsumerStatefulWidget {
  const NewsFeedScreen({super.key});

  @override
  ConsumerState<NewsFeedScreen> createState() => _NewsFeedScreenState();
}

class _NewsFeedScreenState extends ConsumerState<NewsFeedScreen> {
  final _scroll = ScrollController();

  List<ArticleSummary> _items = [];
  String? _cursor;
  bool _loading = true;
  bool _loadingMore = false;
  ApiException? _error;

  @override
  void initState() {
    super.initState();
    _scroll.addListener(_maybeLoadMore);
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  String get _locale => Localizations.localeOf(context).languageCode;

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final page = await ref.read(newsRepositoryProvider).fetch(locale: _locale);
      if (!mounted) return;
      setState(() {
        _items = page.items;
        _cursor = page.nextCursor;
        _loading = false;
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e;
        _loading = false;
      });
    }
  }

  Future<void> _maybeLoadMore() async {
    if (_loadingMore || _cursor == null) return;
    if (_scroll.position.pixels < _scroll.position.maxScrollExtent - 400) return;

    setState(() => _loadingMore = true);
    try {
      final page =
          await ref.read(newsRepositoryProvider).fetch(locale: _locale, cursor: _cursor);
      if (!mounted) return;
      setState(() {
        _items = [..._items, ...page.items];
        _cursor = page.nextCursor;
        _loadingMore = false;
      });
    } on ApiException {
      // A failed *next* page must not destroy the page already on screen. The supporter
      // keeps what they have and can scroll again to retry.
      if (mounted) setState(() => _loadingMore = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;

    if (_loading) return const LoadingView(height: 240);

    if (_error != null) {
      return _error!.code == ApiErrorCode.offline
          ? OfflineView(onRetry: _load)
          : ErrorView(onRetry: _load, message: _error!.message);
    }

    if (_items.isEmpty) return EmptyView(message: l10n.newsEmpty);

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.separated(
        controller: _scroll,
        padding: const EdgeInsets.all(SakhninTokens.space4),
        itemCount: _items.length + (_cursor != null ? 1 : 0),
        separatorBuilder: (_, __) => const SizedBox(height: SakhninTokens.space3),
        itemBuilder: (context, index) {
          if (index >= _items.length) {
            return const Padding(
              padding: EdgeInsets.all(SakhninTokens.space4),
              child: Center(child: CircularProgressIndicator()),
            );
          }
          return _ArticleCard(article: _items[index]);
        },
      ),
    );
  }
}

class _ArticleCard extends StatelessWidget {
  const _ArticleCard({required this.article});

  final ArticleSummary article;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final l10n = AppLocalizations.of(context)!;

    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => Navigator.of(context).push(
          MaterialPageRoute<void>(
            builder: (_) => ArticleScreen(slug: article.slug),
          ),
        ),
        child: Padding(
          padding: const EdgeInsets.all(SakhninTokens.space4),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  if (article.categoryName != null)
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: SakhninTokens.space2,
                        vertical: SakhninTokens.space1,
                      ),
                      decoration: BoxDecoration(
                        color: colours.surfaceRaised,
                        border: Border.all(color: colours.border),
                        borderRadius: BorderRadius.circular(SakhninTokens.radiusFull),
                      ),
                      child: Text(article.categoryName!, style: theme.textTheme.labelSmall),
                    ),
                  const Spacer(),
                  if (article.publishedAt != null)
                    Text(
                      _relativeDate(context, article.publishedAt!),
                      style: theme.textTheme.labelSmall
                          ?.copyWith(color: colours.onSurfaceMuted),
                    ),
                ],
              ),
              const SizedBox(height: SakhninTokens.space2),
              Text(article.title, style: theme.textTheme.titleLarge),
              if (article.summary != null) ...[
                const SizedBox(height: SakhninTokens.space1),
                Text(
                  article.summary!,
                  style: theme.textTheme.bodyMedium
                      ?.copyWith(color: colours.onSurfaceMuted),
                  maxLines: 3,
                  overflow: TextOverflow.ellipsis,
                ),
              ],
              if (article.isFallbackLocale) ...[
                const SizedBox(height: SakhninTokens.space2),
                // Said out loud rather than left to look like a bug.
                Row(
                  children: [
                    Icon(Icons.translate,
                        size: SakhninTokens.iconXs, color: colours.onSurfaceMuted),
                    const SizedBox(width: SakhninTokens.space1),
                    Text(
                      l10n.notAvailableInYourLanguage,
                      style: theme.textTheme.labelSmall
                          ?.copyWith(color: colours.onSurfaceMuted),
                    ),
                  ],
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }

  String _relativeDate(BuildContext context, DateTime when) {
    final l10n = AppLocalizations.of(context)!;
    final days = DateTime.now().difference(when).inDays;
    if (days <= 0) return l10n.today;
    if (days == 1) return l10n.yesterday;
    return l10n.daysAgo(days);
  }
}
