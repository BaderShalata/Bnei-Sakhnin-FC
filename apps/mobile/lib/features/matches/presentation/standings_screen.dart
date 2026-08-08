import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/section_heading.dart';
import '../../../design_system/state_views.dart';
import '../../../l10n/app_localizations.dart';
import '../data/standing.dart';
import 'matches_screen.dart';

/// The league table.
///
/// One screen, no horizontal scroll. The earlier build panned nine columns sideways,
/// which kept every figure but hid most of them; single-letter column heads and tabular
/// numerals fit position, P/W/D/L, goal difference and points on a 360dp phone with the
/// team names still readable. The five-match form guide moved out of the grid and onto
/// its own strip for the club — the one team whose form a supporter opens this screen
/// already caring about.
class StandingsScreen extends ConsumerStatefulWidget {
  const StandingsScreen({super.key});

  @override
  ConsumerState<StandingsScreen> createState() => _StandingsScreenState();
}

class _StandingsScreenState extends ConsumerState<StandingsScreen> {
  StandingsTable? _table;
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
      final table = await ref.read(matchesRepositoryProvider).standings(locale);
      if (mounted) {
        setState(() {
          _table = table;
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

    return Scaffold(
      appBar: AppBar(title: Text(l10n.standingsTitle)),
      body: Builder(
        builder: (context) {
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
          final table = _table;
          if (table == null || table.rows.isEmpty) {
            return EmptyView(message: l10n.standingsEmpty);
          }

          final club = table.rows.where((r) => r.isClub).firstOrNull;

          return ListView(
            padding: const EdgeInsets.all(SakhninTokens.space4),
            children: [
              SectionHeading(
                table.competition ?? l10n.standingsTitle,
                trailing: table.season,
              ),
              // The club's last five, read at a glance before the grid of numbers.
              if (club != null && club.recentForm.isNotEmpty) ...[
                const SizedBox(height: SakhninTokens.space3),
                Row(
                  children: [
                    Text(
                      l10n.tableForm,
                      style: Theme.of(context).textTheme.labelMedium?.copyWith(
                        color: Theme.of(
                          context,
                        ).extension<SakhninColours>()!.onSurfaceMuted,
                      ),
                    ),
                    const SizedBox(width: SakhninTokens.space2),
                    _Form(results: club.recentForm),
                  ],
                ),
              ],
              const SizedBox(height: SakhninTokens.space3),
              _TableCard(table: table),
            ],
          );
        },
      ),
    );
  }
}

/// Column widths shared by the header and every row, so the grid stays a grid.
abstract final class _Cols {
  static const position = 28.0;
  static const stat = 26.0;
  static const wide = 38.0;
}

class _TableCard extends StatelessWidget {
  const _TableCard({required this.table});

  final StandingsTable table;

  @override
  Widget build(BuildContext context) {
    final colours = Theme.of(context).extension<SakhninColours>()!;

    return Container(
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        color: colours.surfaceRaised,
        border: Border.all(color: colours.border),
        borderRadius: BorderRadius.circular(SakhninTokens.radiusLg),
      ),
      child: Column(
        children: [
          const _HeaderRow(),
          for (final (i, row) in table.rows.indexed) ...[
            if (i > 0) Divider(height: 1, thickness: 1, color: colours.border),
            _StandingRowTile(row: row),
          ],
        ],
      ),
    );
  }
}

class _HeaderRow extends StatelessWidget {
  const _HeaderRow();

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final style = theme.textTheme.labelSmall?.copyWith(
      color: colours.onSurfaceMuted,
    );

    Widget cell(String text, double width) => SizedBox(
      width: width,
      child: Text(text, textAlign: TextAlign.center, style: style),
    );

