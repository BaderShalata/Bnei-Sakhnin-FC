import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/avatar.dart';
import '../../../design_system/brand.dart';
import '../../../design_system/motion.dart';
import '../../../design_system/state_views.dart';
import '../../../l10n/app_localizations.dart';
import '../data/loyalty.dart';
import '../data/polls_repository.dart';

/// A supporter's points, and where they stand.
///
/// The balance sits on the club's colours because it is the one number the screen exists
/// for. Everything under it is evidence: every movement, what it was for, and the balance
/// it left behind — which is the ledger's `balance_after` doing the job it was stored for.
/// A total nobody can trace back is a total supporters argue with.
class PointsScreen extends ConsumerStatefulWidget {
  const PointsScreen({super.key});

  @override
  ConsumerState<PointsScreen> createState() => _PointsScreenState();
}

class _PointsScreenState extends ConsumerState<PointsScreen> {
  LoyaltyBalance? _me;
  Leaderboard? _board;
  ApiException? _error;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final results = await Future.wait([
        ref.read(loyaltyRepositoryProvider).me(),
        ref.read(loyaltyRepositoryProvider).leaderboard(),
      ]);
      if (!mounted) return;
      setState(() {
        _me = results[0] as LoyaltyBalance;
        _board = results[1] as Leaderboard;
        _loading = false;
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e;
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(title: Text(l10n.pointsTitle)),
      body: Builder(
        builder: (context) {
          if (_loading) return const _PointsSkeleton();
          if (_error != null) {
            return Padding(
              padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
              child: _error!.code == ApiErrorCode.offline
                  ? OfflineView(onRetry: _load)
                  : ErrorView(
                      onRetry: _load,
                      message: _error!.localizedMessage(context),
                    ),
            );
          }

          final me = _me;
          final board = _board;
          if (me == null || board == null) return const EmptyView();

          return RefreshIndicator(
            onRefresh: _load,
            child: ListView(
              padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
              children: [
                Entrance(
                  child: _BalanceHero(
                    balance: me.balance,
                    rank: board.myRank,
                    total: board.total,
                  ),
                ),
                const SizedBox(height: SakhninTokens.space6),
                Entrance(
                  index: 1,
                  child: Text(
                    l10n.pointsLeaderboard,
                    style: theme.textTheme.titleMedium,
                  ),
                ),
                const SizedBox(height: SakhninTokens.space2),
                if (board.entries.isEmpty)
                  // Not an error state and not styled as one: nobody having scored yet on a
                  // new season's board is the ordinary case in August.
                  EmptyView(message: l10n.pointsLeaderboardEmpty)
                else
                  for (final (i, entry) in board.entries.indexed)
                    Entrance(
                      index: i + 2,
                      child: _LeaderboardRow(entry: entry),
                    ),
                if (me.history.isNotEmpty) ...[
                  const SizedBox(height: SakhninTokens.space6),
                  Entrance(
                    child: Text(
                      l10n.pointsHowEarned,
                      style: theme.textTheme.titleMedium,
                    ),
                  ),
                  const SizedBox(height: SakhninTokens.space2),
                  // The stagger restarts here rather than continuing from the leaderboard:
                  // this section is usually below the fold, and carrying the count across
                  // would have every row past the cap arrive at once.
                  for (final (i, movement) in me.history.indexed)
                    Entrance(
                      index: i + 1,
                      child: _MovementRow(movement: movement),
                    ),
                ],
                const SizedBox(height: SakhninTokens.space10),
              ],
            ),
          );
        },
      ),
    );
  }
}

/// The balance, on the club's colours.
///
/// The number counts up once on arrival — briefly, and from zero, which is the one bit of
/// celebration this screen gets. It is not a progress indicator: the figure is already
/// known, so under reduced motion it simply appears.
class _BalanceHero extends StatelessWidget {
  const _BalanceHero({
    required this.balance,
    required this.rank,
    required this.total,
  });

  final int balance;
  final int? rank;
  final int total;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    // Every style in the theme already carries tabular figures, so the digits hold their
    // columns as the count climbs without asking for it here.
    final numberStyle = theme.textTheme.displayLarge?.copyWith(
      color: SakhninTokens.white,
    );

    return BrandHero(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            l10n.pointsYourPoints,
            style: theme.textTheme.labelMedium?.copyWith(
              color: SakhninTokens.white.withValues(alpha: 0.82),
            ),
          ),
          const SizedBox(height: SakhninTokens.space1),
          // Announced once, at the final figure. A screen reader landing part-way through
          // the count would otherwise read out a balance the supporter does not have.
          Semantics(
            label: '$balance',
            child: ExcludeSemantics(
              child: MediaQuery.disableAnimationsOf(context)
                  ? Text('$balance', style: numberStyle)
                  : TweenAnimationBuilder<int>(
                      tween: IntTween(begin: 0, end: balance),
                      duration: Motion.slow,
                      curve: Motion.standard,
                      builder: (context, value, _) =>
                          Text('$value', style: numberStyle),
                    ),
            ),
          ),
          if (rank != null)
            Text(
              l10n.pointsRankOf(rank!, total),
              style: theme.textTheme.bodyMedium?.copyWith(
                color: SakhninTokens.white.withValues(alpha: 0.9),
              ),
            ),
        ],
      ),
    );
  }
}

