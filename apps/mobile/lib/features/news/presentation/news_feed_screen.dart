import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/brand.dart';
import '../../../design_system/motion.dart';
import '../../../design_system/section_heading.dart';
import '../../../design_system/state_views.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/auth_controller.dart';
import '../data/article.dart';
import '../data/news_repository.dart';
import 'article_hero.dart';
import 'article_screen.dart';

final newsRepositoryProvider = Provider<NewsRepository>(
  (ref) => NewsRepository(ref.watch(apiClientProvider)),
);

/// The height a feed row stands at while it is still a placeholder: a thumbnail beside
/// two lines of headline, which is the commonest row in the list. It only has to be close
/// — the point is that content arriving is a fade rather than a jump.
const _cardSkeletonHeight = 112.0;

/// The lead story's floor. A hero that shrinks to hug a one-line headline stops being a
/// hero; this keeps the photograph tall enough to read as a scene.
const _heroMinHeight = 220.0;

/// How many rows get an entrance.
///
/// Roughly the first screenful. Staggering every row instead fades items in as the
/// supporter scrolls past them, which reads as the list struggling to keep up rather than
/// as content arriving.
const _staggeredRows = 6;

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
        // Dropped rather than appended if the server hands back a row the list already
        // holds. Two cards for one article now means two heroes sharing one flight tag,
        // which is an assertion and a red screen — not a cosmetic duplicate.
        final seen = _items.map((a) => a.id).toSet();
        _items = [..._items, ...page.items.where((a) => seen.add(a.id))];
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

    if (_loading) return const _FeedSkeleton();

    // These three keep the full width of the page. They sit in a frame of fixed height, and
    // insetting them narrows the message enough to wrap one more line than the frame holds
    // — on a 320-point phone that is a striped overflow where an error state should be.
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
        padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
        itemCount: _items.length + (_cursor != null ? 1 : 0),
        separatorBuilder: (_, __) =>
            const SizedBox(height: SakhninTokens.space3),
        itemBuilder: (context, index) {
          if (index >= _items.length) {
            // The next page has a known shape, so it is drawn rather than spun for.
            return const SkeletonCard(height: _cardSkeletonHeight);
          }
          final article = _items[index];
          // The lead story gets the club's colours; everything else is a compact row —
          // thumbnail beside headline, the shape a page of news wants. A feed where
          // every item is a hero has no hero.
          final card = article.isFeatured
              ? _FeaturedHero(article: article)
              : _ArticleRow(article: article);
          final entry = index < _staggeredRows
              ? Entrance(index: index, child: card)
              : card;
          // The first ordinary story marks where the lead ends and the stream begins.
          final firstOrdinary =
              !article.isFeatured &&
              (index == 0 || _items[index - 1].isFeatured);
          if (!firstOrdinary) return entry;
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Padding(
                padding: const EdgeInsetsDirectional.only(
                  top: SakhninTokens.space2,
                  bottom: SakhninTokens.space2,
                ),
                child: SectionHeading(AppLocalizations.of(context)!.newsLatest),
              ),
              entry,
            ],
          );
        },
      ),
    );
  }
}

/// The feed's own silhouette while the first page is in flight.
///
/// Card-shaped placeholders rather than a spinner in the middle of an empty page: the
/// layout is known before the data is, so showing it means the arrival of real stories
/// changes the words on screen and nothing else.
class _FeedSkeleton extends StatelessWidget {
  const _FeedSkeleton();

  @override
  Widget build(BuildContext context) => const SingleChildScrollView(
    // Scrollable so a short phone clips the last placeholder instead of reporting an
    // overflow, and inert because there is nothing yet to scroll to.
    physics: NeverScrollableScrollPhysics(),
    child: Column(
      children: [
        // The lead's silhouette first, then the stream's rows — matching the shapes the
        // real feed will take so arrival is a fade, not a reflow.
        Padding(
          padding: EdgeInsetsDirectional.fromSTEB(
            SakhninTokens.space4,
            SakhninTokens.space4,
            SakhninTokens.space4,
            0,
          ),
          child: SkeletonCard(height: _heroMinHeight),
        ),
        SkeletonList(items: 3, itemHeight: _cardSkeletonHeight),
      ],
    ),
  );
}

