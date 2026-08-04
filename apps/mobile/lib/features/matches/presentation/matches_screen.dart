import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/brand.dart';
import '../../../design_system/motion.dart';
import '../../../design_system/state_views.dart';
import '../../engagement/data/poll.dart';
import '../../engagement/data/polls_repository.dart';
import '../../engagement/presentation/poll_card.dart';
import '../../tickets/presentation/buy_tickets_screen.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/auth_controller.dart';
import '../data/match.dart';
import '../data/matches_repository.dart';
import 'countdown.dart';
import 'match_detail_screen.dart';
import 'standings_screen.dart';

final matchesRepositoryProvider = Provider<MatchesRepository>(
  (ref) => MatchesRepository(ref.watch(apiClientProvider)),
);

class MatchesScreen extends ConsumerStatefulWidget {
  const MatchesScreen({super.key});

  @override
  ConsumerState<MatchesScreen> createState() => _MatchesScreenState();
}

class _MatchesScreenState extends ConsumerState<MatchesScreen> {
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

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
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

    // Skeletons in the shape of what is coming, rather than a spinner in the middle of an
    // empty screen: the page stops jumping when the data lands, and a supporter on a slow
    // connection can already see that a next match and two lists are on their way.
    if (_loading) {
      return ListView(
        padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
        children: const [
          SkeletonCard(height: 200),
          SizedBox(height: SakhninTokens.space4),
          SkeletonList(items: 4, itemHeight: 64),
        ],
      );
    }
    if (_error != null) {
      return Padding(
        padding: const EdgeInsets.all(SakhninTokens.space4),
        child: _error!.code == ApiErrorCode.offline
            ? OfflineView(onRetry: _load)
            : ErrorView(
                onRetry: _load,
                message: _error!.localizedMessage(context),
              ),
      );
    }
    if (_next == null && _fixtures.isEmpty && _results.isEmpty) {
      return EmptyView(message: l10n.matchesEmpty);
    }

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(SakhninTokens.space4),
        children: [
          if (_next != null) ...[
            _NextMatchCard(match: _next!),
            const SizedBox(height: SakhninTokens.space3),
            // Under the next match, because that is the fixture a supporter is deciding
            // about. Availability is checked on the screen itself rather than here — a
            // greyed-out button with no explanation is worse than a screen that says why.
            SizedBox(
              width: double.infinity,
              child: FilledButton.icon(
                icon: const Icon(Icons.confirmation_number_outlined),
                label: Text(l10n.actionBuyTickets),
                onPressed: () => Navigator.of(context).push(
                  MaterialPageRoute<void>(
                    builder: (_) => BuyTicketsScreen(
                      matchId: _next!.id,
                      // matchVersus, not a literal ' v ': the countdown card already
                      // says «ضد», and a Latin letter inside an Arabic title was how
                      // this screen's heading read until somebody noticed.
                      matchLabel:
                          '${_next!.homeTeam.shortName} ${l10n.matchVersus} ${_next!.awayTeam.shortName}',
                    ),
                  ),
                ),
              ),
            ),
          ],
          // Above the fixtures: after a final whistle the thing a supporter came to do is
          // vote, and a poll below two lists is a poll nobody finds.
          for (final poll in _polls) ...[
            const SizedBox(height: SakhninTokens.space4),
            PollCard(
              poll: poll,
              locale: Localizations.localeOf(context).languageCode,
            ),
          ],
          const SizedBox(height: SakhninTokens.space4),
          OutlinedButton.icon(
            icon: const Icon(Icons.table_chart_outlined),
            label: Text(AppLocalizations.of(context)!.standingsTitle),
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute<void>(builder: (_) => const StandingsScreen()),
            ),
          ),
          if (_fixtures.isNotEmpty) ...[
            const SizedBox(height: SakhninTokens.space6),
            _SectionHeading(l10n.sectionFixtures),
            for (final (i, match) in _fixtures.indexed)
              Entrance(
                index: i,
                child: _MatchRow(match: match),
              ),
          ],
          if (_results.isNotEmpty) ...[
            const SizedBox(height: SakhninTokens.space6),
            _SectionHeading(l10n.sectionResults),
            for (final (i, match) in _results.indexed)
              Entrance(
                index: i,
                child: _MatchRow(match: match),
              ),
          ],
          const SizedBox(height: SakhninTokens.space10),
        ],
      ),
    );
  }
}