    return Container(
      color: colours.surfaceRaised,
      padding: const EdgeInsetsDirectional.symmetric(
        horizontal: SakhninTokens.space3,
        vertical: SakhninTokens.space2,
      ),
      child: Row(
        children: [
          cell('#', _Cols.position),
          const SizedBox(width: SakhninTokens.space2),
          Expanded(child: Text(l10n.tableTeam, style: style)),
          cell(l10n.tablePlayedShort, _Cols.stat),
          cell(l10n.tableWonShort, _Cols.stat),
          cell(l10n.tableDrawnShort, _Cols.stat),
          cell(l10n.tableLostShort, _Cols.stat),
          cell(l10n.tableDiffShort, _Cols.wide),
          cell(l10n.tablePointsShort, _Cols.wide),
        ],
      ),
    );
  }
}

class _StandingRowTile extends StatelessWidget {
  const _StandingRowTile({required this.row});

  final StandingRow row;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;

    final muted = theme.textTheme.bodySmall?.copyWith(
      color: colours.onSurfaceMuted,
      fontFeatures: const [FontFeature.tabularFigures()],
    );

    Widget num(int value, double width, {TextStyle? style}) => SizedBox(
      width: width,
      child: Text('$value', textAlign: TextAlign.center, style: style ?? muted),
    );

    return Stack(
      children: [
        // The club's own row carries the same red leading edge as its fixtures.
        if (row.isClub)
          PositionedDirectional(
            start: 0,
            top: 0,
            bottom: 0,
            width: SakhninTokens.space1 / 2,
            child: ColoredBox(color: theme.colorScheme.primary),
          ),
        Container(
          color: row.isClub
              ? theme.colorScheme.primary.withValues(alpha: 0.08)
              : null,
          padding: const EdgeInsetsDirectional.symmetric(
            horizontal: SakhninTokens.space3,
            vertical: SakhninTokens.space3,
          ),
          child: Row(
            children: [
              SizedBox(
                width: _Cols.position,
                child: Text(
                  '${row.position}',
                  textAlign: TextAlign.center,
                  style: theme.textTheme.labelMedium?.copyWith(
                    color: colours.onSurfaceMuted,
                    fontFeatures: const [FontFeature.tabularFigures()],
                  ),
                ),
              ),
              const SizedBox(width: SakhninTokens.space2),
              Expanded(
                child: Text(
                  row.teamShortName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: theme.textTheme.bodyMedium?.copyWith(
                    fontWeight: row.isClub ? FontWeight.w700 : FontWeight.w400,
                  ),
                ),
              ),
              num(row.played, _Cols.stat),
              num(row.won, _Cols.stat),
              num(row.drawn, _Cols.stat),
              num(row.lost, _Cols.stat),
              SizedBox(
                width: _Cols.wide,
                // Forced LTR. A signed number is a left-to-right construct even inside
                // Arabic text, and without this the bidi algorithm moves the sign to the
                // far end: +10 rendered as "10+", which reads as a different number.
                child: Directionality(
                  textDirection: TextDirection.ltr,
                  child: Text(
                    row.goalDifference > 0
                        ? '+${row.goalDifference}'
                        : '${row.goalDifference}',
                    textAlign: TextAlign.center,
                    style: muted,
                  ),
                ),
              ),
              SizedBox(
                width: _Cols.wide,
                child: Text(
                  '${row.points}',
                  textAlign: TextAlign.center,
                  style: theme.textTheme.labelLarge?.copyWith(
                    fontWeight: FontWeight.w700,
                    fontFeatures: const [FontFeature.tabularFigures()],
                  ),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _Form extends StatelessWidget {
  const _Form({required this.results});

  final List<String> results;

  @override
  Widget build(BuildContext context) {
    final colours = Theme.of(context).extension<SakhninColours>()!;
    Color colourFor(String r) => switch (r) {
      'W' => colours.formWin,
      'D' => colours.formDraw,
      _ => colours.formLoss,
    };

    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        for (final result in results.take(5))
          Container(
            margin: const EdgeInsetsDirectional.only(end: 3),
            width: 18,
            height: 18,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: colourFor(result),
              borderRadius: BorderRadius.circular(SakhninTokens.radiusSm),
            ),
            // Colour alone never carries the meaning — the letter is always there, so the
            // form guide is readable to a colour-blind supporter.
            child: Text(
              result,
              style: const TextStyle(
                color: SakhninTokens.white,
                fontSize: 10,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
      ],
    );
  }
}
