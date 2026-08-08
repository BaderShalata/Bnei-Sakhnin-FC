import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/brand.dart';
import '../../../design_system/motion.dart';
import '../../../design_system/section_heading.dart';
import '../../../design_system/state_views.dart';
import '../../../l10n/app_localizations.dart';
import '../data/match.dart';
import '../data/match_detail.dart';
import 'countdown.dart';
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
          // The top stop of the match-day gradient, so the app bar and the hero below it
          // read as one dark surface rather than two stacked reds with a seam. Fixed in
          // both themes for the same reason the next-match hero is: match day looks like
          // match day everywhere.
          backgroundColor: SakhninTokens.red900,
        ),
        body: Column(
          children: [
            _MatchDayHeader(
              detail: detail,
              // The tabs sit on the dark end of the gradient, where the theme's white
              // tab styling — designed for the app bar — is exactly right.
              tabBar: TabBar(tabs: [for (final t in tabs) Tab(text: t.label)]),
            ),
            Expanded(
              child: TabBarView(children: [for (final t in tabs) t.view]),
            ),
          ],
        ),
      ),
    );
  }
}

/// The match-day hero: the same gradient, watermark and scoreline language as the
/// next-match card on the matches tab, so arriving here feels like stepping closer to the
/// same match rather than into a different app.
///
/// The centre of the card answers the one question the status makes urgent: the minute
/// while play is running, the countdown before kick-off, the final score after it.
class _MatchDayHeader extends StatelessWidget {
  const _MatchDayHeader({required this.detail, required this.tabBar});

  final MatchDetail detail;
  final TabBar tabBar;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final match = detail.match;
    final status = match.status;

    final meta = [
      match.round,
      match.venueName,
      if (status == MatchStatus.scheduled)
        '${match.kickoffAt.day}/${match.kickoffAt.month} · '
            '${match.kickoffAt.hour.toString().padLeft(2, '0')}:'
            '${match.kickoffAt.minute.toString().padLeft(2, '0')}',
    ].whereType<String>().join(' · ');

    return DecoratedBox(
      decoration: const BoxDecoration(
        // gradient.matchday from the tokens: vertical, so it needs no mirroring.
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [SakhninTokens.red900, SakhninTokens.surfaceBgDark],
        ),
      ),
      child: Stack(
        children: [
          // The club's own stand — the night tifo from the legacy app's bundle — under a
          // scrim that runs the same course as the match-day gradient. The photo is the
          // texture here; the scrim is what keeps white text readable over white flags.
          Positioned.fill(
            child: PhotoBackdrop(
              asset: BrandAsset.fansTifo,
              scrimTop: SakhninTokens.red900.withValues(alpha: 0.86),
              scrimBottom: SakhninTokens.surfaceBgDark.withValues(alpha: 0.96),
            ),
          ),
          Column(
            children: [
              Padding(
                padding: const EdgeInsetsDirectional.fromSTEB(
                  SakhninTokens.space4,
                  SakhninTokens.space4,
                  SakhninTokens.space4,
                  SakhninTokens.space3,
                ),
                child: Column(
                  children: [
                    _StatusLine(status: status),
                    if (status != MatchStatus.scheduled)
                      const SizedBox(height: SakhninTokens.space3),
                    Row(
                      children: [
                        Expanded(child: _TeamColumn(team: match.homeTeam)),
                        // Separate children, so the digits mirror with the team names
                        // under RTL instead of leaving an Arabic reader with the
                        // scoreline reversed.
                        if (match.hasScore) ...[
                          Text('${match.homeScore}', style: _scoreStyle(theme)),
                          Padding(
                            padding: const EdgeInsets.symmetric(
                              horizontal: SakhninTokens.space2,
                            ),
                            child: Text(
                              '-',
                              style: theme.textTheme.displayMedium?.copyWith(
                                color: SakhninTokens.red300,
                              ),
                            ),
                          ),
                          Text('${match.awayScore}', style: _scoreStyle(theme)),
                        ] else
                          Text(
                            l10n.matchVersus,
                            style: theme.textTheme.titleLarge?.copyWith(
                              color: SakhninTokens.red300,
                            ),
                          ),
                        Expanded(child: _TeamColumn(team: match.awayTeam)),
                      ],
                    ),
                    if (status == MatchStatus.live) ...[
                      const SizedBox(height: SakhninTokens.space3),
                      Text(
                        "${match.minute ?? 0}'",
                        style: theme.textTheme.displayMedium?.copyWith(
                          color: SakhninTokens.white,
                          fontFeatures: const [FontFeature.tabularFigures()],
                        ),
                      ),
                    ] else if (status == MatchStatus.scheduled) ...[
                      const SizedBox(height: SakhninTokens.space3),
                      Countdown(
                        target: match.kickoffAt,
                        colour: SakhninTokens.white,
                      ),
                    ],
                    if (meta.isNotEmpty) ...[
                      const SizedBox(height: SakhninTokens.space3),
                      Text(
                        meta,
                        textAlign: TextAlign.center,
                        style: theme.textTheme.bodySmall?.copyWith(
                          color: SakhninTokens.ink300,
                        ),
                      ),
                    ],
                  ],
                ),
              ),
              tabBar,
            ],
          ),
        ],
      ),
    );
  }

  TextStyle? _scoreStyle(ThemeData theme) =>
      theme.textTheme.displayMedium?.copyWith(
        color: SakhninTokens.white,
        fontFeatures: const [FontFeature.tabularFigures()],
      );
}

