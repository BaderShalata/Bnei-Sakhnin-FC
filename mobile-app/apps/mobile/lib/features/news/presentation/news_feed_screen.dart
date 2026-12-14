import 'dart:math' as math;

// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/brand.dart';
import '../../../design_system/floodlight.dart';
import '../../../design_system/motion.dart';
import '../../../design_system/state_views.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/auth_controller.dart';
import '../../matches/data/match.dart';
import '../../matches/presentation/live_refresh.dart';
import '../../matches/presentation/match_detail_screen.dart';
import '../../matches/presentation/matches_screen.dart';
import '../../matches/presentation/next_match.dart';
import '../data/article.dart';
import '../data/news_repository.dart';
import 'article_hero.dart';
import 'article_screen.dart';

final newsRepositoryProvider = Provider<NewsRepository>(
  (ref) => NewsRepository(ref.watch(apiClientProvider)),
);

/// The lead story's shape: a little wider than tall, as the club's first app cuts it, so a
/// photograph has room and a one-line headline still sits in a hero rather than a banner.
/// The card grows past it for a long headline at a large text size.
const _heroAspect = 1.25;

/// The largest phone's lead, about. Past it — a tablet, a phone on its side — the card
/// stops growing, so the stories still show beneath it.
const _heroMaxHeight = 320.0;

/// The lead's floor for a feed [width] wide.
double _heroHeight(double width) =>
    math.min(width / _heroAspect, _heroMaxHeight);

/// How many entries get an entrance.
///
/// Roughly the first screenful. Staggering every row instead fades items in as the
/// supporter scrolls past them, which reads as the list struggling to keep up rather than
/// as content arriving.
const _staggeredRows = 6;

/// One tifo card and its gutter, for the placeholders.
const _pitch = SakhninTokens.tifoTile + SakhninTokens.tifoGutter;

const _heroRadius = BorderRadius.all(Radius.circular(SakhninTokens.radiusXl));

/// Home: the news feed, laid out as the club's first app lays it out — the next match's
/// countdown card, the latest story as a photograph card, then the rest as white cards.
///
/// Ships all four states — loading, empty, error, offline — because a feature without
/// them is not finished. The offline case is distinct from the error case on purpose:
/// "no connection" is actionable by the supporter, "something went wrong" is not, and
/// telling them the wrong one wastes their time.
class NewsFeedScreen extends ConsumerStatefulWidget {
  const NewsFeedScreen({super.key, this.category, this.empty});

  /// One category's stories instead of the News feed — the Sakhnin Junior page. Such a
  /// page has no next-match card, and its stories do not repeat the category's name.
  final String? category;

  /// What an empty page says, in place of "no news yet".
  final Widget? empty;

  @override
  ConsumerState<NewsFeedScreen> createState() => _NewsFeedScreenState();
}

