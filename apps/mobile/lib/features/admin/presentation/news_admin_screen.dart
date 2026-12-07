// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../l10n/app_localizations.dart';
import '../../auth/data/auth_controller.dart';
import '../../news/data/news_repository.dart' show juniorCategorySlug;
import '../data/admin_access.dart';
import '../data/admin_models.dart';
import '../data/admin_repository.dart';
import 'admin_common.dart';
import 'admin_list.dart';
import 'article_editor_screen.dart';

final adminArticlesProvider = FutureProvider.autoDispose<List<AdminArticleRow>>(
  (ref) => ref.watch(adminRepositoryProvider).articles(),
);

/// Every article, whatever its status — the editorial view, not the supporters' feed.
///
/// With [junior], the Sakhnin Junior stories instead: the same articles, filed under the
/// Junior category, which the News feed leaves out and the Junior page shows.
class NewsAdminScreen extends ConsumerWidget {
  const NewsAdminScreen({super.key, this.junior = false});

  final bool junior;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context)!;
    final material = MaterialLocalizations.of(context);
    final state = ref.watch(authControllerProvider);
    final access = AdminAccess.of(state is AuthSignedIn ? state.user : null);

    Future<void> open(String? id) async {
      await Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => ArticleEditorScreen(articleId: id, junior: junior),
        ),
      );
      // Whatever happened in the editor — saved, published, archived — the list shows it.
      ref.invalidate(adminArticlesProvider);
    }

    return Scaffold(
      appBar: AppBar(
        title: Text(junior ? l10n.sakhninJuniorTitle : l10n.adminNews),
      ),
      floatingActionButton: access.writeNews
          ? FloatingActionButton.extended(
              onPressed: () => open(null),
              icon: const Icon(Icons.add),
              label: Text(
                junior ? l10n.adminNewJuniorStory : l10n.adminNewArticle,
              ),
            )
          : null,
      body: AdminListBody<AdminArticleRow>(
        items: ref
            .watch(adminArticlesProvider)
            .whenData(
              (rows) => [
                for (final row in rows)
                  if ((row.categorySlug == juniorCategorySlug) == junior) row,
              ],
            ),
        onRefresh: () => ref.refresh(adminArticlesProvider.future),
        emptyMessage: junior ? l10n.adminEmptyJunior : l10n.adminEmptyNews,
        itemBuilder: (context, row) => AdminRow(
          title: row.title.trim().isEmpty ? l10n.adminUntitled : row.title,
          subtitle: [
            material.formatMediumDate(
              (row.publishedAt ?? row.updatedAt).toLocal(),
            ),
            row.locales.map((l) => l.toUpperCase()).join(' · '),
          ].join('  ·  '),
          status: row.status,
          featured: row.isFeatured,
          icon: Icons.newspaper_outlined,
          onTap: () => open(row.id),
          onDelete: access.deleteNews
              ? () async {
                  final gone = await deleteWithConfirmation(
                    context,
                    title: junior
                        ? l10n.adminDeleteJuniorTitle
                        : l10n.adminDeleteArticleTitle,
                    body: l10n.adminDeleteArticleBody,
                    name: row.title,
                    delete: () =>
                        ref.read(adminRepositoryProvider).deleteArticle(row.id),
                  );
                  if (gone) ref.invalidate(adminArticlesProvider);
                }
              : null,
        ),
      ),
    );
  }
}
