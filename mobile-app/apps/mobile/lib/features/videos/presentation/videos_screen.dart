import 'dart:math' as math;

// The framework's bundled Material library is deprecated in favour of package:material_ui.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../design_system/motion.dart';
import '../../../design_system/state_views.dart';
import '../../../l10n/app_localizations.dart';
import '../data/video.dart';
import '../data/videos_repository.dart';
import 'video_card.dart';
import 'video_player_screen.dart';

/// Between cards, across and down: one step, so the grid reads as one block of cards.
const _gutter = SakhninTokens.space3;

/// How many rows get an entrance: about the first screenful. Fading in rows as they are
/// scrolled to reads as the grid struggling to keep up.
const _staggeredRows = 4;

/// How close to the end of the grid the next page is asked for.
const _prefetchExtent = 600.0;

/// The club's videos: the shell's third section, a body under the shell's header.
///
/// Two columns of cards on the page, newest first, as in the club's first app. All four
/// states: the first page's silhouette while it loads, the horse when there is nothing yet,
/// and offline told apart from every other failure, because "no connection" is something
/// the supporter can act on.
class VideosScreen extends ConsumerStatefulWidget {
  const VideosScreen({super.key});

  @override
  ConsumerState<VideosScreen> createState() => _VideosScreenState();
}

class _VideosScreenState extends ConsumerState<VideosScreen> {
  final _scroll = ScrollController();

  List<Video> _items = const [];
  String? _cursor;
  bool _loading = true;
  bool _loadingMore = false;

  /// A next page failed. Further pages wait for the supporter to ask again, rather than
  /// firing a request at every scroll tick on a connection that has just failed one.
  bool _moreFailed = false;
  ApiException? _error;

  /// The language the grid was fetched in. The titles are the API's, translated there, so
  /// a change of language in settings means a fetch, not a rebuild.
  String? _locale;

  @override
  void initState() {
    super.initState();
    _scroll.addListener(_maybeLoadMore);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final locale = Localizations.localeOf(context).languageCode;
    if (locale == _locale) return;
    _locale = locale;
    // After this frame: the first load sets state, which is not for didChangeDependencies.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _load();
    });
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  VideosRepository get _repository => ref.read(videosRepositoryProvider);

  /// The first page. A first load and a retry put the silhouette back; a pull to refresh
  /// keeps the grid on screen under the indicator, and keeps it if the refresh fails.
  Future<void> _load({bool refreshing = false}) async {
    final locale = _locale!;
    if (!refreshing) {
      setState(() {
        _loading = true;
        _error = null;
      });
    }
    try {
      final page = await _repository.fetch(locale: locale);
      if (!mounted || locale != _locale) return;
      setState(() {
        _items = page.items;
        _cursor = page.nextCursor;
        _moreFailed = false;
        _loading = false;
        _error = null;
      });
      _fillViewport();
    } on ApiException catch (e) {
      _fail(e, locale: locale, refreshing: refreshing);
    } catch (error, stack) {
      // A response this build cannot read must not leave the grid loading for ever.
      debugPrint('The videos failed to load: $error\n$stack');
      _fail(
        const ApiException(ApiErrorCode.internal, 'Something went wrong.'),
        locale: locale,
        refreshing: refreshing,
      );
    }
  }

  void _fail(
    ApiException error, {
    required String locale,
    required bool refreshing,
  }) {
    // A request for the language the grid has just left is already superseded.
    if (!mounted || locale != _locale) return;
    if (refreshing && _error == null && _items.isNotEmpty) {
      // The videos on screen are still true. Losing them to a failed refresh would trade
      // something useful for an error; the failure is said, and the grid stays.
      ScaffoldMessenger.maybeOf(
        context,
      )?.showSnackBar(SnackBar(content: Text(error.localizedMessage(context))));
      return;
    }
    setState(() {
      _error = error;
      _loading = false;
    });
  }

  void _maybeLoadMore() {
    if (_loading || _loadingMore || _moreFailed || _cursor == null) return;
    final position = _scroll.position;
    if (position.pixels < position.maxScrollExtent - _prefetchExtent) return;
    _loadMore();
  }

  Future<void> _loadMore() async {
    final cursor = _cursor;
    final locale = _locale;
    if (cursor == null || locale == null) return;
    setState(() {
      _loadingMore = true;
      _moreFailed = false;
    });
    try {
      final page = await _repository.fetch(locale: locale, cursor: cursor);
      if (!mounted || locale != _locale) return;
      setState(() {
        // Dropped rather than appended if the server hands back one the grid already
        // holds: the same video twice in a grid looks like a fault, because it is one.
        final seen = _items.map((v) => v.id).toSet();
        _items = [..._items, ...page.items.where((v) => seen.add(v.id))];
        _cursor = page.nextCursor;
        _loadingMore = false;
      });
      _fillViewport();
    } catch (_) {
      // A failed next page must not take the grid already on screen with it.
      if (mounted && locale == _locale) {
        setState(() {
          _loadingMore = false;
          _moreFailed = true;
        });
      }
    }
  }

  /// A page too short to scroll never reaches the prefetch point, so the next one is asked
  /// for directly until the screen is full or there is nothing more.
  void _fillViewport() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || !_scroll.hasClients) return;
      if (_scroll.position.maxScrollExtent <= 0) _maybeLoadMore();
    });
  }

  /// Every video plays on its own screen, in the app: a stream in the platform's player, and
  /// a YouTube video, as the club website's highlights are, in YouTube's embedded one.
  Future<void> _open(Video video) async {
    await Navigator.of(context).push(
      MaterialPageRoute<void>(builder: (_) => VideoPlayerScreen(video: video)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;

    if (_loading) return const _GridSkeleton();

    final error = _error;
    if (error != null) {
      return _StatePage(
        onRefresh: () => _load(refreshing: true),
        child: error.code == ApiErrorCode.offline
            ? OfflineView(onRetry: _load)
            : ErrorView(
                onRetry: _load,
                message: error.localizedMessage(context),
              ),
      );
    }

    if (_items.isEmpty) {
      return _StatePage(
        onRefresh: () => _load(refreshing: true),
        child: EmptyView(message: l10n.videosEmpty),
      );
    }

    final rows = (_items.length / 2).ceil();
    final footer = (_cursor != null || _moreFailed) ? 1 : 0;

    return RefreshIndicator(
      onRefresh: () => _load(refreshing: true),
      child: ListView.builder(
        controller: _scroll,
        // Pullable even when the grid is shorter than the screen.
        physics: const AlwaysScrollableScrollPhysics(),
        padding: _gridPadding(context),
        itemCount: rows + footer,
        itemBuilder: (context, row) {
          final Widget child;
          if (row < rows) {
            final start = row * 2;
            final cards = _VideoRow(
              first: _items[start],
              second: start + 1 < _items.length ? _items[start + 1] : null,
              onOpen: _open,
            );
            child = row < _staggeredRows
                ? Entrance(index: row, child: cards)
                : cards;
          } else {
            child = _moreFailed
                ? _MoreFailed(onRetry: _loadMore)
                // The next page has a known shape, so it is drawn rather than spun for.
                : const _SkeletonRow();
          }
          return Padding(
            padding: EdgeInsetsDirectional.only(top: row == 0 ? 0 : _gutter),
            child: child,
          );
        },
      ),
    );
  }
}

/// The grid's margins: the page's side margin, and the end clear of whatever floats over
/// the bottom of the screen.
EdgeInsetsGeometry _gridPadding(BuildContext context) =>
    EdgeInsetsDirectional.fromSTEB(
      SakhninTokens.space4,
      SakhninTokens.space4,
      SakhninTokens.space4,
      MediaQuery.paddingOf(context).bottom + SakhninTokens.space6,
    );

/// Two cards side by side. A row rather than a sliver grid, so a card is as tall as its
/// content at any text size instead of a fixed aspect ratio clipping the title.
class _VideoRow extends StatelessWidget {
  const _VideoRow({
    required this.first,
    required this.second,
    required this.onOpen,
  });

  final Video first;
  final Video? second;
  final void Function(Video video) onOpen;

  @override
  Widget build(BuildContext context) {
    final second = this.second;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          child: VideoCard(video: first, onTap: () => onOpen(first)),
        ),
        const SizedBox(width: _gutter),
        Expanded(
          child: second == null
              ? const SizedBox.shrink()
              : VideoCard(video: second, onTap: () => onOpen(second)),
        ),
      ],
    );
  }
}

