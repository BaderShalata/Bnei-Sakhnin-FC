import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/state_views.dart';
import '../../../l10n/app_localizations.dart';
import '../data/standing.dart';
import 'matches_screen.dart';

/// The league table.
///
/// Horizontally scrollable rather than compressed to fit: squeezing nine columns into a
/// 360dp phone makes every one of them unreadable, and the table is the screen supporters
/// scrutinise most closely.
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
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;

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

          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Padding(
                padding: const EdgeInsets.all(SakhninTokens.space4),
                child: Text(
                  [
                    table.competition,
                    table.season,
                  ].whereType<String>().join(' · '),
                  style: theme.textTheme.bodySmall?.copyWith(
                    color: colours.onSurfaceMuted,
                  ),
                ),
              ),
              Expanded(
                child: SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: SingleChildScrollView(
                    child: DataTable(
                      headingRowHeight: 40,
                      dataRowMinHeight: SakhninTokens.touchTargetMinimum,
                      columnSpacing: SakhninTokens.space4,
                      columns: [
                        const DataColumn(label: Text('#')),
                        DataColumn(label: Text(l10n.tableTeam)),
                        DataColumn(
                          label: Text(l10n.tablePlayed),
                          numeric: true,
                        ),
                        DataColumn(label: Text(l10n.tableWon), numeric: true),
                        DataColumn(label: Text(l10n.tableDrawn), numeric: true),
                        DataColumn(label: Text(l10n.tableLost), numeric: true),
                        DataColumn(
                          label: Text(l10n.tableGoalDifference),
                          numeric: true,
                        ),
                        DataColumn(
                          label: Text(l10n.tablePoints),
                          numeric: true,
                        ),
                        DataColumn(label: Text(l10n.tableForm)),
                      ],
                      rows: [
                        for (final row in table.rows)
                          DataRow(
                            // The club's own row is tinted so a supporter finds it without
                            // reading every line.
                            color: row.isClub
                                ? WidgetStatePropertyAll(
                                    theme.colorScheme.primary.withValues(
                                      alpha: 0.08,
                                    ),
                                  )
                                : null,
                            cells: [
                              DataCell(Text('${row.position}')),
                              DataCell(
                                Text(
                                  row.teamShortName,
                                  style: TextStyle(
                                    fontWeight: row.isClub
                                        ? FontWeight.w700
                                        : FontWeight.w400,
                                  ),
                                ),
                              ),
                              DataCell(_Num(row.played)),
                              DataCell(_Num(row.won)),
                              DataCell(_Num(row.drawn)),
                              DataCell(_Num(row.lost)),
                              DataCell(
                                // Forced LTR. A signed number is a left-to-right construct
                                // even inside Arabic text, and without this the bidi
                                // algorithm moves the sign to the far end: +10 rendered as
                                // "10+" and -15 as "15-", which reads as a different number.
                                Directionality(
                                  textDirection: TextDirection.ltr,
                                  child: Text(
                                    // Signed, because "+5" and "5" mean different things and
                                    // a reader should not have to compare columns to tell.
                                    row.goalDifference > 0
                                        ? '+${row.goalDifference}'
                                        : '${row.goalDifference}',
                                    style: const TextStyle(
                                      fontFeatures: [
                                        FontFeature.tabularFigures(),
                                      ],
                                    ),
                                  ),
                                ),
                              ),
                              DataCell(
                                Text(
                                  '${row.points}',
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w700,
                                    fontFeatures: [
                                      FontFeature.tabularFigures(),
                                    ],
                                  ),
                                ),
                              ),
                              DataCell(_Form(results: row.recentForm)),
                            ],
                          ),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}

class _Num extends StatelessWidget {
  const _Num(this.value);

  final int value;

  @override
  Widget build(BuildContext context) => Text(
    '$value',
    style: const TextStyle(fontFeatures: [FontFeature.tabularFigures()]),
  );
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