/// One place on the board.
class _LeaderboardRow extends StatelessWidget {
  const _LeaderboardRow({required this.entry});

  final LeaderboardEntry entry;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;

    return Semantics(
      container: true,
      // The tint and the heavier border say "this one is you" visually; `selected` is how
      // that reaches a supporter using a screen reader.
      selected: entry.isMe,
      child: Container(
        padding: const EdgeInsetsDirectional.symmetric(
          horizontal: SakhninTokens.space3,
          vertical: SakhninTokens.space2,
        ),
        margin: const EdgeInsetsDirectional.only(bottom: SakhninTokens.space2),
        decoration: BoxDecoration(
          // The supporter's own row is marked, so they can find themselves on a page of
          // names that mean nothing to them.
          color: entry.isMe
              ? colours.brandPrimary.withValues(alpha: 0.10)
              : null,
          border: Border.all(
            color: entry.isMe ? colours.brandPrimary : colours.border,
            width: entry.isMe ? 2 : 1,
          ),
          borderRadius: BorderRadius.circular(SakhninTokens.radiusMd),
        ),
        child: Row(
          children: [
            SizedBox(
              width: SakhninTokens.space8,
              child: Text(
                '${entry.rank}',
                style: theme.textTheme.labelLarge?.copyWith(
                  color: entry.isMe
                      ? colours.brandPrimary
                      : colours.onSurfaceMuted,
                ),
              ),
            ),
            PersonAvatar(name: entry.name, size: SakhninTokens.iconLg),
            const SizedBox(width: SakhninTokens.space3),
            Expanded(
              child: Text(
                entry.name,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: theme.textTheme.bodyMedium?.copyWith(
                  fontWeight: entry.isMe ? FontWeight.w700 : null,
                ),
              ),
            ),
            const SizedBox(width: SakhninTokens.space2),
            Text('${entry.balance}', style: theme.textTheme.labelLarge),
          ],
        ),
      ),
    );
  }
}

/// One movement in the ledger: what happened, and what it left behind.
class _MovementRow extends StatelessWidget {
  const _MovementRow({required this.movement});

  final LoyaltyMovement movement;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final gained = movement.points > 0;
    final accent = gained ? colours.brandPrimary : colours.onSurfaceMuted;

    return Container(
      padding: const EdgeInsetsDirectional.symmetric(
        vertical: SakhninTokens.space3,
      ),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: colours.border)),
      ),
      child: Row(
        children: [
          Container(
            width: SakhninTokens.iconLg,
            height: SakhninTokens.iconLg,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: accent.withValues(alpha: 0.12),
            ),
            child: Icon(
              gained ? Icons.add : Icons.remove,
              size: SakhninTokens.iconXs,
              color: accent,
            ),
          ),
          const SizedBox(width: SakhninTokens.space3),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  _reasonLabel(l10n, movement.reason),
                  style: theme.textTheme.bodyMedium,
                ),
                Text(
                  l10n.pointsBalanceAfter(movement.balanceAfter),
                  style: theme.textTheme.bodySmall?.copyWith(
                    color: colours.onSurfaceMuted,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: SakhninTokens.space2),
          // Laid out left-to-right whatever the language is. In an RTL paragraph the bidi
          // algorithm moves the sign to the far end, so "+10" renders as "10+" — which
          // reads as a different number.
          Directionality(
            textDirection: TextDirection.ltr,
            child: Text(
              gained ? '+${movement.points}' : '${movement.points}',
              style: theme.textTheme.labelLarge?.copyWith(color: accent),
            ),
          ),
        ],
      ),
    );
  }
}

/// The screen's own silhouette while it loads: the hero block, then leaderboard rows.
class _PointsSkeleton extends StatelessWidget {
  const _PointsSkeleton();

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
      // Nothing to scroll to yet, and a placeholder that bounces reads as content.
      physics: const NeverScrollableScrollPhysics(),
      children: const [
        Entrance(child: SkeletonCard(height: 148)),
        SizedBox(height: SakhninTokens.space6),
        // Carries the "loading" announcement for the whole screen, so the hero block above
        // stays silent rather than saying it twice.
        SkeletonList(
          items: 5,
          itemHeight: 56,
          padding: EdgeInsetsDirectional.zero,
        ),
      ],
    );
  }
}

/// The ledger stores a machine reason; a supporter should not be shown `prediction`.
String _reasonLabel(AppLocalizations l10n, String reason) => switch (reason) {
  'prediction' => l10n.pointsReasonPrediction,
  'poll' => l10n.pointsReasonPoll,
  'correction' => l10n.pointsReasonCorrection,
  _ => reason,
};
