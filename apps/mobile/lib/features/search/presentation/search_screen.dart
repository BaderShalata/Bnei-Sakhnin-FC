import 'dart:async';

// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/floodlight.dart';
import '../../../design_system/motion.dart';
import '../../../design_system/state_views.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/auth_controller.dart';
import '../../news/presentation/article_screen.dart';
import '../../squad/presentation/player_screen.dart';
import '../data/search_repository.dart';

final searchRepositoryProvider = Provider<SearchRepository>(
  (ref) => SearchRepository(ref.watch(apiClientProvider)),
);

class SearchScreen extends ConsumerStatefulWidget {
  const SearchScreen({super.key});

  @override
  ConsumerState<SearchScreen> createState() => _SearchScreenState();
}

class _SearchScreenState extends ConsumerState<SearchScreen> {
  final _controller = TextEditingController();
  Timer? _debounce;
  List<SearchHit> _hits = [];
  bool _searching = false;
  bool _searched = false;
  ApiException? _error;

  @override
  void dispose() {
    _debounce?.cancel();
    _controller.dispose();
    super.dispose();
  }

  void _onChanged(String term) {
    // Debounced, so typing "Sakhnin" issues one query rather than seven. Without this the
    // server does six times the work to produce results nobody sees.
    _debounce?.cancel();
    if (term.trim().length < 2) {
      setState(() {
        _hits = [];
        _searched = false;
        _error = null;
      });
      return;
    }
    _debounce = Timer(const Duration(milliseconds: 300), () => _run(term));
  }

  Future<void> _run(String term) async {
    setState(() {
      _searching = true;
      _error = null;
    });
    try {
      final locale = Localizations.localeOf(context).languageCode;
      final hits = await ref
          .read(searchRepositoryProvider)
          .search(term.trim(), locale);
      // Ignore a response that arrived after the query moved on, or an old slow request
      // overwrites the results for what the supporter is actually typing now.
      if (!mounted || _controller.text.trim() != term.trim()) return;
      setState(() {
        _hits = hits;
        _searching = false;
        _searched = true;
      });
    } on ApiException catch (e) {
      if (mounted) {
        setState(() {
          _error = e;
          _searching = false;
          _searched = true;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    // The field sits on the lit bar, so it is a filled slot with no rule of its own: the
    // page's outline, drawn on the club's red, read as a grey wire around a white box. The
    // fill is the theme's own for the brightness — white by day, the stand's raised tone at
    // night, where a white slab would glare out of the dark bar — and the caret says where
    // the focus is.
    final slot = OutlineInputBorder(
      borderRadius: BorderRadius.circular(SakhninTokens.radiusMd),
      borderSide: BorderSide.none,
    );

    return Scaffold(
      appBar: AppBar(
        flexibleSpace: const LitField(depth: 0.4),
        title: TextField(
          controller: _controller,
          autofocus: true,
          textInputAction: TextInputAction.search,
          onChanged: _onChanged,
          onSubmitted: _run,
          decoration: InputDecoration(
            hintText: l10n.searchHint,
            isDense: true,
            prefixIcon: const Icon(Icons.search),
            border: slot,
            enabledBorder: slot,
            focusedBorder: slot,
            contentPadding: const EdgeInsetsDirectional.symmetric(
              horizontal: SakhninTokens.space3,
              vertical: SakhninTokens.space2,
            ),
          ),
        ),
        actions: [
          // Listening to the controller rather than to `setState`: typing two or more
          // characters does not rebuild this screen until the results land, so the clear
          // button used to stay hidden for the whole time a query was in flight — exactly
          // when somebody wants to abandon it.
          ValueListenableBuilder<TextEditingValue>(
            valueListenable: _controller,
            builder: (context, value, _) => value.text.isEmpty
                ? const SizedBox.shrink()
                : IconButton(
                    tooltip: l10n.searchClear,
                    icon: const Icon(Icons.clear),
                    onPressed: () {
                      _controller.clear();
                      _onChanged('');
                    },
                  ),
          ),
        ],
      ),
      body: Builder(
        builder: (context) {
          if (_error != null) {
            return _Centred(
              child: _error!.code == ApiErrorCode.offline
                  ? OfflineView(onRetry: () => _run(_controller.text))
                  : ErrorView(
                      onRetry: () => _run(_controller.text),
                      message: _error!.localizedMessage(context),
                    ),
            );
          }
          if (_searching && _hits.isEmpty) {
            // The shape of what is coming: a column of rows the size of a result. The
            // centred spinner that stood here threw the list away and then rebuilt it, so
            // every search ended in a jump.
            return const SkeletonList(items: 6, itemHeight: 64);
          }
          if (!_searched) {
            return _Centred(child: EmptyView(message: l10n.searchPrompt));
          }
          if (_hits.isEmpty) {
            return _Centred(
              child: EmptyView(
                message: l10n.searchNoResults(_controller.text.trim()),
              ),
            );
          }

          return ListView.separated(
            padding: const EdgeInsetsDirectional.symmetric(
              vertical: SakhninTokens.space2,
            ),
            itemCount: _hits.length,
            // Seat rows, from where the words start past the leading glyph.
            separatorBuilder: (_, _) => const SeatRowDivider(
              indent:
                  SakhninTokens.space4 +
                  SakhninTokens.iconMd +
                  SakhninTokens.space3,
              endIndent: SakhninTokens.space4,
            ),
            itemBuilder: (context, index) => Entrance(
              index: index,
              child: _HitRow(hit: _hits[index]),
            ),
          );
        },
      ),
    );
  }
}

/// Holds a state panel at its own size in the middle of the page, rather than letting it
/// stretch to the full height of an empty screen.
class _Centred extends StatelessWidget {
  const _Centred({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => Center(
    child: SingleChildScrollView(
      padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
      child: child,
    ),
  );
}

class _HitRow extends StatelessWidget {
  const _HitRow({required this.hit});

  final SearchHit hit;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;

    return Pressable(
      child: ListTile(
        leading: Icon(
          hit.isArticle ? Icons.article_outlined : Icons.person_outline,
          color: colours.onSurfaceMuted,
        ),
        // Direction from the hit's own language, not the UI's: an Arabic result inside an
        // English UI would otherwise render left to right.
        title: Directionality(
          textDirection: (hit.locale == 'ar' || hit.locale == 'he')
              ? TextDirection.rtl
              : TextDirection.ltr,
          child: Text(hit.title, maxLines: 2, overflow: TextOverflow.ellipsis),
        ),
        subtitle: _subtitle(context, l10n, theme, colours),
        onTap: () => Navigator.of(context).push(
          MaterialPageRoute<void>(
            builder: (_) => hit.isArticle
                ? ArticleScreen(slug: hit.slug)
                : PlayerScreen(slug: hit.slug),
          ),
        ),
      ),
    );
  }

  Widget? _subtitle(
    BuildContext context,
    AppLocalizations l10n,
    ThemeData theme,
    SakhninColours colours,
  ) {
    if (hit.isFallbackLocale) {
      return Text(
        l10n.notAvailableInYourLanguage,
        style: theme.textTheme.labelSmall?.copyWith(
          color: colours.onSurfaceMuted,
        ),
      );
    }
    final subtitle = hit.subtitle;
    if (subtitle == null) return null;
    return Text(subtitle, maxLines: 1, overflow: TextOverflow.ellipsis);
  }
}
