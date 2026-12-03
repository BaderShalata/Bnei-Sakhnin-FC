import 'dart:math' as math;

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
import '../../../design_system/section_heading.dart';
import '../../../design_system/segmented_tabs.dart';
import '../../../design_system/state_views.dart';
import '../../engagement/data/poll.dart';
import '../../engagement/data/polls_repository.dart';
import '../../engagement/presentation/poll_card.dart';
import '../../tickets/presentation/buy_tickets_screen.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/auth_controller.dart';
import '../data/match.dart';
import '../data/matches_repository.dart';
import 'match_detail_screen.dart';
import 'next_match.dart';
import 'standings_screen.dart';

final matchesRepositoryProvider = Provider<MatchesRepository>(
  (ref) => MatchesRepository(ref.watch(apiClientProvider)),
);

/// How many cards of each list get an entrance: roughly a screenful. Cards further down
/// arrive as the supporter scrolls to them, and fading those in reads as the list
/// struggling to keep up rather than as content arriving.
const _staggeredRows = 6;

void _openMatch(BuildContext context, MatchView match) {
  Navigator.of(context).push(
    MaterialPageRoute<void>(
      builder: (_) => MatchDetailScreen(matchId: match.id),
    ),
  );
}

/// The two views of the Fixtures section, in the order its segmented control shows them.
enum MatchesView {
  fixtures,
  standings;

  /// On the view's segment, so a test or a screenshot sweep finds it in any language.
  ValueKey<String> get segmentKey => ValueKey<String>('matches.segment.$name');
}

/// A red panel of the club's first app, in this app's material: a lit field cut as a card,
/// with a soft shadow under it by day.
///
/// The fixture cards and the match screen's hero are made of it. The shadow sits outside
/// the field's clip, so it is a sibling of the field rather than its decoration; at night
/// a shadow on stand black reads as nothing, and the red needs no help to stand out.
class LitCard extends StatelessWidget {
  const LitCard({
    super.key,
    required this.child,
    this.padding,
    this.depth = 1,
    this.lifted = false,
  });

  final Widget child;
  final EdgeInsetsGeometry? padding;

  /// How far down the lacquer the card falls ([LitField.depth]). A column of cards reads
  /// as one list with less of the fall each; a hero standing alone takes all of it.
  final double depth;

  /// The countdown card's deeper shadow, for a card that stands alone at the top of a
  /// screen. Cards in a list keep the shallow one, so their shadows do not run into the
  /// card below.
  final bool lifted;

  static const _radius = BorderRadius.all(
    Radius.circular(SakhninTokens.radiusXl),
  );

  @override
  Widget build(BuildContext context) {
    final day = Theme.of(context).brightness == Brightness.light;
    return DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: _radius,
        boxShadow: lifted
            ? fieldCardShadow(context)
            : day
            ? [
                for (final shadow in SakhninTokens.elevation2Light)
                  BoxShadow(
                    color: shadow.color,
                    offset: shadow.offset,
                    blurRadius: shadow.blurRadius,
                  ),
              ]
            : null,
      ),
      child: LitField(
        borderRadius: _radius,
        depth: depth,
        padding: padding,
        child: child,
      ),
    );
  }
}

/// The text size, as a factor of the default, measured at the size the cards set most of
/// their words in: Android scales large text less than small.
double _textScale(BuildContext context) =>
    MediaQuery.textScalerOf(context).scale(SakhninTokens.fontSizeBodySm) /
    SakhninTokens.fontSizeBodySm;

/// Whether a red card [width] wide holds its three columns — a team, the middle, a team —
/// at the supporter's text size. Below that it stacks its two teams instead, so a large
/// text size gets readable names rather than three letters and an ellipsis.
bool _roomForColumns(BuildContext context, double width) =>
    width >=
    (SakhninTokens.space20 * 2 + SakhninTokens.space12 + SakhninTokens.space3) *
        _textScale(context);

