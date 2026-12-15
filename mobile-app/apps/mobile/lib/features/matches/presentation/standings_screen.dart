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
import '../../../design_system/state_views.dart';
import '../../../design_system/whole_words.dart';
import '../../../l10n/app_localizations.dart';
import '../data/standing.dart';
import 'competition_badge.dart';
import 'matches_screen.dart';
import 'next_match.dart';

/// The league table on a route of its own: the lit bar over a [StandingsView].
///
/// The Fixtures section shows the same table in place, under its segmented control; this
/// route stays for anything that wants to open the table by itself.
class StandingsScreen extends StatelessWidget {
  const StandingsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    return Scaffold(
      appBar: AppBar(
        title: Text(l10n.standingsTitle),
        flexibleSpace: const LitField(depth: 0.4),
      ),
      body: const StandingsView(),
    );
  }
}

/// The crest beside each team's name.
const double _crest = SakhninTokens.iconMd;

/// The key on the club's own row, for tests and screenshot sweeps.
const clubStandingKey = ValueKey<String>('standings.clubRow');

/// The league table as the club website sets it (sakhninfc.com): the competition and the
/// season over a white card holding the grid, every club by its full name beside its
/// crest, the club's own row washed in its red with its figures in red, and the league's
/// deductions noted under the rows.
///
/// One screen, no horizontal scroll: position, team, played, goals for and against, goal
/// difference and points fit a 360-point phone, the names wrapping to a second line where
/// they need it. The five-match form guide sits on its own strip for the club — the one
/// team whose form a supporter opens this table already caring about. It loads itself,
/// keeps the four states and refreshes on a pull, so it works as a tab's body or a route's.
///
/// The table is kept on the phone until the club's next match could have moved it; a pull
/// to refresh always asks the API.
class StandingsView extends ConsumerStatefulWidget {
  const StandingsView({super.key});

  @override
  ConsumerState<StandingsView> createState() => _StandingsViewState();
}

class _StandingsViewState extends ConsumerState<StandingsView> {
  StandingsTable? _table;
  bool _loading = true;
  ApiException? _error;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  /// A first load and a retry show the loading state; a pull to refresh ([force]) keeps
  /// the table on screen under the indicator and asks the API whatever the phone holds.
  Future<void> _load({bool refreshing = false, bool force = false}) async {
    if (!refreshing) {
      setState(() {
        _loading = true;
        _error = null;
      });
    }
    try {
      final locale = Localizations.localeOf(context).languageCode;
      final table = await ref
          .read(matchesRepositoryProvider)
          .standings(locale, force: force);
      if (!mounted) return;
      setState(() {
        _table = table;
        _loading = false;
        _error = null;
      });
    } on ApiException catch (e) {
      _fail(e);
    } catch (error, stack) {
      // A response this build cannot read must not leave the table loading forever.
      debugPrint('The league table failed to load: $error\n$stack');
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
    final table = _table;
    if (table == null || table.rows.isEmpty) {
      return Padding(
        padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
        child: EmptyView(message: l10n.standingsEmpty),
      );
    }

    final club = table.rows.where((r) => r.isClub).firstOrNull;

    return RefreshIndicator(
      onRefresh: () => _load(refreshing: true, force: true),
      child: ListView(
        // Pullable even when the table is shorter than the screen.
        physics: const AlwaysScrollableScrollPhysics(),
        padding: EdgeInsetsDirectional.fromSTEB(
          SakhninTokens.space4,
          SakhninTokens.space3,
          SakhninTokens.space4,
          SakhninTokens.space6 + MediaQuery.paddingOf(context).bottom,
        ),
        children: [
          _LeagueHeader(
            competition: table.competition ?? l10n.standingsTitle,
            competitionSlug: table.competitionSlug,
            season: table.season,
          ),
          // The club's last five, read at a glance before the grid of numbers.
          if (club != null && club.recentForm.isNotEmpty) ...[
            const SizedBox(height: SakhninTokens.space4),
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: _Form(club: club),
            ),
          ],
          const SizedBox(height: SakhninTokens.space4),
          LayoutBuilder(
            builder: (context, constraints) => _Table(
              rows: table.rows,
              grid: _Grid.of(context, constraints.maxWidth),
            ),
          ),
        ],
      ),
    );
  }
}