/// The status label above the scoreline: a pulse for a match happening now, a plain word
/// for one that is finished, paused, moved or gone. Scheduled matches say nothing here —
/// the countdown below the teams already says "not yet" better than a label could.
class _StatusLine extends StatelessWidget {
  const _StatusLine({required this.status});

  final MatchStatus status;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);

    final (label, colour) = switch (status) {
      MatchStatus.live => (l10n.matchLive, SakhninTokens.red300),
      MatchStatus.halfTime => (l10n.matchHalfTime, SakhninTokens.red300),
      MatchStatus.finished => (l10n.matchFullTime, SakhninTokens.red300),
      // The dark-theme semantic steps: this surface is the fixed dark gradient in both
      // themes, so the dark variants are the legible pair by construction.
      MatchStatus.postponed => (
        l10n.matchPostponed,
        SakhninTokens.semanticWarningDark,
      ),
      MatchStatus.cancelled => (
        l10n.matchCancelled,
        SakhninTokens.semanticDangerDark,
      ),
      MatchStatus.scheduled => (null, SakhninTokens.red300),
    };
    if (label == null) return const SizedBox.shrink();

    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        // A pulse, not a static red word: "Live" that does not move reads as a label that
        // was left on. Half-time keeps a still dot — the match exists, nothing is moving.
        if (status.isInPlay) ...[
          if (status == MatchStatus.live)
            const PulsingDot(color: SakhninTokens.red300)
          else
            Container(
              width: SakhninTokens.space2,
              height: SakhninTokens.space2,
              decoration: const BoxDecoration(
                shape: BoxShape.circle,
                color: SakhninTokens.red300,
              ),
            ),
          const SizedBox(width: SakhninTokens.space2),
        ],
        Text(
          label,
          style: theme.textTheme.labelMedium?.copyWith(color: colour),
        ),
      ],
    );
  }
}

class _TeamColumn extends StatelessWidget {
  const _TeamColumn({required this.team});

  final MatchTeam team;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        _TeamBadge(team: team),
        const SizedBox(height: SakhninTokens.space2),
        Text(
          team.shortName,
          textAlign: TextAlign.center,
          maxLines: 2,
          overflow: TextOverflow.ellipsis,
          style: theme.textTheme.titleMedium?.copyWith(
            color: SakhninTokens.white,
          ),
        ),
      ],
    );
  }
}