/// The Fixtures section: a segmented control over two views, Fixtures and Standings.
///
/// Fixtures is the next match's countdown card, the polls, then the upcoming matches and
/// the results as red cards — the club's first app's fixture list. Standings is the league
/// table, in place: it used to be a row that pushed a screen of its own.
///
/// Both views keep their state while the other is shown, so switching back does not
/// reload or lose the scroll position. The table is not fetched until it is first opened,
/// and a hidden view's clocks and animations are paused.
class MatchesScreen extends ConsumerStatefulWidget {
  const MatchesScreen({super.key});

  @override
  ConsumerState<MatchesScreen> createState() => _MatchesScreenState();
}

class _MatchesScreenState extends ConsumerState<MatchesScreen> {
  MatchesView _view = MatchesView.fixtures;
  bool _tableOpened = false;

  MatchView? _next;
  List<MatchView> _fixtures = [];
  List<Poll> _polls = [];
  List<MatchView> _results = [];
  bool _loading = true;
  ApiException? _error;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  /// Loads the fixtures.
  ///
  /// A first load and a retry put the skeleton back up. A pull to refresh does not: the
  /// cards stay on screen under the indicator, so the countdown a supporter was watching
  /// does not blink out for the length of a request.
  Future<void> _load({bool refreshing = false}) async {
    if (!refreshing) {
      setState(() {
        _loading = true;
        _error = null;
      });
    }
    final locale = Localizations.localeOf(context).languageCode;
    final repo = ref.read(matchesRepositoryProvider);
    try {
      // Three independent reads, issued together rather than in sequence — the screen is
      // not useful until all three arrive, so serialising them only adds latency.
      final results = await Future.wait([
        repo.nextMatch(locale),
        repo.fixtures(locale),
        repo.results(locale),
      ]);
      // Polls are fetched separately and deliberately not awaited with the rest: a poll
      // failing to load must not empty the fixtures list. The screen is about the football
      // first, and the poll is the part that can be missing.
      final polls = await ref
          .read(pollsRepositoryProvider)
          .list(locale)
          .catchError((_) => <Poll>[]);
      if (!mounted) return;
      setState(() {
        _next = results[0] as MatchView?;
        _fixtures = results[1] as List<MatchView>;
        _results = results[2] as List<MatchView>;
        _polls = polls;
        _loading = false;
        _error = null;
      });
    } on ApiException catch (e) {
      _fail(e);
    } catch (error, stack) {
      // Anything else is an answer this build was not written for. It used to escape this
      // method entirely — only API errors were caught — and the tab sat on its skeleton
      // for good, which is how an empty next-match body hid the countdown everywhere. The
      // ordinary error state, with its retry, is at least an honest dead end.
      debugPrint('The Matches tab failed to load: $error\n$stack');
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

  void _buyTickets(MatchView match) {
    final l10n = AppLocalizations.of(context)!;
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => BuyTicketsScreen(
          matchId: match.id,
          // matchVersus, not a literal ' v ': the board already says «ضد», and a Latin
          // letter inside an Arabic title was how this screen's heading read until
          // somebody noticed.
          matchLabel:
              '${match.homeTeam.shortName} ${l10n.matchVersus} ${match.awayTeam.shortName}',
        ),
      ),
    );
  }

