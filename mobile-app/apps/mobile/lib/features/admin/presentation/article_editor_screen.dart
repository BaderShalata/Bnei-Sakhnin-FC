// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../design_system/state_views.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/auth_controller.dart';
import '../../news/data/news_repository.dart' show juniorCategorySlug;
import '../data/admin_access.dart';
import '../data/admin_models.dart';
import '../data/admin_repository.dart';
import 'admin_common.dart';
import 'admin_image_field.dart';

/// Write or edit an article: its text in each language, a cover photo, a category, and
/// whether it leads the news.
///
/// New articles are saved as drafts, invisible to supporters, and go live only through
/// Publish — a separate step, and a separate permission in the API. Publish saves first,
/// so what goes live is what is on the screen.
class ArticleEditorScreen extends ConsumerStatefulWidget {
  const ArticleEditorScreen({super.key, this.articleId, this.junior = false});

  /// Null for a new article.
  final String? articleId;

  /// A Sakhnin Junior story: filed under the Junior category, with no category to choose.
  /// The News editor leaves Junior out of its list, so the two never swap stories by
  /// accident.
  final bool junior;

  @override
  ConsumerState<ArticleEditorScreen> createState() =>
      _ArticleEditorScreenState();
}

class _Fields {
  final title = TextEditingController();
  final summary = TextEditingController();
  final body = TextEditingController();

  bool get isEmpty =>
      title.text.trim().isEmpty &&
      summary.text.trim().isEmpty &&
      body.text.trim().isEmpty;

  void fill(ArticleTranslation? t) {
    title.text = t?.title ?? '';
    summary.text = t?.summary ?? '';
    body.text = t?.body ?? '';
  }

  void addListener(VoidCallback listener) {
    title.addListener(listener);
    summary.addListener(listener);
    body.addListener(listener);
  }

  void dispose() {
    title.dispose();
    summary.dispose();
    body.dispose();
  }
}

class _ArticleEditorScreenState extends ConsumerState<ArticleEditorScreen> {
  final _fields = {for (final l in adminLocales) l: _Fields()};

  AdminArticle? _article;
  List<AdminCategory> _categories = const [];
  String? _categorySlug;
  bool _featured = false;
  AdminImage? _cover;

  /// Arabic first, whatever language the app is in: it is the club's language and the
  /// one supporters fall back to. Opening on the app's language put Arabic text into the
  /// English slot whenever an editor's phone was set to English.
  String _language = 'ar';

