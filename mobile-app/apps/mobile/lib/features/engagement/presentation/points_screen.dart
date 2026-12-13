// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/avatar.dart';
import '../../../design_system/brand.dart';
import '../../../design_system/floodlight.dart';
import '../../../design_system/motion.dart';
import '../../../design_system/section_heading.dart';
import '../../../design_system/state_views.dart';
import '../../../l10n/app_localizations.dart';
import '../data/loyalty.dart';
import '../data/polls_repository.dart';

/// The leaderboard's rank column: wide enough for three figures, so names line up.
const _rankWidth = SakhninTokens.space10;

/// The avatar beside a name on the board.
const _boardAvatarSize = SakhninTokens.iconLg;

/// A supporter's points, and where they stand.
///
/// The balance sits on the club's lit field because it is the one number the screen exists
/// for, set as a scoreboard figure with its unit beside it. Everything under it is evidence:
/// every movement, what it was for, and the balance it left behind — which is the ledger's
/// `balance_after` doing the job it was stored for. A total nobody can trace back is a total
/// supporters argue with.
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

    return Scaffold(
      appBar: AppBar(
        title: Text(l10n.pointsTitle),
        flexibleSpace: const LitField(depth: 0.4),
      ),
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
              padding: const EdgeInsetsDirectional.symmetric(
                vertical: SakhninTokens.space4,
              ),
              children: [
                Padding(
                  padding: const EdgeInsetsDirectional.symmetric(
                    horizontal: SakhninTokens.space4,
                  ),
                  child: Entrance(
                    child: _BalanceHero(
                      balance: me.balance,
                      rank: board.myRank,
                      total: board.total,
                    ),
                  ),
                ),
                const SizedBox(height: SakhninTokens.space8),
                Entrance(
                  index: 1,
                  child: _Heading(label: l10n.pointsLeaderboard),
                ),
                if (board.entries.isEmpty)
                  // Not an error state and not styled as one: nobody having scored yet on a
                  // new season's board is the ordinary case in August.
                  Padding(
                    padding: const EdgeInsetsDirectional.symmetric(
                      horizontal: SakhninTokens.space4,
                    ),
                    child: EmptyView(message: l10n.pointsLeaderboardEmpty),
                  )
                else
                  for (final (i, entry) in board.entries.indexed)
                    Entrance(
                      index: i + 2,
                      child: _LeaderboardRow(entry: entry, divided: i > 0),
                    ),
                if (me.history.isNotEmpty) ...[
                  const SizedBox(height: SakhninTokens.space8),
                  Entrance(child: _Heading(label: l10n.pointsHowEarned)),
                  // The stagger restarts here rather than continuing from the leaderboard:
                  // this section is usually below the fold, and carrying the count across
                  // would have every row past the cap arrive at once.
                  for (final (i, movement) in me.history.indexed)
                    Entrance(
                      index: i + 1,
                      child: _MovementRow(movement: movement, divided: i > 0),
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

class _Heading extends StatelessWidget {
  const _Heading({required this.label});

  final String label;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsetsDirectional.fromSTEB(
      SakhninTokens.space4,
      0,
      SakhninTokens.space4,
      SakhninTokens.space1,
    ),
    child: SectionHeading(label),
  );
}

/// A count as the world sets numerals: the scoreboard's Inter at its heaviest, tabular, at
/// the size of the text slot it replaces.
TextStyle? _figures(TextStyle? slot) {
  final board = Scoreboard.compact();
  return slot?.copyWith(
    fontFamily: board.fontFamily,
    fontFamilyFallback: board.fontFamilyFallback,
    fontWeight: board.fontWeight,
    fontFeatures: board.fontFeatures,
    letterSpacing: 0,
  );
}

/// The balance, under the lights.
///
/// A scoreboard readout: the figure, with its unit beside it in reading order the way the
/// countdown sets its units, then where that leaves the supporter. No label sits above the
/// figure — it is the heading, and the unit says what it counts.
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

    return BrandHero(
      child: Builder(
        builder: (context) {
          // Inside the field: the figure and the words are the field's white, the unit and
          // the rank its tinted muted tone.
          final theme = Theme.of(context);
          final colours = SakhninColours.of(context);
          final figure = Scoreboard.hero(colour: theme.colorScheme.onSurface);

          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Announced once, as one phrase and at the final figure. A screen reader
              // landing part-way through the count would otherwise read out a balance the
              // supporter does not have.
              Semantics(
                label: '$balance ${l10n.unitPoints}',
                child: ExcludeSemantics(
                  child: FittedBox(
                    // Four or five figures and a word must still fit a phone at the
                    // largest text size; the readout shrinks rather than wrapping.
                    fit: BoxFit.scaleDown,
                    alignment: AlignmentDirectional.centerStart,
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.baseline,
                      textBaseline: TextBaseline.alphabetic,
                      children: [
                        if (MediaQuery.disableAnimationsOf(context))
                          Text(
                            '$balance',
                            textDirection: TextDirection.ltr,
                            style: figure,
                          )
                        else
                          TweenAnimationBuilder<int>(
                            tween: IntTween(begin: 0, end: balance),
                            duration: Motion.slow,
                            curve: Motion.standard,
                            builder: (context, value, _) => Text(
                              '$value',
                              textDirection: TextDirection.ltr,
                              style: figure,
                            ),
                          ),
                        const SizedBox(width: SakhninTokens.space2),
                        Text(
                          l10n.unitPoints,
                          style: theme.textTheme.titleMedium?.copyWith(
                            color: colours.onSurfaceMuted,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
              if (rank != null) ...[
                const SizedBox(height: SakhninTokens.space1),
                Text(
                  l10n.pointsRankOf(rank!, total),
                  style: theme.textTheme.bodyMedium?.copyWith(
                    color: colours.onSurfaceMuted,
                  ),
                ),
              ],
            ],
          );
        },
      ),
    );
  }
}

/// One place on the board: a seat row on the stand.
///
/// The supporter's own row is marked by weight and by the primary's quiet container behind
/// it — a fill, not a coloured edge — so they can find themselves on a page of names that
/// mean nothing to them; `selected` carries the same to a screen reader.
class _LeaderboardRow extends StatelessWidget {
  const _LeaderboardRow({required this.entry, required this.divided});

  final LeaderboardEntry entry;
  final bool divided;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final weight = entry.isMe ? FontWeight.w700 : null;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (divided)
          const SeatRowDivider(
            // From where the names start: the row's margin and padding, the rank and the
            // face. The ranks stand in a column of their own above the break.
            indent:
                SakhninTokens.space4 +
                _rankWidth +
                _boardAvatarSize +
                SakhninTokens.space3,
            endIndent: SakhninTokens.space4,
          ),
        Semantics(
          container: true,
          selected: entry.isMe,
          child: Container(
            margin: const EdgeInsetsDirectional.symmetric(
              horizontal: SakhninTokens.space2,
            ),
            padding: const EdgeInsetsDirectional.symmetric(
              horizontal: SakhninTokens.space2,
              vertical: SakhninTokens.space3,
            ),
            decoration: entry.isMe
                ? BoxDecoration(
                    color: theme.colorScheme.primaryContainer,
                    borderRadius: BorderRadius.circular(SakhninTokens.radiusMd),
                  )
                : null,
            child: Row(
              children: [
                SizedBox(
                  width: _rankWidth,
                  child: Text(
                    '${entry.rank}',
                    textAlign: TextAlign.center,
                    style: _figures(theme.textTheme.titleMedium)?.copyWith(
                      color: entry.isMe ? null : colours.onSurfaceMuted,
                    ),
                  ),
                ),
                PersonAvatar(name: entry.name, size: _boardAvatarSize),
                const SizedBox(width: SakhninTokens.space3),
                Expanded(
                  child: Text(
                    entry.name,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: theme.textTheme.bodyLarge?.copyWith(
                      fontWeight: weight,
                    ),
                  ),
                ),
                const SizedBox(width: SakhninTokens.space2),
                Text(
                  '${entry.balance}',
                  style: _figures(theme.textTheme.titleMedium),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

/// One movement in the ledger: what happened, and what it left behind.
class _MovementRow extends StatelessWidget {
  const _MovementRow({required this.movement, required this.divided});

  final LoyaltyMovement movement;
  final bool divided;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final gained = movement.points > 0;
    // A gain in the page's ink and a spend in the muted tone: the sign and the glyph carry
    // the direction, so no colour has to.
    final tone = gained ? theme.colorScheme.onSurface : colours.onSurfaceMuted;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (divided)
          const SeatRowDivider(
            indent:
                SakhninTokens.space4 +
                SakhninTokens.iconLg +
                SakhninTokens.space3,
            endIndent: SakhninTokens.space4,
          ),
        Padding(
          padding: const EdgeInsetsDirectional.symmetric(
            horizontal: SakhninTokens.space4,
            vertical: SakhninTokens.space3,
          ),
          child: Row(
            children: [
              Container(
                width: SakhninTokens.iconLg,
                height: SakhninTokens.iconLg,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: colours.onSurfaceMuted.withValues(alpha: 0.12),
                ),
                child: Icon(
                  gained ? Icons.add : Icons.remove,
                  size: SakhninTokens.iconXs,
                  color: tone,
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
                  style: _figures(
                    theme.textTheme.titleMedium,
                  )?.copyWith(color: tone),
                ),
              ),
            ],
          ),
        ),
      ],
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