  void _choose(MatchesView view) => setState(() {
    _view = view;
    if (view == MatchesView.standings) _tableOpened = true;
  });

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // Above the views rather than inside either, so it is there in every state —
        // between seasons the table is still worth opening when there is no fixture.
        Padding(
          padding: const EdgeInsetsDirectional.fromSTEB(
            SakhninTokens.space4,
            SakhninTokens.space3,
            SakhninTokens.space4,
            SakhninTokens.space2,
          ),
          child: ClubSegmentedControl<MatchesView>(
            segments: [
              ClubSegment(
                value: MatchesView.fixtures,
                label: l10n.matchesSegmentFixtures,
                key: MatchesView.fixtures.segmentKey,
              ),
              ClubSegment(
                value: MatchesView.standings,
                label: l10n.matchesSegmentStandings,
                key: MatchesView.standings.segmentKey,
              ),
            ],
            selected: _view,
            onChanged: _choose,
          ),
        ),
        Expanded(
          child: IndexedStack(
            index: _view.index,
            sizing: StackFit.expand,
            children: [
              // A hidden view keeps its state but not its clocks: the countdown and the
              // entrances stop while the table is up.
              TickerMode(
                enabled: _view == MatchesView.fixtures,
                child: _fixturesView(context),
              ),
              _tableOpened
                  ? TickerMode(
                      enabled: _view == MatchesView.standings,
                      child: const StandingsView(),
                    )
                  : const SizedBox.shrink(),
            ],
          ),
        ),
      ],
    );
  }

  Widget _fixturesView(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;

    // Skeletons in the shape of what is coming, rather than a spinner in the middle of an
    // empty screen: the page stops jumping when the data lands, and a supporter on a slow
    // connection can already see that a next match and a list are on their way.
    if (_loading) return const _FixturesSkeleton();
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
    if (_next == null && _fixtures.isEmpty && _results.isEmpty) {
      return Padding(
        padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
        child: EmptyView(message: l10n.matchesEmpty),
      );
    }

    final next = _next;
    final locale = Localizations.localeOf(context).languageCode;

    return RefreshIndicator(
      onRefresh: () => _load(refreshing: true),
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        // The end of the list clears whatever floats over the bottom of the page through
        // the padding the shell reports.
        padding: EdgeInsetsDirectional.only(
          bottom: MediaQuery.paddingOf(context).bottom + SakhninTokens.space6,
        ),
        children: [
          // The countdown card brings its own inset on the page, the same as the cards
          // below it, so it is placed bare.
          if (next != null)
            NextMatchScoreboard(
              match: next,
              onBuyTickets: () => _buyTickets(next),
              onOpenMatch: () => _openMatch(context, next),
            ),
          // Straight under the countdown: after a final whistle the thing a supporter came
          // to do is vote, and a poll below two lists is a poll nobody finds.
          for (final poll in _polls)
            Padding(
              padding: const EdgeInsetsDirectional.fromSTEB(
                SakhninTokens.space4,
                SakhninTokens.space4,
                SakhninTokens.space4,
                0,
              ),
              child: PollCard(poll: poll, locale: locale),
            ),
          if (_fixtures.isNotEmpty) ...[
            _Heading(l10n.sectionFixtures),
            _FixtureCards(matches: _fixtures),
          ],
          if (_results.isNotEmpty) ...[
            _Heading(l10n.sectionResults),
            _FixtureCards(matches: _results),
          ],
        ],
      ),
    );
  }
}

class _Heading extends StatelessWidget {
  const _Heading(this.text);

  final String text;

  @override
  Widget build(BuildContext context) => Padding(
    // More room above a heading than below it: the heading belongs to the cards it opens.
    padding: const EdgeInsetsDirectional.fromSTEB(
      SakhninTokens.space4,
      SakhninTokens.space6,
      SakhninTokens.space4,
      SakhninTokens.space3,
    ),
    child: SectionHeading(text),
  );
}

class _FixtureCards extends StatelessWidget {
  const _FixtureCards({required this.matches});

  final List<MatchView> matches;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      for (final (i, match) in matches.indexed)
        Padding(
          padding: EdgeInsetsDirectional.fromSTEB(
            SakhninTokens.space4,
            i == 0 ? 0 : SakhninTokens.space3,
            SakhninTokens.space4,
            0,
          ),
          child: i < _staggeredRows
              ? Entrance(index: i, child: _FixtureCard(match: match))
              : _FixtureCard(match: match),
        ),
    ],
  );
}

/// The crest's size on a fixture card.
const double _cardCrest = SakhninTokens.iconXl;

