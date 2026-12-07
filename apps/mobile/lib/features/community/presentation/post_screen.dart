// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/avatar.dart';
import '../../../design_system/brand.dart';
import '../../../design_system/floodlight.dart';
import '../../../design_system/motion.dart';
import '../../../design_system/state_views.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/auth_controller.dart';
import '../data/community_models.dart';
import '../data/community_repository.dart';
import 'community_screen.dart' show communityFeedProvider;
import 'post_photo.dart';

final _postProvider = FutureProvider.autoDispose.family<PostDetail, String>((
  ref,
  id,
) {
  return ref.watch(communityRepositoryProvider).post(id);
});

/// A comment's avatar: smaller than the post's, so the thread reads as answers to it.
const _commentAvatarSize = SakhninTokens.space8;

/// How far a reply sits in from the comment it answers.
const _replyIndent = SakhninTokens.space10;

/// One post, its comments, and the things a supporter can do about it.
///
/// Report and block are on every post that is not the caller's own, and they are reachable in
/// two taps. A reporting flow buried behind a menu is one nobody uses, and a community whose
/// reporting nobody uses has no moderation at all — only the appearance of it.
class PostScreen extends ConsumerStatefulWidget {
  const PostScreen({super.key, required this.postId});

  final String postId;

  @override
  ConsumerState<PostScreen> createState() => _PostScreenState();
}

class _PostScreenState extends ConsumerState<PostScreen> {
  final _comment = TextEditingController();
  String? _replyingTo;
  String? _replyingToName;
  bool _sending = false;

  @override
  void dispose() {
    _comment.dispose();
    super.dispose();
  }

  void _replyTo(CommunityComment comment) {
    setState(() {
      _replyingTo = comment.id;
      _replyingToName = comment.authorName;
    });
  }

  void _stopReplying() {
    setState(() {
      _replyingTo = null;
      _replyingToName = null;
    });
  }

