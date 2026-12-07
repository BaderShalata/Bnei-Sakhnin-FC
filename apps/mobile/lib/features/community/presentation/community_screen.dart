import 'dart:math' as math;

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
import '../../../l10n/app_localizations.dart';
import '../../auth/data/auth_controller.dart';
import '../data/community_models.dart';
import '../data/community_repository.dart';
import 'compose_screen.dart';
import 'post_photo.dart';
import 'post_screen.dart';

final communityFeedProvider = FutureProvider.autoDispose<CommunityFeed>((
  ref,
) async {
  return ref.watch(communityRepositoryProvider).feed();
});

/// The avatar beside a post: the column the words hang from.
const _avatarSize = SakhninTokens.space10;

/// The supporter feed.
///
/// The whole section is behind a feature flag the club controls, and a switched-off community
/// answers 404 — so this screen has to treat "not found" as "not launched yet" rather than as
/// an error. Showing a supporter a red failure for a feature that has deliberately not been
/// turned on is how a careful launch reads as broken software.
///
/// Posts are rows on the stand itself, divided by seat-row hairlines, not a column of white
/// cards: the white-card feed is what this world refuses, and a terrace of voices reads as
/// one place rather than as a pile of separate things.
class CommunityScreen extends ConsumerWidget {
  const CommunityScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context)!;
    final feed = ref.watch(communityFeedProvider);
    final signedIn = ref.watch(authControllerProvider) is AuthSignedIn;
    final composing = signedIn && feed.hasValue;

    return Scaffold(
      floatingActionButton: composing
          ? Padding(
              padding: EdgeInsetsDirectional.only(bottom: _railLift(context)),
              child: FloatingActionButton.extended(
                // Not a hero: the shell may keep every tab alive at once, and two buttons
                // sharing the default tag in one route fail the next push.
                heroTag: null,
                onPressed: () async {
                  final posted = await Navigator.of(context).push<bool>(
                    MaterialPageRoute<bool>(
                      builder: (_) => const ComposeScreen(),
                    ),
                  );
                  if (posted ?? false) ref.invalidate(communityFeedProvider);
                },
                icon: const Icon(Icons.edit_outlined),
                label: Text(l10n.postActionPost),
              ),
            )
          : null,
      body: feed.when(
        loading: () => const _FeedSkeleton(),
        error: (error, _) => _FeedUnavailable(
          error: error,
          onRetry: () => ref.invalidate(communityFeedProvider),
        ),
        data: (data) {
          if (data.posts.isEmpty) return const _EmptyFeed();

          return RefreshIndicator(
            onRefresh: () async => ref.invalidate(communityFeedProvider),
            child: ListView.builder(
              // The end clears the shell's floating rail, which reaches this screen as
              // bottom padding, and the compose button while it shows.
              padding: EdgeInsetsDirectional.only(
                top: SakhninTokens.space2,
                bottom:
                    SakhninTokens.space4 +
                    MediaQuery.paddingOf(context).bottom +
                    (composing ? SakhninTokens.space20 : 0),
              ),
              itemCount: data.posts.length,
              itemBuilder: (context, i) => Entrance(
                key: ValueKey(data.posts[i].id),
                index: i,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    // The break travels with its post, so the two arrive together.
                    if (i > 0)
                      const SeatRowDivider(
                        indent: SakhninTokens.space4,
                        endIndent: SakhninTokens.space4,
                      ),
                    _PostRow(post: data.posts[i]),
                  ],
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}

/// How far a floating button must rise to clear what the shell floats over the page.
///
/// A floating action button in a Scaffold of its own measures from the device's safe
/// area, not from the shell's navigation rail, which reaches this screen only as extra
/// bottom padding. The difference between that padding and the device's own inset is the
/// rail; with no rail, or with the keyboard up, it is zero.
double _railLift(BuildContext context) => math.max(
  0,
  MediaQuery.paddingOf(context).bottom -
      MediaQuery.viewPaddingOf(context).bottom,
);

class _PostRow extends ConsumerStatefulWidget {
  const _PostRow({required this.post});

  final CommunityPost post;

  @override
  ConsumerState<_PostRow> createState() => _PostRowState();
}

class _PostRowState extends ConsumerState<_PostRow> {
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
      final result = await ref
          .read(communityRepositoryProvider)
          .toggleLike(_post.id);
      if (mounted) {
        setState(() {
          _post = _post.copyWith(
            likedByMe: result.liked,
            likeCount: result.count,
          );
        });
      }
    } on ApiException catch (e) {
      // Rolled back and *said*. A like that silently un-happens is worse than one that fails
      // out loud, because the supporter thinks it worked.
      if (mounted) {
        setState(() => _post = before);
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(e.message)));
      }
    } finally {
      if (mounted) setState(() => _liking = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final counts = theme.textTheme.labelMedium?.copyWith(
      color: colours.onSurfaceMuted,
    );

    return Pressable(
      child: InkWell(
        onTap: () => Navigator.of(context).push(
          MaterialPageRoute<void>(builder: (_) => PostScreen(postId: _post.id)),
        ),
        child: Padding(
          padding: const EdgeInsetsDirectional.fromSTEB(
            SakhninTokens.space4,
            SakhninTokens.space4,
            SakhninTokens.space4,
            SakhninTokens.space1,
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              PersonAvatar(
                name: _post.displayAuthorName(l10n),
                size: _avatarSize,
              ),
              const SizedBox(width: SakhninTokens.space3),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        if (_post.pinned) ...[
                          Icon(
                            Icons.push_pin,
                            size: SakhninTokens.iconXs,
                            color: colours.onSurfaceMuted,
                          ),
                          const SizedBox(width: SakhninTokens.space1),
                        ],
                        Flexible(
                          child: Text(
                            _post.displayAuthorName(l10n),
                            style: theme.textTheme.titleSmall,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                        if (_post.isOfficial) ...[
                          const SizedBox(width: SakhninTokens.space2),
                          const _ClubBadge(),
                        ],
                        const SizedBox(width: SakhninTokens.space2),
                        Text(
                          _relative(l10n, _post.createdAt),
                          style: theme.textTheme.bodySmall?.copyWith(
                            color: colours.onSurfaceMuted,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: SakhninTokens.space1),
                    Text(_post.body, style: theme.textTheme.bodyMedium),
                    if (_post.image != null) ...[
                      const SizedBox(height: SakhninTokens.space2),
                      PostPhoto(image: _post.image!),
                    ],
                    Row(
                      children: [
                        // The press target keeps its full 48 points; the row is set
                        // against its leading edge so the heart lines up with the words.
                        Transform.translate(
                          offset: Offset(
                            Directionality.of(context) == TextDirection.rtl
                                ? SakhninTokens.space3
                                : -SakhninTokens.space3,
                            0,
                          ),
                          child: IconButton(
                            onPressed: _toggleLike,
                            icon: Icon(
                              _post.likedByMe
                                  ? Icons.favorite
                                  : Icons.favorite_border,
                              color: _post.likedByMe
                                  ? theme.colorScheme.primary
                                  : colours.onSurfaceMuted,
                              size: SakhninTokens.iconSm,
                            ),
                            tooltip: _post.likedByMe
                                ? l10n.postActionUnlike
                                : l10n.postActionLike,
                          ),
                        ),
                        Text('${_post.likeCount}', style: counts),
                        const SizedBox(width: SakhninTokens.space5),
                        Icon(
                          Icons.mode_comment_outlined,
                          size: SakhninTokens.iconXs,
                          color: colours.onSurfaceMuted,
                        ),
                        const SizedBox(width: SakhninTokens.space1),
                        Text('${_post.commentCount}', style: counts),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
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

String _relative(AppLocalizations l10n, DateTime when) {
  final difference = DateTime.now().difference(when);
  if (difference.inMinutes < 1) return l10n.postTimeNow;
  if (difference.inHours < 1) return l10n.postTimeMinutes(difference.inMinutes);
  if (difference.inDays < 1) return l10n.postTimeHours(difference.inHours);
  if (difference.inDays < 7) return l10n.postTimeDays(difference.inDays);
  return '${when.day}/${when.month}';
}

/// Not launched, offline, or genuinely broken — three different things to say.
class _FeedUnavailable extends StatelessWidget {
  const _FeedUnavailable({required this.error, required this.onRetry});

  final Object error;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final code = error is ApiException ? (error as ApiException).code : null;

    // A 404 here means the club has not switched the community on. Treating it as an error
    // would show a red failure for something that is deliberately not there yet.
    final notLaunched = code == ApiErrorCode.notFound;
    final offline = code == ApiErrorCode.offline;

    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsetsDirectional.all(SakhninTokens.space6),
        child: Entrance(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              // Centred and unflexed. `Flexible` here let the mark's `Align` expand to the
              // whole screen, which pushed the sentence to the very bottom and left the
              // horse floating off to one side — the state that is supposed to reassure
              // looked like a rendering fault instead.
              const HorseWatermark(
                opacity: 0.22,
                size: 130,
                alignment: Alignment.center,
              ),
              const SizedBox(height: SakhninTokens.space4),
              Text(
                notLaunched
                    ? l10n.postFeedNotOpenYet
                    : offline
                    ? l10n.stateOffline
                    : l10n.postFeedErrorLoad,
                style: theme.textTheme.titleMedium,
                textAlign: TextAlign.center,
              ),
              if (notLaunched) ...[
                const SizedBox(height: SakhninTokens.space2),
                Text(
                  l10n.postFeedOpensLater,
                  style: theme.textTheme.bodySmall?.copyWith(
                    color: SakhninColours.of(context).onSurfaceMuted,
                  ),
                  textAlign: TextAlign.center,
                ),
              ] else ...[
                // A failure always offers a way forward. Not launched is not a failure, so
                // there is nothing to retry: the club opens it when it is ready.
                const SizedBox(height: SakhninTokens.space4),
                OutlinedButton(
                  onPressed: onRetry,
                  child: Text(l10n.actionRetry),
                ),
              ],
            ],
          ),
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
      padding: const EdgeInsetsDirectional.all(SakhninTokens.space6),
      child: Entrance(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const HorseWatermark(
              opacity: 0.22,
              size: 130,
              alignment: Alignment.center,
            ),
            const SizedBox(height: SakhninTokens.space4),
            Text(
              AppLocalizations.of(context)!.postFeedEmpty,
              style: Theme.of(context).textTheme.titleMedium,
              textAlign: TextAlign.center,
            ),
          ],
        ),
      ),
    ),
  );
}

/// Lengths on the tifo grid, so every placeholder shape lands on whole cards.
abstract final class _Cards {
  static const double pitch = SakhninTokens.tifoTile + SakhninTokens.tifoGutter;

  /// [n] cards side by side, with no gutter after the last.
  static double span(int n) => n * pitch - SakhninTokens.tifoGutter;

  /// Where the [n]th card starts.
  static double at(int n) => n * pitch;
}

/// The feed before it arrives: posts as they will stand — a face, a name, two lines of
/// words — laid on the tifo grid so the cards the mask cuts are whole.
class _FeedSkeleton extends StatelessWidget {
  const _FeedSkeleton();

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final blank = Shimmer.baseColorOf(context);

    Widget block(
      int start,
      int top,
      int width,
      int height, {
      bool disc = false,
    }) {
      Widget shape = ColoredBox(color: blank);
      if (disc) shape = ClipOval(child: shape);
      return PositionedDirectional(
        start: _Cards.at(start),
        top: _Cards.at(top),
        width: _Cards.span(width),
        height: _Cards.span(height),
        child: shape,
      );
    }

    Widget post() => SizedBox(
      height: _Cards.at(9),
      child: Stack(
        children: [
          block(0, 0, 3, 3, disc: true),
          block(4, 0, 8, 1),
          block(4, 2, 18, 1),
          block(4, 4, 14, 1),
          block(4, 6, 6, 1),
        ],
      ),
    );

    return Semantics(
      container: true,
      liveRegion: true,
      label: l10n.stateLoading,
      child: ExcludeSemantics(
        child: SingleChildScrollView(
          physics: const NeverScrollableScrollPhysics(),
          padding: const EdgeInsetsDirectional.fromSTEB(
            SakhninTokens.space4,
            SakhninTokens.space4,
            SakhninTokens.space4,
            0,
          ),
          child: Entrance(
            child: Shimmer(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [for (var i = 0; i < 5; i++) post()],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