/// One fixture or result as the club's first app drew it: a red card with the home side at
/// the reading start and the away side at the end — each a crest over its name on a white
/// pill — and between them the score, or "VS" with the date and time.
///
/// The score is two figures, never one "1 : 2" string: the row mirrors in Arabic and
/// Hebrew, so each figure stays beside its own team. At a text size that leaves the three
/// columns no room, the teams stack instead, home over away, each with its own figure.
class _FixtureCard extends StatelessWidget {
  const _FixtureCard({required this.match});

  final MatchView match;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final at = match.kickoffAt;
    final day = Kickoff.day(context, at);

    final status = switch (match.status) {
      MatchStatus.scheduled => '$day, ${Kickoff.time(context, at)}',
      MatchStatus.finished => '${l10n.matchFullTime}, $day',
      MatchStatus.live =>
        '${l10n.matchLive}, ${l10n.matchLiveMinute(match.minute ?? 0)}',
      MatchStatus.halfTime => l10n.matchHalfTime,
      MatchStatus.postponed => '${l10n.matchPostponed}, $day',
      MatchStatus.cancelled => '${l10n.matchCancelled}, $day',
    };

    void open() => _openMatch(context, match);

    // One stop per card, with the tap a screen reader needs to open it. The card's own
    // words are replaced by the spoken summary, and that exclusion also drops the ink's
    // tap action, so the summary node carries the tap itself.
    return Semantics(
      container: true,
      button: true,
      label: '${spokenTeams(l10n, match)}, $status',
      onTap: open,
      excludeSemantics: true,
      child: Pressable(
        child: LitCard(
          // Less of the lacquer's fall than a hero: a column of these reads as one list
          // of the club's red rather than a stack of deep-ended panels.
          depth: 0.6,
          child: Material(
            type: MaterialType.transparency,
            child: InkWell(
              onTap: open,
              child: Padding(
                padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
                child: LayoutBuilder(
                  builder: (context, constraints) {
                    if (!_roomForColumns(context, constraints.maxWidth)) {
                      return _StackedFixture(match: match);
                    }
                    // The middle takes what its figures need, from a minimum up to a
                    // third of the card, so long names keep their room either side.
                    final most = constraints.maxWidth / 3;
                    return Row(
                      children: [
                        Expanded(child: _FixtureTeam(team: match.homeTeam)),
                        Padding(
                          padding: const EdgeInsetsDirectional.symmetric(
                            horizontal: SakhninTokens.space2,
                          ),
                          child: ConstrainedBox(
                            constraints: BoxConstraints(
                              minWidth: math.min(SakhninTokens.space16, most),
                              maxWidth: most,
                            ),
                            child: _FixtureCentre(match: match),
                          ),
                        ),
                        Expanded(child: _FixtureTeam(team: match.awayTeam)),
                      ],
                    );
                  },
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// A fixture card at a large text size: home over away, each crest beside its name and,
/// once there is one, its score; when or how the match stands underneath.
class _StackedFixture extends StatelessWidget {
  const _StackedFixture({required this.match});

  final MatchView match;

  @override
  Widget build(BuildContext context) {
    Widget team(MatchTeam team, int? score) => Row(
      children: [
        TeamCrest(team: team, size: SakhninTokens.iconLg),
        const SizedBox(width: SakhninTokens.space2),
        Expanded(child: _NamePill(name: team.shortName, lines: 2)),
        if (score != null) ...[
          const SizedBox(width: SakhninTokens.space3),
          ScoreboardFigure('$score', compact: true),
        ],
      ],
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        team(match.homeTeam, match.hasScore ? match.homeScore : null),
        const SizedBox(height: SakhninTokens.space2),
        team(match.awayTeam, match.hasScore ? match.awayScore : null),
        const SizedBox(height: SakhninTokens.space3),
        _FixtureStatus(match: match),
      ],
    );
  }
}

/// A side of a fixture card: the crest on its plate, the name on a white pill under it.
class _FixtureTeam extends StatelessWidget {
  const _FixtureTeam({required this.team});

  final MatchTeam team;

  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Center(
        child: TeamCrest(team: team, size: _cardCrest),
      ),
      const SizedBox(height: SakhninTokens.space2),
      _NamePill(name: team.shortName),
    ],
  );
}

/// A team's name on a white pill, the way the club's first app labelled its crests on red.
///
/// Fixed ink on fixed white in both themes: the pill is held up on the field, so the
/// field's own white text would vanish on it.
class _NamePill extends StatelessWidget {
  const _NamePill({required this.name, this.lines = 1});

  final String name;

  /// One line under a crest; two where the pill has a card's width to itself.
  final int lines;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: const BoxDecoration(
      color: SakhninTokens.white,
      borderRadius: BorderRadius.all(Radius.circular(SakhninTokens.radiusFull)),
    ),
    child: Padding(
      padding: const EdgeInsetsDirectional.symmetric(
        horizontal: SakhninTokens.space2,
        vertical: SakhninTokens.space1,
      ),
      child: Text(
        name,
        textAlign: TextAlign.center,
        maxLines: lines,
        overflow: TextOverflow.ellipsis,
        style: Theme.of(context).textTheme.labelMedium?.copyWith(
          color: SakhninTokens.ink900,
          fontWeight: FontWeight.w600,
        ),
      ),
    ),
  );
}

/// The middle of a fixture card: the score in scoreboard figures, or "VS"; under it when,
/// or how the match stands.
class _FixtureCentre extends StatelessWidget {
  const _FixtureCentre({required this.match});

  final MatchView match;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final muted = SakhninColours.of(context).onSurfaceMuted;

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        if (match.hasScore)
          // Scaled down rather than wrapped when large text meets a narrow card.
          FittedBox(
            fit: BoxFit.scaleDown,
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                ScoreboardFigure('${match.homeScore}', compact: true),
                Padding(
                  padding: const EdgeInsetsDirectional.symmetric(
                    horizontal: SakhninTokens.space2,
                  ),
                  child: ScoreboardFigure(':', compact: true, colour: muted),
                ),
                ScoreboardFigure('${match.awayScore}', compact: true),
              ],
            ),
          )
        else
          // Upper case only changes Latin letters: Arabic and Hebrew have no case.
          Text(
            l10n.matchVersus.toUpperCase(),
            textAlign: TextAlign.center,
            maxLines: 1,
            style: theme.textTheme.titleMedium?.copyWith(
              fontWeight: FontWeight.w800,
            ),
          ),
        const SizedBox(height: SakhninTokens.space1),
        _FixtureStatus(match: match),
      ],
    );
  }
}