class _SkeletonRow extends StatelessWidget {
  const _SkeletonRow();

  @override
  Widget build(BuildContext context) => const Row(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Expanded(child: VideoCardSkeleton()),
      SizedBox(width: _gutter),
      Expanded(child: VideoCardSkeleton()),
    ],
  );
}

/// The grid's own silhouette while the first page is in flight: rows of cards in the same
/// place and at the same size as the real ones, so their arrival changes the pictures and
/// the words and nothing else.
class _GridSkeleton extends StatelessWidget {
  const _GridSkeleton();

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    return SingleChildScrollView(
      // Scrollable so a short phone clips the last row instead of reporting an overflow,
      // and inert because there is nothing yet to scroll to.
      physics: const NeverScrollableScrollPhysics(),
      padding: _gridPadding(context),
      child: Semantics(
        container: true,
        liveRegion: true,
        label: l10n.stateLoading,
        child: ExcludeSemantics(
          child: Column(
            children: [
              for (var i = 0; i < 3; i++)
                Padding(
                  padding: EdgeInsetsDirectional.only(
                    top: i == 0 ? 0 : _gutter,
                  ),
                  child: Entrance(index: i, child: const _SkeletonRow()),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

/// A next page that failed, at the end of the grid: what happened and the way on.
class _MoreFailed extends StatelessWidget {
  const _MoreFailed({required this.onRetry});

  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    return Padding(
      padding: const EdgeInsetsDirectional.symmetric(
        vertical: SakhninTokens.space2,
      ),
      child: Column(
        children: [
          Text(
            l10n.errorGeneric,
            textAlign: TextAlign.center,
            style: theme.textTheme.bodyMedium,
          ),
          const SizedBox(height: SakhninTokens.space2),
          OutlinedButton(onPressed: onRetry, child: Text(l10n.actionRetry)),
        ],
      ),
    );
  }
}

/// Empty, error and offline: the state's card in the middle of the page, as the shop
/// places its own, and still pullable, so a refresh works from every state.
class _StatePage extends StatelessWidget {
  const _StatePage({required this.onRefresh, required this.child});

  final Future<void> Function() onRefresh;
  final Widget child;

  @override
  Widget build(BuildContext context) => RefreshIndicator(
    onRefresh: onRefresh,
    child: LayoutBuilder(
      builder: (context, constraints) => SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
        child: ConstrainedBox(
          constraints: BoxConstraints(
            minHeight: math.max(
              0,
              constraints.maxHeight - SakhninTokens.space4 * 2,
            ),
          ),
          child: Center(
            // The full width of the page, less its margins: the state's card is a seat
            // like any other on the page, not a box hugging its sentence.
            child: SizedBox(width: double.infinity, child: child),
          ),
        ),
      ),
    ),
  );
}