class _NewsFeedScreenState extends ConsumerState<NewsFeedScreen>
    with LiveMatchRefresh<NewsFeedScreen> {
  final _scroll = ScrollController();

  List<ArticleSummary> _items = [];
  String? _cursor;
  MatchView? _next;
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

  /// Loads the first page, and the next match beside it.
  ///
  /// The match is asked for at the same moment as the stories, so on a normal connection
  /// both land together and the card is in place before the feed is drawn — a card
  /// arriving afterwards would push the lead story down under the supporter's thumb. It
  /// is allowed to fail on its own: a feed must never be lost because the football
  /// service had a bad moment, so a failed or absent next match simply means no card.
  ///
  /// A first load and a retry put the skeleton back up; a pull to refresh keeps the page
  /// on screen under the indicator.
  Future<void> _load({bool refreshing = false}) async {
    if (!refreshing) {
      setState(() {
        _loading = true;
        _error = null;
      });
    }
    final locale = _locale;
    final next = widget.category != null
        ? Future<MatchView?>.value()
        : ref
              .read(matchesRepositoryProvider)
              .nextMatch(locale)
              .then<MatchView?>(
                (match) => match,
                onError: (Object error, StackTrace stack) => null,
              );
    try {
      final page = await _fetch(locale);
      final match = await next;
      if (!mounted) return;
      setState(() {
        _items = page.items;
        _cursor = page.nextCursor;
        _next = match;
        _loading = false;
        _error = null;
      });
      watchLive(match, _refreshNext);
    } on ApiException catch (e) {
      _fail(e);
    } catch (error, stack) {
      // A response this build cannot read must not leave the feed loading forever.
      debugPrint('The news feed failed to load: $error\n$stack');
      _fail(const ApiException(ApiErrorCode.internal, 'Something went wrong.'));
    }
  }

  /// The next-match card alone, while its match is on (LiveMatchRefresh), so the score on
  /// the home screen moves without the supporter pulling the whole feed. A failure keeps
  /// the card as it was.
  Future<void> _refreshNext() async {
    try {
      final match = await ref.read(matchesRepositoryProvider).nextMatch(_locale);
      if (!mounted) return;
      setState(() => _next = match);
      watchLive(match, _refreshNext);
    } catch (_) {
      // The card stays as it was; the next tick tries again.
    }
  }

  Future<ArticlePage> _fetch(String locale, {String? cursor}) {
    final news = ref.read(newsRepositoryProvider);
    final category = widget.category;
    return category == null
        ? news.fetch(locale: locale, cursor: cursor)
        : news.fetchCategory(category, locale: locale, cursor: cursor);
  }

  void _fail(ApiException error) {
    if (!mounted) return;
    setState(() {
      _error = error;
      _loading = false;
    });
  }

  Future<void> _maybeLoadMore() async {
    if (_loadingMore || _cursor == null) return;
    if (_scroll.position.pixels < _scroll.position.maxScrollExtent - 400) {
      return;
    }

    setState(() => _loadingMore = true);
    try {
      final page = await _fetch(_locale, cursor: _cursor);
      if (!mounted) return;
      setState(() {
        // Dropped rather than appended if the server hands back a row the list already
        // holds. Two rows for one article now means two heroes sharing one flight tag,
        // which is an assertion and a red screen — not a cosmetic duplicate.
        final seen = _items.map((a) => a.id).toSet();
        _items = [..._items, ...page.items.where((a) => seen.add(a.id))];
        _cursor = page.nextCursor;
        _loadingMore = false;
      });
    } catch (_) {
      // A failed *next* page must not destroy the page already on screen. The supporter
      // keeps what they have and can scroll again to retry.
      if (mounted) setState(() => _loadingMore = false);
    }
  }

  void _openMatch(MatchView match) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => MatchDetailScreen(matchId: match.id),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;

    if (_loading) return _FeedSkeleton(withMatch: widget.category == null);

    // These keep the full width of the page. They sit in a frame of fixed height, and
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

    final next = _next;
    final bottom = EdgeInsetsDirectional.only(
      // The end of the list clears whatever floats over the bottom of the page — the
      // shell's bar, the home indicator — through the padding the shell reports.
      bottom: MediaQuery.paddingOf(context).bottom + SakhninTokens.space6,
    );
    // The card brings its own inset, so it sits in the list as it is.
    final card = next == null
        ? null
        : NextMatchStrip(match: next, onOpenMatch: () => _openMatch(next));

    if (_items.isEmpty) {
      // No stories yet, but there may still be a match to count down to.
      return RefreshIndicator(
        onRefresh: () => _load(refreshing: true),
        child: ListView(
          padding: bottom,
          children: [
            ?card,
            widget.empty ??
                Padding(
                  padding: const EdgeInsetsDirectional.all(
                    SakhninTokens.space4,
                  ),
                  child: EmptyView(message: l10n.newsEmpty),
                ),
          ],
        ),
      );
    }

    // The stories after the lead, each a card of its own.
    final stream = _items.length - 1;
    final showCategory = widget.category == null;
    final itemCount =
        (card == null ? 0 : 1) + 1 + stream + (_cursor != null ? 1 : 0);

    return RefreshIndicator(
      onRefresh: () => _load(refreshing: true),
      child: ListView.builder(
        controller: _scroll,
        padding: bottom,
        itemCount: itemCount,
        itemBuilder: (context, index) {
          var i = index;
          if (card != null) {
            if (i == 0) return card;
            i--;
          }
          if (i == 0) {
            return Padding(
              padding: const EdgeInsetsDirectional.fromSTEB(
                SakhninTokens.space4,
                SakhninTokens.space4,
                SakhninTokens.space4,
                0,
              ),
              child: Entrance(
                child: _LeadStory(
                  article: _items.first,
                  showCategory: showCategory,
                ),
              ),
            );
          }
          i--;
          if (i < stream) {
            final row = _ArticleRow(
              article: _items[i + 1],
              showCategory: showCategory,
            );
            return _RowSlot(
              first: i == 0,
              child: i + 1 < _staggeredRows
                  ? Entrance(index: i + 1, child: row)
                  : row,
            );
          }
          // The next page has a known shape, so it is drawn rather than spun for.
          return _RowSlot(
            first: stream == 0,
            child: const _ArticleRowSkeleton(),
          );
        },
      ),
    );
  }
}

