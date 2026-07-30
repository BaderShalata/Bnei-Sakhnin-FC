import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../design_system/brand.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/state_views.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/auth_controller.dart';
import '../data/article.dart';
import '../data/news_repository.dart';
import 'article_screen.dart';

final newsRepositoryProvider = Provider<NewsRepository>(
  (ref) => NewsRepository(ref.watch(apiClientProvider)),
);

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
      final page = await ref
          .read(newsRepositoryProvider)
          .fetch(locale: _locale);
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
    if (_scroll.position.pixels < _scroll.position.maxScrollExtent - 400) {
      return;
    }

    setState(() => _loadingMore = true);
    try {
      final page = await ref
          .read(newsRepositoryProvider)
          .fetch(locale: _locale, cursor: _cursor);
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
          : ErrorView(
              onRetry: _load,
              message: _error!.localizedMessage(context),
            );
    }

    if (_items.isEmpty) return EmptyView(message: l10n.newsEmpty);

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.separated(
        controller: _scroll,
        padding: const EdgeInsets.all(SakhninTokens.space4),
        itemCount: _items.length + (_cursor != null ? 1 : 0),
        separatorBuilder: (_, __) =>
            const SizedBox(height: SakhninTokens.space3),
        itemBuilder: (context, index) {
          if (index >= _items.length) {
            return const Padding(
              padding: EdgeInsets.all(SakhninTokens.space4),
              child: Center(child: CircularProgressIndicator()),
            );
          }
          final article = _items[index];
          // The lead story gets the club's colours; everything else stays a quiet card.
          // A feed where every item is a hero has no hero.
          return article.isFeatured
              ? _FeaturedHero(article: article)
              : _ArticleCard(article: article);
        },
      ),
    );
  }
}


/// The lead story, on the club's own colours.
///
/// The feed was a column of white cards with thin grey borders — accurate, and indis-
/// tinguishable from a settings screen. `gradient.brand` was specified in the design system
/// for "hero overlays" and had never been used for one.
///
/// Still not reordered: the featured article stays wherever the server put it, because the
/// cursor is the id of the last row the server returned and a locally reordered list
/// eventually asks for a page it has already shown.
class _FeaturedHero extends StatelessWidget {
  const _FeaturedHero({required this.article});

  final ArticleSummary article;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final l10n = AppLocalizations.of(context)!;