/// A crest on a white plate.
///
/// The plate, not the crest, is the design element: crests arrive in every palette and
/// most are drawn for white shirts, so a consistent white circle is what keeps two
/// arbitrary clubs looking like one fixture on the dark gradient. The club's own crest is
/// the bundled asset — a supporter at the stadium with no signal still sees their badge —
/// and a missing or failed remote crest falls back to the team's initial, never to a
/// broken-image glyph.
class _TeamBadge extends StatelessWidget {
  const _TeamBadge({required this.team});

  final MatchTeam team;

  @override
  Widget build(BuildContext context) {
    final crestUrl = team.crestUrl;

    return Container(
      width: SakhninTokens.iconXl,
      height: SakhninTokens.iconXl,
      padding: const EdgeInsets.all(SakhninTokens.space1),
      decoration: const BoxDecoration(
        color: SakhninTokens.white,
        shape: BoxShape.circle,
      ),
      // Decorative: the team's name sits directly underneath, so announcing the image
      // as well would cost a screen-reader user a stop and tell them nothing new.
      child: team.isClub
          ? Image.asset(
              BrandAsset.crest,
              fit: BoxFit.contain,
              excludeFromSemantics: true,
            )
          : crestUrl == null
          ? _Initial(team: team)
          : Image.network(
              crestUrl,
              fit: BoxFit.contain,
              excludeFromSemantics: true,
              errorBuilder: (context, error, stack) => _Initial(team: team),
            ),
    );
  }
}

class _Initial extends StatelessWidget {
  const _Initial({required this.team});

  final MatchTeam team;

  @override
  Widget build(BuildContext context) {
    final trimmed = team.shortName.trim();
    return Center(
      child: Text(
        // characters, not [0]: an Arabic or Hebrew letter can be more than one code
        // unit, and slicing by index would render half a glyph.
        trimmed.isEmpty ? '' : trimmed.characters.first,
        // Fixed ink on the fixed white plate — this pair never changes with the theme.
        style: Theme.of(
          context,
        ).textTheme.titleMedium?.copyWith(color: SakhninTokens.ink500),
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
    'penalty_missed' => Icons.highlight_off,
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
      'penalty_missed' => l10n.eventPenaltyMissed,
      'yellow_card' => l10n.eventYellowCard,
      'second_yellow' || 'red_card' => l10n.eventRedCard,
      'substitution' => l10n.eventSubstitution,
      'var_review' => l10n.eventVar,
      'period_start' => l10n.eventPeriodStart,
      'period_end' => l10n.eventPeriodEnd,
      _ => type,
    };
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;

    if (detail.events.isEmpty) return EmptyView(message: l10n.timelineEmpty);

    return Stack(
      children: [
        // The spine: a hairline down the centre that the minute pills sit on. It is what
        // turns two loose columns of events into one match read top to bottom.
        Positioned.fill(
          child: Center(child: Container(width: 1, color: colours.border)),
        ),
        ListView.builder(
          padding: const EdgeInsets.all(SakhninTokens.space4),
          itemCount: detail.events.length,
          itemBuilder: (context, index) {
            final event = detail.events[index];

            // Events that belong to neither team — the start and end of a half — sit on
            // the spine itself, marking where one period of the story ends.
            if (event.side == null) {
              return Padding(
                padding: const EdgeInsets.only(bottom: SakhninTokens.space4),
                child: Center(
                  child: _MinutePill(
                    text:
                        '${_labelFor(context, event.type)} · ${event.displayMinute}',
                  ),
                ),
              );
            }

            final label = _labelFor(context, event.type);
            final who = event.playerName;

            // Home events sit on the start edge, away on the end edge. Directional
            // alignment, so the whole timeline mirrors under RTL rather than putting the
            // home side on the wrong edge for an Arabic reader.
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
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      // The player coming on. An icon rather than the '↑' glyph it used
                      // to be: a drawn arrow carries a weight and direction the font's
                      // arrow does not, and it never falls back to a tofu box.
                      if (event.type == 'substitution') ...[
                        Icon(
                          Icons.arrow_upward,
                          size: SakhninTokens.iconXs,
                          color: colours.success,
                        ),
                        const SizedBox(width: SakhninTokens.space1),
                        Text(
                          event.relatedPlayerName!,
                          style: theme.textTheme.bodySmall?.copyWith(
                            color: colours.onSurfaceMuted,
                          ),
                        ),
                      ] else
                        Text(
                          '${l10n.assistedBy} ${event.relatedPlayerName}',
                          style: theme.textTheme.bodySmall?.copyWith(
                            color: colours.onSurfaceMuted,
                          ),
                        ),
                    ],
                  ),
              ],
            );

            return Entrance(
              index: index,
              child: Padding(
                padding: const EdgeInsets.only(bottom: SakhninTokens.space4),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: event.isHome ? content : const SizedBox.shrink(),
                    ),
                    SizedBox(
                      width: 52,
                      child: Center(
                        child: _MinutePill(text: event.displayMinute),
                      ),
                    ),
                    Expanded(
                      child: event.isHome ? const SizedBox.shrink() : content,
                    ),
                  ],
                ),
              ),
            );
          },
        ),
      ],
    );
  }
}

