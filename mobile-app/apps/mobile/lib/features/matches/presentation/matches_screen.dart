import 'dart:async';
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
import '../../../core/cache/response_store.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/floodlight.dart';
import '../../../design_system/motion.dart';
import '../../../design_system/segmented_tabs.dart';
import '../../../design_system/state_views.dart';
import '../../../design_system/whole_words.dart';
import '../../engagement/data/poll.dart';
import '../../engagement/data/polls_repository.dart';
import '../../engagement/presentation/poll_card.dart';
import '../../tickets/presentation/buy_tickets_screen.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/auth_controller.dart';
import '../data/match.dart';
import '../data/matches_repository.dart';
import 'competition_badge.dart';
import 'match_detail_screen.dart';
import 'next_match.dart';
import 'standings_screen.dart';

/// The football data, read through the phone's store of answers: a screen opened again
/// shows what it showed last time without asking, until that may have changed.
final matchesRepositoryProvider = Provider<MatchesRepository>(
  (ref) => MatchesRepository(
    ref.watch(apiClientProvider),
    store: ref.watch(responseStoreProvider),
  ),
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

/// The three views of the Fixtures section, in the order its segmented control shows them.
enum MatchesView {
  fixtures,
  results,
  standings;

  /// On the view's segment, so a test or a screenshot sweep finds it in any language.
  ValueKey<String> get segmentKey => ValueKey<String>('matches.segment.$name');
}

/// How a finished match went for the club. Null for anything else: a match not yet over,
/// one without a score, or one the club did not play in.
enum ClubOutcome {
  win,
  draw,
  loss;

  static ClubOutcome? of(MatchView match) {
    if (match.status != MatchStatus.finished || !match.hasScore) return null;
    final home = match.homeTeam.isClub;
    if (home == match.awayTeam.isClub) return null;
    final ours = home ? match.homeScore! : match.awayScore!;
    final theirs = home ? match.awayScore! : match.homeScore!;
    return ours > theirs
        ? ClubOutcome.win
        : ours == theirs
        ? ClubOutcome.draw
        : ClubOutcome.loss;
  }

  String word(AppLocalizations l10n) => switch (this) {
    ClubOutcome.win => l10n.resultWin,
    ClubOutcome.draw => l10n.resultDraw,
    ClubOutcome.loss => l10n.resultLoss,
  };

  /// The form guide's colour for it, in the theme's own rendition.
  Color colour(SakhninColours colours) => switch (this) {
    ClubOutcome.win => colours.formWin,
    ClubOutcome.draw => colours.formDraw,
    ClubOutcome.loss => colours.formLoss,
  };
}

/// A red panel of the club's first app, in this app's material: a lit field cut as a card,
/// with a soft shadow under it by day.
///
/// The match screen's hero is made of it. The shadow sits outside the field's clip, so it
/// is a sibling of the field rather than its decoration; at night a shadow on stand black
/// reads as nothing, and the red needs no help to stand out.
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

/// Whether a match card [width] wide holds its three columns — a team, the middle, a team —
/// at the supporter's text size. Below that it stacks its two teams instead, so a large
/// text size gets readable names rather than three letters and an ellipsis.
bool _roomForColumns(BuildContext context, double width) =>
    width >=
    (SakhninTokens.space20 * 2 + SakhninTokens.space12 + SakhninTokens.space3) *
        _textScale(context);

/// The Fixtures section: a segmented control over three views — Fixtures, Results and
/// Standings.
///
/// Fixtures is the next match's countdown card, the polls, then the matches still to come
/// under the month they fall in. Results is the season so far, the latest first, each of
/// the club's results marked won, drawn or lost. Standings is the league table, in place.
/// The match cards are the club website's (sakhninfc.com): white, the competition and the
/// round across the top, the two clubs by their full names, and a link to the match.
///
/// The fixtures and the results are one read, kept on the phone ([Matchday]): opening the
/// section again asks the API nothing until the next match is close, a final whistle may
/// have gone, or the supporter pulls to refresh. The countdown runs on the phone from the
/// kick-off time it already has. When what is on screen goes out of date while the section
/// is open, it is replaced quietly.
///
/// Every view keeps its state while another is shown, so switching back does not reload
/// or lose the scroll position. The table is not fetched until it is first opened, and a
/// hidden view's clocks and animations are paused.
class MatchesScreen extends ConsumerStatefulWidget {
  const MatchesScreen({super.key});

  @override
  ConsumerState<MatchesScreen> createState() => _MatchesScreenState();
}

class _MatchesScreenState extends ConsumerState<MatchesScreen> {
  MatchesView _view = MatchesView.fixtures;
  bool _tableOpened = false;

  Matchday? _day;
  List<Poll> _polls = [];
  bool _loading = true;
  ApiException? _error;

  /// Fires when what is on screen stops being trustworthy ([Matchday.validUntil]).
  Timer? _expiry;

  /// The soonest the section asks again by itself — for a match under way, whose answer
  /// is never kept, and after a quiet refresh that failed.
  static const _soonest = Duration(minutes: 1);

  /// The longest a timer is set for. Past it the store answers from the phone if nothing
  /// has changed, so waking early costs nothing.
  static const _latest = Duration(hours: 6);

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  @override
  void dispose() {
    _expiry?.cancel();
    super.dispose();
  }

  /// Loads the fixtures and the results.
  ///
  /// A first load and a retry put the skeleton back up. A pull to refresh ([force]) asks
  /// the API whatever the phone holds, and keeps the cards on screen under the indicator,
  /// so the countdown a supporter was watching does not blink out for the length of a
  /// request. A [quiet] refresh is the section's own: if it fails, what is on screen stays
  /// and it tries again shortly.
  Future<void> _load({
    bool refreshing = false,
    bool force = false,
    bool quiet = false,
  }) async {
    if (!refreshing) {
      setState(() {
        _loading = true;
        _error = null;
      });
    }
    final locale = Localizations.localeOf(context).languageCode;
    final repo = ref.read(matchesRepositoryProvider);
    // Polls are asked for alongside and allowed to fail on their own: a poll failing to
    // load must not empty the fixtures. The screen is about the football first, and the
    // poll is the part that can be missing.
    final polls = ref
        .read(pollsRepositoryProvider)
        .list(locale)
        .catchError((_) => <Poll>[]);
    try {
      final day = await repo.matchday(locale, force: force);
      final loadedPolls = await polls;
      if (!mounted) return;
      setState(() {
        _day = day;
        _polls = loadedPolls;
        _loading = false;
        _error = null;
      });
      _expireAt(day.validUntil);
    } on ApiException catch (e) {
      if (quiet && _day != null) {
        _expireAt(DateTime.now());
        return;
      }
      _fail(e);
    } catch (error, stack) {
      // Anything else is an answer this build was not written for. It used to escape this
      // method entirely — only API errors were caught — and the tab sat on its skeleton
      // for good, which is how an empty next-match body hid the countdown everywhere. The
      // ordinary error state, with its retry, is at least an honest dead end.
      debugPrint('The Matches tab failed to load: $error\n$stack');
      if (quiet && _day != null) {
        _expireAt(DateTime.now());
        return;
      }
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

  /// Sets the quiet refresh for [validUntil], no sooner than a minute from now.
  void _expireAt(DateTime validUntil) {
    _expiry?.cancel();
    final wait = validUntil.difference(DateTime.now());
    _expiry = Timer(
      wait < _soonest
          ? _soonest
          : wait > _latest
          ? _latest
          : wait,
      _refreshQuietly,
    );
  }

  void _refreshQuietly() {
    if (!mounted) return;
    // Not while the phone is in a pocket: it asks again once it is back in front of
    // somebody. Null is a test or a platform that never reported a state.
    final state = WidgetsBinding.instance.lifecycleState;
    if (state != null && state != AppLifecycleState.resumed) {
      _expiry = Timer(_soonest, _refreshQuietly);
      return;
    }
    _load(refreshing: true, quiet: true);
  }

  Future<void> _pullToRefresh() => _load(refreshing: true, force: true);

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
              '${match.homeTeam.name} ${l10n.matchVersus} ${match.awayTeam.name}',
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
        // Above the views rather than inside any, so it is there in every state —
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
                value: MatchesView.results,
                label: l10n.matchesSegmentResults,
                key: MatchesView.results.segmentKey,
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
              // entrances stop while another view is up.
              TickerMode(
                enabled: _view == MatchesView.fixtures,
                child: _loaded(context, _fixturesView, withHero: true),
              ),
              TickerMode(
                enabled: _view == MatchesView.results,
                child: _loaded(context, _resultsView, withHero: false),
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

  /// The loading and error states the fixtures and the results share, around [content].
  Widget _loaded(
    BuildContext context,
    Widget Function(BuildContext context, Matchday day) content, {
    required bool withHero,
  }) {
    final error = _error;
    final day = _day;
    if (error != null && !_loading) {
      return Padding(
        padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
        child: error.code == ApiErrorCode.offline
            ? OfflineView(onRetry: _load)
            : ErrorView(
                onRetry: _load,
                message: error.localizedMessage(context),
              ),
      );
    }
    // Skeletons in the shape of what is coming, rather than a spinner in the middle of an
    // empty screen: the page stops jumping when the data lands, and a supporter on a slow
    // connection can already see that a next match and a list are on their way.
    if (_loading || day == null) return _FixturesSkeleton(withHero: withHero);
    return content(context, day);
  }

  /// A list the supporter can pull to refresh, its end clearing whatever floats over the
  /// bottom of the page through the padding the shell reports.
  Widget _refreshable(BuildContext context, List<Widget> children) =>
      RefreshIndicator(
        onRefresh: _pullToRefresh,
        child: ListView(
          // Pullable even when the list is shorter than the screen.
          physics: const AlwaysScrollableScrollPhysics(),
          padding: EdgeInsetsDirectional.only(
            bottom: MediaQuery.paddingOf(context).bottom + SakhninTokens.space6,
          ),
          children: children,
        ),
      );

  Widget _fixturesView(BuildContext context, Matchday day) {
    final l10n = AppLocalizations.of(context)!;
    final locale = Localizations.localeOf(context).languageCode;
    final next = day.next;
    // The next match is the countdown card; the list is what comes after it.
    final upcoming = [
      for (final match in day.fixtures)
        if (match.id != next?.id) match,
    ]..sort((a, b) => a.kickoffAt.compareTo(b.kickoffAt));

    return _refreshable(context, [
      // The countdown card brings its own inset on the page, the same as the cards below
      // it, so it is placed bare.
      if (next != null)
        NextMatchScoreboard(
          match: next,
          onBuyTickets: () => _buyTickets(next),
          onOpenMatch: () => _openMatch(context, next),
        ),
      // Straight under the countdown: after a final whistle the thing a supporter came to
      // do is vote, and a poll below a list is a poll nobody finds.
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
      if (next == null && upcoming.isEmpty)
        Padding(
          padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
          child: EmptyView(message: l10n.matchesEmpty),
        )
      else
        ..._byMonth(
          context,
          upcoming,
          opensView: next == null && _polls.isEmpty,
        ),
    ]);
  }

  Widget _resultsView(BuildContext context, Matchday day) {
    final l10n = AppLocalizations.of(context)!;
    final results = [...day.results]
      ..sort((a, b) => b.kickoffAt.compareTo(a.kickoffAt));

    return _refreshable(context, [
      if (results.isEmpty)
        Padding(
          padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
          child: EmptyView(message: l10n.resultsEmpty),
        )
      else
        ..._byMonth(context, results, opensView: true),
    ]);
  }
}

/// [matches] as cards under the month each falls in, in the order given, each month headed
/// by its name and how many matches it holds — the club website's fixture list.
///
/// [opensView] is a list at the very top of its view, whose first heading needs less room
/// above it.
List<Widget> _byMonth(
  BuildContext context,
  List<MatchView> matches, {
  required bool opensView,
}) {
  final months = <(DateTime, List<MatchView>)>[];
  for (final match in matches) {
    final at = match.kickoffAt;
    final last = months.isEmpty ? null : months.last.$1;
    if (last == null || last.year != at.year || last.month != at.month) {
      months.add((DateTime(at.year, at.month), [match]));
    } else {
      months.last.$2.add(match);
    }
  }

  var index = 0;
  return [
    for (final (m, (month, inMonth)) in months.indexed) ...[
      _MonthHeading(
        month: Kickoff.month(context, month),
        count: inMonth.length,
        opensView: opensView && m == 0,
      ),
      for (final (i, match) in inMonth.indexed)
        Padding(
          padding: EdgeInsetsDirectional.fromSTEB(
            SakhninTokens.space4,
            i == 0 ? 0 : SakhninTokens.space3,
            SakhninTokens.space4,
            0,
          ),
          child: index++ < _staggeredRows
              ? Entrance(
                  index: index - 1,
                  child: _MatchCard(match: match),
                )
              : _MatchCard(match: match),
        ),
    ],
  ];
}

/// A month over its matches, with the count beside it on a quiet disc.
class _MonthHeading extends StatelessWidget {
  const _MonthHeading({
    required this.month,
    required this.count,
    this.opensView = false,
  });

  final String month;
  final int count;

  /// Directly under the segmented control, which already leaves room above it.
  final bool opensView;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    final disc = MediaQuery.textScalerOf(
      context,
    ).scale(SakhninTokens.space5 + SakhninTokens.tifoGutter);
    return Padding(
      // More room above a heading than below it: the heading belongs to the cards it
      // opens.
      padding: EdgeInsetsDirectional.fromSTEB(
        SakhninTokens.space4,
        opensView ? SakhninTokens.space3 : SakhninTokens.space6,
        SakhninTokens.space4,
        SakhninTokens.space3,
      ),
      child: Semantics(
        header: true,
        child: Row(
          children: [
            Flexible(
              child: Text(
                month,
                style: theme.textTheme.titleLarge?.copyWith(
                  fontWeight: FontWeight.w800,
                ),
              ),
            ),
            const SizedBox(width: SakhninTokens.space2),
            Container(
              constraints: BoxConstraints(minWidth: disc, minHeight: disc),
              padding: const EdgeInsetsDirectional.symmetric(
                horizontal: SakhninTokens.space1 + SakhninTokens.tifoGutter,
              ),
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: colours.border,
                borderRadius: const BorderRadius.all(
                  Radius.circular(SakhninTokens.radiusFull),
                ),
              ),
              child: Text(
                '$count',
                textDirection: TextDirection.ltr,
                style: theme.textTheme.labelSmall?.copyWith(
                  color: colours.onSurfaceMuted,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// The crest's size on a match card.
const double _cardCrest = SakhninTokens.iconXl;

const _cardRadius = BorderRadius.all(Radius.circular(SakhninTokens.radiusLg));

/// One fixture or result as the club website draws it: a white card with the competition
/// and the round across the top; the home side at the reading start and the away side at
/// the end, each a crest over its full name; between them the kick-off time, or the score;
/// the day and the ground under them; and a link to the match along the bottom.
///
/// The score is two figures, never one "1 : 2" string: the row mirrors in Arabic and
/// Hebrew, so each figure stays beside its own team. At a text size that leaves the three
/// columns no room, the teams stack instead, home over away, each with its own figure.
class _MatchCard extends StatelessWidget {
  const _MatchCard({required this.match});

  final MatchView match;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final colours = SakhninColours.of(context);
    final at = match.kickoffAt;
    final day = Kickoff.day(context, at);
    final outcome = ClubOutcome.of(match);
    final competition = match.competition?.trim();
    final round = roundLabel(l10n, match.round);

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
    final rule = Divider(height: 1, thickness: 1, color: colours.border);

    // One stop per card, with the tap a screen reader needs to open it. The card's own
    // words are replaced by the spoken summary, and that exclusion also drops the ink's
    // tap action, so the summary node carries the tap itself.
    return Semantics(
      container: true,
      button: true,
      label: [
        spokenTeams(l10n, match),
        status,
        if (outcome != null) outcome.word(l10n),
        if (competition != null && competition.isNotEmpty) competition,
        ?round,
        if (match.venueName case final venue? when venue.trim().isNotEmpty)
          venue.trim(),
      ].join(', '),
      onTap: open,
      excludeSemantics: true,
      child: Pressable(
        child: Card(
          clipBehavior: Clip.antiAlias,
          shape: RoundedRectangleBorder(
            borderRadius: _cardRadius,
            side: BorderSide(color: colours.border),
          ),
          child: InkWell(
            onTap: open,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                _CardHeader(
                  competition: competition,
                  competitionSlug: match.competitionSlug,
                  round: round,
                  // A match still to come has no status there: the time is the
                  // card's middle.
                  trailing: match.status == MatchStatus.scheduled
                      ? null
                      : _HeaderStatus(match: match, outcome: outcome),
                ),
                rule,
                Padding(
                  padding: const EdgeInsetsDirectional.fromSTEB(
                    SakhninTokens.space4,
                    SakhninTokens.space4,
                    SakhninTokens.space4,
                    SakhninTokens.space3,
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      LayoutBuilder(
                        builder: (context, constraints) {
                          if (!_roomForColumns(context, constraints.maxWidth)) {
                            return _StackedMatch(match: match);
                          }
                          // The middle takes what its figures need, from a minimum up
                          // to a third of the card, so long names keep their room
                          // either side.
                          final most = constraints.maxWidth / 3;
                          return Row(
                            children: [
                              Expanded(child: _TeamBlock(team: match.homeTeam)),
                              Padding(
                                padding: const EdgeInsetsDirectional.symmetric(
                                  horizontal: SakhninTokens.space2,
                                ),
                                child: ConstrainedBox(
                                  constraints: BoxConstraints(
                                    minWidth: math.min(
                                      SakhninTokens.space16,
                                      most,
                                    ),
                                    maxWidth: most,
                                  ),
                                  child: _Centre(match: match),
                                ),
                              ),
                              Expanded(child: _TeamBlock(team: match.awayTeam)),
                            ],
                          );
                        },
                      ),
                      const SizedBox(height: SakhninTokens.space3),
                      _MetaRow(match: match),
                    ],
                  ),
                ),
                rule,
                const _CardFooter(),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// The card's top line: the competition's mark in its box, the competition's name over
/// the round, and how the match stands at the far end.
///
/// The mark is the box the website draws there, with the league's or the cup's own badge
/// in it, or a trophy for a competition the website has none for ([CompetitionMark]).
///
/// The mark grows with the text, as the words beside it do, and the name takes a second
/// line rather than an ellipsis, as the website wraps it. When how the match stands does
/// not fit beside the name, it goes under the round. When the mark would leave the name
/// less than its longest word, or about eight letters, the mark takes a line of its own,
/// how the match stands at its end, and the name and the round run the card's width
/// under them ([roomBesideMark]). At a text size where even the card's width is narrower
/// than a word of the name, the name is set only as much smaller as keeps the word whole
/// ([wholeWordScaler]).
class _CardHeader extends StatelessWidget {
  const _CardHeader({
    this.competition,
    this.competitionSlug,
    this.round,
    this.trailing,
  });

  final String? competition;
  final String? competitionSlug;
  final String? round;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    final name = competition;
    final status = trailing;
    final nameStyle = theme.textTheme.labelLarge?.copyWith(
      fontWeight: FontWeight.w700,
    );

    Widget words({TextScaler? nameScaler}) => Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (name != null && name.isNotEmpty)
          Text(
            name,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: nameStyle,
            textScaler: nameScaler,
          ),
        if (round != null)
          Text(
            round!,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: theme.textTheme.bodySmall?.copyWith(
              color: colours.onSurfaceMuted,
            ),
          ),
      ],
    );

    // How the match stands at the far end of [first]'s line when the two fit there, and
    // under it, at the start, when they do not. At a text size no line on the phone holds,
    // it is drawn smaller rather than cut, as the match page draws its own.
    Widget withStatus(Widget first, {required double under}) => status == null
        ? first
        : OverflowBar(
            alignment: MainAxisAlignment.spaceBetween,
            overflowAlignment: OverflowBarAlignment.start,
            spacing: SakhninTokens.space2,
            overflowSpacing: under,
            children: [
              first,
              FittedBox(
                fit: BoxFit.scaleDown,
                alignment: AlignmentDirectional.centerStart,
                child: status,
              ),
            ],
          );

    return Padding(
      padding: const EdgeInsetsDirectional.fromSTEB(
        SakhninTokens.space3,
        SakhninTokens.space3,
        SakhninTokens.space4,
        SakhninTokens.space3,
      ),
      child: LayoutBuilder(
        builder: (context, constraints) {
          final mark = CompetitionMark(slug: competitionSlug);
          // The name's longest word, so it never breaks through one, and never less than
          // about eight letters, so it is never squeezed to a sliver beside the mark.
          final needs = math.max(
            widestWord(context, name, nameStyle),
            (SakhninTokens.space20 + SakhninTokens.space8) *
                _textScale(context),
          );
          if (roomBesideMark(context, constraints.maxWidth, needs)) {
            return Row(
              children: [
                mark,
                const SizedBox(width: SakhninTokens.space3),
                Expanded(
                  child: withStatus(words(), under: SakhninTokens.space1),
                ),
              ],
            );
          }
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              withStatus(mark, under: SakhninTokens.space2),
              const SizedBox(height: SakhninTokens.space2),
              words(
                nameScaler: wholeWordScaler(
                  context,
                  name,
                  nameStyle,
                  constraints.maxWidth,
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}

/// How the match stands, at the end of the card's top line: the club's result once it is
/// over, the minute while it is on, a postponement or a cancellation in the club's red.
/// Nothing for a match still to come — its time is the middle of the card.
class _HeaderStatus extends StatelessWidget {
  const _HeaderStatus({required this.match, this.outcome});

  final MatchView match;
  final ClubOutcome? outcome;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    final word = theme.textTheme.labelMedium?.copyWith(
      fontWeight: FontWeight.w700,
    );
    return switch (match.status) {
      MatchStatus.scheduled => const SizedBox.shrink(),
      MatchStatus.finished =>
        outcome != null
            ? _OutcomePill(outcome: outcome!)
            : Text(
                l10n.matchFullTime,
                style: word?.copyWith(color: colours.onSurfaceMuted),
              ),
      MatchStatus.live ||
      MatchStatus.halfTime => MatchLiveLine(match: match, compact: true),
      MatchStatus.postponed => Text(
        l10n.matchPostponed,
        style: word?.copyWith(color: colours.brandPrimary),
      ),
      MatchStatus.cancelled => Text(
        l10n.matchCancelled,
        style: word?.copyWith(color: colours.brandPrimary),
      ),
    };
  }
}

/// Won, drawn or lost: a dot of the form guide's colour and the word on a wash of the
/// same colour, so the colour never carries the meaning alone.
class _OutcomePill extends StatelessWidget {
  const _OutcomePill({required this.outcome});

  final ClubOutcome outcome;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final colours = SakhninColours.of(context);
    final colour = outcome.colour(colours);
    final dot = MediaQuery.textScalerOf(context).scale(SakhninTokens.space2);
    return DecoratedBox(
      decoration: BoxDecoration(
        color: colour.withValues(alpha: 0.12),
        borderRadius: const BorderRadius.all(
          Radius.circular(SakhninTokens.radiusFull),
        ),
      ),
      child: Padding(
        padding: const EdgeInsetsDirectional.fromSTEB(
          SakhninTokens.space2,
          SakhninTokens.space1,
          SakhninTokens.space3,
          SakhninTokens.space1,
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: dot,
              height: dot,
              decoration: BoxDecoration(color: colour, shape: BoxShape.circle),
            ),
            const SizedBox(
              width: SakhninTokens.space1 + SakhninTokens.tifoGutter,
            ),
            Text(
              outcome.word(l10n),
              maxLines: 1,
              style: Theme.of(
                context,
              ).textTheme.labelMedium?.copyWith(fontWeight: FontWeight.w700),
            ),
          ],
        ),
      ),
    );
  }
}

/// A side of a match card: the crest, the club's full name under it.
///
/// The full name, never the short one: "חיפה" alone could be either of two clubs, and the
/// short forms the league uses ("ת"א", "ב"ש") read as initials to anyone not fluent in
/// them.
class _TeamBlock extends StatelessWidget {
  const _TeamBlock({required this.team});

  final MatchTeam team;

  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    children: [
      TeamCrest(team: team, size: _cardCrest),
      const SizedBox(height: SakhninTokens.space2),
      Text(
        team.name,
        textAlign: TextAlign.center,
        maxLines: 2,
        overflow: TextOverflow.ellipsis,
        style: Theme.of(context).textTheme.labelLarge?.copyWith(
          // The club's own name by weight, never by a coloured strip.
          fontWeight: team.isClub ? FontWeight.w800 : FontWeight.w700,
        ),
      ),
    ],
  );
}

/// The middle of a match card: the score in scoreboard figures with the club's red between
/// them, or the kick-off time over "VS".
class _Centre extends StatelessWidget {
  const _Centre({required this.match});

  final MatchView match;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);

    if (match.hasScore) {
      // Scaled down rather than wrapped when large text meets a narrow card.
      return FittedBox(
        fit: BoxFit.scaleDown,
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            ScoreboardFigure('${match.homeScore}', compact: true),
            Padding(
              padding: const EdgeInsetsDirectional.symmetric(
                horizontal: SakhninTokens.space2,
              ),
              child: ScoreboardFigure(
                ':',
                compact: true,
                colour: colours.brandPrimary,
              ),
            ),
            ScoreboardFigure('${match.awayScore}', compact: true),
          ],
        ),
      );
    }
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        FittedBox(
          fit: BoxFit.scaleDown,
          child: ScoreboardFigure(
            Kickoff.time(context, match.kickoffAt),
            compact: true,
          ),
        ),
        // Upper case only changes Latin letters: Arabic and Hebrew have no case.
        Text(
          latinUpperCase(context, l10n.matchVersus),
          textAlign: TextAlign.center,
          maxLines: 1,
          style: theme.textTheme.labelSmall?.copyWith(
            color: colours.onSurfaceMuted,
            fontWeight: FontWeight.w700,
          ),
        ),
      ],
    );
  }
}

/// The day and the ground, small and muted under the teams, each after its icon.
class _MetaRow extends StatelessWidget {
  const _MetaRow({required this.match});

  final MatchView match;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final muted = SakhninColours.of(context).onSurfaceMuted;
    final venue = match.venueName?.trim();

    Widget item(IconData icon, String text) => Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: SakhninTokens.iconXs, color: muted),
        const SizedBox(width: SakhninTokens.space1),
        Flexible(
          child: Text(
            text,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: theme.textTheme.bodySmall?.copyWith(color: muted),
          ),
        ),
      ],
    );

    return Wrap(
      alignment: WrapAlignment.center,
      spacing: SakhninTokens.space4,
      runSpacing: SakhninTokens.space1,
      children: [
        item(
          Icons.calendar_today_outlined,
          Kickoff.day(context, match.kickoffAt),
        ),
        if (venue != null && venue.isNotEmpty)
          item(Icons.place_outlined, venue),
      ],
    );
  }
}

/// The card's link to the match, along its bottom in the club's red, with the arrow that
/// points out of the card toward the reading end.
class _CardFooter extends StatelessWidget {
  const _CardFooter();

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final colours = SakhninColours.of(context);
    final rtl = Directionality.of(context) == TextDirection.rtl;
    return Padding(
      padding: const EdgeInsetsDirectional.fromSTEB(
        SakhninTokens.space4,
        SakhninTokens.space3,
        SakhninTokens.space4,
        SakhninTokens.space3,
      ),
      child: Row(
        children: [
          Expanded(
            child: Text(
              l10n.matchDetailsTitle,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: Theme.of(context).textTheme.labelMedium?.copyWith(
                color: colours.brandPrimary,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
          Icon(
            rtl ? Icons.north_west : Icons.north_east,
            size: SakhninTokens.iconXs,
            color: colours.brandPrimary,
          ),
        ],
      ),
    );
  }
}

/// A match card at a large text size: home over away, each crest beside its full name and,
/// once there is one, its score; the kick-off time under them while it is still to come.
class _StackedMatch extends StatelessWidget {
  const _StackedMatch({required this.match});

  final MatchView match;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    Widget team(MatchTeam team, int? score) => Row(
      children: [
        TeamCrest(team: team, size: SakhninTokens.iconLg),
        const SizedBox(width: SakhninTokens.space3),
        Expanded(
          child: Text(
            team.name,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: theme.textTheme.labelLarge?.copyWith(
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

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        team(match.homeTeam, match.hasScore ? match.homeScore : null),
        const SizedBox(height: SakhninTokens.space2),
        team(match.awayTeam, match.hasScore ? match.awayScore : null),
        if (!match.hasScore) ...[
          const SizedBox(height: SakhninTokens.space2),
          Center(
            child: ScoreboardFigure(
              Kickoff.time(context, match.kickoffAt),
              compact: true,
            ),
          ),
        ],
      ],
    );
  }
}

/// The fixtures' own silhouette while they load: the countdown card's, then match cards
/// with blank crests and lines — so arrival changes the words on screen rather than the
/// layout.
class _FixturesSkeleton extends StatelessWidget {
  const _FixturesSkeleton({this.withHero = true});

  /// The countdown card's silhouette on top: Fixtures opens on it, Results does not.
  final bool withHero;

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
              if (withHero) const NextMatchCardSkeleton(withActions: true),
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
                    child: _MatchCardSkeleton(moving: i == 0),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

/// A match card with its words not yet arrived: faint ink where the competition, the
/// crests, the names and the time will be.
///
/// The first carries a tifo turning where its time will be — the one thing moving on the
/// page, so a slow connection reads as on its way rather than stuck. It holds still under
/// Reduce Motion.
class _MatchCardSkeleton extends StatelessWidget {
  const _MatchCardSkeleton({this.moving = false});

  final bool moving;

  @override
  Widget build(BuildContext context) {
    final colours = SakhninColours.of(context);
    final blank = Theme.of(
      context,
    ).colorScheme.onSurface.withValues(alpha: 0.08);
    final rule = Divider(height: 1, thickness: 1, color: colours.border);

    Widget bar(double width, {double height = SakhninTokens.space2}) =>
        Container(
          width: width,
          height: height,
          decoration: BoxDecoration(
            color: blank,
            borderRadius: const BorderRadius.all(
              Radius.circular(SakhninTokens.radiusFull),
            ),
          ),
        );

    Widget side() => Column(
      children: [
        Container(
          width: _cardCrest,
          height: _cardCrest,
          decoration: BoxDecoration(color: blank, shape: BoxShape.circle),
        ),
        const SizedBox(height: SakhninTokens.space3),
        bar(SakhninTokens.space16),
      ],
    );

    return Card(
      clipBehavior: Clip.antiAlias,
      shape: RoundedRectangleBorder(
        borderRadius: _cardRadius,
        side: BorderSide(color: colours.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsetsDirectional.all(SakhninTokens.space3),
            child: Row(
              children: [
                Container(
                  width: SakhninTokens.space10,
                  height: SakhninTokens.space10,
                  decoration: BoxDecoration(
                    color: blank,
                    borderRadius: const BorderRadius.all(
                      Radius.circular(SakhninTokens.radiusSm),
                    ),
                  ),
                ),
                const SizedBox(width: SakhninTokens.space3),
                bar(SakhninTokens.space20),
              ],
            ),
          ),
          rule,
          Padding(
            padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
            child: Row(
              children: [
                Expanded(child: side()),
                SizedBox(
                  width: SakhninTokens.space16,
                  child: moving
                      ? const Center(child: TifoLoader(excludeSemantics: true))
                      : Center(
                          child: bar(
                            SakhninTokens.space12,
                            height: SakhninTokens.space4,
                          ),
                        ),
                ),
                Expanded(child: side()),
              ],
            ),
          ),
          rule,
          Padding(
            padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
            child: Align(
              alignment: AlignmentDirectional.centerStart,
              child: bar(SakhninTokens.space20),
            ),
          ),
        ],
      ),
    );
  }
}
