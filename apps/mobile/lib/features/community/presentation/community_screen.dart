import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../design_system/brand.dart';
import '../../auth/data/auth_controller.dart';
import '../data/community_models.dart';
import '../data/community_repository.dart';
import 'compose_screen.dart';
import 'post_screen.dart';

final communityFeedProvider = FutureProvider.autoDispose<CommunityFeed>((ref) async {
  return ref.watch(communityRepositoryProvider).feed();
});

/// The supporter feed.
///
/// The whole section is behind a feature flag the club controls, and a switched-off community
/// answers 404 — so this screen has to treat "not found" as "not launched yet" rather than as
/// an error. Showing a supporter a red failure for a feature that has deliberately not been
/// turned on is how a careful launch reads as broken software.
class CommunityScreen extends ConsumerWidget {
  const CommunityScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final feed = ref.watch(communityFeedProvider);
    final signedIn = ref.watch(authControllerProvider) is AuthSignedIn;

    return Scaffold(
      floatingActionButton: signedIn && feed.hasValue
          ? FloatingActionButton.extended(
              onPressed: () async {
                final posted = await Navigator.of(context).push<bool>(
                  MaterialPageRoute<bool>(builder: (_) => const ComposeScreen()),
                );
                if (posted ?? false) ref.invalidate(communityFeedProvider);
              },
              icon: const Icon(Icons.edit_outlined),
              label: const Text('Post'),
              backgroundColor: SakhninTokens.red700,
              foregroundColor: Colors.white,
            )
          : null,
      body: feed.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, _) => _FeedUnavailable(error: error),
        data: (data) {
          if (data.posts.isEmpty) return const _EmptyFeed();

          return RefreshIndicator(
            onRefresh: () async => ref.invalidate(communityFeedProvider),
            child: ListView.builder(
              padding: const EdgeInsets.all(SakhninTokens.space3),
              itemCount: data.posts.length,
              itemBuilder: (context, i) => _PostCard(post: data.posts[i]),
            ),
          );
        },
      ),
    );
  }
}

class _PostCard extends ConsumerStatefulWidget {
  const _PostCard({required this.post});

  final CommunityPost post;

  @override
  ConsumerState<_PostCard> createState() => _PostCardState();
}

class _PostCardState extends ConsumerState<_PostCard> {
  late CommunityPost _post = widget.post;
  bool _liking = false;