    return BrandHero(
      onTap: () => Navigator.of(context).push(
        MaterialPageRoute<void>(builder: (_) => ArticleScreen(slug: article.slug)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              // Kept as a worded badge even here. The gradient already says "this one is
              // important" to anyone who can see it; the word says it to everyone else.
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: SakhninTokens.space2,
                  vertical: SakhninTokens.space1,
                ),
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: 0.22),
                  borderRadius: BorderRadius.circular(SakhninTokens.radiusFull),
                ),
                child: Text(
                  l10n.featured,
                  style: theme.textTheme.labelSmall?.copyWith(color: Colors.white),
                ),
              ),
              const Spacer(),
              if (article.publishedAt != null)
                Text(
                  _relativeDate(context, article.publishedAt!),
                  style: theme.textTheme.labelSmall?.copyWith(
                    // Not full white: the date is context, and at full strength it competes
                    // with the headline for the one thing the eye should land on first.
                    color: Colors.white.withValues(alpha: 0.78),
                  ),
                ),
            ],
          ),
          const SizedBox(height: SakhninTokens.space3),
          Text(
            article.title,
            style: theme.textTheme.headlineSmall?.copyWith(
              color: Colors.white,
              height: 1.25,
            ),
          ),
          if (article.summary != null) ...[
            const SizedBox(height: SakhninTokens.space2),
            Text(
              article.summary!,
              maxLines: 3,
              overflow: TextOverflow.ellipsis,
              style: theme.textTheme.bodyMedium?.copyWith(
                color: Colors.white.withValues(alpha: 0.92),
              ),
            ),
          ],
        ],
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
      // A featured article is outlined in the brand colour rather than moved to the top of
      // the list. Reordering client-side would break cursor pagination — the cursor is the
      // id of the last row the *server* returned, so a locally reordered list eventually
      // asks for a page it has already shown.
      shape: article.isFeatured
          ? RoundedRectangleBorder(
              side: BorderSide(color: colours.brandPrimary, width: 2),
              borderRadius: BorderRadius.circular(SakhninTokens.radiusLg),
            )
          : null,
      child: InkWell(
        onTap: () => Navigator.of(context).push(
          MaterialPageRoute<void>(
            builder: (_) => ArticleScreen(slug: article.slug),
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (article.coverImage != null)
              _CoverImage(image: article.coverImage!),
            Padding(
              padding: const EdgeInsets.all(SakhninTokens.space4),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      // The badge carries a word, not just the outline colour. A supporter
                      // with a colour vision deficiency, or reading in bright sunlight at
                      // the Doha Stadium, gets nothing from the border alone.
                      if (article.isFeatured) ...[
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: SakhninTokens.space2,
                            vertical: SakhninTokens.space1,
                          ),
                          decoration: BoxDecoration(
                            color: colours.brandPrimary,
                            borderRadius: BorderRadius.circular(
                              SakhninTokens.radiusFull,
                            ),
                          ),
                          child: Text(
                            l10n.featured,
                            style: theme.textTheme.labelSmall?.copyWith(
                              color: colours.brandOnPrimary,
                            ),
                          ),
                        ),
                        const SizedBox(width: SakhninTokens.space2),
                      ],
                      if (article.categoryName != null)
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: SakhninTokens.space2,
                            vertical: SakhninTokens.space1,
                          ),
                          decoration: BoxDecoration(
                            color: colours.surfaceRaised,
                            border: Border.all(color: colours.border),
                            borderRadius: BorderRadius.circular(
                              SakhninTokens.radiusFull,
                            ),
                          ),
                          child: Text(
                            article.categoryName!,
                            style: theme.textTheme.labelSmall,
                          ),
                        ),
                      const Spacer(),
                      if (article.publishedAt != null)
                        Text(
                          _relativeDate(context, article.publishedAt!),
                          style: theme.textTheme.labelSmall?.copyWith(
                            color: colours.onSurfaceMuted,
                          ),
                        ),
                    ],
                  ),
                  const SizedBox(height: SakhninTokens.space2),
                  Text(article.title, style: theme.textTheme.titleLarge),
                  if (article.summary != null) ...[
                    const SizedBox(height: SakhninTokens.space1),
                    Text(
                      article.summary!,
                      style: theme.textTheme.bodyMedium?.copyWith(
                        color: colours.onSurfaceMuted,
                      ),
                      maxLines: 3,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                  if (article.isFallbackLocale) ...[
                    const SizedBox(height: SakhninTokens.space2),
                    // Said out loud rather than left to look like a bug.
                    Row(
                      children: [
                        Icon(
                          Icons.translate,
                          size: SakhninTokens.iconXs,
                          color: colours.onSurfaceMuted,
                        ),
                        const SizedBox(width: SakhninTokens.space1),
                        Text(
                          l10n.notAvailableInYourLanguage,
                          style: theme.textTheme.labelSmall?.copyWith(
                            color: colours.onSurfaceMuted,
                          ),
                        ),
                      ],
                    ),
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

}

/// Shared by the hero and the ordinary card, rather than copied into both. Two copies of a
/// date rule is how one of them starts saying "0 days ago".
String _relativeDate(BuildContext context, DateTime when) {
  final l10n = AppLocalizations.of(context)!;
  final days = DateTime.now().difference(when).inDays;
  if (days <= 0) return l10n.today;
  if (days == 1) return l10n.yesterday;
  return l10n.daysAgo(days);
}

/// A cover image with its alternative text attached.
///
/// The image is decorative only when there is no alt text to give it; otherwise the text
/// is announced. A 16:9 box is reserved before the bytes arrive so the card does not jump
/// once it loads, which on a scrolling feed moves whatever the reader was about to tap.
class _CoverImage extends StatelessWidget {
  const _CoverImage({required this.image});

  final ArticleImage image;

  @override
  Widget build(BuildContext context) {
    final colours = Theme.of(context).extension<SakhninColours>()!;

    return AspectRatio(
      aspectRatio: 16 / 9,
      child: Semantics(
        label: image.altText,
        image: true,
        excludeSemantics: image.altText == null,
        child: Image.network(
          image.url,
          fit: BoxFit.cover,
          loadingBuilder: (context, child, progress) => progress == null
              ? child
              : Container(color: colours.surfaceRaised),
          // A broken image must not take the article down with it. The card still renders
          // with its headline and remains tappable.
          errorBuilder: (context, error, stack) => Container(
            color: colours.surfaceRaised,
            alignment: Alignment.center,
            child: Icon(
              Icons.image_not_supported_outlined,
              color: colours.onSurfaceMuted,
            ),
          ),
        ),
      ),
    );
  }
}