/// When the match is, in the field's muted light — or how it stands, while it is on or
/// when it is anything but ordinary.
class _FixtureStatus extends StatelessWidget {
  const _FixtureStatus({required this.match});

  final MatchView match;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final at = match.kickoffAt;
    final note = theme.textTheme.bodySmall?.copyWith(
      color: SakhninColours.of(context).onSurfaceMuted,
    );
    final word = theme.textTheme.labelMedium?.copyWith(
      fontWeight: FontWeight.w700,
    );

    Widget line(String text, {TextStyle? style}) => Text(
      text,
      textAlign: TextAlign.center,
      maxLines: 2,
      overflow: TextOverflow.ellipsis,
      style: style ?? note,
    );

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: switch (match.status) {
        MatchStatus.scheduled => [
          line(Kickoff.day(context, at)),
          line(Kickoff.time(context, at)),
        ],
        MatchStatus.finished => [line(Kickoff.day(context, at))],
        MatchStatus.live || MatchStatus.halfTime => [
          FittedBox(
            fit: BoxFit.scaleDown,
            child: MatchLiveLine(match: match, compact: true),
          ),
        ],
        MatchStatus.postponed => [
          line(Kickoff.day(context, at)),
          line(l10n.matchPostponed, style: word),
        ],
        MatchStatus.cancelled => [
          line(Kickoff.day(context, at)),
          line(l10n.matchCancelled, style: word),
        ],
      },
    );
  }
}