  Future<void> _toggleLike() async {
    if (_liking) return;
    setState(() => _liking = true);

    // Optimistic, then corrected by the server's own count. Two supporters liking at once
    // means the guess is wrong by one, and a count that stays wrong until a refresh is the
    // kind of small lie that makes a whole feed feel unreliable.
    final before = _post;
    setState(() {
      _post = _post.copyWith(
        likedByMe: !before.likedByMe,
        likeCount: before.likeCount + (before.likedByMe ? -1 : 1),
      );
    });

    try {
      final result = await ref.read(communityRepositoryProvider).toggleLike(_post.id);
      if (mounted) {
        setState(() {
          _post = _post.copyWith(likedByMe: result.liked, likeCount: result.count);
        });
      }
    } on ApiException catch (e) {
      // Rolled back and *said*. A like that silently un-happens is worse than one that fails
      // out loud, because the supporter thinks it worked.
      if (mounted) {
        setState(() => _post = before);
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
      }
    } finally {
      if (mounted) setState(() => _liking = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Card(
      margin: const EdgeInsets.only(bottom: SakhninTokens.space3),
      child: InkWell(
        onTap: () => Navigator.of(context).push(
          MaterialPageRoute<void>(builder: (_) => PostScreen(postId: _post.id)),
        ),
        child: Padding(
          padding: const EdgeInsets.all(SakhninTokens.space4),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  if (_post.pinned) ...[
                    const Icon(Icons.push_pin, size: 14),
                    const SizedBox(width: SakhninTokens.space1),
                  ],
                  Flexible(
                    child: Text(
                      _post.authorName,
                      style: theme.textTheme.titleSmall,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                  if (_post.isOfficial) ...[
                    const SizedBox(width: SakhninTokens.space2),
                    // A badge with a word in it, not a coloured tick. A supporter needs to be
                    // able to tell an announcement from an opinion, including one who cannot
                    // distinguish the colour.
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
                      decoration: BoxDecoration(
                        color: SakhninTokens.red700,
                        borderRadius: BorderRadius.circular(SakhninTokens.radiusSm),
                      ),
                      child: const Text(
                        'Club',
                        style: TextStyle(
                          color: Colors.white,
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ],
                  const Spacer(),
                  Text(_relative(_post.createdAt), style: theme.textTheme.bodySmall),
                ],
              ),
              const SizedBox(height: SakhninTokens.space2),
              Text(_post.body, style: theme.textTheme.bodyMedium),
              const SizedBox(height: SakhninTokens.space2),
              Row(
                children: [
                  IconButton(
                    onPressed: _toggleLike,
                    icon: Icon(
                      _post.likedByMe ? Icons.favorite : Icons.favorite_border,
                      color: _post.likedByMe ? SakhninTokens.red700 : null,
                      size: 20,
                    ),
                    tooltip: _post.likedByMe ? 'Remove your like' : 'Like',
                  ),
                  Text('${_post.likeCount}', style: theme.textTheme.bodySmall),
                  const SizedBox(width: SakhninTokens.space4),
                  const Icon(Icons.mode_comment_outlined, size: 18),
                  const SizedBox(width: SakhninTokens.space1),
                  Text('${_post.commentCount}', style: theme.textTheme.bodySmall),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

String _relative(DateTime when) {
  final difference = DateTime.now().difference(when);
  if (difference.inMinutes < 1) return 'now';
  if (difference.inHours < 1) return '${difference.inMinutes}m';
  if (difference.inDays < 1) return '${difference.inHours}h';
  if (difference.inDays < 7) return '${difference.inDays}d';
  return '${when.day}/${when.month}';
}

/// Not launched, offline, or genuinely broken — three different things to say.
class _FeedUnavailable extends StatelessWidget {
  const _FeedUnavailable({required this.error});

  final Object error;

  @override
  Widget build(BuildContext context) {
    final code = error is ApiException ? (error as ApiException).code : null;

    // A 404 here means the club has not switched the community on. Treating it as an error
    // would show a red failure for something that is deliberately not there yet.
    final notLaunched = code == ApiErrorCode.notFound;
    final offline = code == ApiErrorCode.offline;

    return Center(
      child: Padding(
        padding: const EdgeInsets.all(SakhninTokens.space6),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Flexible(child: HorseWatermark(opacity: 0.22, size: 130)),
            const SizedBox(height: SakhninTokens.space4),
            Text(
              notLaunched
                  ? 'The supporters’ feed is not open yet'
                  : offline
                  ? 'No connection'
                  : 'The feed could not be loaded',
              style: Theme.of(context).textTheme.titleMedium,
              textAlign: TextAlign.center,
            ),
            if (notLaunched) ...[
              const SizedBox(height: SakhninTokens.space2),
              Text(
                'It will open when the club is ready.',
                style: Theme.of(context).textTheme.bodySmall,
                textAlign: TextAlign.center,
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _EmptyFeed extends StatelessWidget {
  const _EmptyFeed();

  @override
  Widget build(BuildContext context) => Center(
    child: Padding(
      padding: const EdgeInsets.all(SakhninTokens.space6),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Flexible(child: HorseWatermark(opacity: 0.22, size: 130)),
          const SizedBox(height: SakhninTokens.space4),
          Text(
            'Nothing here yet — say the first thing',
            style: Theme.of(context).textTheme.titleMedium,
            textAlign: TextAlign.center,
          ),
        ],
      ),
    ),
  );
}
