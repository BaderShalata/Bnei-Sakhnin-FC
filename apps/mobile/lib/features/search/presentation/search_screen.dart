import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../design_system/app_theme.dart';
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
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;

    return Scaffold(
      appBar: AppBar(
        title: TextField(
          controller: _controller,
          autofocus: true,
          textInputAction: TextInputAction.search,
          onChanged: _onChanged,
          onSubmitted: _run,
          decoration: InputDecoration(
            hintText: l10n.searchHint,
            border: InputBorder.none,
          ),
        ),
        actions: [
          if (_controller.text.isNotEmpty)
            IconButton(
              tooltip: l10n.searchClear,
              icon: const Icon(Icons.clear),
              onPressed: () {
                _controller.clear();
                _onChanged('');
                setState(() {});
              },
            ),
        ],
      ),
      body: Builder(
        builder: (context) {
          if (_error != null) {
            return Padding(
              padding: const EdgeInsets.all(SakhninTokens.space4),
              child: _error!.code == ApiErrorCode.offline
                  ? OfflineView(onRetry: () => _run(_controller.text))
                  : ErrorView(
                      onRetry: () => _run(_controller.text),
                      message: _error!.localizedMessage(context),
                    ),
            );
          }
          if (_searching && _hits.isEmpty) {
            return const LoadingView(height: 200);
          }
          if (!_searched) {
            return Center(
              child: Padding(
                padding: const EdgeInsets.all(SakhninTokens.space6),
                child: Text(
                  l10n.searchPrompt,
                  textAlign: TextAlign.center,
                  style: theme.textTheme.bodyMedium?.copyWith(
                    color: colours.onSurfaceMuted,
                  ),
                ),
              ),
            );
          }
          if (_hits.isEmpty) {
            return EmptyView(
              message: l10n.searchNoResults(_controller.text.trim()),
            );
          }

          return ListView.separated(
            padding: const EdgeInsets.all(SakhninTokens.space4),
            itemCount: _hits.length,
            separatorBuilder: (_, __) => const Divider(height: 1),
            itemBuilder: (context, index) {
              final hit = _hits[index];
              return ListTile(
                contentPadding: EdgeInsets.zero,
                leading: Icon(
                  hit.isArticle ? Icons.article_outlined : Icons.person_outline,
                  color: colours.onSurfaceMuted,
                ),
                // Direction from the hit's own language, not the UI's: an Arabic result
                // inside an English UI would otherwise render left to right.
                title: Directionality(
                  textDirection: (hit.locale == 'ar' || hit.locale == 'he')
                      ? TextDirection.rtl
                      : TextDirection.ltr,
                  child: Text(hit.title),
                ),
                subtitle: hit.isFallbackLocale
                    ? Text(
                        l10n.notAvailableInYourLanguage,
                        style: theme.textTheme.labelSmall?.copyWith(
                          color: colours.onSurfaceMuted,
                        ),
                      )
                    : hit.subtitle != null
                    ? Text(
                        hit.subtitle!,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      )
                    : null,
                onTap: () => Navigator.of(context).push(
                  MaterialPageRoute<void>(
                    builder: (_) => hit.isArticle
                        ? ArticleScreen(slug: hit.slug)
                        : PlayerScreen(slug: hit.slug),
                  ),
                ),
              );
            },
          );
        },
      ),
    );
  }
}
