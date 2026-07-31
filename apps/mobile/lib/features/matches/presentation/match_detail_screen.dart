import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/state_views.dart';
import '../../../l10n/app_localizations.dart';
import '../data/match_detail.dart';
import 'matches_screen.dart';

/// One match: scoreline, timeline, lineups, statistics.
///
/// Tabs rather than one long scroll. On match day a supporter is usually looking for one
/// specific thing — did he score, who came on — and scrolling past two full squads to find
/// it is worse than a tap.
class MatchDetailScreen extends ConsumerStatefulWidget {
  const MatchDetailScreen({super.key, required this.matchId});

  final String matchId;

  @override
  ConsumerState<MatchDetailScreen> createState() => _MatchDetailScreenState();
}

class _MatchDetailScreenState extends ConsumerState<MatchDetailScreen> {
  MatchDetail? _detail;
  bool _loading = true;
  ApiException? _error;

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
      final locale = Localizations.localeOf(context).languageCode;
      final detail = await ref
          .read(matchesRepositoryProvider)
          .detail(widget.matchId, locale);
      if (mounted) {
        setState(() {
          _detail = detail;
          _loading = false;
        });
      }
    } on ApiException catch (e) {
      if (mounted) {
        setState(() {
          _error = e;
          _loading = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;

    if (_loading) {
      return Scaffold(appBar: AppBar(), body: const LoadingView(height: 240));
    }
    if (_error != null) {
      return Scaffold(
        appBar: AppBar(),
        body: Padding(
          padding: const EdgeInsets.all(SakhninTokens.space4),
          child: _error!.code == ApiErrorCode.offline
              ? OfflineView(onRetry: _load)
              : ErrorView(
                  onRetry: _load,
                  message: _error!.localizedMessage(context),
                ),
        ),
      );
    }
    final detail = _detail;
    if (detail == null) {
      return Scaffold(
        appBar: AppBar(),
        body: EmptyView(message: l10n.stateEmpty),
      );
    }

    // Only offer tabs that have something in them. An empty "Statistics" tab looks like a
    // failure; its absence just means the data was never recorded.
    final tabs = <({String label, Widget view})>[
      (label: l10n.tabTimeline, view: _Timeline(detail: detail)),
      if (detail.hasLineups)
        (label: l10n.tabLineups, view: _Lineups(detail: detail)),
      if (detail.hasStats) (label: l10n.tabStats, view: _Stats(detail: detail)),
    ];

    return DefaultTabController(
      length: tabs.length,
      child: Scaffold(
        appBar: AppBar(
          title: Text(detail.match.competition ?? ''),
          bottom: TabBar(tabs: [for (final t in tabs) Tab(text: t.label)]),
        ),
        body: Column(
          children: [
            _Scoreline(detail: detail),
            Expanded(
              child: TabBarView(children: [for (final t in tabs) t.view]),
            ),
          ],
        ),
      ),
    );
  }
}

class _Scoreline extends StatelessWidget {
  const _Scoreline({required this.detail});

  final MatchDetail detail;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final match = detail.match;

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(SakhninTokens.space4),
      color: colours.surfaceRaised,
      child: Column(
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  match.homeTeam.shortName,
                  textAlign: TextAlign.center,
                  style: theme.textTheme.titleLarge,
                ),
              ),
              // Separate children, so the digits mirror with the team names under RTL
              // instead of leaving an Arabic reader with the scoreline reversed.
              if (match.hasScore) ...[
                Text(
                  '${match.homeScore}',
                  style: theme.textTheme.displayMedium?.copyWith(
                    fontFeatures: const [FontFeature.tabularFigures()],
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: SakhninTokens.space2,
                  ),
                  child: Text('-', style: theme.textTheme.displayMedium),
                ),
                Text(
                  '${match.awayScore}',
                  style: theme.textTheme.displayMedium?.copyWith(
                    fontFeatures: const [FontFeature.tabularFigures()],
                  ),
                ),
              ] else
                Text(l10n.matchVersus, style: theme.textTheme.displayMedium),
              Expanded(
                child: Text(
                  match.awayTeam.shortName,
                  textAlign: TextAlign.center,
                  style: theme.textTheme.titleLarge,
                ),
              ),
            ],
          ),
          const SizedBox(height: SakhninTokens.space1),
          Text(
            [match.round, match.venueName].whereType<String>().join(' · '),
            style: theme.textTheme.bodySmall?.copyWith(
              color: colours.onSurfaceMuted,
            ),
          ),
        ],
      ),
    );
  }
}

class _Timeline extends StatelessWidget {
  const _Timeline({required this.detail});

  final MatchDetail detail;