/// The competition over the table, its mark boxed at the start as on the match cards, and
/// the season on a chip at the end.
///
/// The box holds the league's own badge, as the website's does ([CompetitionMark]): never
/// the club's crest, which would claim a competition that is not the club's.
///
/// When the mark would leave the name less than its longest word, or the season's chip
/// less than its own width — a narrow phone, or large text — the mark takes a line of its
/// own and the name runs the full width under it, so no word breaks through the middle
/// ([roomBesideMark]). At a text size where even that line is narrower than a word, the
/// name is set only as much smaller as keeps the word whole ([wholeWordScaler]).
class _LeagueHeader extends StatelessWidget {
  const _LeagueHeader({
    required this.competition,
    this.competitionSlug,
    this.season,
  });

  final String competition;
  final String? competitionSlug;
  final String? season;

  /// The chip's padding and its hairline border, either side of the season.
  static const _chipInset = 2 * (SakhninTokens.space2 + 1);

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    final nameStyle = theme.textTheme.titleLarge?.copyWith(
      fontWeight: FontWeight.w800,
    );
    final seasonStyle = theme.textTheme.labelMedium?.copyWith(
      fontWeight: FontWeight.w700,
    );

    // The season at the far end of the line while both fit; under the name once they do
    // not — a narrow phone, or large text.
    Widget words({TextScaler? nameScaler}) => Wrap(
      alignment: WrapAlignment.spaceBetween,
      crossAxisAlignment: WrapCrossAlignment.center,
      spacing: SakhninTokens.space2,
      runSpacing: SakhninTokens.space1,
      children: [
        Text(competition, style: nameStyle, textScaler: nameScaler),
        if (season != null)
          DecoratedBox(
            decoration: BoxDecoration(
              borderRadius: const BorderRadius.all(
                Radius.circular(SakhninTokens.radiusSm),
              ),
              border: Border.all(color: colours.border),
            ),
            child: Padding(
              padding: const EdgeInsetsDirectional.symmetric(
                horizontal: SakhninTokens.space2,
                vertical: SakhninTokens.space1,
              ),
              child: Text(
                season!,
                textDirection: TextDirection.ltr,
                style: seasonStyle,
              ),
            ),
          ),
      ],
    );