/// The fixtures' own silhouette while they load: the countdown card's, then fixture cards
/// with blank crests and pills — so arrival changes the words on screen rather than the
/// layout.
class _FixturesSkeleton extends StatelessWidget {
  const _FixturesSkeleton();

  /// The room the first heading takes above the cards: its space above, its line and its
  /// space below.
  static const _heading =
      SakhninTokens.space6 +
      SakhninTokens.lineHeightHeadingMd +
      SakhninTokens.space3;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    return SingleChildScrollView(
      // Scrollable so a short phone clips the last placeholder instead of reporting an
      // overflow, and inert because there is nothing yet to scroll to.
      physics: const NeverScrollableScrollPhysics(),
      child: Semantics(
        container: true,
        liveRegion: true,
        label: l10n.stateLoading,
        child: ExcludeSemantics(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // The countdown card's own silhouette, buttons included; like the card, it
              // brings its inset on the page.
              const NextMatchCardSkeleton(withActions: true),
              const SizedBox(height: _heading),
              for (var i = 0; i < 3; i++)
                Padding(
                  padding: const EdgeInsetsDirectional.fromSTEB(
                    SakhninTokens.space4,
                    0,
                    SakhninTokens.space4,
                    SakhninTokens.space3,
                  ),
                  child: Entrance(
                    index: i,
                    child: _FixtureCardSkeleton(moving: i == 0),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

/// A fixture card with its words not yet arrived: the field's own light, faint, where the
/// crests, the pills and the date will be.
///
/// The first carries a tifo turning where its date will be — the one thing moving on the
/// page, so a slow connection reads as on its way rather than stuck. It holds still under
/// Reduce Motion.
class _FixtureCardSkeleton extends StatelessWidget {
  const _FixtureCardSkeleton({this.moving = false});

  final bool moving;

  @override
  Widget build(BuildContext context) => LitCard(
    depth: 0.6,
    padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
    child: Builder(
      builder: (context) {
        final blank = SakhninColours.of(
          context,
        ).onField.withValues(alpha: 0.18);
        // The height of a name pill at the default text size: a label line and its
        // padding.
        const pill = SakhninTokens.lineHeightLabelMd + 2 * SakhninTokens.space1;

        Widget side() => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Center(
              child: Container(
                width: _cardCrest,
                height: _cardCrest,
                decoration: BoxDecoration(color: blank, shape: BoxShape.circle),
              ),
            ),
            const SizedBox(height: SakhninTokens.space2),
            Container(
              height: pill,
              decoration: BoxDecoration(
                color: blank,
                borderRadius: const BorderRadius.all(
                  Radius.circular(SakhninTokens.radiusFull),
                ),
              ),
            ),
          ],
        );

        Widget bar(double width) => Container(
          width: width,
          height: SakhninTokens.space2,
          decoration: BoxDecoration(
            color: blank,
            borderRadius: const BorderRadius.all(
              Radius.circular(SakhninTokens.radiusFull),
            ),
          ),
        );

        return Row(
          children: [
            Expanded(child: side()),
            Padding(
              padding: const EdgeInsetsDirectional.symmetric(
                horizontal: SakhninTokens.space2,
              ),
              child: SizedBox(
                width: SakhninTokens.space16,
                child: moving
                    ? const Center(child: TifoLoader(excludeSemantics: true))
                    : Column(
                        children: [
                          bar(SakhninTokens.space8),
                          const SizedBox(height: SakhninTokens.space3),
                          bar(SakhninTokens.space12),
                        ],
                      ),
              ),
            ),
            Expanded(child: side()),
          ],
        );
      },
    ),
  );
}