  bool _isCard(String type) =>
      type == 'yellow_card' || type == 'red_card' || type == 'second_yellow';

  IconData _iconFor(String type) => switch (type) {
    'goal' || 'penalty_scored' => Icons.sports_soccer,
    'own_goal' => Icons.sports_soccer_outlined,
    'substitution' => Icons.swap_horiz,
    'var_review' => Icons.videocam_outlined,
    _ => Icons.circle_outlined,
  };

  Color _colourFor(BuildContext context, String type) {
    final colours = Theme.of(context).extension<SakhninColours>()!;
    return switch (type) {
      'goal' || 'penalty_scored' => colours.success,
      _ => colours.onSurfaceMuted,
    };
  }

  String _labelFor(BuildContext context, String type) {
    final l10n = AppLocalizations.of(context)!;
    return switch (type) {
      'goal' => l10n.eventGoal,
      'own_goal' => l10n.eventOwnGoal,
      'penalty_scored' => l10n.eventPenalty,
      'yellow_card' => l10n.eventYellowCard,
      'second_yellow' || 'red_card' => l10n.eventRedCard,
      'substitution' => l10n.eventSubstitution,
      _ => type,
    };
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;

    if (detail.events.isEmpty) return EmptyView(message: l10n.timelineEmpty);

    return ListView.builder(
      padding: const EdgeInsets.all(SakhninTokens.space4),
      itemCount: detail.events.length,
      itemBuilder: (context, index) {
        final event = detail.events[index];
        final label = _labelFor(context, event.type);
        final who = event.playerName;

        // Home events sit on the start edge, away on the end edge. Directional alignment,
        // so the whole timeline mirrors under RTL rather than putting the home side on
        // the wrong edge for an Arabic reader.
        final content = Column(
          crossAxisAlignment: event.isHome
              ? CrossAxisAlignment.start
              : CrossAxisAlignment.end,
          children: [
            Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (_isCard(event.type))
                  _CardMark(isRed: event.type != 'yellow_card')
                else
                  Icon(
                    _iconFor(event.type),
                    size: SakhninTokens.iconSm,
                    color: _colourFor(context, event.type),
                  ),
                const SizedBox(width: SakhninTokens.space1),
                Text(label, style: theme.textTheme.labelMedium),
              ],
            ),
            if (who != null) Text(who, style: theme.textTheme.bodyMedium),
            if (event.relatedPlayerName != null)
              Text(
                event.type == 'substitution'
                    ? '↑ ${event.relatedPlayerName}'
                    : '${l10n.assistedBy} ${event.relatedPlayerName}',
                style: theme.textTheme.bodySmall?.copyWith(
                  color: colours.onSurfaceMuted,
                ),
              ),
          ],
        );

        return Padding(
          padding: const EdgeInsets.only(bottom: SakhninTokens.space4),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(child: event.isHome ? content : const SizedBox.shrink()),
              SizedBox(
                width: 52,
                child: Text(
                  event.displayMinute,
                  textAlign: TextAlign.center,
                  style: theme.textTheme.labelLarge?.copyWith(
                    color: colours.onSurfaceMuted,
                    fontFeatures: const [FontFeature.tabularFigures()],
                  ),
                ),
              ),
              Expanded(child: event.isHome ? const SizedBox.shrink() : content),
            ],
          ),
        );
      },
    );
  }
}

class _Lineups extends StatelessWidget {
  const _Lineups({required this.detail});

  final MatchDetail detail;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    return ListView(
      padding: const EdgeInsets.all(SakhninTokens.space4),
      children: [
        _TeamLineup(
          title: detail.match.homeTeam.shortName,
          entries: detail.homeLineup,
          startingLabel: l10n.lineupStarting,
          benchLabel: l10n.lineupBench,
        ),
        const SizedBox(height: SakhninTokens.space6),
        _TeamLineup(
          title: detail.match.awayTeam.shortName,
          entries: detail.awayLineup,
          startingLabel: l10n.lineupStarting,
          benchLabel: l10n.lineupBench,
        ),
      ],
    );
  }
}

class _TeamLineup extends StatelessWidget {
  const _TeamLineup({
    required this.title,
    required this.entries,
    required this.startingLabel,
    required this.benchLabel,
  });

  final String title;
  final List<LineupEntry> entries;
  final String startingLabel;
  final String benchLabel;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final starting = entries.where((e) => e.isStarting).toList();
    final bench = entries.where((e) => !e.isStarting).toList();