/// The minute, in a small opaque pill that sits on the timeline's spine.
///
/// Opaque on purpose: the pill is what interrupts the hairline behind it, so the minute
/// reads as a station on the line rather than a number floating beside it.
class _MinutePill extends StatelessWidget {
  const _MinutePill({required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: SakhninTokens.space2,
        vertical: SakhninTokens.space1,
      ),
      decoration: BoxDecoration(
        color: theme.scaffoldBackgroundColor,
        border: Border.all(color: colours.border),
        borderRadius: BorderRadius.circular(SakhninTokens.radiusFull),
      ),
      child: Text(
        text,
        style: theme.textTheme.labelMedium?.copyWith(
          color: colours.onSurfaceMuted,
          fontFeatures: const [FontFeature.tabularFigures()],
        ),
      ),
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
          if (entry.position != null)
            Padding(
              padding: const EdgeInsetsDirectional.only(
                end: SakhninTokens.space2,
              ),
              child: Text(
                entry.position!,
                style: theme.textTheme.labelSmall?.copyWith(
                  color: colours.onSurfaceMuted,
                ),
              ),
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
        SectionHeading(title),
        const SizedBox(height: SakhninTokens.space2),
        Text(
          startingLabel,
          style: theme.textTheme.labelMedium?.copyWith(
            color: colours.onSurfaceMuted,
          ),
        ),
        for (final entry in starting) row(entry),
        if (bench.isNotEmpty) ...[
          const SizedBox(height: SakhninTokens.space3),
          Text(
            benchLabel,
            style: theme.textTheme.labelMedium?.copyWith(
              color: colours.onSurfaceMuted,
            ),
          ),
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
    final homeFlex = (homeShare * 100).round().clamp(1, 99);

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
          // Two bars meeting at a seam, not one bar and its background: the away side is
          // a team's share, and painting it in the hairline colour made it read as empty
          // track — the fix is the muted foreground, which is unmistakably "them".
          Row(
            children: [
              Expanded(
                flex: homeFlex,
                child: Container(
                  height: SakhninTokens.space2,
                  decoration: BoxDecoration(
                    color: theme.colorScheme.primary,
                    borderRadius: BorderRadius.circular(
                      SakhninTokens.radiusFull,
                    ),
                  ),
                ),
              ),
              const SizedBox(width: SakhninTokens.space1 / 2),
              Expanded(
                flex: 100 - homeFlex,
                child: Container(
                  height: SakhninTokens.space2,
                  decoration: BoxDecoration(
                    color: colours.onSurfaceMuted,
                    borderRadius: BorderRadius.circular(
                      SakhninTokens.radiusFull,
                    ),
                  ),
                ),
              ),
            ],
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
