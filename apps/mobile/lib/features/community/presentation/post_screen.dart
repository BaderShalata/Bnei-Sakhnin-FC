import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../auth/data/auth_controller.dart';
import '../data/community_models.dart';
import '../data/community_repository.dart';
import 'community_screen.dart' show communityFeedProvider;

final _postProvider = FutureProvider.autoDispose.family<PostDetail, String>((ref, id) {
  return ref.watch(communityRepositoryProvider).post(id);
});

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

  Future<void> _send() async {
    final body = _comment.text.trim();
    if (body.isEmpty) return;

    setState(() => _sending = true);
    try {
      await ref
          .read(communityRepositoryProvider)
          .comment(widget.postId, body, parentId: _replyingTo);
      _comment.clear();
      setState(() {
        _replyingTo = null;
        _replyingToName = null;
      });
      ref.invalidate(_postProvider(widget.postId));
      // The comment count on the feed card is now wrong. Refreshing it here means going back
      // does not show a number that contradicts the screen just left.
      ref.invalidate(communityFeedProvider);
    } on ApiException catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
      }
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  Future<void> _report(String authorId, {String? commentId}) async {
    final reason = await showModalBottomSheet<ReportReason>(
      context: context,
      builder: (context) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Padding(
              padding: EdgeInsets.all(SakhninTokens.space4),
              child: Text('Why are you reporting this?'),
            ),
            for (final reason in ReportReason.values)
              ListTile(
                title: Text(reason.label),
                onTap: () => Navigator.of(context).pop(reason),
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
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Reported. A moderator will look at it.')),
      );
    } on ApiException catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
      }
    }
  }

  Future<void> _block(String userId, String name) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text('Block $name?'),
        content: const Text(
          'You will not see their posts, and they will not see yours.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: const Text('Block'),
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
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final detail = ref.watch(_postProvider(widget.postId));
    final signedIn = ref.watch(authControllerProvider) is AuthSignedIn;
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(title: const Text('Post')),
      body: detail.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, _) => Center(
          child: Padding(
            padding: const EdgeInsets.all(SakhninTokens.space6),
            child: Text(
              error is ApiException ? error.message : 'This post could not be loaded.',
              textAlign: TextAlign.center,
            ),
          ),
        ),
        data: (data) => Column(
          children: [
            Expanded(
              child: ListView(
                padding: const EdgeInsets.all(SakhninTokens.space4),
                children: [
                  if (data.hidden)
                    // Only the author ever sees this. Making a hidden post vanish teaches
                    // nobody anything and produces a support ticket instead of a lesson.
                    Card(
                      color: theme.colorScheme.errorContainer,
                      child: Padding(
                        padding: const EdgeInsets.all(SakhninTokens.space4),
                        child: Text(
                          'A moderator has hidden this post.'
                          '${data.hiddenReason == null ? '' : '\n\n${data.hiddenReason}'}',
                          style: TextStyle(color: theme.colorScheme.onErrorContainer),
                        ),
                      ),
                    ),
                  const SizedBox(height: SakhninTokens.space2),
                  Row(
                    children: [
                      Expanded(
                        child: Text(data.post.authorName, style: theme.textTheme.titleMedium),
                      ),
                      if (signedIn && !data.post.mine)
                        PopupMenuButton<String>(
                          itemBuilder: (context) => const [
                            PopupMenuItem(value: 'report', child: Text('Report')),
                            PopupMenuItem(value: 'block', child: Text('Block this supporter')),
                          ],
                          onSelected: (value) => value == 'report'
                              ? _report(data.post.authorId)
                              : _block(data.post.authorId, data.post.authorName),
                        ),
                    ],
                  ),
                  const SizedBox(height: SakhninTokens.space2),
                  Text(data.post.body, style: theme.textTheme.bodyLarge),
                  const Divider(height: SakhninTokens.space8),
                  if (data.comments.isEmpty)
                    Text('No comments yet', style: theme.textTheme.bodySmall)
                  else
                    for (final comment in data.comments)
                      Padding(
                        padding: EdgeInsetsDirectional.only(
                          // Replies indented once, and only once — the API refuses a second
                          // level, so the layout cannot be asked to render one.
                          start: comment.isReply ? SakhninTokens.space6 : 0,
                          bottom: SakhninTokens.space3,
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    comment.authorName,
                                    style: theme.textTheme.titleSmall,
                                  ),
                                ),
                                if (signedIn && !comment.mine)
                                  IconButton(
                                    icon: const Icon(Icons.flag_outlined, size: 18),
                                    tooltip: 'Report',
                                    onPressed: () => _report(
                                      comment.authorId,
                                      commentId: comment.id,
                                    ),
                                  ),
                                if (signedIn && !comment.isReply)
                                  TextButton(
                                    onPressed: () => setState(() {
                                      _replyingTo = comment.id;
                                      _replyingToName = comment.authorName;
                                    }),
                                    child: const Text('Reply'),
                                  ),
                              ],
                            ),
                            Text(comment.body, style: theme.textTheme.bodyMedium),
                          ],
                        ),
                      ),
                ],
              ),
            ),
            if (signedIn)
              SafeArea(
                child: Padding(
                  padding: const EdgeInsets.all(SakhninTokens.space3),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (_replyingToName != null)
                        Row(
                          children: [
                            Expanded(
                              child: Text(
                                'Replying to $_replyingToName',
                                style: theme.textTheme.bodySmall,
                              ),
                            ),
                            IconButton(
                              icon: const Icon(Icons.close, size: 18),
                              tooltip: 'Stop replying',
                              onPressed: () => setState(() {
                                _replyingTo = null;
                                _replyingToName = null;
                              }),
                            ),
                          ],
                        ),
                      Row(
                        children: [
                          Expanded(
                            child: TextField(
                              controller: _comment,
                              decoration: const InputDecoration(
                                hintText: 'Add a comment',
                                isDense: true,
                                border: OutlineInputBorder(),
                              ),
                              maxLines: 3,
                              minLines: 1,
                            ),
                          ),
                          IconButton(
                            icon: const Icon(Icons.send),
                            onPressed: _sending ? null : _send,
                            tooltip: 'Send',
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
