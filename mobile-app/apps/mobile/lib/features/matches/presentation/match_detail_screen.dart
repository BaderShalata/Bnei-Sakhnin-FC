// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/floodlight.dart';
import '../../../design_system/motion.dart';
import '../../../design_system/segmented_tabs.dart';
import '../../../design_system/state_views.dart';
import '../../../l10n/app_localizations.dart';
import '../data/match.dart';
import '../data/match_detail.dart';
import 'competition_badge.dart';
import 'countdown.dart';
import 'lineup_pitch.dart';
import 'live_refresh.dart';
import 'matches_screen.dart';
import 'next_match.dart';

/// The four views under a match's hero, in the order its segmented control shows them.
enum MatchDetailTab {
  overview,
  lineups,
  stats,
  events;

  /// On the view's segment, so a test or a screenshot sweep finds it in any language.
  ValueKey<String> get segmentKey => ValueKey<String>('match.segment.$name');
}

/// One match, laid out the way the club's first app laid it out: a red hero card with the
/// teams, the score and who scored, then Overview | Lineups | Stats | Events.
///
/// Segments rather than one long scroll. On match day a supporter is usually looking for
/// one thing — did he score, who came on — and scrolling past two full squads to find it is
/// worse than a tap. The segments pin under the bar once the hero has scrolled away, so
/// switching never means scrolling back up first.
class MatchDetailScreen extends ConsumerStatefulWidget {
  const MatchDetailScreen({super.key, required this.matchId});

  final String matchId;

  /// On the hero card, so a test can find the scoreline apart from the same names in the
  /// timeline and the lineups.
  static const heroKey = ValueKey<String>('match.hero');

  @override
  ConsumerState<MatchDetailScreen> createState() => _MatchDetailScreenState();
}