/// A story card's place in the stream: the page's side margins, and a gap above it — a step
/// wider under the lead than between rows, so the lead stands apart and the rest read as
/// one run of cards.
class _RowSlot extends StatelessWidget {
  const _RowSlot({required this.first, required this.child});

  final bool first;
  final Widget child;

  @override
  Widget build(BuildContext context) => Padding(
    padding: EdgeInsetsDirectional.fromSTEB(
      SakhninTokens.space4,
      first ? SakhninTokens.space4 : SakhninTokens.space3,
      SakhninTokens.space4,
      0,
    ),
    child: child,
  );
}

void _openArticle(BuildContext context, ArticleSummary article) {
  Navigator.of(context).push(
    MaterialPageRoute<void>(
      // The story comes with it: the article screen can then draw the picture and the
      // headline on its first frame, which is what the hero needs to land on, and only
      // the body is actually being waited for.
      builder: (_) => ArticleScreen(slug: article.slug, preview: article),
    ),
  );
}

/// The lead story, as the club's first app shows its latest one: the photograph filling a
/// rounded card, darkened toward its foot, with "Latest" and the headline on it.
///
/// The top of the feed, featured or not: the first story the server sends is the one the
/// supporter meets first, and one story set apart is what makes the rest read as a stream
/// — a feed where every item is a hero has no hero. The order is the server's own; the
/// feed is not reordered, because the cursor is the id of the last row the server returned
/// and a locally reordered list eventually asks for a page it has already shown.
///
/// With no photograph — and while one is on its way, or if it fails — the card is the
/// club's lit field with a tifo of the horse held up in its corner, which the club asked to
/// keep for exactly this.
class _LeadStory extends StatelessWidget {
  const _LeadStory({required this.article, required this.showCategory});

  final ArticleSummary article;
  final bool showCategory;

  @override
  Widget build(BuildContext context) => Pressable(
    child: DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: _heroRadius,
        boxShadow: fieldCardShadow(context),
      ),
      child: LitField(
        borderRadius: _heroRadius,
        // A photograph covers the field, sheen and all; with none, the field lights
        // itself.
        sheen: article.coverImage == null,
        child: _LeadBody(article: article, showCategory: showCategory),
      ),
    ),
  );
}

/// Built inside the field, so its words take the field's white and its muted tint.
class _LeadBody extends StatelessWidget {
  const _LeadBody({required this.article, required this.showCategory});

  final ArticleSummary article;
  final bool showCategory;

  /// The scrim toward the stand's black, in two parts. Without it the headline's legibility
  /// depends on whatever is in the picture, which is not something a feed can promise.
  ///
  /// The fade runs a fixed depth above the words, so however long the headline and however
  /// large the text, the words start on the dark rather than partway up a gradient
  /// stretched to fit them; under the words it only deepens.
  static final _fade = LinearGradient(
    begin: Alignment.topCenter,
    end: Alignment.bottomCenter,
    colors: [
      SakhninTokens.standPageDark.withValues(alpha: 0),
      SakhninTokens.standPageDark.withValues(alpha: 0.7),
    ],
  );
  static final _underWords = LinearGradient(
    begin: Alignment.topCenter,
    end: Alignment.bottomCenter,
    colors: [
      SakhninTokens.standPageDark.withValues(alpha: 0.7),
      SakhninTokens.standPageDark.withValues(alpha: 0.88),
    ],
  );

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    final l10n = AppLocalizations.of(context)!;
    final photo = article.coverImage;
    final details = [
      if (showCategory) ?article.categoryName,
      if (article.publishedAt != null)
        _relativeDate(context, article.publishedAt!),
    ].join(' · ');

