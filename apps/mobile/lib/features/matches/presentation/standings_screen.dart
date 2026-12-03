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
import '../../../l10n/app_localizations.dart';
import '../data/standing.dart';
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

/// The league table, laid out the way the club's first app laid it out: the competition
/// centred over the grid, quiet alternating rows, and the club's own row filled with its
/// red.
///
/// One screen, no horizontal scroll: position, team, played, goals for and against, goal
/// difference and points fit a 360-point phone with the team names still readable. The
/// five-match form guide sits on its own strip for the club — the one team whose form a
/// supporter opens this table already caring about. It loads itself, keeps the four
/// states and refreshes on a pull, so it works as a tab's body or a route's.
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

  /// A first load and a retry show the loading state; a pull to refresh keeps the table on
  /// screen under the indicator.
  Future<void> _load({bool refreshing = false}) async {
    if (!refreshing) {
      setState(() {
        _loading = true;
        _error = null;
      });
    }
    try {
      final locale = Localizations.localeOf(context).languageCode;
      final table = await ref.read(matchesRepositoryProvider).standings(locale);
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
      onRefresh: () => _load(refreshing: true),
      child: ListView(
        // Pullable even when the table is shorter than the screen.
        physics: const AlwaysScrollableScrollPhysics(),
        padding: EdgeInsetsDirectional.fromSTEB(
          SakhninTokens.space4,
          SakhninTokens.space2,
          SakhninTokens.space4,
          SakhninTokens.space6 + MediaQuery.paddingOf(context).bottom,
        ),
        children: [
          _LeagueHeader(
            competition: table.competition ?? l10n.standingsTitle,
            season: table.season,
          ),
          // The club's last five, read at a glance before the grid of numbers.
          if (club != null && club.recentForm.isNotEmpty) ...[
            const SizedBox(height: SakhninTokens.space3),
            Center(child: _Form(results: club.recentForm)),
          ],
          const SizedBox(height: SakhninTokens.space4),
          LayoutBuilder(
            builder: (context, constraints) {
              final grid = _Grid.of(context, constraints.maxWidth);
              return Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  _HeaderRow(grid: grid),
                  _Rows(rows: table.rows, grid: grid),
                ],
              );
            },
          ),
        ],
      ),
    );
  }
}

/// The competition, small and centred over the table, with the season under it.
///
/// A trophy outline stands where the first app showed the league's badge: the API has no
/// league badge, and the club's crest would claim a competition that is not the club's.
class _LeagueHeader extends StatelessWidget {
  const _LeagueHeader({required this.competition, this.season});

  final String competition;
  final String? season;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final muted = SakhninColours.of(context).onSurfaceMuted;
    return Semantics(
      header: true,
      child: Column(
        children: [
          Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                Icons.emoji_events_outlined,
                size: SakhninTokens.iconSm,
                color: muted,
              ),
              const SizedBox(width: SakhninTokens.space2),
              Flexible(
                child: Text(
                  competition,
                  textAlign: TextAlign.center,
                  style: theme.textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ],
          ),
          if (season != null)
            Text(
              season!,
              style: theme.textTheme.bodySmall?.copyWith(color: muted),
            ),
        ],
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
    // Room for a short club name at the least, before it is all ellipsis.
    const team = SakhninTokens.space16;
    return _Grid._(scale: scale, full: width >= (fixed + team) * scale);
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

/// The rows: every second one on a quiet fill so the eye can follow a line across, and the
/// club's own row filled with its red.
class _Rows extends StatelessWidget {
  const _Rows({required this.rows, required this.grid});

  final List<StandingRow> rows;
  final _Grid grid;

  static const _radius = BorderRadius.all(
    Radius.circular(SakhninTokens.radiusMd),
  );

  @override
  Widget build(BuildContext context) {
    // A wash of the page's own ink, so it is quiet on concrete by day and on stand black at
    // night alike.
    final quiet = Theme.of(
      context,
    ).colorScheme.onSurface.withValues(alpha: 0.05);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final (i, row) in rows.indexed)
          if (row.isClub)
            // The club's row is lit: the club's red with its figures in the field's white.
            // It is the row a supporter's eye goes looking for, and the field's theme makes
            // everything on it legible without the row choosing a colour.
            LitField(
              borderRadius: _radius,
              depth: 0.5,
              child: _StandingRowTile(row: row, grid: grid),
            )
          else
            DecoratedBox(
              decoration: BoxDecoration(
                color: i.isOdd ? quiet : null,
                borderRadius: _radius,
              ),
              child: _StandingRowTile(row: row, grid: grid),
            ),
      ],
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
    final style = theme.textTheme.labelSmall?.copyWith(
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
          vertical: SakhninTokens.space2,
        ),
        child: Row(
          children: [
            cell('#', grid.position),
            const SizedBox(width: SakhninTokens.space2),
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
    // Inside the club's lit row these are the field's white and its muted light.
    final ink = theme.colorScheme.onSurface;
    final muted = SakhninColours.of(context).onSurfaceMuted;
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

    final name = Text(
      row.teamShortName,
      // A second line when the figures have moved under the name and the text is large:
      // a club's name is worth more than an ellipsis.
      maxLines: grid.full ? 1 : 2,
      overflow: TextOverflow.ellipsis,
      style: theme.textTheme.bodyMedium?.copyWith(
        fontWeight: row.isClub ? FontWeight.w700 : FontWeight.w400,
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

    // A container, so each row is a stop of its own. Without it every row's sentence merged
    // into one node and a screen reader read the whole table in a single breath.
    return Semantics(
      container: true,
      label: l10n.standingsRowSemantics(
        row.position,
        row.teamShortName,
        row.points,
        row.played,
        row.won,
        row.drawn,
        row.lost,
        difference,
      ),
      excludeSemantics: true,
      child: Padding(
        padding: const EdgeInsetsDirectional.symmetric(
          horizontal: SakhninTokens.space3,
          vertical: SakhninTokens.space2,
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
              child: Text(
                '${row.points}',
                textAlign: TextAlign.center,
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

/// The club's last five, as a short run of tifo cards.
///
/// Each card carries its letter in the app's language — ف/ت/خ in Arabic — so the colour
/// never carries the meaning alone, and a screen reader hears the results as words.
class _Form extends StatelessWidget {
  const _Form({required this.results});

  final List<String> results;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    final shown = results.take(5).toList();
    // The cards grow with the text, so the letter on each stays inside it.
    final tile = MediaQuery.textScalerOf(context).scale(SakhninTokens.iconSm);

    (Color, String, String) look(String result) => switch (result) {
      'W' => (colours.formWin, l10n.tableWonShort, l10n.resultWin),
      'D' => (colours.formDraw, l10n.tableDrawnShort, l10n.resultDraw),
      _ => (colours.formLoss, l10n.tableLostShort, l10n.resultLoss),
    };

    return Semantics(
      label: '${l10n.tableForm}: ${shown.map((r) => look(r).$3).join(', ')}',
      excludeSemantics: true,
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            l10n.tableForm,
            style: theme.textTheme.labelMedium?.copyWith(
              color: colours.onSurfaceMuted,
            ),
          ),
          const SizedBox(width: SakhninTokens.space2),
          for (final (i, result) in shown.indexed) ...[
            if (i > 0) const SizedBox(width: SakhninTokens.tifoGutter),
            Container(
              width: tile,
              height: tile,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: look(result).$1,
                borderRadius: BorderRadius.circular(SakhninTokens.tifoRadius),
              ),
              child: Text(
                look(result).$2,
                style: theme.textTheme.labelSmall?.copyWith(
                  color: SakhninTokens.white,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}