class _MatchDetailScreenState extends ConsumerState<MatchDetailScreen>
    with LiveMatchRefresh<MatchDetailScreen> {
  MatchDetail? _detail;
  bool _loading = true;
  ApiException? _error;
  MatchDetailTab _tab = MatchDetailTab.overview;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  /// A first load and a retry show the loading state. A pull to refresh does not: the
  /// match stays on screen under the indicator while it is fetched again — which, during a
  /// live match, is exactly why a supporter pulls.
  ///
  /// [quiet] is the refresh nobody asked for, while the match is on (LiveMatchRefresh). If
  /// it fails the match stays on screen as it was: a dropped connection for one request in
  /// the stands must not replace the score with an error page.
  Future<void> _load({bool refreshing = false, bool quiet = false}) async {
    if (!refreshing) {
      setState(() {
        _loading = true;
        _error = null;
      });
    }
    try {
      final locale = Localizations.localeOf(context).languageCode;
      // A refresh always asks the API: a finished match is kept on the phone, and a
      // supporter who pulls wants the provider's latest correction, not the copy.
      final detail = await ref
          .read(matchesRepositoryProvider)
          .detail(widget.matchId, locale, force: refreshing);
      if (!mounted) return;
      setState(() {
        _detail = detail;
        _loading = false;
        _error = null;
      });
      watchLive(detail.match, () => _load(refreshing: true, quiet: true));
    } on ApiException catch (e) {
      if (quiet && _detail != null) return;
      _fail(e);
    } catch (error, stack) {
      // A response this build cannot read must not leave the screen loading forever.
      debugPrint('Match ${widget.matchId} failed to load: $error\n$stack');
      if (quiet && _detail != null) return;
      _fail(const ApiException(ApiErrorCode.internal, 'Something went wrong.'));
    }
  }

  void _fail(ApiException error) {
    if (!mounted) return;
    setState(() {
      _error = error;
      _loading = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    return Scaffold(
      appBar: AppBar(
        title: Text(l10n.matchDetailsTitle),
        flexibleSpace: const LitField(depth: 0.4),
      ),
      body: _body(context),
    );
  }

  Widget _body(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;

    if (_loading) {
      return const Padding(
        padding: EdgeInsetsDirectional.all(SakhninTokens.space4),
        child: LoadingView(height: 240),
      );
    }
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
    final detail = _detail;
    if (detail == null) {
      return Padding(
        padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
        child: EmptyView(message: l10n.stateEmpty),
      );
    }

    return RefreshIndicator(
      onRefresh: () => _load(refreshing: true),
      child: CustomScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        slivers: [
          SliverPadding(
            padding: const EdgeInsetsDirectional.fromSTEB(
              SakhninTokens.space4,
              SakhninTokens.space4,
              SakhninTokens.space4,
              0,
            ),
            sliver: SliverToBoxAdapter(
              child: _MatchHero(key: MatchDetailScreen.heroKey, detail: detail),
            ),
          ),
          PinnedHeaderSliver(
            child: _SegmentBar(
              selected: _tab,
              onChanged: (tab) => setState(() => _tab = tab),
            ),
          ),
          // One box per view rather than a lazy list: a view is a few dozen rows at most,
          // and a row rebuilt as it scrolls back into sight would replay its entrance.
          SliverPadding(
            padding: EdgeInsetsDirectional.fromSTEB(
              SakhninTokens.space4,
              0,
              SakhninTokens.space4,
              SakhninTokens.space6 + MediaQuery.paddingOf(context).bottom,
            ),
            sliver: SliverToBoxAdapter(
              child: switch (_tab) {
                MatchDetailTab.overview => _Overview(detail: detail),
                MatchDetailTab.lineups => _Lineups(detail: detail),
                MatchDetailTab.stats => _Stats(detail: detail),
                MatchDetailTab.events => _Events(detail: detail),
              },
            ),
          ),
        ],
      ),
    );
  }
}

/// The segmented control, on the page's own colour so the views scroll out of sight
/// beneath it once it is pinned.
class _SegmentBar extends StatelessWidget {
  const _SegmentBar({required this.selected, required this.onChanged});

  final MatchDetailTab selected;
  final ValueChanged<MatchDetailTab> onChanged;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    return ColoredBox(
      color: SakhninColours.of(context).page,
      child: Padding(
        padding: const EdgeInsetsDirectional.fromSTEB(
          SakhninTokens.space4,
          SakhninTokens.space4,
          SakhninTokens.space4,
          SakhninTokens.space3,
        ),
        child: ClubSegmentedControl<MatchDetailTab>(
          segments: [
            for (final tab in MatchDetailTab.values)
              ClubSegment(
                value: tab,
                key: tab.segmentKey,
                label: switch (tab) {
                  MatchDetailTab.overview => l10n.tabOverview,
                  MatchDetailTab.lineups => l10n.tabLineups,
                  MatchDetailTab.stats => l10n.tabStats,
                  MatchDetailTab.events => l10n.tabEvents,
                },
              ),
          ],
          selected: selected,
          onChanged: onChanged,
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------------------
// Events: what they are, and how they are said
// ---------------------------------------------------------------------------------------

enum _Kind { goal, yellow, red, sub, other }

_Kind _kindOf(String type) => switch (type) {
  'goal' || 'penalty_scored' || 'own_goal' => _Kind.goal,
  'yellow_card' => _Kind.yellow,
  'red_card' || 'second_yellow' => _Kind.red,
  'substitution' => _Kind.sub,
  _ => _Kind.other,
};

bool _isPeriod(MatchEvent event) =>
    event.type == 'period_start' || event.type == 'period_end';

/// The side an event is drawn on: its own team's, except an own goal, which is the other
/// side's goal — as the score counts it, so the goals under each team add up to its figure.
/// Null for an event that belongs to neither side, such as a period marker.
bool? _forHome(MatchEvent event) {
  if (event.side == null) return null;
  return event.type == 'own_goal' ? !event.isHome : event.isHome;
}

/// The team an event's player plays for, by its short name.
String? _teamOf(MatchDetail detail, MatchEvent event) => switch (event.side) {
  'home' => detail.match.homeTeam.name,
  'away' => detail.match.awayTeam.name,
  _ => null,
};

String _labelFor(AppLocalizations l10n, String type) => switch (type) {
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

IconData _iconFor(String type) => switch (type) {
  'goal' || 'penalty_scored' || 'period_start' => Icons.sports_soccer,
  'own_goal' => Icons.sports_soccer_outlined,
  'penalty_missed' => Icons.highlight_off,
  'substitution' => Icons.sync,
  'var_review' => Icons.videocam_outlined,
  'period_end' => Icons.flag_outlined,
  _ => Icons.circle_outlined,
};

/// The short tag at the end of an event's row: Goal, Card, Sub.
String? _tagFor(AppLocalizations l10n, String type) => switch (_kindOf(type)) {
  _Kind.goal => l10n.eventGoal,
  _Kind.yellow || _Kind.red => l10n.eventTagCard,
  _Kind.sub => l10n.eventTagSub,
  _Kind.other => switch (type) {
    'var_review' => l10n.eventTagVar,
    'penalty_missed' => l10n.eventPenalty,
    _ => null,
  },
};

/// "45+2'" as the board prints it.
String _figure(int minute, int? stoppage) =>
    stoppage == null ? "$minute'" : "$minute+$stoppage'";

/// The minute as a screen reader says it: "Minute 45 +2" rather than "45 plus 2
/// apostrophe".
String _spokenMinute(AppLocalizations l10n, int minute, int? stoppage) {
  final spoken = l10n.matchLiveMinute(minute);
  return stoppage == null ? spoken : '$spoken +$stoppage';
}

/// One event in a sentence: when, what, who — the player coming on before the player going
/// off — and for which team, since a screen reader cannot see which side of the spine an
/// event sits on.
String _spokenEvent(AppLocalizations l10n, MatchEvent event, String? team) {
  final who = event.playerName;
  final related = event.relatedPlayerName;
  final sub = event.type == 'substitution';
  return [
    _spokenMinute(l10n, event.minute, event.stoppageMinute),
    _labelFor(l10n, event.type),
    if (sub && who != null && related != null)
      l10n.substitutionSemantics(related, who)
    else ...[
      if (who != null) who,
      if (related != null) sub ? related : '${l10n.assistedBy} $related',
    ],
    if (team != null) team,
  ].join(', ');
}

/// How the match stands, as a screen reader says it after the scoreline.
String _spokenState(BuildContext context, MatchView match) {
  final l10n = AppLocalizations.of(context)!;
  return switch (match.status) {
    MatchStatus.scheduled =>
      '${Kickoff.day(context, match.kickoffAt)}, '
          '${Kickoff.time(context, match.kickoffAt)}',
    MatchStatus.live =>
      '${l10n.matchLive}, ${l10n.matchLiveMinute(match.minute ?? 0)}',
    MatchStatus.halfTime => l10n.matchHalfTime,
    MatchStatus.finished => l10n.matchFullTime,
    MatchStatus.postponed => l10n.matchPostponed,
    MatchStatus.cancelled => l10n.matchCancelled,
  };
}

/// Scoreboard figures at a text size: Inter with tabular digits in every language, for the
/// minutes and the statistics. Lay them out left to right.
TextStyle _figures(
  Color colour, {
  required double size,
  required double lineHeight,
  FontWeight weight = FontWeight.w700,
}) => Scoreboard.compact(
  colour: colour,
).copyWith(fontSize: size, height: lineHeight / size, fontWeight: weight);

/// The width of a column of minutes. It grows with the text, so "90+4'" stays on one line
/// at a large text size — though by half again at most, so the lanes either side keep
/// room for a word.
double _minuteWidth(BuildContext context) => MediaQuery.textScalerOf(context)
    .clamp(maxScaleFactor: 1.5)
    .scale(SakhninTokens.space12 + SakhninTokens.space1);

/// The text size, as a factor of the default, measured at the size most of the screen's
/// small words are set in: Android scales large text less than small.
double _textScale(BuildContext context) =>
    MediaQuery.textScalerOf(context).scale(SakhninTokens.fontSizeBodySm) /
    SakhninTokens.fontSizeBodySm;

/// Whether a card [width] wide holds its columns side by side at the supporter's text
/// size. Below that the hero stacks its teams and an event card puts its minute and tag
/// on a line of their own, so a large text size gets whole words rather than letters.
bool _roomForColumns(BuildContext context, double width) =>
    width >=
    (SakhninTokens.space20 * 2 + SakhninTokens.space12 + SakhninTokens.space3) *
        _textScale(context);

/// How many rows of a view get an entrance: about a screenful.
const _staggered = 8;

const _pill = BorderRadius.all(Radius.circular(SakhninTokens.radiusFull));

// ---------------------------------------------------------------------------------------
// The hero
// ---------------------------------------------------------------------------------------

/// A crest's size on the hero.
const double _heroCrest = SakhninTokens.iconXl + SakhninTokens.space2;

/// The match's red card: the two teams with the score and how the match stands between
/// them, who scored under each side, and where it is played.
class _MatchHero extends StatelessWidget {
  const _MatchHero({super.key, required this.detail});

  final MatchDetail detail;

  @override
  Widget build(BuildContext context) => LitCard(
    // It stands alone at the top of the screen, like the countdown card on Fixtures.
    lifted: true,
    padding: const EdgeInsetsDirectional.fromSTEB(
      SakhninTokens.space4,
      SakhninTokens.space5,
      SakhninTokens.space4,
      SakhninTokens.space4,
    ),
    child: _HeroBody(detail: detail),
  );
}

/// Built inside the field, so its words take the field's white.
class _HeroBody extends StatelessWidget {
  const _HeroBody({required this.detail});

  final MatchDetail detail;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final muted = SakhninColours.of(context).onSurfaceMuted;
    final match = detail.match;

    final homeGoals = <MatchEvent>[];
    final awayGoals = <MatchEvent>[];
    for (final event in detail.events) {
      final home = _forHome(event);
      if (_kindOf(event.type) != _Kind.goal || home == null) continue;
      (home ? homeGoals : awayGoals).add(event);
    }

    final meta = [
      match.competition,
      roundLabel(l10n, match.round),
      match.venueName,
    ].whereType<String>().where((part) => part.isNotEmpty).join(' · ');

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Semantics(
          container: true,
          label: '${spokenTeams(l10n, match)}, ${_spokenState(context, match)}',
          excludeSemantics: true,
          child: _HeroTeams(match: match),
        ),
        if (match.status == MatchStatus.scheduled) ...[
          const SizedBox(height: SakhninTokens.space4),
          Center(child: Countdown(target: match.kickoffAt, compact: true)),
        ],
        if (homeGoals.isNotEmpty || awayGoals.isNotEmpty) ...[
          const SizedBox(height: SakhninTokens.space4),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(child: _Scorers(goals: homeGoals, atEnd: false)),
              const SizedBox(width: SakhninTokens.space3),
              Expanded(child: _Scorers(goals: awayGoals, atEnd: true)),
            ],
          ),
        ],
        // The competition's badge, as the website's match page shows it. A competition
        // with none shows only its name in the line below: the trophy the cards box
        // would be red on the red of the hero.
        if (competitionBadgeAsset(match.competitionSlug) != null) ...[
          const SizedBox(height: SakhninTokens.space4),
          Center(child: CompetitionMark(slug: match.competitionSlug)),
        ],
        if (meta.isNotEmpty) ...[
          const SizedBox(height: SakhninTokens.space4),
          Text(
            meta,
            textAlign: TextAlign.center,
            style: theme.textTheme.bodySmall?.copyWith(color: muted),
          ),
        ],
      ],
    );
  }
}

/// The two teams with the middle between them.
///
/// The figures are their own widgets beside the teams, never one "2 : 1" string. The row
/// mirrors in Arabic and Hebrew so the home side sits at the reading start; a single
/// string would stay put while the teams swapped sides, and an Arabic reader would see the
/// result backwards. At a text size that leaves the three columns no room, the teams stack
/// instead, home over away, each with its own figure.
class _HeroTeams extends StatelessWidget {
  const _HeroTeams({required this.match});

  final MatchView match;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, constraints) {
      if (!_roomForColumns(context, constraints.maxWidth)) {
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            _HeroTeamLine(
              team: match.homeTeam,
              score: match.hasScore ? match.homeScore : null,
            ),
            const SizedBox(height: SakhninTokens.space3),
            _HeroTeamLine(
              team: match.awayTeam,
              score: match.hasScore ? match.awayScore : null,
            ),
            const SizedBox(height: SakhninTokens.space4),
            Center(child: _HeroStatus(match: match)),
          ],
        );
      }
      return Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(child: _HeroTeam(team: match.homeTeam)),
          // A third of the card at most, so long names keep their room either side.
          ConstrainedBox(
            constraints: BoxConstraints(maxWidth: constraints.maxWidth / 3),
            child: Padding(
              padding: const EdgeInsetsDirectional.symmetric(
                horizontal: SakhninTokens.space2,
              ),
              child: _HeroCentre(match: match),
            ),
          ),
          Expanded(child: _HeroTeam(team: match.awayTeam)),
        ],
      );
    },
  );
}