  Future<void> _send() async {
    final body = _comment.text.trim();
    if (body.isEmpty) return;

    setState(() => _sending = true);
    try {
      await ref
          .read(communityRepositoryProvider)
          .comment(widget.postId, body, parentId: _replyingTo);
      _comment.clear();
      _stopReplying();
      ref.invalidate(_postProvider(widget.postId));
      // The comment count on the feed is now wrong. Refreshing it here means going back
      // does not show a number that contradicts the screen just left.
      ref.invalidate(communityFeedProvider);
    } on ApiException catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(e.message)));
      }
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  Future<void> _report(String authorId, {String? commentId}) async {
    final l10n = AppLocalizations.of(context)!;
    final reason = await showModalBottomSheet<ReportReason>(
      context: context,
      showDragHandle: true,
      builder: (context) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: const EdgeInsetsDirectional.fromSTEB(
                SakhninTokens.space4,
                0,
                SakhninTokens.space4,
                SakhninTokens.space2,
              ),
              child: Text(
                l10n.postReportWhy,
                style: Theme.of(context).textTheme.headlineSmall,
              ),
            ),
            SeatRows(
              indent: SakhninTokens.space4,
              endIndent: SakhninTokens.space4,
              children: [
                for (final reason in ReportReason.values)
                  ListTile(
                    title: Text(reason.label(l10n)),
                    onTap: () => Navigator.of(context).pop(reason),
                  ),
              ],
            ),
          ],
        ),
      ),
    );
    if (reason == null) return;

    try {
      final repository = ref.read(communityRepositoryProvider);
      if (commentId != null) {
        await repository.reportComment(commentId, reason);
      } else {
        await repository.reportPost(widget.postId, reason);
      }
      if (!mounted) return;
      // Thanked without promising an outcome. "We will remove it" is a promise the club
      // cannot keep for every report, and one it should not make before a person has looked.
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(l10n.postReportThanks)));
    } on ApiException catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(e.message)));
      }
    }
  }

  Future<void> _block(String userId, String name) async {
    final l10n = AppLocalizations.of(context)!;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(l10n.postBlockConfirmTitle(name)),
        content: Text(l10n.postBlockConfirmBody),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: Text(l10n.actionCancel),
          ),
          FilledButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: Text(l10n.postActionBlock),
          ),
        ],
      ),
    );
    if (confirmed != true) return;

    try {
      await ref.read(communityRepositoryProvider).block(userId);
      ref.invalidate(communityFeedProvider);
      if (mounted) Navigator.of(context).pop();
    } on ApiException catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(e.message)));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final detail = ref.watch(_postProvider(widget.postId));
    final signedIn = ref.watch(authControllerProvider) is AuthSignedIn;

    return Scaffold(
      appBar: AppBar(
        title: Text(l10n.postTitle),
        flexibleSpace: const LitField(depth: 0.4),
      ),
      body: detail.when(
        loading: () => const _PostSkeleton(),
        error: (error, _) => _PostError(
          error: error,
          onRetry: () => ref.invalidate(_postProvider(widget.postId)),
        ),
        data: (data) => Column(
          children: [
            Expanded(
              child: ListView(
                padding: const EdgeInsetsDirectional.symmetric(
                  vertical: SakhninTokens.space4,
                ),
                children: [
                  if (data.hidden)
                    // Only the author ever sees this. Making a hidden post vanish teaches
                    // nobody anything and produces a support ticket instead of a lesson.
                    Entrance(child: _HiddenNotice(reason: data.hiddenReason)),
                  Entrance(
                    index: data.hidden ? 1 : 0,
                    child: _PostBody(
                      post: data.post,
                      canModerate: signedIn && !data.post.mine,
                      onReport: () => _report(data.post.authorId),
                      onBlock: () => _block(
                        data.post.authorId,
                        data.post.displayAuthorName(l10n),
                      ),
                    ),
                  ),
                  // The post and its thread are two rows of the stand: a full break between
                  // them, the comments' own breaks starting at their words.
                  const Padding(
                    padding: EdgeInsetsDirectional.fromSTEB(
                      SakhninTokens.space4,
                      SakhninTokens.space5,
                      SakhninTokens.space4,
                      SakhninTokens.space2,
                    ),
                    child: SeatRowDivider(),
                  ),
                  if (data.comments.isEmpty)
                    const _NoComments()
                  else
                    for (final (i, comment) in data.comments.indexed)
                      Entrance(
                        key: ValueKey(comment.id),
                        index: i + 2,
                        child: _CommentTile(
                          comment: comment,
                          divided: i > 0,
                          replying: _replyingTo == comment.id,
                          onReply: signedIn && !comment.isReply
                              ? () => _replyTo(comment)
                              : null,
                          onReport: signedIn && !comment.mine
                              ? () => _report(
                                  comment.authorId,
                                  commentId: comment.id,
                                )
                              : null,
                        ),
                      ),
                ],
              ),
            ),
            if (signedIn)
              _Composer(
                controller: _comment,
                replyingToName: _replyingToName,
                sending: _sending,
                onCancelReply: _stopReplying,
                onSend: _send,
              ),
          ],
        ),
      ),
    );
  }
}

class _HiddenNotice extends StatelessWidget {
  const _HiddenNotice({required this.reason});