    final words = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        _LatestLabel(text: l10n.newsLatest),
        const SizedBox(height: SakhninTokens.space2),
        ArticleTitleHero(
          id: article.id,
          title: article.title,
          style: theme.textTheme.headlineMedium!,
          maxLines: 3,
        ),
        if (article.isFeatured || details.isNotEmpty) ...[
          const SizedBox(height: SakhninTokens.space2),
          Row(
            children: [
              // A word, not just the card: "featured" said to anyone who can see the
              // badge, and to everyone else in words.
              if (article.isFeatured) ...[
                FeaturedBadge(label: l10n.featured),
                const SizedBox(width: SakhninTokens.space2),
              ],
              if (details.isNotEmpty)
                Flexible(
                  child: Text(
                    details,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: theme.textTheme.labelMedium?.copyWith(
                      color: colours.onSurfaceMuted,
                    ),
                  ),
                ),
            ],
          ),
        ],
      ],
    );

    return Material(
      type: MaterialType.transparency,
      child: MergeSemantics(
        child: Semantics(
          button: true,
          child: InkWell(
            onTap: () => _openArticle(context, article),
            child: LayoutBuilder(
              builder: (context, constraints) => ConstrainedBox(
                constraints: BoxConstraints(
                  minHeight: _heroHeight(constraints.maxWidth),
                ),
                child: Stack(
                  alignment: AlignmentDirectional.bottomStart,
                  children: [
                    // Under the photograph too: it shows while the picture is on its
                    // way, and stays if the picture never comes.
                    const Positioned.fill(child: _TifoHorse()),
                    if (photo == null)
                      Padding(
                        padding: const EdgeInsetsDirectional.all(
                          SakhninTokens.space5,
                        ),
                        child: words,
                      )
                    else ...[
                      Positioned.fill(child: _LeadPhoto(url: photo.url)),
                      SizedBox(
                        width: double.infinity,
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            SizedBox(
                              height: SakhninTokens.space12,
                              child: DecoratedBox(
                                decoration: BoxDecoration(gradient: _fade),
                              ),
                            ),
                            DecoratedBox(
                              decoration: BoxDecoration(gradient: _underWords),
                              child: Padding(
                                padding: const EdgeInsetsDirectional.fromSTEB(
                                  SakhninTokens.space5,
                                  0,
                                  SakhninTokens.space5,
                                  SakhninTokens.space5,
                                ),
                                child: words,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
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

/// The picture the club uploaded for its top story.
///
/// Its words are announced on the article screen, where the picture is the subject; here
/// it is the ground the headline stands on. It fades in over the field that held its place
/// — never a grey box, never a spinner — and one already in the cache is simply there.
class _LeadPhoto extends StatelessWidget {
  const _LeadPhoto({required this.url});

  final String url;

  @override
  Widget build(BuildContext context) => Image.network(
    url,
    fit: BoxFit.cover,
    excludeFromSemantics: true,
    frameBuilder: (context, child, frame, synchronous) => synchronous
        ? child
        : AnimatedOpacity(
            opacity: frame == null ? 0 : 1,
            duration: Motion.adapt(context, Motion.slow),
            curve: Motion.enter,
            child: child,
          ),
    // A photograph that fails leaves the field and the horse behind it rather than a hole:
    // the card is already the club's.
    errorBuilder: (_, _, _) => const SizedBox.shrink(),
  );
}

/// "Latest" on a small dark pill above the lead's headline, as the club's first app labels
/// it. Capitals in Latin script only: Arabic and Hebrew have no case, and tracking would
/// break Arabic's joins, so both are left exactly as written.
class _LatestLabel extends StatelessWidget {
  const _LatestLabel({required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    final style = Theme.of(context).textTheme.labelSmall;
    final shown = latinUpperCase(context, text);
    return DecoratedBox(
      decoration: ShapeDecoration(
        // A translucent grey capsule, as the reference cuts it: lighter than the scrim it
        // sits on, so it reads as a capsule there, and dark enough that the white word
        // clears AA over the brightest photograph and on the field alike.
        color: SakhninTokens.ink500.withValues(alpha: 0.5),
        shape: const StadiumBorder(),
      ),
      child: Padding(
        padding: const EdgeInsetsDirectional.symmetric(
          horizontal: SakhninTokens.space2,
          vertical: SakhninTokens.space1,
        ),
        child: Text(
          shown,
          // Spoken as the word, not spelled out as capitals.
          semanticsLabel: text,
          maxLines: 1,
          style: style?.copyWith(
            color: SakhninColours.of(context).onField,
            fontWeight: FontWeight.w700,
            // Capitals want a little air; only where they are capitals.
            letterSpacing: shown == text ? null : (style.fontSize ?? 0) * 0.08,
          ),
        ),
      ),
    );
  }
}

/// A tifo of the club's horse, held up in the corner of a lead story with no photograph.
///
/// Cards of the field's own light, sampled from the horse, in the top corner at the end of
/// the line — away from the headline, which starts at the other edge and sits at the
/// bottom. Static: the tifo turns in the intro; here it is the field's texture, kept faint
/// enough that the field's text pairs keep their contrast where the two meet. The horse
/// faces the way the crest's horse faces in every language; only the corner it is held up
/// in follows the reading direction.
class _TifoHorse extends StatelessWidget {
  const _TifoHorse();

  @override
  Widget build(BuildContext context) {
    final rtl = Directionality.of(context) == TextDirection.rtl;
    final light = Theme.of(context).colorScheme.onSurface;

    return IgnorePointer(
      child: ExcludeSemantics(
        child: LayoutBuilder(
          builder: (context, constraints) {
            final grid = TifoGrid.fit(constraints.biggest);
            final width = (grid.columns * 0.5).roundToDouble();
            final height = (grid.rows * 0.6).roundToDouble();
            final region = Rect.fromLTWH(
              rtl ? 1 : grid.columns - width - 1,
              1,
              width,
              height,
            );
            return FutureBuilder<TifoSilhouette>(
              future: TifoSilhouette.fromAsset(
                BrandAsset.horse,
                columns: grid.columns,
                rows: grid.rows,
                region: region,
                alignment: rtl ? Alignment.topLeft : Alignment.topRight,
              ),
              builder: (context, snapshot) {
                final horse = snapshot.data;
                if (horse == null) return const SizedBox.shrink();
                return Center(
                  child: TifoMosaic(
                    pattern: TifoPattern(grid).withBack(horse, face: 1),
                    // No card at all outside the horse: a block of blank cards behind
                    // a headline would read as a texture patch, not as a tifo.
                    palette: [
                      light.withValues(alpha: 0),
                      light.withValues(alpha: 0.10),
                    ],
                  ),
                );
              },
            );
          },
        ),
      ),
    );
  }
}

/// An ordinary story: a white card with its picture at the start of the line, the headline
/// beside it and the date and category under the headline — the club's first app's row,
/// on this app's card, soft-shadowed by day and lifted in tone at night.
class _ArticleRow extends StatelessWidget {
  const _ArticleRow({required this.article, this.showCategory = true});

  final ArticleSummary article;
  final bool showCategory;

  /// The thumbnail for a card whose content is [width] wide: about a third of the line,
  /// four by three, so the headline keeps two thirds of a small phone and the picture still
  /// reads as one on a large phone.
  static Size thumbFor(double width) {
    final side = (width * 0.32).clamp(7 * _pitch, 9 * _pitch);
    return Size(side, side * 3 / 4);
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    final l10n = AppLocalizations.of(context)!;

    final tags = [
      if (showCategory && article.categoryName != null)
        _CategoryChip(article.categoryName!),
      if (article.publishedAt != null)
        Text(
          _relativeDate(context, article.publishedAt!),
          style: theme.textTheme.labelSmall?.copyWith(
            color: colours.onSurfaceMuted,
          ),
        ),
      if (article.isFeatured)
        Text(
          l10n.featured,
          style: theme.textTheme.labelSmall?.copyWith(
            color: theme.colorScheme.primary,
            fontWeight: FontWeight.w700,
          ),
        ),
    ];

    return Card(
      clipBehavior: Clip.antiAlias,
      child: MergeSemantics(
        child: Semantics(
          button: true,
          child: InkWell(
            onTap: () => _openArticle(context, article),
            child: Padding(
              padding: const EdgeInsetsDirectional.all(SakhninTokens.space3),
              child: LayoutBuilder(
                builder: (context, constraints) {
                  final thumb = thumbFor(constraints.maxWidth);
                  return Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      ClipRRect(
                        borderRadius: BorderRadius.circular(
                          SakhninTokens.radiusMd,
                        ),
                        child: SizedBox.fromSize(
                          size: thumb,
                          // Same hero tag as the article's cover: the flight morphs this
                          // thumbnail into the article's wide picture.
                          child: ArticleCover(
                            id: article.id,
                            image: article.coverImage,
                            compact: true,
                          ),
                        ),
                      ),
                      const SizedBox(width: SakhninTokens.space3),
                      Expanded(
                        child: ConstrainedBox(
                          // At least as tall as the picture, so the details sit level
                          // with its foot and the headline with its top.
                          constraints: BoxConstraints(minHeight: thumb.height),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Padding(
                                padding: const EdgeInsetsDirectional.only(
                                  bottom: SakhninTokens.space2,
                                ),
                                child: ArticleTitleHero(
                                  id: article.id,
                                  title: article.title,
                                  style: theme.textTheme.titleMedium!,
                                  maxLines: 3,
                                ),
                              ),
                              if (tags.isNotEmpty || article.isFallbackLocale)
                                Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    if (tags.isNotEmpty)
                                      Wrap(
                                        spacing: SakhninTokens.space2,
                                        runSpacing: SakhninTokens.space1,
                                        crossAxisAlignment:
                                            WrapCrossAlignment.center,
                                        children: tags,
                                      ),
                                    if (article.isFallbackLocale) ...[
                                      if (tags.isNotEmpty)
                                        const SizedBox(
                                          height: SakhninTokens.space1,
                                        ),
                                      // Said out loud rather than left to look like a
                                      // bug.
                                      Row(
                                        children: [
                                          Icon(
                                            Icons.translate,
                                            size: SakhninTokens.iconXs,
                                            color: colours.onSurfaceMuted,
                                          ),
                                          const SizedBox(
                                            width: SakhninTokens.space1,
                                          ),
                                          Flexible(
                                            child: Text(
                                              l10n.notAvailableInYourLanguage,
                                              style: theme.textTheme.labelSmall
                                                  ?.copyWith(
                                                    color:
                                                        colours.onSurfaceMuted,
                                                  ),
                                            ),
                                          ),
                                        ],
                                      ),
                                    ],
                                  ],
                                ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  );
                },
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// The category, as a filled brand tint rather than a grey outline.
///
/// It tells club announcements from match news while scrolling. Cut like a tifo card — a
/// small rounded tile, as the theme cuts its chips — rather than as a pill.
class _CategoryChip extends StatelessWidget {
  const _CategoryChip(this.label);

  final String label;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final dark = theme.brightness == Brightness.dark;

    return Container(
      padding: const EdgeInsetsDirectional.symmetric(
        horizontal: SakhninTokens.space2,
        vertical: SakhninTokens.space1 / 2,
      ),
      decoration: BoxDecoration(
        // Both pairs are checked against the WCAG AA floor in
        // test/category_chip_contrast_test.dart — a tint light enough to look calm is
        // exactly the kind that stops being readable.
        color: dark ? SakhninTokens.red900 : SakhninTokens.red50,
        borderRadius: BorderRadius.circular(SakhninTokens.radiusSm),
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

/// The feed's own silhouette while the first page is in flight.
///
/// The countdown card from the first frame — most of the season there is a next match, so
/// the red arrives before the data does — then the lead story's field, then story cards
/// cut into tifo cards where their pictures and words will be. The arrival of real stories
/// changes what is in the cards and nothing else.
class _FeedSkeleton extends StatelessWidget {
  const _FeedSkeleton({required this.withMatch});

  /// The countdown card's place, on the News feed only.
  final bool withMatch;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    return SingleChildScrollView(
      // Scrollable so a short phone clips the last placeholder instead of reporting an
      // overflow, and inert because there is nothing yet to scroll to.
      physics: const NeverScrollableScrollPhysics(),
      child: Semantics(
        container: true,
        liveRegion: true,
        label: l10n.stateLoading,
        child: ExcludeSemantics(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (withMatch) const NextMatchCardSkeleton(),
              const Padding(
                padding: EdgeInsetsDirectional.fromSTEB(
                  SakhninTokens.space4,
                  SakhninTokens.space4,
                  SakhninTokens.space4,
                  0,
                ),
                child: _LeadSkeleton(),
              ),
              for (var i = 0; i < 3; i++)
                _RowSlot(
                  first: i == 0,
                  child: Entrance(index: i, child: const _ArticleRowSkeleton()),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

/// The lead story's field at the lead's own shape, with the tifo loader turning in it.
class _LeadSkeleton extends StatelessWidget {
  const _LeadSkeleton();

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: BoxDecoration(
      borderRadius: _heroRadius,
      boxShadow: fieldCardShadow(context),
    ),
    child: LitField(
      borderRadius: _heroRadius,
      child: LayoutBuilder(
        builder: (context, constraints) => SizedBox(
          height: _heroHeight(constraints.maxWidth),
          child: const Center(child: TifoLoader(excludeSemantics: true)),
        ),
      ),
    ),
  );
}

/// A story card in tifo cards: the picture at the start, two lines of headline and the
/// details at the foot, where the real card puts them.
///
/// Every bar is one row of cards and sits a whole number of card rows below the first, so
/// the [Shimmer] mask cuts each into whole cards; the picture is a block of whole cards of
/// its own.
class _ArticleRowSkeleton extends StatelessWidget {
  const _ArticleRowSkeleton();

  /// The widest run of whole cards that fits [length].
  static double _wholeCards(double length) {
    final cards = math.max(
      1,
      ((length + SakhninTokens.tifoGutter) / _pitch).floor(),
    );
    return cards * _pitch - SakhninTokens.tifoGutter;
  }

  @override
  Widget build(BuildContext context) {
    final blank = Shimmer.baseColorOf(context);

    Widget bar(double width) => SizedBox(
      width: _wholeCards(width),
      height: SakhninTokens.tifoTile,
      child: ColoredBox(color: blank),
    );

    return Card(
      child: Padding(
        padding: const EdgeInsetsDirectional.all(SakhninTokens.space3),
        child: LayoutBuilder(
          builder: (context, constraints) {
            final thumb = _ArticleRow.thumbFor(constraints.maxWidth);
            // The card rows the picture spans; the details go on the last of them.
            final rows = ((thumb.height + SakhninTokens.tifoGutter) / _pitch)
                .floor();
            final text =
                constraints.maxWidth - thumb.width - SakhninTokens.space3;
            return Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                SizedBox.fromSize(
                  size: thumb,
                  child: Align(
                    alignment: AlignmentDirectional.topStart,
                    child: Shimmer(
                      child: SizedBox(
                        width: _wholeCards(thumb.width),
                        height: _wholeCards(thumb.height),
                        child: ColoredBox(color: blank),
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: SakhninTokens.space3),
                Expanded(
                  child: SizedBox(
                    height: thumb.height,
                    child: Align(
                      alignment: AlignmentDirectional.topStart,
                      child: Shimmer(
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            bar(text * 0.9),
                            const SizedBox(
                              height: _pitch * 2 - SakhninTokens.tifoTile,
                            ),
                            bar(text * 0.6),
                            if (rows > 3) ...[
                              SizedBox(
                                height:
                                    _pitch * (rows - 3) -
                                    SakhninTokens.tifoTile,
                              ),
                              bar(text * 0.35),
                            ],
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}

/// Shared by the lead story and the rows, rather than copied into both. Two copies of a
/// date rule is how one of them starts saying "0 days ago".
String _relativeDate(BuildContext context, DateTime when) {
  final l10n = AppLocalizations.of(context)!;
  final days = DateTime.now().difference(when).inDays;
  if (days <= 0) return l10n.today;
  if (days == 1) return l10n.yesterday;
  return l10n.daysAgo(days);
}