/// A team on its own line of the stacked hero: the crest, the name, and its figure at the
/// end once there is a score.
class _HeroTeamLine extends StatelessWidget {
  const _HeroTeamLine({required this.team, this.score});

  final MatchTeam team;
  final int? score;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      TeamCrest(team: team, size: SakhninTokens.iconXl),
      const SizedBox(width: SakhninTokens.space3),
      Expanded(
        child: Text(
          team.name,
          maxLines: 2,
          overflow: TextOverflow.ellipsis,
          style: Theme.of(context).textTheme.titleSmall?.copyWith(
            fontWeight: team.isClub ? FontWeight.w800 : FontWeight.w700,
          ),
        ),
      ),
      if (score != null) ...[
        const SizedBox(width: SakhninTokens.space3),
        ScoreboardFigure('$score', compact: true),
      ],
    ],
  );
}

class _HeroTeam extends StatelessWidget {
  const _HeroTeam({required this.team});

  final MatchTeam team;

  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    children: [
      TeamCrest(team: team, size: _heroCrest),
      const SizedBox(height: SakhninTokens.space2),
      Text(
        team.name,
        textAlign: TextAlign.center,
        maxLines: 2,
        overflow: TextOverflow.ellipsis,
        style: Theme.of(context).textTheme.titleSmall?.copyWith(
          // The club's own name by weight, never by a coloured strip.
          fontWeight: team.isClub ? FontWeight.w800 : FontWeight.w700,
        ),
      ),
    ],
  );
}

/// The score — or "VS" — level with the crests, and under it how the match stands.
class _HeroCentre extends StatelessWidget {
  const _HeroCentre({required this.match});

  final MatchView match;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final muted = SakhninColours.of(context).onSurfaceMuted;

    final figures = match.hasScore
        ? Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              ScoreboardFigure('${match.homeScore}'),
              Padding(
                padding: const EdgeInsetsDirectional.symmetric(
                  horizontal: SakhninTokens.space2,
                ),
                child: ScoreboardFigure(':', colour: muted),
              ),
              ScoreboardFigure('${match.awayScore}'),
            ],
          )
        // Upper case only changes Latin letters: Arabic and Hebrew have no case.
        : Text(
            l10n.matchVersus.toUpperCase(),
            style: theme.textTheme.titleLarge?.copyWith(
              fontWeight: FontWeight.w800,
            ),
          );

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        // Scaled down to the crests' height rather than clipped: scoreboard figures grow
        // with the text size, and at double size they would push the names apart.
        SizedBox(
          height: _heroCrest,
          child: Center(
            child: FittedBox(fit: BoxFit.scaleDown, child: figures),
          ),
        ),
        const SizedBox(height: SakhninTokens.space2),
        _HeroStatus(match: match),
      ],
    );
  }
}

/// How the match stands, under the score: the kick-off's day and time before it, a pill
/// with the minute while it is on, and a pill with the word after it.
class _HeroStatus extends StatelessWidget {
  const _HeroStatus({required this.match});

  final MatchView match;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final muted = SakhninColours.of(context).onSurfaceMuted;

    Widget note(String text) => Text(
      text,
      textAlign: TextAlign.center,
      maxLines: 2,
      overflow: TextOverflow.ellipsis,
      style: theme.textTheme.bodySmall?.copyWith(color: muted),
    );

    return switch (match.status) {
      MatchStatus.scheduled => Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          note(Kickoff.day(context, match.kickoffAt)),
          note(Kickoff.time(context, match.kickoffAt)),
        ],
      ),
      MatchStatus.live || MatchStatus.halfTime => _StatusPill(
        child: FittedBox(
          fit: BoxFit.scaleDown,
          child: MatchLiveLine(match: match, compact: true),
        ),
      ),
      MatchStatus.finished => _StatusPill(
        child: _StatusWord(text: l10n.matchFullTime),
      ),
      MatchStatus.postponed => _StatusPill(
        child: _StatusWord(
          text: l10n.matchPostponed,
          icon: Icons.event_busy_outlined,
        ),
      ),
      MatchStatus.cancelled => _StatusPill(
        child: _StatusWord(text: l10n.matchCancelled, icon: Icons.block),
      ),
    };
  }
}

/// The field's white at twelve per cent, cut as a pill: the hero's status and its scorers.
/// White text on it clears 4.5:1 even at the field's lightest point.
class _StatusPill extends StatelessWidget {
  const _StatusPill({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: BoxDecoration(
      color: SakhninColours.of(context).onField.withValues(alpha: 0.12),
      borderRadius: _pill,
    ),
    child: Padding(
      padding: const EdgeInsetsDirectional.symmetric(
        horizontal: SakhninTokens.space3,
        vertical: SakhninTokens.space1,
      ),
      child: child,
    ),
  );
}

/// A state as a word, and a mark beside it where the word alone is easy to misread.
class _StatusWord extends StatelessWidget {
  const _StatusWord({required this.text, this.icon});

  final String text;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final words = Text(
      text,
      textAlign: TextAlign.center,
      maxLines: 2,
      overflow: TextOverflow.ellipsis,
      style: Theme.of(
        context,
      ).textTheme.labelMedium?.copyWith(fontWeight: FontWeight.w600),
    );
    if (icon == null) return words;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: SakhninTokens.iconXs),
        const SizedBox(width: SakhninTokens.space1),
        Flexible(child: words),
      ],
    );
  }
}

/// One side's goals, a chip each, under its team: home at the reading start, away at the
/// end.
class _Scorers extends StatelessWidget {
  const _Scorers({required this.goals, required this.atEnd});