  Object? _loadError;
  bool _loading = true;
  bool _busy = false;
  bool _uploading = false;
  bool _dirty = false;
  bool _filling = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    for (final f in _fields.values) {
      f.addListener(_changed);
    }
    _load();
  }

  @override
  void dispose() {
    for (final f in _fields.values) {
      f.dispose();
    }
    super.dispose();
  }

  /// Every keystroke: marks the form unsaved, and lets the language ticks follow the text.
  void _changed() {
    if (_filling) return;
    setState(() => _dirty = true);
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _loadError = null;
    });
    final repo = ref.read(adminRepositoryProvider);
    try {
      final id = widget.articleId;
      final results = await Future.wait<Object>([
        repo.articleCategories(),
        if (id != null) repo.article(id),
      ]);
      if (!mounted) return;
      _categories = results[0] as List<AdminCategory>;
      if (id != null) _show(results[1] as AdminArticle);
      setState(() => _loading = false);
    } catch (e) {
      if (mounted) {
        setState(() {
          _loading = false;
          _loadError = e;
        });
      }
    }
  }

  /// Puts a loaded or saved article on the screen without counting it as an edit.
  void _show(AdminArticle article) {
    _filling = true;
    _article = article;
    _categorySlug = article.categorySlug;
    _featured = article.isFeatured;
    _cover = article.coverImage;
    for (final l in adminLocales) {
      _fields[l]!.fill(article.translation(l));
    }
    _filling = false;
    _dirty = false;
  }

  /// The form as the API wants it, or null with the reason shown.
  ArticleDraft? _draft() {
    final l10n = AppLocalizations.of(context)!;
    final translations = <ArticleTranslation>[];
    for (final l in adminLocales) {
      final f = _fields[l]!;
      if (f.isEmpty) continue;
      final title = f.title.text.trim();
      final body = f.body.text.trim();
      if (title.isEmpty || body.isEmpty) {
        setState(() {
          _language = l;
          _error = l10n.adminLanguageIncomplete(languageName(l10n, l));
        });
        return null;
      }
      translations.add(
        ArticleTranslation(
          locale: l,
          title: title,
          summary: f.summary.text.trim(),
          body: body,
        ),
      );
    }
    if (translations.isEmpty) {
      setState(() => _error = l10n.adminNeedOneLanguage);
      return null;
    }
    return ArticleDraft(
      slug:
          _article?.slug ??
          slugFor(prefix: 'news', english: _fields['en']!.title.text),
      translations: translations,
      categorySlug: widget.junior ? juniorCategorySlug : _categorySlug,
      isFeatured: _featured,
      coverImageId: _cover?.id,
    );
  }

  /// Saves, and returns the saved article — or null, with the reason on screen.
  Future<AdminArticle?> _save({bool quiet = false}) async {
    final draft = _draft();
    if (draft == null) return null;
    final l10n = AppLocalizations.of(context)!;
    setState(() {
      _busy = true;
      _error = null;
    });
    final repo = ref.read(adminRepositoryProvider);
    try {
      final current = _article;
      final saved = current == null
          ? await repo.createArticle(draft)
          : await repo.updateArticle(current.id, current.version, draft);
      if (!mounted) return null;
      setState(() => _show(saved));
      if (!quiet) showAdminMessage(context, l10n.adminSaved);
      return saved;
    } catch (e) {
      if (mounted) setState(() => _error = adminErrorText(context, e));
      return null;
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  /// Asks, deletes, and closes the editor: there is nothing left to edit.
  Future<void> _delete({
    required String title,
    required String body,
    required String name,
    required Future<void> Function() delete,
  }) async {
    if (!await confirmDelete(context, title: title, body: body, name: name)) {
      return;
    }
    if (!mounted) return;
    final l10n = AppLocalizations.of(context)!;
    setState(() => _busy = true);
    try {
      await delete();
      if (!mounted) return;
      // Not "unsaved" any more: gone.
      setState(() => _dirty = false);
      showAdminMessage(context, l10n.adminDeleted);
      Navigator.of(context).pop();
    } catch (e) {
      if (mounted) {
        setState(() {
          _busy = false;
          _error = adminErrorText(context, e);
        });
      }
    }
  }

  Future<void> _setStatus(ArticleStatus status) async {
    final l10n = AppLocalizations.of(context)!;
    var article = _article;
    // What goes live is what is on the screen: unsaved edits are saved first.
    if (article == null || _dirty) {
      article = await _save(quiet: true);
      if (article == null) return;
    }
    if (!mounted) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final updated = await ref
          .read(adminRepositoryProvider)
          .setArticleStatus(article.id, status);
      if (!mounted) return;
      setState(() => _show(updated));
      showAdminMessage(
        context,
        status == 'published'
            ? l10n.adminPublishedNow
            : l10n.adminStatusLabel(statusName(l10n, status)),
      );
    } catch (e) {
      if (mounted) setState(() => _error = adminErrorText(context, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  (String, String)? _titleForPhoto() {
    final first = [_language, ...adminLocales].firstWhere(
      (l) => _fields[l]!.title.text.trim().isNotEmpty,
      orElse: () => '',
    );
    return first.isEmpty ? null : (_fields[first]!.title.text.trim(), first);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final appLocale = Localizations.localeOf(context).languageCode;
    final state = ref.watch(authControllerProvider);
    final access = AdminAccess.of(state is AuthSignedIn ? state.user : null);
    final article = _article;
    final status = article?.status ?? 'draft';
    final locked = _busy || _uploading;

    final title = widget.articleId != null || article != null
        ? l10n.adminEditArticle
        : widget.junior
        ? l10n.adminNewJuniorStory
        : l10n.adminNewArticle;
    final categories = [
      for (final c in _categories)
        if (c.slug != juniorCategorySlug) c,
    ];

    if (_loading || _loadError != null) {
      return Scaffold(
        appBar: AppBar(title: Text(title)),
        body: Padding(
          padding: const EdgeInsets.all(SakhninTokens.space4),
          child: _loading
              ? const LoadingView(height: 160)
              : ErrorView(
                  onRetry: _load,
                  message: adminErrorText(context, _loadError!),
                ),
        ),
      );
    }

    final f = _fields[_language]!;
    final direction = directionFor(_language);

    return EditorScaffold(
      title: title,
      dirty: _dirty,
      actions: [
        if (article != null && access.deleteNews)
          IconButton(
            tooltip: l10n.adminDelete,
            onPressed: locked
                ? null
                : () => _delete(
                    title: widget.junior
                        ? l10n.adminDeleteJuniorTitle
                        : l10n.adminDeleteArticleTitle,
                    body: l10n.adminDeleteArticleBody,
                    name: _fields.values
                        .map((f) => f.title.text.trim())
                        .firstWhere((t) => t.isNotEmpty, orElse: () => ''),
                    delete: () => ref
                        .read(adminRepositoryProvider)
                        .deleteArticle(article.id),
                  ),
            icon: const Icon(Icons.delete_outline),
          ),
        if (article != null && access.publishNews && status != 'archived')
          PopupMenuButton<String>(
            enabled: !locked,
            onSelected: _setStatus,
            itemBuilder: (_) => [
              PopupMenuItem(value: 'archived', child: Text(l10n.adminArchive)),
            ],
          ),
      ],
      body: ListView(
        padding: const EdgeInsets.all(SakhninTokens.space4),
        children: [
          Row(children: [StatusPill(status: status)]),
          const SizedBox(height: SakhninTokens.space4),
          EditorSection(
            title: l10n.adminTitlesSection,
            hint: l10n.adminTitlesHint,
            children: [
              LanguageSwitcher(
                selected: _language,
                onSelected: (l) => setState(() => _language = l),
                isFilled: (l) => !_fields[l]!.isEmpty,
              ),
              fieldGap,
              TextField(
                key: ValueKey('title-$_language'),
                controller: f.title,
                textDirection: direction,
                maxLength: 200,
                textInputAction: TextInputAction.next,
                decoration: InputDecoration(
                  labelText: l10n.adminFieldTitle,
                  counterText: '',
                ),
              ),
              fieldGap,
              TextField(
                key: ValueKey('summary-$_language'),
                controller: f.summary,
                textDirection: direction,
                maxLength: 400,
                minLines: 2,
                maxLines: 4,
                decoration: InputDecoration(
                  labelText: l10n.adminFieldSummary,
                  counterText: '',
                ),
              ),
              fieldGap,
              TextField(
                key: ValueKey('body-$_language'),
                controller: f.body,
                textDirection: direction,
                maxLength: 40000,
                minLines: 8,
                maxLines: null,
                keyboardType: TextInputType.multiline,
                decoration: InputDecoration(
                  labelText: l10n.adminFieldBody,
                  alignLabelWithHint: true,
                  counterText: '',
                ),
              ),
            ],
          ),
          if (access.uploadPhotos) ...[
            AdminImageField(
              label: l10n.adminCoverPhoto,
              image: _cover,
              fallbackDescription: _titleForPhoto,
              onBusyChanged: (busy) => setState(() => _uploading = busy),
              onChanged: (image) => setState(() {
                _cover = image;
                _dirty = true;
              }),
            ),
            const SizedBox(height: SakhninTokens.space6),
          ],
          if (!widget.junior) ...[
            DropdownButtonFormField<String?>(
              // A category since removed would match no item, which the dropdown treats
              // as a programming error; it shows as "No category" instead.
              initialValue: categories.any((c) => c.slug == _categorySlug)
                  ? _categorySlug
                  : null,
              decoration: InputDecoration(labelText: l10n.adminFieldCategory),
              items: [
                DropdownMenuItem(
                  value: null,
                  child: Text(l10n.adminNoCategory),
                ),
                for (final c in categories)
                  DropdownMenuItem(
                    value: c.slug,
                    child: Text(c.nameFor(appLocale)),
                  ),
              ],
              onChanged: locked
                  ? null
                  : (slug) => setState(() {
                      _categorySlug = slug;
                      _dirty = true;
                    }),
            ),
            fieldGap,
          ],
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            title: Text(l10n.adminFieldFeatured),
            subtitle: Text(l10n.adminFeaturedArticleHint),
            value: _featured,
            onChanged: locked
                ? null
                : (v) => setState(() {
                    _featured = v;
                    _dirty = true;
                  }),
          ),
        ],
      ),
      bottomBar: EditorActionBar(
        error: _error,
        busy: _busy,
        actions: [
          OutlinedButton(
            onPressed: locked || (article != null && !_dirty) ? null : _save,
            child: Text(l10n.adminSave),
          ),
          if (access.publishNews)
            status == 'published'
                ? FilledButton.tonal(
                    onPressed: locked ? null : () => _setStatus('draft'),
                    child: Text(l10n.adminUnpublish),
                  )
                : FilledButton(
                    onPressed: locked ? null : () => _setStatus('published'),
                    child: Text(l10n.adminPublish),
                  ),
        ],
      ),
    );
  }
}
