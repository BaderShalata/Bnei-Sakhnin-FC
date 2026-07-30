import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/brand.dart';
import '../../../design_system/state_views.dart';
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
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;

    return Scaffold(
      appBar: AppBar(title: const Text('Points')),
      body: Builder(
        builder: (context) {
          if (_loading) return const LoadingView(height: 240);
          if (_error != null) {
            return Padding(
              padding: const EdgeInsets.all(SakhninTokens.space4),
              child: _error!.code == ApiErrorCode.offline
                  ? OfflineView(onRetry: _load)
                  : ErrorView(onRetry: _load, message: _error!.localizedMessage(context)),
            );
          }

          final me = _me;
          final board = _board;
          if (me == null || board == null) return const EmptyView();

          return RefreshIndicator(
            onRefresh: _load,
            child: ListView(
              padding: const EdgeInsets.all(SakhninTokens.space4),
              children: [
                BrandHero(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Your points',
                        style: theme.textTheme.labelMedium?.copyWith(
                          color: Colors.white.withValues(alpha: 0.82),
                        ),
                      ),
                      const SizedBox(height: SakhninTokens.space1),
                      Text(
                        '${me.balance}',
                        style: theme.textTheme.displayLarge?.copyWith(
                          color: Colors.white,
                          // Tabular, so the number does not shift sideways as it grows.
                          fontFeatures: const [FontFeature.tabularFigures()],
                        ),
                      ),
                      if (board.myRank != null)
                        Text(
                          'Ranked ${board.myRank} of ${board.total}',
                          style: theme.textTheme.bodyMedium?.copyWith(
                            color: Colors.white.withValues(alpha: 0.9),
                          ),
                        ),
                    ],
                  ),
                ),
                const SizedBox(height: SakhninTokens.space6),
                Text('Leaderboard', style: theme.textTheme.titleMedium),
                const SizedBox(height: SakhninTokens.space2),
                if (board.entries.isEmpty)
                  const EmptyView(message: 'Nobody has scored yet.')
                else
                  for (final entry in board.entries)
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: SakhninTokens.space3,
                        vertical: SakhninTokens.space3,
                      ),
                      margin: const EdgeInsets.only(bottom: SakhninTokens.space2),
                      decoration: BoxDecoration(
                        // The supporter's own row is marked, so they can find themselves on
                        // a page of names that mean nothing to them.
                        color: entry.isMe
                            ? colours.brandPrimary.withValues(alpha: 0.10)
                            : null,
                        border: Border.all(
                          color: entry.isMe ? colours.brandPrimary : colours.border,
                        ),
                        borderRadius: BorderRadius.circular(SakhninTokens.radiusMd),
                      ),
                      child: Row(
                        children: [
                          SizedBox(
                            width: 32,
                            child: Text(
                              '${entry.rank}',
                              style: theme.textTheme.labelLarge?.copyWith(
                                color: colours.onSurfaceMuted,
                                fontFeatures: const [FontFeature.tabularFigures()],
                              ),
                            ),
                          ),
                          Expanded(
                            child: Text(
                              entry.name,
                              style: theme.textTheme.bodyMedium?.copyWith(
                                fontWeight: entry.isMe ? FontWeight.w700 : null,
                              ),
                            ),
                          ),
                          Text(
                            '${entry.balance}',
                            style: theme.textTheme.labelLarge?.copyWith(
                              fontFeatures: const [FontFeature.tabularFigures()],
                            ),
                          ),
                        ],
                      ),
                    ),
                if (me.history.isNotEmpty) ...[
                  const SizedBox(height: SakhninTokens.space6),
                  Text('How you earned them', style: theme.textTheme.titleMedium),
                  const SizedBox(height: SakhninTokens.space2),
                  for (final movement in me.history)
                    ListTile(
                      contentPadding: EdgeInsets.zero,
                      title: Text(_reasonLabel(movement.reason)),
                      subtitle: Text('Balance after: ${movement.balanceAfter}'),
                      trailing: Text(
                        movement.points > 0 ? '+${movement.points}' : '${movement.points}',
                        style: theme.textTheme.labelLarge?.copyWith(
                          color: movement.points > 0
                              ? colours.brandPrimary
                              : colours.onSurfaceMuted,
                          fontFeatures: const [FontFeature.tabularFigures()],
                        ),
                      ),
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

  /// The ledger stores a machine reason; a supporter should not be shown `prediction`.
  String _reasonLabel(String reason) => switch (reason) {
    'prediction' => 'Match prediction',
    'poll' => 'Voting in a poll',
    'correction' => 'Adjustment',
    _ => reason,
  };
}