  final List<MatchEvent> goals;
  final bool atEnd;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: atEnd
        ? CrossAxisAlignment.end
        : CrossAxisAlignment.start,
    children: [
      for (final (i, goal) in goals.indexed) ...[
        if (i > 0) const SizedBox(height: SakhninTokens.space2),
        _ScorerChip(goal: goal),
      ],
    ],
  );
}

/// "⚽ 72' · A. Salman" — a drawn ball, never the emoji, then the minute and the scorer.
class _ScorerChip extends StatelessWidget {
  const _ScorerChip({required this.goal});

  final MatchEvent goal;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    final own = goal.type == 'own_goal';
    final name = goal.playerName;
    // Who, and what kind of goal when it is not an ordinary one. Without a name the ball
    // and the minute say it all.
    final who = switch (goal.type) {
      'own_goal' =>
        name == null ? l10n.eventOwnGoal : '$name (${l10n.eventOwnGoal})',
      'penalty_scored' => name ?? l10n.eventPenalty,
      _ => name,
    };
    final words = theme.textTheme.labelMedium;

    return Semantics(
      container: true,
      label: [
        _labelFor(l10n, goal.type),
        _spokenMinute(l10n, goal.minute, goal.stoppageMinute),
        if (name != null) name,
      ].join(', '),
      excludeSemantics: true,
      child: _StatusPill(
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              own ? Icons.sports_soccer_outlined : Icons.sports_soccer,
              size: SakhninTokens.iconXs,
            ),
            const SizedBox(width: SakhninTokens.space1),
            Text(
              goal.displayMinute,
              textDirection: TextDirection.ltr,
              style: _figures(
                colours.onField,
                size: SakhninTokens.fontSizeLabelMd,
                lineHeight: SakhninTokens.lineHeightLabelMd,
              ),
            ),
            if (who != null) ...[
              Text(
                ' · ',
                style: words?.copyWith(color: colours.onSurfaceMuted),
              ),
              Flexible(
                child: Text(
                  who,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: words,
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------------------
// Overview: the timeline
// ---------------------------------------------------------------------------------------

class _Overview extends StatelessWidget {
  const _Overview({required this.detail});

  final MatchDetail detail;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    if (detail.events.isEmpty) return EmptyView(message: l10n.timelineEmpty);
    return _TimelineCard(detail: detail);
  }
}

// ---------------------------------------------------------------------------------------
// Lineups: each side's eleven on the pitch, then its bench
// ---------------------------------------------------------------------------------------

/// One side at a time, as the club's supporters know it from the scores apps: the eleven
/// on a pitch where they stand, the bench listed under it, and a switch between the sides.
/// The club's own side first.
class _Lineups extends StatefulWidget {
  const _Lineups({required this.detail});

  final MatchDetail detail;

  /// On each side's segment, so a test or a screenshot sweep finds it in any language.
  static ValueKey<String> sideKey({required bool home}) =>
      ValueKey<String>('match.lineup.${home ? 'home' : 'away'}');

  @override
  State<_Lineups> createState() => _LineupsState();
}

class _LineupsState extends State<_Lineups> {
  late bool _home = _opening(widget.detail);

  /// The club's side when it is playing; otherwise whichever side has a lineup, home first.
  static bool _opening(MatchDetail detail) {
    final match = detail.match;
    if (match.awayTeam.isClub && !match.homeTeam.isClub) {
      return detail.awayLineup.isEmpty && detail.homeLineup.isNotEmpty;
    }
    return detail.homeLineup.isNotEmpty || detail.awayLineup.isEmpty;
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final detail = widget.detail;
    if (!detail.hasLineups) return EmptyView(message: l10n.lineupsPending);

    final match = detail.match;
    final team = _home ? match.homeTeam : match.awayTeam;
    final lineup = _home ? detail.homeLineup : detail.awayLineup;
    final shape = LineupShape.of(
      lineup,
      formation: _home ? detail.homeFormation : detail.awayFormation,
    );
    final bench = [
      for (final entry in lineup)
        if (!entry.isStarting) entry,
    ];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // Home first, so in Arabic and Hebrew the home side is on the right, as it is on
        // the scoreboard above.
        ClubSegmentedControl<bool>(
          segments: [
            ClubSegment(
              value: true,
              label: match.homeTeam.name,
              key: _Lineups.sideKey(home: true),
            ),
            ClubSegment(
              value: false,
              label: match.awayTeam.name,
              key: _Lineups.sideKey(home: false),
            ),
          ],
          selected: _home,
          onChanged: (home) => setState(() => _home = home),
        ),
        const SizedBox(height: SakhninTokens.space3),
        if (lineup.isEmpty)
          EmptyView(message: l10n.lineupsPending)
        else if (shape == null)
          // A lineup that cannot be drawn honestly is listed instead.
          _LineupList(
            title: l10n.lineupStarting,
            entries: [
              for (final entry in lineup)
                if (entry.isStarting) entry,
            ],
            club: team.isClub,
          )
        else
          ClipRRect(
            borderRadius: const BorderRadius.all(
              Radius.circular(SakhninTokens.radiusLg),
            ),
            child: LineupPitch(shape: shape, club: team.isClub),
          ),
        if (lineup.isNotEmpty && bench.isNotEmpty) ...[
          const SizedBox(height: SakhninTokens.space3),
          _LineupList(
            title: l10n.lineupBench,
            entries: bench,
            club: team.isClub,
          ),
        ],
      ],
    );
  }
}

/// A line of the timeline: a marker across the spine, or what happened in one minute.
sealed class _Line {
  const _Line(this.minute, this.stoppage);

  final int minute;
  final int? stoppage;

  String get figure => _figure(minute, stoppage);
}

/// Kick-off, half-time, full-time, and anything else that belongs to neither side.
final class _MarkerLine extends _Line {
  const _MarkerLine(
    super.minute,
    super.stoppage, {
    required this.label,
    required this.icon,
  });

  final String label;
  final IconData icon;
}

/// The events of one minute, each on its team's side of the spine.
final class _MomentLine extends _Line {
  _MomentLine(super.minute, super.stoppage);

  final List<MatchEvent> home = [];
  final List<MatchEvent> away = [];
}

/// The match as a column of lines, kick-off to full-time.
///
/// The operator does not always record the periods, and the club's first app always drew
/// them, so they are put in where the match's state proves them: kick-off once it has
/// started, half-time once it is past the 45th minute — after the last event of the first
/// half, with the stoppage time its events show — and full-time once it has finished.
/// Recorded period events are used as they are and never doubled.
List<_Line> _timeline(AppLocalizations l10n, MatchDetail detail) {
  final match = detail.match;
  final events = detail.events;
  final status = match.status;
  final finished = status == MatchStatus.finished;
  final started = finished || status.isInPlay;
  final lastEnd = events.where((e) => e.type == 'period_end').lastOrNull;

  _MarkerLine kickOff(int? stoppage) => _MarkerLine(
    0,
    stoppage,
    label: l10n.timelineKickOff,
    icon: Icons.sports_soccer,
  );
  _MarkerLine halfTime(int minute, int? stoppage) => _MarkerLine(
    minute,
    stoppage,
    label: l10n.matchHalfTime,
    icon: Icons.flag_outlined,
  );
  _MarkerLine fullTime(int minute, int? stoppage) => _MarkerLine(
    minute,
    stoppage,
    label: l10n.matchFullTime,
    icon: Icons.sports_score,
  );

  final lines = <_Line>[];
  var hasKickOff = false;
  var hasHalfTime = false;
  var hasFullTime = false;

  for (final event in events) {
    final home = _forHome(event);
    if (home == null) {
      final minute = event.minute;
      final stoppage = event.stoppageMinute;
      if (event.type == 'period_start' && minute == 0) {
        hasKickOff = true;
        lines.add(kickOff(stoppage));
      } else if (event.type == 'period_end' && minute == 45) {
        hasHalfTime = true;
        lines.add(halfTime(minute, stoppage));
      } else if (finished && identical(event, lastEnd) && minute >= 90) {
        hasFullTime = true;
        lines.add(fullTime(minute, stoppage));
      } else {
        lines.add(
          _MarkerLine(
            minute,
            stoppage,
            label: _labelFor(l10n, event.type),
            icon: _iconFor(event.type),
          ),
        );
      }
      continue;
    }
    // Events of the same minute share its bubble on the spine.
    final last = lines.lastOrNull;
    final line =
        last is _MomentLine &&
            last.minute == event.minute &&
            last.stoppage == event.stoppageMinute
        ? last
        : _MomentLine(event.minute, event.stoppageMinute);
    if (!identical(line, last)) lines.add(line);
    (home ? line.home : line.away).add(event);
  }

  if (started && !hasKickOff) lines.insert(0, kickOff(null));

  final pastHalf =
      finished ||
      status == MatchStatus.halfTime ||
      (status == MatchStatus.live && (match.minute ?? 0) > 45) ||
      events.any((e) => e.minute > 45);
  if (started && pastHalf && !hasHalfTime) {
    var added = 0;
    for (final e in events) {
      if (e.minute == 45 && (e.stoppageMinute ?? 0) > added) {
        added = e.stoppageMinute!;
      }
    }
    final at = lines.lastIndexWhere((line) => line.minute <= 45) + 1;
    lines.insert(at, halfTime(45, added > 0 ? added : null));
  }

  if (finished && !hasFullTime) {
    final late = events.where((e) => e.minute >= 90).lastOrNull;
    lines.add(switch (late) {
      // Nothing recorded after the 90th minute: the whistle at 90, as the first app did.
      null => fullTime(90, null),
      // An event past the 90th is extra time, which ends at 120.
      _ when late.minute > 90 => fullTime(120, null),
      _ => fullTime(90, late.stoppageMinute),
    });
  }

  return lines;
}

/// The timeline on a white card: the teams over their lanes, the spine down the middle
/// with the minutes on it, and each event as a pill on its team's side — home at the
/// reading start, away at the end, so it mirrors with the scoreboard in Arabic.
class _TimelineCard extends StatelessWidget {
  const _TimelineCard({required this.detail});

  final MatchDetail detail;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    final match = detail.match;
    final lines = _timeline(l10n, detail);
    final minuteWidth = _minuteWidth(context);
    final names = theme.textTheme.labelLarge?.copyWith(
      fontWeight: FontWeight.w700,
    );

    return Card(
      child: Padding(
        padding: const EdgeInsetsDirectional.fromSTEB(
          SakhninTokens.space3,
          SakhninTokens.space4,
          SakhninTokens.space3,
          SakhninTokens.space4,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // Whose lane is whose. Silent to a screen reader: every event says its team.
            ExcludeSemantics(
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      match.homeTeam.name,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: names,
                    ),
                  ),
                  SizedBox(width: minuteWidth),
                  Expanded(
                    child: Text(
                      match.awayTeam.name,
                      textAlign: TextAlign.end,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: names,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: SakhninTokens.space4),
            Stack(
              children: [
                // The spine: what turns two loose columns of events into one match read
                // top to bottom. The minutes and the markers sit on it, opaque, so each
                // reads as a station on the line.
                Positioned.fill(
                  child: Center(
                    child: SizedBox(
                      width: 2,
                      height: double.infinity,
                      child: ColoredBox(color: colours.border),
                    ),
                  ),
                ),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    for (final (i, line) in lines.indexed)
                      Padding(
                        padding: EdgeInsetsDirectional.only(
                          top: i == 0 ? 0 : SakhninTokens.space3,
                        ),
                        child: _staggerIn(i, switch (line) {
                          _MarkerLine() => _Marker(line: line),
                          _MomentLine() => _Moment(
                            line: line,
                            detail: detail,
                            minuteWidth: minuteWidth,
                          ),
                        }),
                      ),
                  ],
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

Widget _staggerIn(int index, Widget child) =>
    index < _staggered ? Entrance(index: index, child: child) : child;

/// A period marker: a red pill on the spine, with a rule either side across the card.
class _Marker extends StatelessWidget {
  const _Marker({required this.line});

  final _MarkerLine line;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    final rule = Expanded(
      child: SizedBox(height: 1, child: ColoredBox(color: colours.border)),
    );

    return Semantics(
      container: true,
      label:
          '${line.label}, ${_spokenMinute(l10n, line.minute, line.stoppage)}',
      excludeSemantics: true,
      child: LayoutBuilder(
        builder: (context, constraints) => Row(
          children: [
            rule,
            Padding(
              padding: const EdgeInsetsDirectional.symmetric(
                horizontal: SakhninTokens.space2,
              ),
              child: ConstrainedBox(
                // Most of the card, so a long word for half-time — Arabic's runs to three
                // — stays on one line at the default size; the rules keep a stub each.
                constraints: BoxConstraints(
                  maxWidth: constraints.maxWidth * 0.84,
                ),
                child: LitField(
                  borderRadius: _pill,
                  depth: 0.6,
                  padding: const EdgeInsetsDirectional.symmetric(
                    horizontal: SakhninTokens.space3,
                    vertical: SakhninTokens.space2,
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        line.icon,
                        size: SakhninTokens.iconXs,
                        color: colours.onField,
                      ),
                      const SizedBox(width: SakhninTokens.space2),
                      Flexible(
                        child: Text(
                          line.label,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: theme.textTheme.labelMedium?.copyWith(
                            color: colours.onField,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                      Text(
                        ' · ',
                        style: theme.textTheme.labelMedium?.copyWith(
                          color: colours.onFieldMuted,
                        ),
                      ),
                      // "45+2'" is digits and marks, none of which has a direction of its
                      // own: in an Arabic paragraph it would render as "'45+2". Laid out
                      // left to right, it reads the way the board prints it.
                      Text(
                        line.figure,
                        textDirection: TextDirection.ltr,
                        maxLines: 1,
                        softWrap: false,
                        style: _figures(
                          colours.onField,
                          size: SakhninTokens.fontSizeLabelMd,
                          lineHeight: SakhninTokens.lineHeightLabelMd,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
            rule,
          ],
        ),
      ),
    );
  }
}

/// One minute: its bubble on the spine, and its events on their teams' sides.
class _Moment extends StatelessWidget {
  const _Moment({
    required this.line,
    required this.detail,
    required this.minuteWidth,
  });

  final _MomentLine line;
  final MatchDetail detail;
  final double minuteWidth;

  @override
  Widget build(BuildContext context) {
    Widget lane(List<MatchEvent> events, {required bool atEnd}) => Column(
      crossAxisAlignment: atEnd
          ? CrossAxisAlignment.end
          : CrossAxisAlignment.start,
      children: [
        for (final (i, event) in events.indexed) ...[
          if (i > 0) const SizedBox(height: SakhninTokens.space2),
          _MomentPill(event: event, team: _teamOf(detail, event)),
        ],
      ],
    );

    return Row(
      children: [
        Expanded(child: lane(line.home, atEnd: false)),
        SizedBox(
          width: minuteWidth,
          child: Center(
            child: FittedBox(
              fit: BoxFit.scaleDown,
              child: _MinuteBubble(figure: line.figure),
            ),
          ),
        ),
        Expanded(child: lane(line.away, atEnd: true)),
      ],
    );
  }
}

/// The minute on the spine, in the club's quiet tint. Silent to a screen reader: every
/// event beside it says its own minute.
class _MinuteBubble extends StatelessWidget {
  const _MinuteBubble({required this.figure});

  final String figure;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return ExcludeSemantics(
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: scheme.primaryContainer,
          borderRadius: _pill,
        ),
        child: Padding(
          padding: const EdgeInsetsDirectional.symmetric(
            horizontal: SakhninTokens.space2,
            vertical: SakhninTokens.space1,
          ),
          child: Text(
            figure,
            textDirection: TextDirection.ltr,
            maxLines: 1,
            softWrap: false,
            style: _figures(
              scheme.onPrimaryContainer,
              size: SakhninTokens.fontSizeLabelMd,
              lineHeight: SakhninTokens.lineHeightLabelMd,
            ),
          ),
        ),
      ),
    );
  }
}

const _pillPadding = EdgeInsetsDirectional.symmetric(
  horizontal: SakhninTokens.space3,
  vertical: SakhninTokens.space2,
);

/// An event as a pill in its team's lane: a goal on the club's lit red, a yellow card in
/// yellow with ink, a red card in red, anything else on a quiet grey.
///
/// Every pill also carries a mark — a ball, a card, the arrows of a substitution — and its
/// words differ in lightness as well as hue, so no event is told apart by colour alone.
class _MomentPill extends StatelessWidget {
  const _MomentPill({required this.event, required this.team});

  final MatchEvent event;
  final String? team;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    final night = theme.brightness == Brightness.dark;

    Widget flat(Color fill, Widget child) => DecoratedBox(
      decoration: BoxDecoration(color: fill, borderRadius: _pill),
      child: Padding(padding: _pillPadding, child: child),
    );

    final pill = switch (_kindOf(event.type)) {
      _Kind.goal => LitField(
        borderRadius: _pill,
        depth: 0.6,
        padding: _pillPadding,
        child: _PillContent(
          event: event,
          ink: colours.onField,
          muted: colours.onFieldMuted,
        ),
      ),
      _Kind.yellow => flat(
        colours.cardYellow,
        _PillContent(
          event: event,
          ink: SakhninTokens.ink900,
          muted: SakhninTokens.ink900,
        ),
      ),
      // White on the light night red measures about 3:1; ink is the pair that reads.
      _Kind.red => flat(
        colours.cardRed,
        _PillContent(
          event: event,
          ink: night ? SakhninTokens.ink900 : SakhninTokens.white,
          muted: night ? SakhninTokens.ink900 : colours.onFieldMuted,
        ),
      ),
      _Kind.sub || _Kind.other => flat(
        theme.colorScheme.onSurface.withValues(alpha: 0.06),
        _PillContent(
          event: event,
          ink: theme.colorScheme.onSurface,
          muted: colours.onSurfaceMuted,
        ),
      ),
    };

    return Semantics(
      container: true,
      label: _spokenEvent(l10n, event, team),
      excludeSemantics: true,
      child: pill,
    );
  }
}

/// What a pill says: the event's mark and who, then the assist, the kind of goal, or the
/// player who went off.
class _PillContent extends StatelessWidget {
  const _PillContent({
    required this.event,
    required this.ink,
    required this.muted,
  });

  final MatchEvent event;
  final Color ink;
  final Color muted;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final label = _labelFor(l10n, event.type);
    final who = event.playerName;
    final related = event.relatedPlayerName;
    // The label size rather than the large one: a lane is half a card less the minutes,
    // and most names fit it on one line at this size.
    final strong = theme.textTheme.labelMedium?.copyWith(
      color: ink,
      fontWeight: FontWeight.w700,
    );
    final quiet = theme.textTheme.labelSmall?.copyWith(color: muted);

    Widget line(Widget mark, String text, TextStyle? style) => Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        mark,
        const SizedBox(width: SakhninTokens.space1),
        Flexible(
          child: Text(
            text,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: style,
          ),
        ),
      ],
    );

    // A second line sits under the words, past the mark.
    Widget under(String text) => Padding(
      padding: const EdgeInsetsDirectional.only(
        start: SakhninTokens.iconXs + SakhninTokens.space1,
      ),
      child: Text(
        text,
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
        style: quiet,
      ),
    );

    Icon icon(IconData data, Color colour) =>
        Icon(data, size: SakhninTokens.iconXs, color: colour);

    final kind = _kindOf(event.type);
    final children = switch (kind) {
      // The player coming on first: he is the news.
      _Kind.sub => [
        line(
          icon(Icons.arrow_upward, SakhninColours.of(context).success),
          related ?? who ?? label,
          strong,
        ),
        if (related != null && who != null)
          line(icon(Icons.arrow_downward, muted), who, quiet),
      ],
      _Kind.goal => [
        line(icon(_iconFor(event.type), ink), who ?? label, strong),
        if (who != null && event.type != 'goal')
          under(label)
        else if (related != null)
          under('${l10n.assistedBy} $related'),
      ],
      _Kind.yellow || _Kind.red => [
        line(_CardMark(isRed: kind == _Kind.red), who ?? label, strong),
      ],
      _Kind.other => [
        line(icon(_iconFor(event.type), ink), who ?? label, strong),
        if (who != null) under(label),
      ],
    };

    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: children,
    );
  }
}

/// Players listed on a white card: the bench under the pitch, or an eleven that cannot be
/// drawn on one.
class _LineupList extends StatelessWidget {
  const _LineupList({
    required this.title,
    required this.entries,
    required this.club,
  });

  final String title;
  final List<LineupEntry> entries;

  /// The club's own side, whose discs without a photo wear the club's red.
  final bool club;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    final scaler = MediaQuery.textScalerOf(context);
    // Large enough for a face to be recognised, as on the pitch above.
    final disc = scaler.scale(SakhninTokens.iconXl);

    // One stop per player for a screen reader: number, name, position, the armband, and
    // when they came on or went off.
    Widget row(LineupEntry entry) {
      final position = positionLabel(l10n, entry.position);
      final number = entry.squadNumber;
      // Under the name: the position, then the player's match — on or off at a minute,
      // goals, a card. They wrap under one another at a large text size.
      final details = <Widget>[
        if (position != null)
          Text(
            position,
            style: theme.textTheme.bodySmall?.copyWith(
              color: colours.onSurfaceMuted,
            ),
          ),
        if (entry.subOnMinute case final minute?)
          SubstitutionBadge(
            minute: minute,
            cameOn: true,
            height: scaler.scale(18),
          ),
        if (entry.subOffMinute case final minute?)
          SubstitutionBadge(
            minute: minute,
            cameOn: false,
            height: scaler.scale(18),
          ),
        if (PlayerMarks.any(entry))
          PlayerMarks(entry: entry, size: scaler.scale(14)),
      ];
      return Semantics(
        container: true,
        label: playerSemantics(l10n, entry),
        excludeSemantics: true,
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: SakhninTokens.space2),
          child: Row(
            children: [
              // The number is the disc's face until there is a photo, then a badge on it,
              // as on the pitch.
              SizedBox.square(
                dimension: disc,
                child: Stack(
                  clipBehavior: Clip.none,
                  children: [
                    Positioned.fill(
                      child: PlayerDisc(entry: entry, club: club),
                    ),
                    if (entry.photoUrl != null && number != null)
                      PositionedDirectional(
                        start: -disc * 0.12,
                        bottom: -disc * 0.08,
                        child: ShirtNumberBadge(
                          number: number,
                          size: disc * 0.5,
                        ),
                      ),
                  ],
                ),
              ),
              const SizedBox(width: SakhninTokens.space3),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      entry.playerName,
                      style: theme.textTheme.bodyMedium?.copyWith(
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    if (details.isNotEmpty)
                      Padding(
                        padding: const EdgeInsets.only(top: 2),
                        child: Wrap(
                          spacing: SakhninTokens.space2,
                          runSpacing: SakhninTokens.space1,
                          crossAxisAlignment: WrapCrossAlignment.center,
                          children: details,
                        ),
                      ),
                  ],
                ),
              ),
              if (entry.isCaptain) CaptainBadge(size: scaler.scale(20)),
            ],
          ),
        ),
      );
    }

    return Card(
      shape: RoundedRectangleBorder(
        borderRadius: const BorderRadius.all(
          Radius.circular(SakhninTokens.radiusLg),
        ),
        side: BorderSide(color: colours.border),
      ),
      child: Padding(
        padding: const EdgeInsetsDirectional.fromSTEB(
          SakhninTokens.space4,
          SakhninTokens.space4,
          SakhninTokens.space4,
          SakhninTokens.space2,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Semantics(
              header: true,
              child: Text(
                title,
                style: theme.textTheme.titleMedium?.copyWith(
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
            const SizedBox(height: SakhninTokens.space1),
            SeatRows(children: [for (final entry in entries) row(entry)]),
          ],
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------------------
// Stats
// ---------------------------------------------------------------------------------------

typedef _StatRow = ({String label, int? home, int? away, bool headline});

/// Two headline comparisons as bars, then every recorded figure in a table.
class _Stats extends StatelessWidget {
  const _Stats({required this.detail});

  final MatchDetail detail;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final home = detail.homeStats;
    final away = detail.awayStats;
    if (home == null || away == null) {
      return EmptyView(message: l10n.statsEmpty);
    }

    // Figures neither side recorded are dropped rather than shown as "– –", which tells a
    // reader nothing and pads the screen.
    final rows = <_StatRow>[
      (
        label: l10n.statPossession,
        home: home.possessionPercent,
        away: away.possessionPercent,
        headline: true,
      ),
      (
        label: l10n.statShots,
        home: home.shots,
        away: away.shots,
        headline: true,
      ),
      (
        label: l10n.statShotsOnTarget,
        home: home.shotsOnTarget,
        away: away.shotsOnTarget,
        headline: true,
      ),
      (
        label: l10n.statCorners,
        home: home.corners,
        away: away.corners,
        headline: false,
      ),
      (
        label: l10n.statFouls,
        home: home.fouls,
        away: away.fouls,
        headline: false,
      ),
      (
        label: l10n.statOffsides,
        home: home.offsides,
        away: away.offsides,
        headline: false,
      ),
      (
        label: l10n.statYellowCards,
        home: home.yellowCards,
        away: away.yellowCards,
        headline: false,
      ),
      (
        label: l10n.statRedCards,
        home: home.redCards,
        away: away.redCards,
        headline: false,
      ),
    ].where((row) => row.home != null || row.away != null).toList();
    if (rows.isEmpty) return EmptyView(message: l10n.statsEmpty);

    final match = detail.match;
    // The club's share is its red, on whichever side it played.
    final clubAtHome = match.homeTeam.isClub || !match.awayTeam.isClub;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final row in rows.where((row) => row.headline).take(2))
          Padding(
            padding: const EdgeInsetsDirectional.only(
              bottom: SakhninTokens.space3,
            ),
            child: _StatBars(row: row, match: match, clubAtHome: clubAtHome),
          ),
        _StatTable(rows: rows, match: match),
      ],
    );
  }
}

/// A headline comparison on a white card: the home figure at the reading start, the away
/// figure at the end, and the two shares meeting in one bar beneath.
class _StatBars extends StatelessWidget {
  const _StatBars({
    required this.row,
    required this.match,
    required this.clubAtHome,
  });

  final _StatRow row;
  final MatchView match;
  final bool clubAtHome;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final muted = SakhninColours.of(context).onSurfaceMuted;
    final home = row.home ?? 0;
    final away = row.away ?? 0;
    final total = home + away;
    // A zero total would divide by zero; an even split is the honest rendering of "both
    // nil".
    final share = total == 0 ? 0.5 : home / total;
    final homeFlex = (share * 100).round().clamp(1, 99);
    final figure = rowFigures(scheme.onSurface);

    // Two bars meeting at a gap, not one bar on a track: the other side's share is a
    // team's, and the muted ink is unmistakably "them".
    Widget bar(int flex, Color colour) => Expanded(
      flex: flex,
      child: Container(
        height: SakhninTokens.space2,
        decoration: BoxDecoration(color: colour, borderRadius: _pill),
      ),
    );

    return Semantics(
      container: true,
      label:
          '${row.label}: ${match.homeTeam.name} $home, '
          '${match.awayTeam.name} $away',
      excludeSemantics: true,
      child: Card(
        child: Padding(
          padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
          child: Column(
            children: [
              Row(
                children: [
                  Text('$home', style: figure),
                  Expanded(
                    child: Text(
                      row.label,
                      textAlign: TextAlign.center,
                      maxLines: 2,
                      style: theme.textTheme.labelLarge,
                    ),
                  ),
                  Text('$away', style: figure),
                ],
              ),
              const SizedBox(height: SakhninTokens.space3),
              Row(
                children: [
                  bar(homeFlex, clubAtHome ? scheme.primary : muted),
                  const SizedBox(width: SakhninTokens.space1),
                  bar(100 - homeFlex, clubAtHome ? muted : scheme.primary),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Every recorded figure: home value, what it is, away value — under the two teams' names.
class _StatTable extends StatelessWidget {
  const _StatTable({required this.rows, required this.match});

  final List<_StatRow> rows;
  final MatchView match;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final muted = SakhninColours.of(context).onSurfaceMuted;
    final figure = _figures(
      scheme.onSurface,
      size: SakhninTokens.fontSizeBodyMd,
      lineHeight: SakhninTokens.lineHeightBodyMd,
      weight: FontWeight.w600,
    );

    Widget name(MatchTeam team, TextAlign align) => Text(
      team.name,
      textAlign: align,
      maxLines: 2,
      overflow: TextOverflow.ellipsis,
      style: theme.textTheme.labelLarge?.copyWith(
        fontWeight: FontWeight.w700,
        // The club's own name in its red, as the first app had it.
        color: team.isClub ? scheme.primary : scheme.onSurface,
      ),
    );

    Widget value(int? value, TextAlign align) =>
        Text(value?.toString() ?? '–', textAlign: align, style: figure);

    return Card(
      child: Padding(
        padding: const EdgeInsetsDirectional.fromSTEB(
          SakhninTokens.space4,
          SakhninTokens.space3,
          SakhninTokens.space4,
          SakhninTokens.space1,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // Silent: every row says both teams' figures in full.
            ExcludeSemantics(
              child: Row(
                children: [
                  Expanded(child: name(match.homeTeam, TextAlign.start)),
                  const SizedBox(width: SakhninTokens.space3),
                  Expanded(child: name(match.awayTeam, TextAlign.end)),
                ],
              ),
            ),
            const SizedBox(height: SakhninTokens.space2),
            const SeatRowDivider(),
            SeatRows(
              children: [
                for (final row in rows)
                  Semantics(
                    container: true,
                    label:
                        '${row.label}: ${match.homeTeam.name} '
                        '${row.home ?? '–'}, ${match.awayTeam.name} '
                        '${row.away ?? '–'}',
                    excludeSemantics: true,
                    child: Padding(
                      padding: const EdgeInsets.symmetric(
                        vertical: SakhninTokens.space2,
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            flex: 2,
                            child: value(row.home, TextAlign.start),
                          ),
                          Expanded(
                            flex: 3,
                            child: Text(
                              row.label,
                              textAlign: TextAlign.center,
                              style: theme.textTheme.bodySmall?.copyWith(
                                color: muted,
                              ),
                            ),
                          ),
                          Expanded(
                            flex: 2,
                            child: value(row.away, TextAlign.end),
                          ),
                        ],
                      ),
                    ),
                  ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------------------

/// Every event of the match as a list of white cards, in the order they happened. The
/// period markers stay on the Overview's timeline: they are not something a player did.
class _Events extends StatelessWidget {
  const _Events({required this.detail});

  final MatchDetail detail;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final events = detail.events.where((e) => !_isPeriod(e)).toList();
    if (events.isEmpty) return EmptyView(message: l10n.timelineEmpty);
    final minuteWidth = _minuteWidth(context);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final (i, event) in events.indexed)
          Padding(
            padding: EdgeInsetsDirectional.only(
              top: i == 0 ? 0 : SakhninTokens.space2,
            ),
            child: _staggerIn(
              i,
              _EventCard(
                event: event,
                team: _teamOf(detail, event),
                minuteWidth: minuteWidth,
              ),
            ),
          ),
      ],
    );
  }
}

/// One event: the minute, its mark, who (with the assist, or who went off), what and for
/// whom, and a tag at the end.
class _EventCard extends StatelessWidget {
  const _EventCard({
    required this.event,
    required this.team,
    required this.minuteWidth,
  });

  final MatchEvent event;
  final String? team;
  final double minuteWidth;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final colours = SakhninColours.of(context);
    final kind = _kindOf(event.type);
    final label = _labelFor(l10n, event.type);
    final tag = _tagFor(l10n, event.type);
    final who = event.playerName;
    final related = event.relatedPlayerName;
    final sub = kind == _Kind.sub;
    final strong = theme.textTheme.titleSmall?.copyWith(
      fontWeight: FontWeight.w700,
    );
    final quiet = theme.textTheme.bodySmall?.copyWith(
      color: colours.onSurfaceMuted,
    );

    final headline = sub ? (related ?? who ?? label) : (who ?? label);
    // What happened and for whom; the "what" is left out when the headline already says
    // it because nobody's name was recorded.
    final detailLine = [
      if (headline != label) label,
      if (team != null) team!,
    ].join(' · ');

    Widget arrowLine(
      IconData icon,
      Color colour,
      String text,
      TextStyle? style,
    ) => Row(
      children: [
        Icon(icon, size: SakhninTokens.iconXs, color: colour),
        const SizedBox(width: SakhninTokens.space1),
        Expanded(
          child: Text(
            text,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: style,
          ),
        ),
      ],
    );

    final Widget mark = switch (kind) {
      _Kind.yellow || _Kind.red => _CardMark(isRed: kind == _Kind.red),
      _Kind.goal || _Kind.sub => Icon(
        _iconFor(event.type),
        size: SakhninTokens.iconSm,
        color: scheme.primary,
      ),
      _Kind.other => Icon(
        _iconFor(event.type),
        size: SakhninTokens.iconSm,
        color: colours.onSurfaceMuted,
      ),
    };

    // Laid out left to right, though it sits at the reading start of its place.
    final minute = Text(
      event.displayMinute,
      textDirection: TextDirection.ltr,
      maxLines: 1,
      softWrap: false,
      style: _figures(
        colours.onSurfaceMuted,
        size: SakhninTokens.fontSizeLabelLg,
        lineHeight: SakhninTokens.lineHeightLabelLg,
        weight: FontWeight.w600,
      ),
    );
    final markBox = SizedBox(
      width: SakhninTokens.iconMd,
      height: SakhninTokens.lineHeightLabelLg,
      child: Center(child: mark),
    );
    final words = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (sub && related != null)
          arrowLine(Icons.arrow_upward, colours.success, related, strong)
        else
          Text(
            headline,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: strong,
          ),
        if (sub && related != null && who != null)
          arrowLine(Icons.arrow_downward, colours.onSurfaceMuted, who, quiet)
        else if (!sub && related != null)
          Text('${l10n.assistedBy} $related', style: quiet),
        if (detailLine.isNotEmpty) Text(detailLine, style: quiet),
      ],
    );

    return Semantics(
      container: true,
      label: _spokenEvent(l10n, event, team),
      excludeSemantics: true,
      child: Card(
        child: Padding(
          padding: const EdgeInsetsDirectional.fromSTEB(
            SakhninTokens.space4,
            SakhninTokens.space3,
            SakhninTokens.space3,
            SakhninTokens.space3,
          ),
          child: LayoutBuilder(
            builder: (context, constraints) {
              if (!_roomForColumns(context, constraints.maxWidth)) {
                // At a large text size the minute, the mark and the tag take a line of
                // their own, and the words get the card's whole width under them.
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        minute,
                        const SizedBox(width: SakhninTokens.space2),
                        markBox,
                        const Spacer(),
                        if (tag != null) _Tag(text: tag),
                      ],
                    ),
                    const SizedBox(height: SakhninTokens.space2),
                    words,
                  ],
                );
              }
              return Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  SizedBox(
                    width: minuteWidth,
                    child: Align(
                      alignment: AlignmentDirectional.topStart,
                      child: minute,
                    ),
                  ),
                  markBox,
                  const SizedBox(width: SakhninTokens.space3),
                  Expanded(child: words),
                  if (tag != null) ...[
                    const SizedBox(width: SakhninTokens.space2),
                    _Tag(text: tag),
                  ],
                ],
              );
            },
          ),
        ),
      ),
    );
  }
}

/// The kind of event in a word, on the club's quiet tint.
class _Tag extends StatelessWidget {
  const _Tag({required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    return DecoratedBox(
      decoration: BoxDecoration(
        color: scheme.primaryContainer,
        borderRadius: _pill,
      ),
      child: Padding(
        padding: const EdgeInsetsDirectional.symmetric(
          horizontal: SakhninTokens.space2,
          vertical: SakhninTokens.space1,
        ),
        child: Text(
          text,
          maxLines: 1,
          style: theme.textTheme.labelSmall?.copyWith(
            color: scheme.onPrimaryContainer,
            fontWeight: FontWeight.w700,
          ),
        ),
      ),
    );
  }
}

/// A disciplinary card drawn as the object it is.
///
/// Uses the dedicated card tokens rather than the semantic warning colour: darkening
/// yellow far enough for text contrast turns it brown, which reads as neither a card nor a
/// warning. The outline is what keeps it visible against any surface — a yellow pill
/// included — so the fill is free to be the real colour.
class _CardMark extends StatelessWidget {
  const _CardMark({required this.isRed});

  final bool isRed;

  @override
  Widget build(BuildContext context) {
    final colours = SakhninColours.of(context);
    return Container(
      width: SakhninTokens.space3,
      height: SakhninTokens.space4,
      decoration: BoxDecoration(
        color: isRed ? colours.cardRed : colours.cardYellow,
        border: Border.all(color: colours.cardOutline, width: 1),
        borderRadius: BorderRadius.circular(SakhninTokens.tifoRadius),
      ),
    );
  }
}
