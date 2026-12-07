// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../design_system/app_theme.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/auth_controller.dart';
import '../data/admin_access.dart';
import '../data/admin_models.dart';
import '../data/admin_repository.dart';
import 'admin_common.dart';
import 'admin_list.dart';
import 'fan_post_editor_screen.dart';

final adminFanPostsProvider = FutureProvider.autoDispose<AdminFanPosts>(
  (ref) => ref.watch(adminRepositoryProvider).fanPosts(),
);

/// The club's own posts on the Fan Page, pinned first — each shown to supporters with the
/// Club badge. Supporters' posts are moderated in the web admin, not here.
class FanPageAdminScreen extends ConsumerWidget {
  const FanPageAdminScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context)!;
    final material = MaterialLocalizations.of(context);
    final state = ref.watch(authControllerProvider);
    final access = AdminAccess.of(state is AuthSignedIn ? state.user : null);
    final posts = ref.watch(adminFanPostsProvider);

    Future<void> open(String? id) async {
      await Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => FanPostEditorScreen(postId: id),
        ),
      );
      ref.invalidate(adminFanPostsProvider);
    }

    final loaded = posts.valueOrNull;
    return Scaffold(
      appBar: AppBar(title: Text(l10n.fanPageTitle)),
      floatingActionButton: access.fanPage
          ? FloatingActionButton.extended(
              onPressed: () => open(null),
              icon: const Icon(Icons.add),
              label: Text(l10n.adminNewPost),
            )
          : null,
      body: AdminListBody<AdminFanPost>(
        items: posts.whenData((p) => p.items),
        onRefresh: () => ref.refresh(adminFanPostsProvider.future),
        emptyMessage: l10n.adminEmptyFanPosts,
        header: loaded == null ? null : _PageNotice(open: loaded.feedOpen),
        itemBuilder: (context, post) => AdminRow(
          title: post.body.split('\n').first,
          subtitle: [
            if (post.pinned) l10n.adminPinnedLabel,
            material.formatMediumDate(post.createdAt.toLocal()),
            // Only once there is something to count: a new post's zeros only push the
            // date out of the line.
            if (post.likeCount + post.commentCount > 0)
              l10n.adminPostStats(post.likeCount, post.commentCount),
          ].join('  ·  '),
          status: post.status,
          imageUrl: post.image?.url,
          icon: Icons.forum_outlined,
          onTap: () => open(post.id),
          onDelete: access.fanPage
              ? () async {
                  final gone = await deleteWithConfirmation(
                    context,
                    title: l10n.adminDeletePostTitle,
                    body: l10n.adminDeletePostBody,
                    name: post.body.split('\n').first,
                    delete: () => ref
                        .read(adminRepositoryProvider)
                        .deleteFanPost(post.id),
                  );
                  if (gone) ref.invalidate(adminFanPostsProvider);
                }
              : null,
        ),
      ),
    );
  }
}

/// Whether supporters can see these posts yet. The Fan Page opens from the web admin's
/// Flags; until then the club's posts wait there, ready for the day it does.
class _PageNotice extends StatelessWidget {
  const _PageNotice({required this.open});

  final bool open;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    final colour = open ? colours.success : colours.warning;
    return Container(
      padding: const EdgeInsets.all(SakhninTokens.space3),
      decoration: BoxDecoration(
        color: colour.withValues(alpha: 0.10),
        borderRadius: BorderRadius.circular(SakhninTokens.radiusMd),
        border: Border.all(color: colour.withValues(alpha: 0.4)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(
            open ? Icons.visibility_outlined : Icons.lock_outline,
            size: SakhninTokens.iconSm,
            color: colour,
          ),
          const SizedBox(width: SakhninTokens.space2),
          Expanded(
            child: Text(
              open ? l10n.adminFanPageOpen : l10n.adminFanPageClosed,
              style: theme.textTheme.bodySmall,
            ),
          ),
        ],
      ),
    );
  }
}
