// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/floodlight.dart';
import '../../../design_system/motion.dart';
import '../../../design_system/state_views.dart';
import '../../../l10n/app_localizations.dart';
import '../../matches/presentation/next_match.dart' show Kickoff;
import '../data/article.dart';
import 'article_hero.dart';
import 'news_feed_screen.dart';

/// One story, at reading size.
class ArticleScreen extends ConsumerStatefulWidget {
  const ArticleScreen({super.key, required this.slug, this.preview});

  final String slug;

  /// The card this screen was opened from, when it was opened from a card.
  ///
  /// It is what the flight lands on: with it the picture and the headline are on screen
  /// from the first frame and only the body is being waited for. Opened from search there
  /// is no card, nothing is flying, and the screen loads cold.
  final ArticleSummary? preview;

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
      _fail(e);
    } catch (error, stack) {
      // A response this build cannot read must not leave the story loading forever — the
      // same gap that kept the Matches tab on its skeleton when the next match came back
      // empty.
      debugPrint('Article ${widget.slug} failed to load: $error\n$stack');
      _fail(const ApiException(ApiErrorCode.internal, 'Something went wrong.'));
    }
  }

  void _fail(ApiException error) {
    if (!mounted) return;
    setState(() {
      _error = error;
      _loading = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final article = _article;
    // Whatever is known about the story right now: the detail once it arrives, the card it
    // was opened from until then.
    final summary = article ?? widget.preview;

    return Scaffold(
      appBar: AppBar(
        title: Text(summary?.categoryName ?? ''),
        // Lit like every bar a supporter reaches from the feed: the club's field at a
        // bar's depth, not a flat red.
        flexibleSpace: const LitField(depth: 0.4),
      ),
      body: Builder(
        builder: (context) {
          if (_error != null) {
            return Padding(
              padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
              child: _error!.code == ApiErrorCode.offline
                  ? OfflineView(onRetry: _load)
                  : ErrorView(
                      onRetry: _load,
                      message: _error!.localizedMessage(context),
                    ),
            );
          }

          if (summary == null) {
            return _loading
                ? const _ArticleSkeleton()
                : Padding(
                    padding: const EdgeInsetsDirectional.all(
                      SakhninTokens.space4,
                    ),
                    child: EmptyView(message: l10n.stateEmpty),
                  );
          }

          return _ArticleView(
            summary: summary,
            article: article,
            flownIn: widget.preview != null,
          );
        },
      ),
    );
  }
}

class _ArticleView extends StatelessWidget {
  const _ArticleView({
    required this.summary,
    required this.article,
    required this.flownIn,
  });

  /// The story as currently known — the card's copy of it until the detail lands.
  final ArticleSummary summary;

  /// Null while the body is still on its way.
  final ArticleDetail? article;

  /// Whether a hero flight brought the header here.
  final bool flownIn;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final l10n = AppLocalizations.of(context)!;
    final cover = summary.coverImage;
    final detail = article;

    final title = ArticleTitleHero(
      id: summary.id,
      title: summary.title,
      style: theme.textTheme.headlineLarge!,
    );

    return ListView(
      padding: EdgeInsetsDirectional.zero,
      children: [
        // Full-bleed, and the first thing under the bar: it is the same widget the card
        // drew, so the flight has nothing to reconcile when it arrives.
        //
        // Unconditional, because the card is unconditional. Guarding on a null image here
        // meant a story with no photograph showed a generated cover on the card and then
        // nothing at all at the top of the article — and the hero had no landing place, so
        // the flight silently did not happen.
        ArticleCover(id: summary.id, image: cover, dimmed: true),
        Padding(
          padding: const EdgeInsetsDirectional.fromSTEB(
            SakhninTokens.space4,
            SakhninTokens.space4,
            SakhninTokens.space4,
            SakhninTokens.space10,
          ),
          child: Center(
            child: ConstrainedBox(
              // A reading measure. Body text set the full width of a tablet runs to well
              // over a hundred characters a line, which is where a reader starts losing
              // their place returning to the next one. The medium breakpoint is already
              // the width at which this app stops being a phone layout.
              constraints: const BoxConstraints(
                maxWidth: SakhninTokens.breakpointMd,
              ),
              // Fills that measure instead of shrink-wrapping to the longest line: a short
              // story would otherwise render as a narrow column floating mid-page.
              child: SizedBox(
                width: double.infinity,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // The headline is where the flight lands, and an entrance on top of that
                    // would fade it in underneath its own arrival. With nothing flying — the
                    // screen opened from search — it gets the entrance instead.
                    flownIn ? title : Entrance(child: title),
                    const SizedBox(height: SakhninTokens.space2),
                    Entrance(index: 1, child: _Byline(summary: summary)),
                    if (summary.isFallbackLocale) ...[
                      const SizedBox(height: SakhninTokens.space3),
                      Entrance(
                        index: 2,
                        child: Container(
                          padding: const EdgeInsetsDirectional.all(
                            SakhninTokens.space3,
                          ),
                          decoration: BoxDecoration(
                            color: colours.surfaceRaised,
                            border: Border.all(color: colours.border),
                            borderRadius: BorderRadius.circular(
                              SakhninTokens.radiusMd,
                            ),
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
                      ),
                    ],
                    const SizedBox(height: SakhninTokens.space4),
                    if (detail == null)
                      // The body, in the shape it will arrive in. The header above is real
                      // already, so only the part actually missing is standing in.
                      const SkeletonList(
                        items: 3,
                        itemHeight: 96,
                        padding: EdgeInsetsDirectional.zero,
                      )
                    else
                      Entrance(index: 3, child: _Body(article: detail)),
                  ],
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class _Byline extends StatelessWidget {
  const _Byline({required this.summary});

  final ArticleSummary summary;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final published = summary.publishedAt;
    if (published == null) return const SizedBox.shrink();

    // The month by name, in the app's language ("3 ديسمبر 2026", "Dec 3, 2026"), so the
    // day and the month cannot be confused the way 12/7 can. The digits are Western in
    // every locale, as everywhere else in the app: intl's Arabic data writes
    // Arabic-Indic ones, so they are folded back. The line takes the paragraph's own
    // direction. It used to be pinned left to right, which suited a run of digits and
    // slashes, but a date with a month name in it is words, and pinned that way the
    // Arabic one read with its year first.
    return Text(
      Kickoff.westernDigits(
        DateFormat.yMMMd(
          Localizations.localeOf(context).languageCode,
        ).format(published.toLocal()),
      ),
      style: theme.textTheme.labelMedium?.copyWith(
        color: colours.onSurfaceMuted,
      ),
    );
  }
}

/// The article body, one paragraph at a time.
///
/// Split rather than set as a single block: the source separates paragraphs with blank
/// lines, and inside one [Text] those become a gap of whatever the line height happens to
/// be. A long Arabic story then arrives as an unbroken wall with nowhere for the eye to
/// rest, which is the difference between a page someone reads and one they scroll past.
class _Body extends StatelessWidget {
  const _Body({required this.article});

  final ArticleDetail article;

  static final _paragraphBreak = RegExp(r'\n[ \t]*\n');

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final paragraphs = article.body
        .split(_paragraphBreak)
        .map((p) => p.trim())
        .where((p) => p.isNotEmpty)
        .toList();

    return Directionality(
      // The article body renders in the locale actually served, which may differ from the
      // app's locale — so its direction is derived from the content, not from the UI.
      // Otherwise Arabic fallback text inside an English UI would render left-to-right and
      // be unreadable.
      textDirection: _directionFor(article.locale),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          for (final (i, paragraph) in paragraphs.indexed) ...[
            if (i > 0) const SizedBox(height: SakhninTokens.space4),
            Text(paragraph, style: theme.textTheme.bodyLarge),
          ],
        ],
      ),
    );
  }

  TextDirection _directionFor(String locale) =>
      (locale == 'ar' || locale == 'he')
      ? TextDirection.rtl
      : TextDirection.ltr;
}

/// A cold open: nothing is known about the story yet, so the page stands in its own shape
/// — a headline, a line of date, and three paragraphs.
class _ArticleSkeleton extends StatelessWidget {
  const _ArticleSkeleton();

  @override
  Widget build(BuildContext context) => const SingleChildScrollView(
    physics: NeverScrollableScrollPhysics(),
    child: SkeletonList(items: 4, itemHeight: 96),
  );
}