void _openArticle(BuildContext context, ArticleSummary article) {
  Navigator.of(context).push(
    MaterialPageRoute<void>(
      // The card comes with it: the article screen can then draw the picture and the
      // headline on its first frame, which is what the hero needs to land on, and only
      // the body is actually being waited for.
      builder: (_) => ArticleScreen(slug: article.slug, preview: article),
    ),
  );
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

  /// `gradient.brand`, cut deeper. The stock pair ends at red.700, which on a tall card
  /// leaves the bottom third barely darker than the top — and the bottom third is where
  /// the summary text sits. Ending on red.800 keeps the contrast climbing all the way down
  /// to the words.
  ///
  /// Directional stops, not `topLeft`/`bottomRight`: an Arabic headline starts at the
  /// other edge, and a gradient that does not mirror puts its palest corner under the text.
  static const _gradient = LinearGradient(
    begin: AlignmentDirectional.topStart,
    end: AlignmentDirectional.bottomEnd,
    colors: [SakhninTokens.red500, SakhninTokens.red800],
  );

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final l10n = AppLocalizations.of(context)!;
    final photo = article.coverImage;

    return Pressable(
      child: ClipRRect(
        borderRadius: BorderRadius.circular(SakhninTokens.radiusLg),
        child: Material(
          color: Colors.transparent,
          child: InkWell(
            onTap: () => _openArticle(context, article),
            child: Ink(
              decoration: const BoxDecoration(gradient: _gradient),
              child: ConstrainedBox(
                constraints: const BoxConstraints(minHeight: _heroMinHeight),
                child: Stack(
                  children: [
                    // A photograph, where the club has supplied one. The lead card is the
                    // most prominent thing in the app and it was ignoring the cover entirely
                    // — a picture uploaded for the top story appeared only after a supporter
                    // had already tapped through to read it.
                    if (photo != null)
                      Positioned.fill(
                        child: Image.network(
                          photo.url,
                          fit: BoxFit.cover,
                          // A photograph that fails to load must leave the gradient behind
                          // it, not a grey hole: the card underneath is already the club's.
                          errorBuilder: (_, _, _) => const SizedBox.shrink(),
                          loadingBuilder: (context, child, progress) =>
                              progress == null
                              ? child
                              : const SizedBox.shrink(),
                        ),
                      ),
                    // A scrim, only over a photograph. Without it the headline's legibility
                    // depends on whatever happens to be in the picture behind it, which is
                    // not something a feed can promise.
                    if (photo != null)
                      const Positioned.fill(
                        child: DecoratedBox(
                          decoration: BoxDecoration(
                            gradient: LinearGradient(
                              begin: Alignment.topCenter,
                              end: Alignment.bottomCenter,
                              colors: [Color(0x40000000), Color(0xCC4A0000)],
                            ),
                          ),
                        ),
                      ),
                    // No photograph from the club: the supporters' own stand fills in — the
                    // bundled crowd photo under a scrim toward the card's reds, so the lead
                    // story is never a flat rectangle. A real cover replaces it entirely;
                    // two photographs layered would fight rather than compose.
                    if (photo == null)
                      Positioned.fill(
                        child: PhotoBackdrop(
                          asset: BrandAsset.fansCrowd,
                          // Cropped toward the stands and scrimmed almost solid at the
                          // base: the photo's bottom edge is pitch-side advertising
                          // boards, which have no business showing behind a summary.
                          alignment: Alignment.topCenter,
                          zoom: 1.35,
                          scrimTop: SakhninTokens.red500.withValues(
                            alpha: 0.78,
                          ),
                          scrimBottom: SakhninTokens.red800.withValues(
                            alpha: 0.94,
                          ),
                        ),
                      ),
                    Padding(
                      padding: const EdgeInsetsDirectional.all(
                        SakhninTokens.space5,
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              // Kept as a worded badge even here. The gradient already says
                              // "this one is important" to anyone who can see it; the word
                              // says it to everyone else.
                              FeaturedBadge(label: l10n.featured),
                              const Spacer(),
                              if (article.publishedAt != null)
                                Text(
                                  _relativeDate(context, article.publishedAt!),
                                  style: theme.textTheme.labelSmall?.copyWith(
                                    // Not full white: the date is context, and at full
                                    // strength it competes with the headline for the one
                                    // thing the eye should land on first.
                                    color: Colors.white.withValues(alpha: 0.78),
                                  ),
                                ),
                            ],
                          ),
                          const SizedBox(height: SakhninTokens.space3),
                          ArticleTitleHero(
                            id: article.id,
                            title: article.title,
                            // `headlineMedium`, not `headlineSmall`: the theme defines this
                            // scale for four slots only, and the undefined ones fall back to
                            // Material's Roboto — which for an Arabic headline means losing
                            // Tajawal and the script's line-height correction with it.
                            style: theme.textTheme.headlineMedium!.copyWith(
                              color: Colors.white,
                            ),
                            maxLines: 3,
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
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// An ordinary story: thumbnail beside headline, the shape a page of news wants.
///
/// The feed used to spend a full-width generated band on every card, which made a page of
/// three stories — a wall of dark-red rectangles taller than the stories themselves. A row
/// holds the same cover (square-cropped, same hero flight), reads twice as dense, and
/// leaves the full-bleed treatment to the one story that earned it.
class _ArticleRow extends StatelessWidget {
  const _ArticleRow({required this.article});

  final ArticleSummary article;

  /// Thumbnail edge. Bigger than a list-tile avatar on purpose — the generated covers
  /// carry the club's marks and need room to read as artwork rather than swatches.
  static const _thumb = 88.0;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final l10n = AppLocalizations.of(context)!;

    return Pressable(
      child: Card(
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => _openArticle(context, article),
          child: Padding(
            padding: const EdgeInsetsDirectional.all(SakhninTokens.space3),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                ClipRRect(
                  borderRadius: BorderRadius.circular(SakhninTokens.radiusMd),
                  child: SizedBox(
                    width: _thumb,
                    height: _thumb,
                    // Square-cropped, same hero tag: the flight morphs this thumbnail
                    // into the article's wide cover.
                    child: ArticleCover(
                      id: article.id,
                      image: article.coverImage,
                      compact: true,
                    ),
                  ),
                ),
                const SizedBox(width: SakhninTokens.space3),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          if (article.categoryName != null)
                            Flexible(
                              child: _CategoryChip(article.categoryName!),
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
                      ArticleTitleHero(
                        id: article.id,
                        title: article.title,
                        style: theme.textTheme.titleMedium!,
                        maxLines: 3,
                      ),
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
                            Flexible(
                              child: Text(
                                l10n.notAvailableInYourLanguage,
                                style: theme.textTheme.labelSmall?.copyWith(
                                  color: colours.onSurfaceMuted,
                                ),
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
        ),
      ),
    );
  }
}

/// The category, as a filled brand tint rather than a grey outline.
///
/// On a feed with no photographs the chip is the only colour on the card, and a grey pill
/// on a white rectangle spends that budget on nothing. Tinted, it also does the job the
/// outline was pretending to do: telling club announcements from match news while scrolling.
class _CategoryChip extends StatelessWidget {
  const _CategoryChip(this.label);

  final String label;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final dark = theme.brightness == Brightness.dark;

    return Container(
      padding: const EdgeInsetsDirectional.symmetric(
        horizontal: SakhninTokens.space3,
        vertical: SakhninTokens.space1,
      ),
      decoration: BoxDecoration(
        // Both pairs are checked against the WCAG AA floor in
        // test/category_chip_contrast_test.dart — a tint light enough to look calm is
        // exactly the kind that stops being readable.
        color: dark ? SakhninTokens.red900 : SakhninTokens.red50,
        borderRadius: BorderRadius.circular(SakhninTokens.radiusFull),
      ),
      child: Text(
        label,
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
        style: theme.textTheme.labelSmall?.copyWith(
          color: dark ? SakhninTokens.red200 : SakhninTokens.red600,
          fontWeight: FontWeight.w600,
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
