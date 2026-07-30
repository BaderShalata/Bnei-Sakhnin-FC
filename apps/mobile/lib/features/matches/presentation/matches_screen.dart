import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../design_system/app_theme.dart';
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

    if (_loading) return const LoadingView(height: 240);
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
                label: const Text('Buy tickets'),
                onPressed: () => Navigator.of(context).push(
                  MaterialPageRoute<void>(
                    builder: (_) => BuyTicketsScreen(
                      matchId: _next!.id,
                      matchLabel:
                          '${_next!.homeTeam.shortName} v ${_next!.awayTeam.shortName}',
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
            for (final match in _fixtures) _MatchRow(match: match),
          ],
          if (_results.isNotEmpty) ...[
            const SizedBox(height: SakhninTokens.space6),
            _SectionHeading(l10n.sectionResults),
            for (final match in _results) _MatchRow(match: match),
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

    return Container(
      padding: const EdgeInsets.all(SakhninTokens.space5),
      decoration: BoxDecoration(
        // The match-day gradient from the design system.
        gradient: const LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [SakhninTokens.red900, SakhninTokens.surfaceBgDark],
        ),
        borderRadius: BorderRadius.circular(SakhninTokens.radiusXl),
      ),
      child: Column(
        children: [
          Text(
            match.status.isInPlay ? l10n.matchLive : l10n.nextMatch,
            style: theme.textTheme.labelMedium?.copyWith(
              color: SakhninTokens.red300,
            ),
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
                  'vs',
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
          if (match.status.isInPlay)
            Text(
              "${match.minute ?? 0}'",
              style: theme.textTheme.displayMedium?.copyWith(
                color: SakhninTokens.white,
              ),
            )
          else
            Countdown(target: match.kickoffAt, colour: SakhninTokens.white),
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
    );
  }
}

class _SectionHeading extends StatelessWidget {
  const _SectionHeading(this.text);

  final String text;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: SakhninTokens.space2),
    child: Text(text, style: Theme.of(context).textTheme.titleLarge),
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

    return InkWell(
      borderRadius: BorderRadius.circular(SakhninTokens.radiusLg),
      onTap: () => Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => MatchDetailScreen(matchId: match.id),
        ),
      ),
      child: Container(
        margin: const EdgeInsets.only(bottom: SakhninTokens.space2),
        padding: const EdgeInsets.all(SakhninTokens.space3),
        decoration: BoxDecoration(
          color: colours.surfaceRaised,
          border: Border.all(color: colours.border),
          borderRadius: BorderRadius.circular(SakhninTokens.radiusLg),
        ),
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
                  fontWeight: (match.homeTeam.isClub || match.awayTeam.isClub)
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
                      fontFeatures: const [FontFeature.tabularFigures()],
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
                      fontFeatures: const [FontFeature.tabularFigures()],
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
    );
  }
}