    Widget row(LineupEntry entry) => Padding(
      padding: const EdgeInsets.symmetric(vertical: SakhninTokens.space1),
      child: Row(
        children: [
          SizedBox(
            width: 32,
            child: Text(
              entry.squadNumber?.toString() ?? '',
              style: theme.textTheme.labelMedium?.copyWith(
                color: colours.onSurfaceMuted,
                fontFeatures: const [FontFeature.tabularFigures()],
              ),
            ),
          ),
          Expanded(
            child: Text(entry.playerName, style: theme.textTheme.bodyMedium),
          ),
          if (entry.isCaptain)
            Container(
              padding: const EdgeInsets.symmetric(
                horizontal: SakhninTokens.space1,
              ),
              decoration: BoxDecoration(
                border: Border.all(color: colours.border),
                borderRadius: BorderRadius.circular(SakhninTokens.radiusSm),
              ),
              child: Text(
                l10n.lineupCaptainShort,
                style: theme.textTheme.labelSmall,
              ),
            ),
        ],
      ),
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(title, style: theme.textTheme.titleLarge),
        const SizedBox(height: SakhninTokens.space2),
        Text(startingLabel, style: theme.textTheme.labelMedium),
        for (final entry in starting) row(entry),
        if (bench.isNotEmpty) ...[
          const SizedBox(height: SakhninTokens.space3),
          Text(benchLabel, style: theme.textTheme.labelMedium),
          for (final entry in bench) row(entry),
        ],
      ],
    );
  }
}

class _Stats extends StatelessWidget {
  const _Stats({required this.detail});

  final MatchDetail detail;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final home = detail.homeStats!;
    final away = detail.awayStats!;

    final rows = <({String label, int? home, int? away})>[
      (
        label: l10n.statPossession,
        home: home.possessionPercent,
        away: away.possessionPercent,
      ),
      (label: l10n.statShots, home: home.shots, away: away.shots),
      (
        label: l10n.statShotsOnTarget,
        home: home.shotsOnTarget,
        away: away.shotsOnTarget,
      ),
      (label: l10n.statCorners, home: home.corners, away: away.corners),
      (label: l10n.statFouls, home: home.fouls, away: away.fouls),
      (label: l10n.statOffsides, home: home.offsides, away: away.offsides),
    ];

    return ListView(
      padding: const EdgeInsets.all(SakhninTokens.space4),
      children: [
        // Rows where neither side recorded a figure are dropped rather than shown as
        // "— vs —", which tells a reader nothing and pads the screen.
        for (final row in rows.where((r) => r.home != null || r.away != null))
          _StatBar(label: row.label, home: row.home ?? 0, away: row.away ?? 0),
      ],
    );
  }
}

class _StatBar extends StatelessWidget {
  const _StatBar({required this.label, required this.home, required this.away});

  final String label;
  final int home;
  final int away;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final total = home + away;
    // A zero total would divide by zero; an even split is the honest rendering of
    // "both nil".
    final homeShare = total == 0 ? 0.5 : home / total;

    return Padding(
      padding: const EdgeInsets.only(bottom: SakhninTokens.space4),
      child: Column(
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                '$home',
                style: theme.textTheme.labelLarge?.copyWith(
                  fontFeatures: const [FontFeature.tabularFigures()],
                ),
              ),
              Text(
                label,
                style: theme.textTheme.bodySmall?.copyWith(
                  color: colours.onSurfaceMuted,
                ),
              ),
              Text(
                '$away',
                style: theme.textTheme.labelLarge?.copyWith(
                  fontFeatures: const [FontFeature.tabularFigures()],
                ),
              ),
            ],
          ),
          const SizedBox(height: SakhninTokens.space1),
          ClipRRect(
            borderRadius: BorderRadius.circular(SakhninTokens.radiusFull),
            child: Row(
              children: [
                Expanded(
                  flex: (homeShare * 100).round().clamp(1, 99),
                  child: Container(height: 6, color: theme.colorScheme.primary),
                ),
                Expanded(
                  flex: (100 - (homeShare * 100).round()).clamp(1, 99),
                  child: Container(height: 6, color: colours.border),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// A disciplinary card drawn as the object it is.
///
/// Uses the dedicated card tokens rather than the semantic warning colour: darkening
/// yellow far enough for text contrast turns it brown, which reads as neither a card nor a
/// warning. The outline is what keeps it visible against any surface, so the fill is free
/// to be the real colour.
class _CardMark extends StatelessWidget {
  const _CardMark({required this.isRed});

  final bool isRed;

  @override
  Widget build(BuildContext context) {
    final colours = Theme.of(context).extension<SakhninColours>()!;
    return Container(
      width: 12,
      height: 16,
      decoration: BoxDecoration(
        color: isRed ? colours.cardRed : colours.cardYellow,
        border: Border.all(color: colours.cardOutline, width: 1),
        borderRadius: BorderRadius.circular(2),
      ),
    );
  }
}
