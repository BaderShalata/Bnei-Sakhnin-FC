// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../l10n/app_localizations.dart';
import '../../auth/data/auth_controller.dart';
import '../data/admin_access.dart';
import '../data/admin_models.dart';
import '../data/admin_repository.dart';
import 'admin_common.dart';
import 'admin_list.dart';
import 'video_editor_screen.dart';

final adminVideosProvider = FutureProvider.autoDispose<List<AdminVideoRow>>(
  (ref) => ref.watch(adminRepositoryProvider).videos(),
);

/// Every club video, published or not, most recently edited first.
class VideosAdminScreen extends ConsumerWidget {
  const VideosAdminScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context)!;
    final material = MaterialLocalizations.of(context);
    final state = ref.watch(authControllerProvider);
    final access = AdminAccess.of(state is AuthSignedIn ? state.user : null);

    Future<void> open(String? id) async {
      await Navigator.of(context).push(
        MaterialPageRoute<void>(builder: (_) => VideoEditorScreen(videoId: id)),
      );
      ref.invalidate(adminVideosProvider);
    }

    return Scaffold(
      appBar: AppBar(title: Text(l10n.adminVideos)),
      floatingActionButton: access.writeNews
          ? FloatingActionButton.extended(
              onPressed: () => open(null),
              icon: const Icon(Icons.add),
              label: Text(l10n.adminNewVideo),
            )
          : null,
      body: AdminListBody<AdminVideoRow>(
        items: ref.watch(adminVideosProvider),
        onRefresh: () => ref.refresh(adminVideosProvider.future),
        emptyMessage: l10n.adminEmptyVideos,
        itemBuilder: (context, v) => AdminRow(
          title: v.title.trim().isEmpty ? l10n.adminUntitled : v.title,
          subtitle: [
            // A website highlight may have no length; the date alone then.
            if (v.duration case final length?) durationText(length),
            material.formatMediumDate((v.publishedAt ?? v.updatedAt).toLocal()),
          ].join('  ·  '),
          status: v.status,
          featured: v.isFeatured,
          imageUrl: v.thumbnailUrl,
          icon: Icons.smart_display_outlined,
          onTap: () => open(v.id),
          onDelete: access.deleteVideos
              ? () async {
                  final gone = await deleteWithConfirmation(
                    context,
                    title: l10n.adminDeleteVideoTitle,
                    body: l10n.adminDeleteVideoBody,
                    name: v.title,
                    delete: () =>
                        ref.read(adminRepositoryProvider).deleteVideo(v.id),
                  );
                  if (gone) ref.invalidate(adminVideosProvider);
                }
              : null,
        ),
      ),
    );
  }
}