    return Semantics(
      header: true,
      child: LayoutBuilder(
        builder: (context, constraints) {
          final mark = CompetitionMark(slug: competitionSlug);
          final needs = math.max(
            widestWord(context, competition, nameStyle),
            season == null
                ? 0.0
                : widestWord(context, season, seasonStyle) + _chipInset,
          );
          if (roomBesideMark(context, constraints.maxWidth, needs)) {
            return Row(
              children: [
                mark,
                const SizedBox(width: SakhninTokens.space3),
                Expanded(child: words()),
              ],
            );
          }
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              mark,
              const SizedBox(height: SakhninTokens.space2),
              words(
                nameScaler: wholeWordScaler(
                  context,
                  competition,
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

/// Column widths shared by the header and every row, so the grid stays a grid.
///
/// They grow with the supporter's text size, so a figure never breaks over two lines. When
/// the full grid no longer leaves a team name room to be read — a 320-point phone, or
/// large text on any phone — played, the goals and the goal difference leave their columns
/// and wrap as a line of their own under the team's name. Position and points keep theirs:
/// they are what a table is scanned for. Nothing is dropped either way.
@immutable
class _Grid {
  const _Grid._({required this.scale, required this.full});

  /// The grid for rows [width] wide.
  factory _Grid.of(BuildContext context, double width) {
    final scale =
        MediaQuery.textScalerOf(context).scale(SakhninTokens.fontSizeBodySm) /
        SakhninTokens.fontSizeBodySm;
    // "2 * _wide" is the goal difference and the points; the rest is the gap after the
    // position and the row's own padding.
    const fixed =
        _position +
        _stat +
        _goals +
        2 * _wide +
        SakhninTokens.space2 +
        2 * SakhninTokens.space3;
    // Room for a club's name in two short lines, before it is all ellipsis.
    const team = SakhninTokens.space16 + SakhninTokens.space4;
    // The crest and the gap after it stay the same size whatever the text size.
    const crest = _crest + SakhninTokens.space2;
    return _Grid._(scale: scale, full: width >= (fixed + team) * scale + crest);
  }

  static const _position = SakhninTokens.space6 + SakhninTokens.space1;
  static const _stat = SakhninTokens.space6 + SakhninTokens.tifoGutter;
  static const _goals = SakhninTokens.space12;
  static const _wide = SakhninTokens.space8 + SakhninTokens.space1;

  /// The text size, as a factor of the default.
  final double scale;

  /// Whether played, the goals and the goal difference have columns of their own.
  final bool full;

  double get position => _position * scale;
  double get stat => _stat * scale;
  double get goals => _goals * scale;
  double get wide => _wide * scale;
}

/// Goals for and against as the league prints them, "31–12".
///
/// Lay it out left to right: the dash is neutral to the bidi algorithm, and in an Arabic
/// paragraph the two numbers would swap ends — a team's record read backwards.
String _goals(StandingRow row) => '${row.goalsFor}–${row.goalsAgainst}';

/// The table: a white card holding the column heads and the rows, a hairline between each
/// two, the club's row washed in the club's red, and — when the league has taken points
/// from anyone — a box of notes under the rows saying whose and how many.
class _Table extends StatelessWidget {
  const _Table({required this.rows, required this.grid});

  final List<StandingRow> rows;
  final _Grid grid;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    final day = theme.brightness == Brightness.light;
    final rule = Divider(height: 1, thickness: 1, color: colours.border);
    final deducted = [
      for (final row in rows)
        if (row.pointsDeducted > 0) row,
    ];

    return Card(
      clipBehavior: Clip.antiAlias,
      shape: RoundedRectangleBorder(
        borderRadius: const BorderRadius.all(
          Radius.circular(SakhninTokens.radiusXl),
        ),
        side: BorderSide(color: colours.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _HeaderRow(grid: grid),
          for (final row in rows) ...[
            rule,
            if (row.isClub)
              // The club's row: the red's palest wash by day, its deepest at night, so
              // the red figures on it stay legible in both.
              ColoredBox(
                key: clubStandingKey,
                color: day
                    ? SakhninTokens.red50
                    : SakhninTokens.red900.withValues(alpha: 0.6),
                child: _StandingRowTile(row: row, grid: grid),
              )
            else
              _StandingRowTile(row: row, grid: grid),
          ],
          // The table's points already count a deduction; the notes say whose and how
          // many, so a total that looks short is explained under it.
          if (deducted.isNotEmpty)
            Container(
              margin: const EdgeInsetsDirectional.fromSTEB(
                SakhninTokens.space3,
                SakhninTokens.space1,
                SakhninTokens.space3,
                SakhninTokens.space3,
              ),
              padding: const EdgeInsetsDirectional.all(SakhninTokens.space3),
              decoration: BoxDecoration(
                color: theme.colorScheme.onSurface.withValues(alpha: 0.04),
                borderRadius: const BorderRadius.all(
                  Radius.circular(SakhninTokens.radiusMd),
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    l10n.standingsNotes,
                    style: theme.textTheme.labelLarge?.copyWith(
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: SakhninTokens.space1),
                  for (final row in deducted)
                    Text(
                      '* ${l10n.standingsDeduction(row.teamName, row.pointsDeducted)}',
                      style: theme.textTheme.bodySmall?.copyWith(
                        color: colours.onSurfaceMuted,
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

class _HeaderRow extends StatelessWidget {
  const _HeaderRow({required this.grid});

  final _Grid grid;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final style = theme.textTheme.labelMedium?.copyWith(
      color: SakhninColours.of(context).onSurfaceMuted,
    );

    Widget cell(String text, double width, {TextDirection? direction}) =>
        SizedBox(
          width: width,
          child: Text(
            text,
            textAlign: TextAlign.center,
            textDirection: direction,
            maxLines: 1,
            softWrap: false,
            style: style,
          ),
        );

    // Silent to a screen reader: every row says what its figures are in full, so the
    // short heads would only be noise between them.
    return ExcludeSemantics(
      child: Padding(
        padding: const EdgeInsetsDirectional.symmetric(
          horizontal: SakhninTokens.space3,
          vertical: SakhninTokens.space3,
        ),
        child: Row(
          children: [
            cell('#', grid.position),
            const SizedBox(width: SakhninTokens.space2),
            // Over the crests as well as the names: the crest is the start of the team.
            Expanded(
              child: Text(
                l10n.tableTeam,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: style,
              ),
            ),
            if (grid.full) ...[
              cell(l10n.tablePlayedShort, grid.stat),
              cell(l10n.tableGoals, grid.goals),
              // "+/-" is all neutral characters, so in an Arabic or Hebrew paragraph the
              // bidi algorithm turns it into "-/+". It heads a column of signed numbers
              // that are themselves laid out left to right, and so is it.
              cell(
                l10n.tableDiffShort,
                grid.wide,
                direction: TextDirection.ltr,
              ),
            ],
            cell(l10n.tablePointsShort, grid.wide),
          ],
        ),
      ),
    );
  }
}

class _StandingRowTile extends StatelessWidget {
  const _StandingRowTile({required this.row, required this.grid});

  final StandingRow row;
  final _Grid grid;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    // The club's row is set in the club's red throughout, as the website sets it.
    final ink = row.isClub ? colours.brandPrimary : theme.colorScheme.onSurface;
    final muted = row.isClub ? colours.brandPrimary : colours.onSurfaceMuted;
    // A signed number is a left-to-right construct even inside Arabic text.
    final difference = row.goalDifference > 0
        ? '+${row.goalDifference}'
        : '${row.goalDifference}';

    TextStyle figures(Color colour, {FontWeight? weight}) =>
        rowFigures(colour).copyWith(
          fontSize: SakhninTokens.fontSizeBodySm,
          height: SakhninTokens.lineHeightBodySm / SakhninTokens.fontSizeBodySm,
          fontWeight: weight ?? FontWeight.w500,
        );

    // Forced left to right, and scaled down rather than clipped should a three-figure
    // goal tally outgrow its column.
    Widget figure(String text, double width) => SizedBox(
      width: width,
      child: FittedBox(
        fit: BoxFit.scaleDown,
        child: Text(
          text,
          textDirection: TextDirection.ltr,
          textAlign: TextAlign.center,
          maxLines: 1,
          softWrap: false,
          style: figures(muted),
        ),
      ),
    );

    // The full name, never the short one: "חיפה" alone could be either of two clubs. Two
    // lines where it needs them, as the website wraps it.
    final name = Text(
      row.teamName,
      maxLines: 2,
      overflow: TextOverflow.ellipsis,
      style: theme.textTheme.bodyMedium?.copyWith(
        color: ink,
        fontWeight: row.isClub ? FontWeight.w800 : FontWeight.w500,
        height: 1.25,
      ),
    );

    // Without their columns, the figures read as a line under the name — "P 13  Goals
    // 31–12  +/- +10", with the column heads' own words — that wraps between figures and
    // never inside one. Each is its own piece, so the goals and the goal difference can be
    // laid out left to right like their columns while their heads follow the language.
    final small = theme.textTheme.labelSmall?.copyWith(
      color: muted,
      fontFeatures: const [FontFeature.tabularFigures()],
    );
    final team = grid.full
        ? name
        : Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              name,
              Wrap(
                spacing: SakhninTokens.space3,
                children: [
                  Text('${l10n.tablePlayedShort} ${row.played}', style: small),
                  // A wrap of its own, so at the largest sizes the figures drop under
                  // their head instead of running off the row.
                  Wrap(
                    spacing: SakhninTokens.space1,
                    children: [
                      Text(l10n.tableGoals, style: small),
                      Text(
                        _goals(row),
                        textDirection: TextDirection.ltr,
                        style: small,
                      ),
                    ],
                  ),
                  Text(
                    '${l10n.tableDiffShort} $difference',
                    textDirection: TextDirection.ltr,
                    style: small,
                  ),
                ],
              ),
            ],
          );

    final deduction = row.pointsDeducted > 0
        ? l10n.standingsDeduction(row.teamName, row.pointsDeducted)
        : null;

    // A container, so each row is a stop of its own. Without it every row's sentence merged
    // into one node and a screen reader read the whole table in a single breath.
    return Semantics(
      container: true,
      label: [
        l10n.standingsRowSemantics(
          row.position,
          row.teamName,
          row.points,
          row.played,
          row.won,
          row.drawn,
          row.lost,
          difference,
        ),
        ?deduction,
      ].join(' '),
      excludeSemantics: true,
      child: Padding(
        padding: const EdgeInsetsDirectional.symmetric(
          horizontal: SakhninTokens.space3,
          vertical: SakhninTokens.space3,
        ),
        child: Row(
          children: [
            SizedBox(
              width: grid.position,
              child: Text(
                '${row.position}',
                textAlign: TextAlign.center,
                maxLines: 1,
                softWrap: false,
                style: figures(ink, weight: FontWeight.w700),
              ),
            ),
            const SizedBox(width: SakhninTokens.space2),
            TeamCrest(team: row.team, size: _crest),
            const SizedBox(width: SakhninTokens.space2),
            Expanded(child: team),
            if (grid.full) ...[
              figure('${row.played}', grid.stat),
              figure(_goals(row), grid.goals),
              // Forced left to right. Without it the bidi algorithm moves the sign to the
              // far end in Arabic: +10 rendered as "10+", which reads as a different number.
              figure(difference, grid.wide),
            ],
            SizedBox(
              width: grid.wide,
              child: Text.rich(
                TextSpan(
                  text: '${row.points}',
                  children: [
                    // Points the league took away, marked as the note under the table is.
                    if (deduction != null)
                      TextSpan(
                        text: '*',
                        style: figures(muted, weight: FontWeight.w700),
                      ),
                  ],
                ),
                textAlign: TextAlign.center,
                textDirection: TextDirection.ltr,
                maxLines: 1,
                softWrap: false,
                style: rowFigures(ink),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// The club's last five, beside its crest, as a short run of tifo cards.
///
/// Each card carries its letter in the app's language — ف/ت/خ in Arabic — so the colour
/// never carries the meaning alone, and a screen reader hears the results as words.
class _Form extends StatelessWidget {
  const _Form({required this.club});

  final StandingRow club;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    final shown = club.recentForm.take(5).toList();
    // The cards grow with the text, so the letter on each stays inside it.
    final tile = MediaQuery.textScalerOf(context).scale(SakhninTokens.iconMd);

    (Color, String, String) look(String result) => switch (result) {
      'W' => (colours.formWin, l10n.tableWonShort, l10n.resultWin),
      'D' => (colours.formDraw, l10n.tableDrawnShort, l10n.resultDraw),
      _ => (colours.formLoss, l10n.tableLostShort, l10n.resultLoss),
    };

    return Semantics(
      label: '${l10n.tableForm}: ${shown.map((r) => look(r).$3).join(', ')}',
      excludeSemantics: true,
      // One line that shrinks rather than breaks: five results read as a run, and on a
      // narrow phone at large text the run is still legible a little smaller.
      child: FittedBox(
        fit: BoxFit.scaleDown,
        alignment: AlignmentDirectional.centerStart,
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            TeamCrest(team: club.team, size: _crest),
            const SizedBox(width: SakhninTokens.space2),
            Text(
              l10n.tableForm,
              style: theme.textTheme.labelLarge?.copyWith(
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(width: SakhninTokens.space3),
            for (final (i, result) in shown.indexed) ...[
              if (i > 0) const SizedBox(width: SakhninTokens.space1),
              Container(
                width: tile,
                height: tile,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: look(result).$1,
                  borderRadius: const BorderRadius.all(
                    Radius.circular(SakhninTokens.radiusSm),
                  ),
                ),
                child: Text(
                  look(result).$2,
                  style: theme.textTheme.labelMedium?.copyWith(
                    color: SakhninTokens.white,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