class _NextMatchCard extends StatelessWidget {
  const _NextMatchCard({required this.match});

  final MatchView match;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final l10n = AppLocalizations.of(context)!;

    final live = match.status.isInPlay;

    return ClipRRect(
      borderRadius: BorderRadius.circular(SakhninTokens.radiusXl),
      child: Stack(
        children: [
          Positioned.fill(
            child: DecoratedBox(
              decoration: const BoxDecoration(
                // The match-day gradient from the design system.
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [SakhninTokens.red900, SakhninTokens.surfaceBgDark],
                ),
              ),
              // Texture on what was a flat rectangle. Directional, so it sits away from the
              // scoreline rather than under it once the layout mirrors.
              child: const HorseWatermark(
                opacity: 0.14,
                size: 200,
                tint: SakhninTokens.white,
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsetsDirectional.all(SakhninTokens.space5),
            child: Column(
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    // A pulse, not a static red word. "Live" that does not move reads as a
                    // label that was left on; a slow pulse reads as a match happening now.
                    if (live) ...[
                      const PulsingDot(color: SakhninTokens.red300),
                      const SizedBox(width: SakhninTokens.space2),
                    ],
                    Text(
                      live ? l10n.matchLive : l10n.nextMatch,
                      style: theme.textTheme.labelMedium?.copyWith(
                        color: SakhninTokens.red300,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: SakhninTokens.space3),
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        match.homeTeam.shortName,
                        textAlign: TextAlign.center,
                        style: theme.textTheme.titleLarge?.copyWith(
                          color: SakhninTokens.white,
                        ),
                      ),
                    ),
                    // Scores are siblings of the team names in this Row, never one "2 - 1"
                    // string. A single string does not mirror with the teams under RTL: the Row
                    // flips so the home side sits on the right while the digits stay put, and an
                    // Arabic reader sees the result backwards — the app reporting a defeat in a
                    // match the club won.
                    if (match.hasScore) ...[
                      Text(
                        '${match.homeScore}',
                        style: theme.textTheme.titleLarge?.copyWith(
                          color: SakhninTokens.white,
                          fontFeatures: const [FontFeature.tabularFigures()],
                        ),
                      ),
                      Padding(
                        padding: const EdgeInsets.symmetric(
                          horizontal: SakhninTokens.space2,
                        ),
                        child: Text(
                          '-',
                          style: theme.textTheme.titleLarge?.copyWith(
                            color: SakhninTokens.red300,
                          ),
                        ),
                      ),
                      Text(
                        '${match.awayScore}',
                        style: theme.textTheme.titleLarge?.copyWith(
                          color: SakhninTokens.white,
                          fontFeatures: const [FontFeature.tabularFigures()],
                        ),
                      ),
                    ] else
                      Text(
                        l10n.matchVersus,
                        style: theme.textTheme.titleLarge?.copyWith(
                          color: SakhninTokens.red300,
                        ),
                      ),
                    Expanded(
                      child: Text(
                        match.awayTeam.shortName,
                        textAlign: TextAlign.center,
                        style: theme.textTheme.titleLarge?.copyWith(
                          color: SakhninTokens.white,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: SakhninTokens.space4),
                if (live)
                  Text(
                    "${match.minute ?? 0}'",
                    style: theme.textTheme.displayMedium?.copyWith(
                      color: SakhninTokens.white,
                    ),
                  )
                else
                  Countdown(
                    target: match.kickoffAt,
                    colour: SakhninTokens.white,
                  ),
                const SizedBox(height: SakhninTokens.space3),
                Text(
                  [
                    match.competition,
                    match.round,
                    match.venueName,
                  ].whereType<String>().join(' · '),
                  textAlign: TextAlign.center,
                  style: theme.textTheme.bodySmall?.copyWith(
                    color: SakhninTokens.ink300,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _SectionHeading extends StatelessWidget {
  const _SectionHeading(this.text);

  final String text;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsetsDirectional.only(bottom: SakhninTokens.space2),
    child: Row(
      children: [
        // A short club-red bar rather than a heavier type weight. It anchors the section
        // at a glance while scrolling, and it is the same mark the squad screen uses for
        // its position groups — one idea, two screens, rather than two inventions.
        Container(
          width: SakhninTokens.space1,
          height: SakhninTokens.space5,
          decoration: BoxDecoration(
            color: Theme.of(context).colorScheme.primary,
            borderRadius: BorderRadius.circular(SakhninTokens.radiusFull),
          ),
        ),
        const SizedBox(width: SakhninTokens.space2),
        Text(text, style: Theme.of(context).textTheme.titleLarge),
      ],
    ),
  );
}

class _MatchRow extends StatelessWidget {
  const _MatchRow({required this.match});

  final MatchView match;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final local = match.kickoffAt;

    final ours = match.homeTeam.isClub || match.awayTeam.isClub;

    return Pressable(
      child: InkWell(
        borderRadius: BorderRadius.circular(SakhninTokens.radiusLg),
        onTap: () => Navigator.of(context).push(
          MaterialPageRoute<void>(
            builder: (_) => MatchDetailScreen(matchId: match.id),
          ),
        ),
        child: Container(
          margin: const EdgeInsetsDirectional.only(
            bottom: SakhninTokens.space2,
          ),
          // The red edge is a strip inside the card, not a border side. A borderRadius is
          // only legal on a border whose four sides match — a differently-coloured start
          // side threw on every paint of a club row, an exception the drive run missed for
          // as long as the poll happened to keep these rows below the fold.
          clipBehavior: Clip.antiAlias,
          decoration: BoxDecoration(
            color: colours.surfaceRaised,
            border: Border.all(color: colours.border),
            borderRadius: BorderRadius.circular(SakhninTokens.radiusLg),
          ),
          child: Stack(
            children: [
              // The club's own fixtures carry a red edge on the leading side. Bold text
              // alone was doing this job, and bold text is not what the eye finds while
              // scrolling past a season of rows.
              if (ours)
                PositionedDirectional(
                  start: 0,
                  top: 0,
                  bottom: 0,
                  width: SakhninTokens.space1 / 2,
                  child: ColoredBox(color: theme.colorScheme.primary),
                ),
              Padding(
                padding: const EdgeInsetsDirectional.all(SakhninTokens.space3),
                child: Row(
                  children: [
                    SizedBox(
                      width: 56,
                      child: Text(
                        '${local.day}/${local.month}',
                        style: theme.textTheme.labelSmall?.copyWith(
                          color: colours.onSurfaceMuted,
                        ),
                      ),
                    ),
                    Expanded(
                      child: Text(
                        '${match.homeTeam.shortName} — ${match.awayTeam.shortName}',
                        style: theme.textTheme.bodyMedium?.copyWith(
                          // Bold the club's own fixtures so a supporter finds theirs at a glance.
                          fontWeight:
                              (match.homeTeam.isClub || match.awayTeam.isClub)
                              ? FontWeight.w600
                              : FontWeight.w400,
                        ),
                      ),
                    ),
                    if (match.hasScore)
                      // Same reasoning as the scoreline above: separate widgets, so the digits
                      // mirror with the team names instead of staying where they are.
                      Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            '${match.homeScore}',
                            style: theme.textTheme.labelLarge?.copyWith(
                              fontFeatures: const [
                                FontFeature.tabularFigures(),
                              ],
                            ),
                          ),
                          const Padding(
                            padding: EdgeInsets.symmetric(
                              horizontal: SakhninTokens.space1,
                            ),
                            child: Text('-'),
                          ),
                          Text(
                            '${match.awayScore}',
                            style: theme.textTheme.labelLarge?.copyWith(
                              fontFeatures: const [
                                FontFeature.tabularFigures(),
                              ],
                            ),
                          ),
                        ],
                      )
                    else
                      Text(
                        '${local.hour.toString().padLeft(2, '0')}:${local.minute.toString().padLeft(2, '0')}',
                        style: theme.textTheme.labelLarge?.copyWith(
                          fontFeatures: const [FontFeature.tabularFigures()],
                        ),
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