  final String? reason;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);

    return Container(
      margin: const EdgeInsetsDirectional.fromSTEB(
        SakhninTokens.space4,
        0,
        SakhninTokens.space4,
        SakhninTokens.space4,
      ),
      padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
      decoration: BoxDecoration(
        color: theme.colorScheme.errorContainer,
        borderRadius: BorderRadius.circular(SakhninTokens.radiusLg),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(
            Icons.visibility_off_outlined,
            size: SakhninTokens.iconSm,
            color: theme.colorScheme.onErrorContainer,
          ),
          const SizedBox(width: SakhninTokens.space3),
          Expanded(
            child: Text(
              '${l10n.postHiddenNotice}'
              '${reason == null ? '' : '\n\n$reason'}',
              style: theme.textTheme.bodyMedium?.copyWith(
                color: theme.colorScheme.onErrorContainer,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// "Club", on the club's own posts: a word, not a coloured tick, so an announcement can be
/// told from an opinion by a supporter who cannot see the colour. Cut like a tifo card.
class _ClubBadge extends StatelessWidget {
  const _ClubBadge();

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    return Container(
      padding: const EdgeInsetsDirectional.symmetric(
        horizontal: SakhninTokens.space2,
        vertical: SakhninTokens.space1 / 2,
      ),
      decoration: BoxDecoration(
        color: colours.brandPrimary,
        borderRadius: BorderRadius.circular(SakhninTokens.radiusSm),
      ),
      child: Text(
        AppLocalizations.of(context)!.postClubBadge,
        style: theme.textTheme.labelSmall?.copyWith(
          color: colours.brandOnPrimary,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}

/// The post itself: who wrote it, whether the club wrote it, and what it says.
class _PostBody extends StatelessWidget {
  const _PostBody({
    required this.post,
    required this.canModerate,
    required this.onReport,
    required this.onBlock,
  });

  final CommunityPost post;
  final bool canModerate;
  final VoidCallback onReport;
  final VoidCallback onBlock;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final authorName = post.displayAuthorName(l10n);

    return Padding(
      padding: const EdgeInsetsDirectional.symmetric(
        horizontal: SakhninTokens.space4,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              PersonAvatar(name: authorName, size: SakhninTokens.space10),
              const SizedBox(width: SakhninTokens.space3),
              Expanded(
                child: Row(
                  children: [
                    Flexible(
                      child: Text(
                        authorName,
                        style: theme.textTheme.titleMedium,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    if (post.isOfficial) ...[
                      const SizedBox(width: SakhninTokens.space2),
                      const _ClubBadge(),
                    ],
                  ],
                ),
              ),
              if (canModerate)
                PopupMenuButton<String>(
                  tooltip: l10n.actionMore,
                  itemBuilder: (context) => [
                    PopupMenuItem(
                      value: 'report',
                      child: Text(l10n.postActionReport),
                    ),
                    PopupMenuItem(
                      value: 'block',
                      child: Text(l10n.postActionBlockSupporter),
                    ),
                  ],
                  onSelected: (value) =>
                      value == 'report' ? onReport() : onBlock(),
                ),
            ],
          ),
          const SizedBox(height: SakhninTokens.space3),
          Text(post.body, style: theme.textTheme.bodyLarge),
          if (post.image != null) ...[
            const SizedBox(height: SakhninTokens.space3),
            PostPhoto(image: post.image!),
          ],
        ],
      ),
    );
  }
}

/// One comment in the thread.
///
/// The whole row starts a reply, not only the button: on a thread the reply target is the
/// comment a thumb is already resting on. The button stays because a tappable surface with no
/// label is one nobody discovers.
class _CommentTile extends StatelessWidget {
  const _CommentTile({
    required this.comment,
    required this.divided,
    required this.replying,
    required this.onReply,
    required this.onReport,
  });

  final CommunityComment comment;

  /// Whether a seat-row break sits above it. It travels with the comment so the two arrive
  /// together.
  final bool divided;

  /// True while the composer is aimed at this comment — the row carries the mark so the
  /// "Replying to…" line at the bottom of the screen has something to point at.
  final bool replying;

  final VoidCallback? onReply;
  final VoidCallback? onReport;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final reduced = MediaQuery.disableAnimationsOf(context);
    final radius = BorderRadius.circular(SakhninTokens.radiusMd);
    final authorName = comment.displayAuthorName(l10n);
    // Replies indented once, and only once — the API refuses a second level, so the
    // layout cannot be asked to render one.
    final indent = comment.isReply ? _replyIndent : 0.0;

    final row = AnimatedContainer(
      duration: reduced ? Duration.zero : Motion.fast,
      curve: Motion.standard,
      // The comment being answered is filled with the primary's quiet container: a fill,
      // not a coloured edge, and the composer names it in words as well.
      decoration: BoxDecoration(
        color: replying
            ? theme.colorScheme.primaryContainer
            : theme.colorScheme.primaryContainer.withValues(alpha: 0),
        borderRadius: radius,
      ),
      child: Material(
        type: MaterialType.transparency,
        child: InkWell(
          onTap: onReply,
          borderRadius: radius,
          child: Padding(
            padding: const EdgeInsetsDirectional.fromSTEB(
              SakhninTokens.space3,
              SakhninTokens.space3,
              SakhninTokens.space1,
              SakhninTokens.space1,
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                PersonAvatar(name: authorName, size: _commentAvatarSize),
                const SizedBox(width: SakhninTokens.space3),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              authorName,
                              style: theme.textTheme.titleSmall,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                          if (onReport != null)
                            IconButton(
                              icon: const Icon(
                                Icons.flag_outlined,
                                size: SakhninTokens.iconXs,
                              ),
                              tooltip: l10n.postActionReport,
                              onPressed: onReport,
                            ),
                        ],
                      ),
                      Text(comment.body, style: theme.textTheme.bodyMedium),
                      if (onReply != null)
                        Align(
                          alignment: AlignmentDirectional.centerStart,
                          child: TextButton(
                            onPressed: onReply,
                            style: TextButton.styleFrom(
                              padding: const EdgeInsetsDirectional.symmetric(
                                horizontal: SakhninTokens.space2,
                              ),
                            ),
                            child: Text(l10n.postActionReply),
                          ),
                        )
                      else
                        const SizedBox(height: SakhninTokens.space2),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );

    return Padding(
      padding: EdgeInsetsDirectional.only(
        start: SakhninTokens.space1 + indent,
        end: SakhninTokens.space1,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (divided)
            const SeatRowDivider(
              // From where the words start, past the avatar, so the thread reads as one
              // column of voices rather than a stack of boxes.
              indent:
                  SakhninTokens.space3 +
                  _commentAvatarSize +
                  SakhninTokens.space3,
              endIndent: SakhninTokens.space3,
            ),
          // Press feedback only where a press does something: a reply that cannot be
          // replied to must not shrink under a thumb as though it could.
          if (onReply == null) row else Pressable(child: row),
        ],
      ),
    );
  }
}

/// The reply box: a bar that stays out of the way until it is being used.
class _Composer extends StatelessWidget {
  const _Composer({
    required this.controller,
    required this.replyingToName,
    required this.sending,
    required this.onCancelReply,
    required this.onSend,
  });

  final TextEditingController controller;
  final String? replyingToName;
  final bool sending;
  final VoidCallback onCancelReply;
  final VoidCallback onSend;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;

    return DecoratedBox(
      decoration: BoxDecoration(
        color: colours.surfaceRaised,
        // A hairline above it, so the bar separates from the thread without a shadow that
        // would make it read as a floating panel.
        border: BorderDirectional(top: BorderSide(color: colours.border)),
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsetsDirectional.all(SakhninTokens.space3),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (replyingToName != null)
                // Mounted only while a reply is aimed somewhere, so its entrance is the
                // animation that says the target was taken.
                Entrance(
                  child: Padding(
                    padding: const EdgeInsetsDirectional.only(
                      bottom: SakhninTokens.space2,
                    ),
                    child: Row(
                      children: [
                        Icon(
                          Icons.reply,
                          size: SakhninTokens.iconXs,
                          color: colours.onSurfaceMuted,
                        ),
                        const SizedBox(width: SakhninTokens.space2),
                        Expanded(
                          child: Text(
                            l10n.postReplyingTo(replyingToName!),
                            style: theme.textTheme.bodySmall?.copyWith(
                              color: colours.onSurfaceMuted,
                            ),
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                        IconButton(
                          icon: const Icon(
                            Icons.close,
                            size: SakhninTokens.iconXs,
                          ),
                          tooltip: l10n.postActionStopReplying,
                          onPressed: onCancelReply,
                        ),
                      ],
                    ),
                  ),
                ),
              Row(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Expanded(
                    // The theme's own field, as everywhere else in the app: a composer
                    // that invents its own pill is a second form-control vocabulary.
                    child: TextField(
                      controller: controller,
                      decoration: InputDecoration(
                        hintText: l10n.postCommentHint,
                        isDense: true,
                        contentPadding: const EdgeInsetsDirectional.symmetric(
                          horizontal: SakhninTokens.space4,
                          vertical: SakhninTokens.space3,
                        ),
                      ),
                      maxLines: 4,
                      minLines: 1,
                      textCapitalization: TextCapitalization.sentences,
                    ),
                  ),
                  const SizedBox(width: SakhninTokens.space2),
                  // Rebuilt from the field itself: send stays unavailable until there is
                  // something to send, rather than accepting a tap and doing nothing.
                  ValueListenableBuilder<TextEditingValue>(
                    valueListenable: controller,
                    builder: (context, value, _) => IconButton.filled(
                      icon: const Icon(Icons.send, size: SakhninTokens.iconSm),
                      tooltip: l10n.actionSend,
                      onPressed: sending || value.text.trim().isEmpty
                          ? null
                          : onSend,
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _NoComments extends StatelessWidget {
  const _NoComments();

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;

    return Padding(
      padding: const EdgeInsetsDirectional.symmetric(
        vertical: SakhninTokens.space6,
        horizontal: SakhninTokens.space4,
      ),
      child: Column(
        children: [
          // The mark is the subject here, so it is centred outright rather than left to its
          // directional default — and unflexed, which would let its Align take the screen.
          const HorseWatermark(
            opacity: 0.2,
            size: 96,
            alignment: Alignment.center,
          ),
          const SizedBox(height: SakhninTokens.space3),
          Text(
            AppLocalizations.of(context)!.postNoComments,
            style: theme.textTheme.bodyMedium?.copyWith(
              color: colours.onSurfaceMuted,
            ),
            textAlign: TextAlign.center,
          ),
        ],
      ),
    );
  }
}

/// The thread before it arrives: the post's block, then comment-sized rows.
class _PostSkeleton extends StatelessWidget {
  const _PostSkeleton();

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;

    return Semantics(
      container: true,
      liveRegion: true,
      label: l10n.stateLoading,
      child: ExcludeSemantics(
        child: ListView(
          padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
          physics: const NeverScrollableScrollPhysics(),
          children: const [
            Entrance(child: SkeletonCard(height: 140)),
            SizedBox(height: SakhninTokens.space6),
            SkeletonList(
              items: 3,
              itemHeight: 76,
              padding: EdgeInsetsDirectional.zero,
            ),
          ],
        ),
      ),
    );
  }
}

/// Offline, gone, or broken — each with the one way forward that makes sense for it.
class _PostError extends StatelessWidget {
  const _PostError({required this.error, required this.onRetry});

  final Object error;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final code = error is ApiException ? (error as ApiException).code : null;

    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
        child: switch (code) {
          ApiErrorCode.offline => OfflineView(onRetry: onRetry),
          // A deleted or hidden post is not a fault, and saying "could not be loaded" sends
          // a supporter to try again at something that is gone — so there is no retry.
          ApiErrorCode.notFound => EmptyView(message: l10n.postGone),
          _ => ErrorView(onRetry: onRetry, message: l10n.postErrorLoad),
        },
      ),
    );
  }
}
