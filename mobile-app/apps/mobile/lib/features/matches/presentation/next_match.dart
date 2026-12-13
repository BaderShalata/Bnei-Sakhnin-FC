// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/cache/crest_cache.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/brand.dart';
import '../../../design_system/floodlight.dart';
import '../../../design_system/motion.dart';
import '../../../l10n/app_localizations.dart';
import '../data/match.dart';
import 'countdown.dart';

/// A kick-off as a supporter reads it, in the app's language.
///
/// The day and month names are the language's own, and the digits are Western in every
/// locale, the way the club's own posters print them. intl's Arabic data writes
/// Arabic-Indic digits ("١٢:٤٨"), so they are folded back here rather than trusted. The
/// time is the 24-hour clock the league publishes.
abstract final class Kickoff {
  const Kickoff._();

  /// "السبت، 12 ديسمبر", "Sat, Dec 12".
  static String day(BuildContext context, DateTime at) =>
      westernDigits(DateFormat.MMMEd(_locale(context)).format(at));

  /// "20:00".
  static String time(BuildContext context, DateTime at) =>
      westernDigits(DateFormat.Hm(_locale(context)).format(at));

  /// "ديسمبر 2026", "December 2026": the heading over a month of fixtures.
  static String month(BuildContext context, DateTime at) =>
      westernDigits(DateFormat.yMMMM(_locale(context)).format(at));

  /// [text] with Arabic-Indic and Extended Arabic-Indic (Persian) digits replaced by
  /// Western ones: "١٢:٤٨" becomes "12:48". Everything else is left as it is.
  static String westernDigits(String text) {
    final units = text.codeUnits;
    if (!units.any(_isEasternDigit)) return text;
    return String.fromCharCodes([
      for (final unit in units)
        switch (unit) {
          >= 0x0660 && <= 0x0669 => 0x30 + unit - 0x0660,
          >= 0x06F0 && <= 0x06F9 => 0x30 + unit - 0x06F0,
          _ => unit,
        },
    ]);
  }

  static bool _isEasternDigit(int unit) =>
      (unit >= 0x0660 && unit <= 0x0669) || (unit >= 0x06F0 && unit <= 0x06F9);

  /// "12/10" — the day before the month, as the league prints it — for the narrow date
  /// column of a fixture row. Lay it out left to right: a run of digits and a slash is
  /// neutral to the bidi algorithm.
  static String dayMonth(DateTime at) => '${at.day}/${at.month}';

  static String _locale(BuildContext context) =>
      Localizations.localeOf(context).languageCode;
}

/// Scoreboard figures at list size, for a fixture row's scores and dates: the board's
/// Inter 800 with tabular digits, at the small heading size so a score sits level with the
/// team name beside it.
TextStyle rowFigures(Color colour) =>
    Scoreboard.compact(colour: colour).copyWith(
      fontSize: SakhninTokens.fontSizeHeadingSm,
      height:
          SakhninTokens.lineHeightHeadingSm / SakhninTokens.fontSizeHeadingSm,
    );

/// The words a screen reader hears for the two teams: the scoreline once there is one,
/// home first, and "home vs away" before.
String spokenTeams(AppLocalizations l10n, MatchView match) => match.hasScore
    ? l10n.scorelineSemantics(
        match.homeTeam.name,
        match.homeScore!,
        match.awayTeam.name,
        match.awayScore!,
      )
    : '${match.homeTeam.name} ${l10n.matchVersus} ${match.awayTeam.name}';

/// A round in the app's language.
///
/// The API passes on the live data feed's names for rounds, which are English in every
/// language: "Round 12" for the league ("Regular Season - 12" upstream), "Round of 32" and
/// "Quarter-finals" for a cup, "Relegation Round" once the league splits. The shapes the
/// club's competitions use are put into the app's language here, so an Arabic card does not
/// carry an English line under the competition's name. A name none of them matches is shown
/// as the feed gives it: a round named in English beats a round not named at all.
String? roundLabel(AppLocalizations l10n, String? round) {
  final text = round?.trim();
  if (text == null || text.isEmpty) return null;
  final league = _leagueRound.firstMatch(text);
  if (league != null) return l10n.matchRound(int.parse(league.group(1)!));
  final cup = _cupRound.firstMatch(text);
  if (cup != null) {
    final left = int.parse(cup.group(1)!);
    return left == 16 ? l10n.matchRoundOfSixteen : l10n.matchRoundOf(left);
  }
  if (_quarterFinal.hasMatch(text)) return l10n.matchQuarterFinal;
  if (_semiFinal.hasMatch(text)) return l10n.matchSemiFinal;
  if (_final.hasMatch(text)) return l10n.matchFinal;
  final split = _splitRound.firstMatch(text);
  if (split != null) {
    final group = split.group(1)!.toLowerCase() == 'championship'
        ? l10n.matchChampionshipRound
        : l10n.matchRelegationRound;
    final number = split.group(2);
    return number == null
        ? group
        : '$group · ${l10n.matchRound(int.parse(number))}';
  }
  return text;
}

final _leagueRound = RegExp(r'^Round (\d+)$', caseSensitive: false);
final _cupRound = RegExp(r'^Round of (\d+)$', caseSensitive: false);
final _quarterFinal = RegExp(r'^Quarter[- ]?finals?$', caseSensitive: false);
final _semiFinal = RegExp(r'^Semi[- ]?finals?$', caseSensitive: false);
final _final = RegExp(r'^Finals?$', caseSensitive: false);
final _splitRound = RegExp(
  r'^(Championship|Relegation) Round(?:\s*-\s*(\d+))?$',
  caseSensitive: false,
);

/// A team's crest on a white plate.
///
/// The plate, not the crest, is the design element: crests arrive in every palette and
/// most are drawn for white shirts, so a consistent white disc is what keeps two arbitrary
/// clubs looking like one fixture on the lit field. The club's own crest is the bundled
/// asset — a supporter at the stadium with no signal still sees their badge, and it is
/// never recoloured — and a missing or failed remote crest falls back to the team's
/// initial, never to a broken-image glyph.
///
/// Decorative: the team's name always sits beside or under it, so announcing the image as
/// well would cost a screen-reader user a stop and tell them nothing new.
class TeamCrest extends StatelessWidget {
  const TeamCrest({
    super.key,
    required this.team,
    this.size = SakhninTokens.iconXl,
  });

  final MatchTeam team;
  final double size;

  @override
  Widget build(BuildContext context) {
    final crestUrl = team.crestUrl;
    return Container(
      width: size,
      height: size,
      // A twelfth of the disc, so the shield clears the plate's rim at any size.
      padding: EdgeInsets.all(size / 12),
      decoration: const BoxDecoration(
        color: SakhninTokens.white,
        shape: BoxShape.circle,
      ),
      child: ExcludeSemantics(
        child: team.isClub
            ? Image.asset(
                BrandAsset.crest,
                fit: BoxFit.contain,
                excludeFromSemantics: true,
              )
            : crestUrl == null
            ? _Initial(team: team)
            // From the phone's crest cache once it has been seen (crestCacheManager): a
            // crest is fetched once per phone, not once per screen or per launch. Until
            // the first copy arrives the plate stands empty, rather than flashing the
            // initial for a moment before the badge replaces it.
            : CachedNetworkImage(
                imageUrl: crestUrl,
                cacheManager: crestCacheManager,
                fit: BoxFit.contain,
                fadeInDuration: MediaQuery.disableAnimationsOf(context)
                    ? Duration.zero
                    : SakhninTokens.durationFast,
                fadeOutDuration: Duration.zero,
                placeholder: (context, url) => const SizedBox.expand(),
                errorWidget: (context, url, error) => _Initial(team: team),
              ),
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
      child: FittedBox(
        fit: BoxFit.scaleDown,
        child: Text(
          // characters, not [0]: an Arabic or Hebrew letter can be more than one code
          // unit, and slicing by index would render half a glyph.
          trimmed.isEmpty ? '' : trimmed.characters.first,
          // Fixed ink on the fixed white plate — this pair never changes with the theme.
          style: Theme.of(
            context,
          ).textTheme.titleMedium?.copyWith(color: SakhninTokens.ink500),
        ),
      ),
    );
  }
}

/// The two teams on the scoreboard: crest plates and names, with the score — or "vs" —
/// between them.
///
/// The figures are their own widgets beside the teams, never one "2 – 1" string. The row
/// mirrors under RTL so the home side sits on the right; a single string would stay put
/// while the teams swapped sides, and an Arabic reader would see the result backwards —
/// the app reporting a defeat in a match the club won. Shared by the Matches tab's board
/// and the match screen's header, so the two cannot drift apart.
class ScoreboardTeams extends StatelessWidget {
  const ScoreboardTeams({super.key, required this.match});

  final MatchView match;

  static const double _crest = SakhninTokens.iconXl;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final muted = SakhninColours.of(context).onSurfaceMuted;

    final centre = match.hasScore
        ? Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              ScoreboardFigure('${match.homeScore}'),
              Padding(
                padding: const EdgeInsetsDirectional.symmetric(
                  horizontal: SakhninTokens.space2,
                ),
                child: ScoreboardFigure('–', colour: muted),
              ),
              ScoreboardFigure('${match.awayScore}'),
            ],
          )
        : Padding(
            padding: const EdgeInsetsDirectional.symmetric(
              horizontal: SakhninTokens.space3,
            ),
            child: Text(
              l10n.matchVersus,
              style: theme.textTheme.titleMedium?.copyWith(color: muted),
            ),
          );

    return Semantics(
      label: spokenTeams(l10n, match),
      excludeSemantics: true,
      child: LayoutBuilder(
        builder: (context, constraints) => Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: _TeamColumn(team: match.homeTeam, crest: _crest),
            ),
            // Centred on the crests rather than on the whole column, so the score stays
            // level with the badges when one name wraps onto a second line. The box lets
            // figures taller than a crest overflow it evenly instead of being clipped.
            //
            // It takes the figures' own width, measured intrinsically (three glyphs, so
            // the cost is nothing worth noticing): a Row gives its fixed children
            // unbounded width, and an overflow box left to size itself would take all of
            // it. And it never takes more than a third of the row. Scoreboard figures grow
            // with the supporter's text size; at double size on a narrow phone they would
            // squeeze the team names down to a letter each, so past that share they scale
            // down instead, and the names keep their room.
            ConstrainedBox(
              constraints: BoxConstraints(maxWidth: constraints.maxWidth / 3),
              child: SizedBox(
                height: _crest,
                child: IntrinsicWidth(
                  child: OverflowBox(
                    minHeight: 0,
                    maxHeight: double.infinity,
                    child: FittedBox(fit: BoxFit.scaleDown, child: centre),
                  ),
                ),
              ),
            ),
            Expanded(
              child: _TeamColumn(team: match.awayTeam, crest: _crest),
            ),
          ],
        ),
      ),
    );
  }
}

class _TeamColumn extends StatelessWidget {
  const _TeamColumn({required this.team, required this.crest});

  final MatchTeam team;
  final double crest;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        TeamCrest(team: team, size: crest),
        const SizedBox(height: SakhninTokens.space2),
        Text(
          team.name,
          textAlign: TextAlign.center,
          maxLines: 2,
          overflow: TextOverflow.ellipsis,
          style: theme.textTheme.titleMedium?.copyWith(
            // The club's own name by weight, never by a coloured strip.
            fontWeight: team.isClub ? FontWeight.w800 : FontWeight.w600,
          ),
        ),
      ],
    );
  }
}

/// A match in progress: a pulse, the minute in scoreboard figures, and the word.
///
/// A pulse, not a static word: "Live" that does not move reads as a label that was left
/// on. Half-time keeps a still dot — the match exists, nothing is moving.
class MatchLiveLine extends StatelessWidget {
  const MatchLiveLine({super.key, required this.match, this.compact = false});

  final MatchView match;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final ink = theme.colorScheme.onSurface;
    final halfTime = match.status == MatchStatus.halfTime;
    final minute = match.minute ?? 0;
    final word = halfTime ? l10n.matchHalfTime : l10n.matchLive;

    return Semantics(
      label: halfTime ? word : '$word, ${l10n.matchLiveMinute(minute)}',
      excludeSemantics: true,
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (halfTime)
            Container(
              width: SakhninTokens.space2,
              height: SakhninTokens.space2,
              decoration: BoxDecoration(shape: BoxShape.circle, color: ink),
            )
          else
            PulsingDot(color: ink),
          const SizedBox(width: SakhninTokens.space2),
          if (!halfTime) ...[
            Text(
              "$minute'",
              textDirection: TextDirection.ltr,
              style: compact
                  ? rowFigures(ink)
                  : Scoreboard.compact(colour: ink),
            ),
            const SizedBox(width: SakhninTokens.space2),
          ],
          Text(
            word,
            style:
                (compact
                        ? theme.textTheme.labelLarge
                        : theme.textTheme.titleMedium)
                    ?.copyWith(color: ink),
          ),
        ],
      ),
    );
  }
}

/// What the board says in its middle: how long until kick-off, or the match as it stands.
class _Centre extends StatelessWidget {
  const _Centre({
    required this.match,
    required this.now,
    required this.compact,
  });

  final MatchView match;
  final DateTime Function() now;
  final bool compact;

  @override
  Widget build(BuildContext context) => match.status.isInPlay
      ? MatchLiveLine(match: match, compact: compact)
      : Countdown(target: match.kickoffAt, now: now, compact: compact);
}

/// The soft shadow a red panel casts on the page by day: the light is overhead, so it falls
/// below the card, with a real offset and blur. At night a shadow is invisible on stand
/// black and the red is lift enough, so there is none.
List<BoxShadow>? fieldCardShadow(BuildContext context) =>
    Theme.of(context).brightness == Brightness.light
    ? [
        for (final shadow in SakhninTokens.elevation3Light)
          BoxShadow(
            color: shadow.color,
            offset: shadow.offset,
            blurRadius: shadow.blurRadius,
          ),
      ]
    : null;

/// [text] in capitals where the script has them — "LATEST", "VS" — and exactly as it is in
/// Arabic and Hebrew, which have no case.
String latinUpperCase(BuildContext context, String text) =>
    switch (Localizations.localeOf(context).languageCode) {
      'ar' || 'he' => text,
      _ => text.toUpperCase(),
    };

/// The next match on Fixtures: the countdown card, with what a supporter can do about it.
///
/// The club's first app opens Fixtures on the same red card as Home — a title, the four
/// digit boxes, and the two clubs on a pane of the field's light — so this is that card,
/// with the competition, the venue and the two actions underneath. Inset on the page with
/// the cards below it, not run on from the header.
///
/// One stop for a screen reader carries what, how long, who, when and where; the buttons
/// follow as stops of their own.
class NextMatchScoreboard extends StatelessWidget {
  const NextMatchScoreboard({
    super.key,
    required this.match,
    required this.onBuyTickets,
    required this.onOpenMatch,
    this.now = DateTime.now,
  });

  final MatchView match;
  final VoidCallback onBuyTickets;
  final VoidCallback onOpenMatch;

  /// The countdown's clock, injectable for tests.
  final DateTime Function() now;

  /// Pill buttons, as the reference cuts them; the field's theme gives them their colours.
  static const _pill = ButtonStyle(
    shape: WidgetStatePropertyAll(StadiumBorder()),
  );

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    return _NextMatchCard(
      child: Padding(
        padding: const EdgeInsetsDirectional.fromSTEB(
          SakhninTokens.space4,
          SakhninTokens.space4,
          SakhninTokens.space4,
          SakhninTokens.space5,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            MergeSemantics(
              child: _CardBody(match: match, now: now, details: true),
            ),
            const SizedBox(height: SakhninTokens.space4),
            // Side by side while they fit, stacked when a long translation or a large text
            // size would squeeze them.
            OverflowBar(
              alignment: MainAxisAlignment.center,
              overflowAlignment: OverflowBarAlignment.center,
              spacing: SakhninTokens.space2,
              overflowSpacing: SakhninTokens.space2,
              children: [
                // The first action, because the fixture a supporter is deciding about is
                // this one. Availability is checked on the tickets screen rather than here
                // — a greyed-out button with no explanation is worse than a screen that
                // says why.
                FilledButton.icon(
                  onPressed: onBuyTickets,
                  style: _pill,
                  icon: const Icon(Icons.confirmation_number_outlined),
                  label: Text(l10n.actionBuyTickets),
                ),
                OutlinedButton(
                  onPressed: onOpenMatch,
                  style: _pill,
                  child: Text(l10n.actionMatchDetails),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

/// The next match, at the top of Home.
///
/// The app opens on Home, so this is where most supporters first learn when the club next
/// plays: the club's first app's countdown card — a title, the four digit boxes, the two
/// clubs — and the whole card opens the match. It is not on the page at all when there is
/// no next match; between seasons the feed starts with its lead story.
class NextMatchStrip extends StatelessWidget {
  const NextMatchStrip({
    super.key,
    required this.match,
    required this.onOpenMatch,
    this.now = DateTime.now,
  });

  final MatchView match;
  final VoidCallback onOpenMatch;

  /// The countdown's clock, injectable for tests.
  final DateTime Function() now;

  @override
  Widget build(BuildContext context) => _NextMatchCard(
    pressable: true,
    // The ink inside the merge, not around it: a tap handler above a merged node lands on
    // a node of its own, and a screen reader then found a card it could read but not open.
    child: Material(
      type: MaterialType.transparency,
      child: MergeSemantics(
        child: Semantics(
          button: true,
          child: InkWell(
            onTap: onOpenMatch,
            child: Padding(
              padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
              child: _CardBody(match: match, now: now, details: false),
            ),
          ),
        ),
      ),
    ),
  );
}

/// The next-match card's silhouette, for a screen whose data is still on its way.
///
/// The field and the title from the first frame — most of the season there is a next
/// match, so the red arrives before the data does — with translucent boxes where the
/// figures go and a translucent pane where the clubs go. The data then fills in a card
/// that was already there. [withActions] adds the room the Fixtures card takes for its
/// details line and its two buttons.
class NextMatchCardSkeleton extends StatelessWidget {
  const NextMatchCardSkeleton({super.key, this.withActions = false});

  final bool withActions;

  @override
  Widget build(BuildContext context) {
    return ExcludeSemantics(
      child: _NextMatchCard(
        child: Padding(
          padding: EdgeInsetsDirectional.fromSTEB(
            SakhninTokens.space4,
            SakhninTokens.space4,
            SakhninTokens.space4,
            withActions ? SakhninTokens.space5 : SakhninTokens.space4,
          ),
          child: Builder(
            // Inside the field, so the placeholders take the field's light and type.
            builder: (context) {
              final theme = Theme.of(context);
              final light = SakhninColours.of(context).onField;
              return Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const _CardTitle(),
                  const SizedBox(height: SakhninTokens.space3),
                  const CountdownSkeleton(compact: true),
                  const SizedBox(height: SakhninTokens.space4),
                  const _PaneSkeleton(),
                  if (withActions) ...[
                    const SizedBox(height: SakhninTokens.space3),
                    _LineSkeleton(
                      style: theme.textTheme.bodySmall!,
                      width: SakhninTokens.space20 * 2,
                    ),
                    const SizedBox(height: SakhninTokens.space4),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        for (final (i, width) in const [
                          SakhninTokens.space20 * 2,
                          SakhninTokens.space20 + SakhninTokens.space10,
                        ].indexed) ...[
                          if (i > 0)
                            const SizedBox(width: SakhninTokens.space2),
                          // Narrower on a narrow phone rather than past its edge, as
                          // the buttons they stand in for are.
                          Flexible(
                            child: SizedBox(
                              width: width,
                              height: SakhninTokens.touchTargetMinimum,
                              child: DecoratedBox(
                                decoration: ShapeDecoration(
                                  color: light.withValues(alpha: 0.16),
                                  shape: const StadiumBorder(),
                                ),
                              ),
                            ),
                          ),
                        ],
                      ],
                    ),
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

/// The card both next-match surfaces sit on: a red panel inset on the page, rounded, with
/// a soft shadow by day.
class _NextMatchCard extends StatelessWidget {
  const _NextMatchCard({required this.child, this.pressable = false});

  final Widget child;

  /// Gives under the finger, for the card that is one tap target as a whole.
  final bool pressable;

  static const _radius = BorderRadius.all(
    Radius.circular(SakhninTokens.radiusXl),
  );

  @override
  Widget build(BuildContext context) {
    Widget card = DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: _radius,
        boxShadow: fieldCardShadow(context),
      ),
      child: LitField(borderRadius: _radius, child: child),
    );
    if (pressable) card = Pressable(child: card);
    return Padding(
      padding: const EdgeInsetsDirectional.fromSTEB(
        SakhninTokens.space4,
        SakhninTokens.space4,
        SakhninTokens.space4,
        0,
      ),
      child: card,
    );
  }
}

/// The card's words, built inside the field so they take its white and its muted tint:
/// the title, the countdown — or the minute, while the match is on — and the two clubs,
/// then on Fixtures the competition and the venue.
///
/// Read in that order as one stop: "Next match", how long, who, when, where.
class _CardBody extends StatelessWidget {
  const _CardBody({
    required this.match,
    required this.now,
    required this.details,
  });

  final MatchView match;
  final DateTime Function() now;

  /// The competition, round and venue line under the pane.
  final bool details;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final line = [
      match.competition,
      roundLabel(AppLocalizations.of(context)!, match.round),
      match.venueName,
    ].whereType<String>().where((part) => part.isNotEmpty).join(' · ');

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const _CardTitle(),
        const SizedBox(height: SakhninTokens.space3),
        Center(
          child: _Centre(match: match, now: now, compact: true),
        ),
        const SizedBox(height: SakhninTokens.space4),
        _ClubsPane(match: match),
        if (details && line.isNotEmpty) ...[
          const SizedBox(height: SakhninTokens.space3),
          Text(
            line,
            textAlign: TextAlign.center,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: theme.textTheme.bodySmall?.copyWith(
              color: SakhninColours.of(context).onSurfaceMuted,
            ),
          ),
        ],
      ],
    );
  }
}

/// "Next match", centred over the board in the field's muted tint, the way the club's first
/// app titles its card. It names the card for a screen reader too, as its first words.
class _CardTitle extends StatelessWidget {
  const _CardTitle();

  @override
  Widget build(BuildContext context) => Text(
    AppLocalizations.of(context)!.nextMatch,
    textAlign: TextAlign.center,
    maxLines: 1,
    overflow: TextOverflow.ellipsis,
    style: Theme.of(context).textTheme.titleMedium?.copyWith(
      color: SakhninColours.of(context).onSurfaceMuted,
    ),
  );
}

/// The two clubs on a pane of the field's own light: crest plates and names at either side,
/// and between them "VS" over the kick-off — or the score, once there is one.
///
/// The row mirrors under RTL so the home side sits on the right in Arabic, and the score's
/// figures are their own widgets inside it, never one "2 – 1" string: a single string would
/// stay put while the teams swapped sides, and an Arabic reader would see the result
/// backwards.
class _ClubsPane extends StatelessWidget {
  const _ClubsPane({required this.match});

  final MatchView match;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    final muted = colours.onSurfaceMuted;
    final day = Kickoff.day(context, match.kickoffAt);
    final time = Kickoff.time(context, match.kickoffAt);

    final centre = match.hasScore
        ? FittedBox(
            fit: BoxFit.scaleDown,
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                ScoreboardFigure('${match.homeScore}', compact: true),
                Padding(
                  padding: const EdgeInsetsDirectional.symmetric(
                    horizontal: SakhninTokens.space1,
                  ),
                  child: ScoreboardFigure('–', compact: true, colour: muted),
                ),
                ScoreboardFigure('${match.awayScore}', compact: true),
              ],
            ),
          )
        : Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                latinUpperCase(context, l10n.matchVersus),
                maxLines: 1,
                style: theme.textTheme.titleMedium?.copyWith(
                  color: muted,
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: SakhninTokens.space1),
              Text(
                day,
                textAlign: TextAlign.center,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: theme.textTheme.bodySmall?.copyWith(color: muted),
              ),
              Text(time, maxLines: 1, style: theme.textTheme.labelLarge),
            ],
          );

    return Semantics(
      label: match.hasScore
          ? spokenTeams(l10n, match)
          : '${spokenTeams(l10n, match)}\n$day · $time',
      excludeSemantics: true,
      child: DecoratedBox(
        decoration: BoxDecoration(
          // A pane of the field's light rather than a second card on it: the red shows
          // through, and the white words on it keep their contrast.
          color: colours.onField.withValues(alpha: 0.12),
          borderRadius: BorderRadius.circular(SakhninTokens.radiusLg),
        ),
        child: Padding(
          padding: const EdgeInsetsDirectional.all(SakhninTokens.space3),
          child: LayoutBuilder(
            builder: (context, constraints) => Row(
              children: [
                Expanded(child: _PaneClub(team: match.homeTeam)),
                // Never more than a third of the pane, so a long date or a score at a
                // large text size cannot squeeze the names down to a letter each.
                ConstrainedBox(
                  constraints: BoxConstraints(
                    maxWidth: constraints.maxWidth / 3,
                  ),
                  child: Padding(
                    padding: const EdgeInsetsDirectional.symmetric(
                      horizontal: SakhninTokens.space2,
                    ),
                    child: centre,
                  ),
                ),
                Expanded(child: _PaneClub(team: match.awayTeam)),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _PaneClub extends StatelessWidget {
  const _PaneClub({required this.team});

  final MatchTeam team;

  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    children: [
      TeamCrest(team: team),
      const SizedBox(height: SakhninTokens.space2),
      Text(
        team.name,
        textAlign: TextAlign.center,
        maxLines: 2,
        overflow: TextOverflow.ellipsis,
        style: Theme.of(context).textTheme.labelLarge?.copyWith(
          // The club's own name by weight, never by a coloured strip.
          fontWeight: team.isClub ? FontWeight.w800 : FontWeight.w600,
        ),
      ),
    ],
  );
}

/// The pane with nothing in it yet: the same pane, two plates and a line for each name, at
/// the size the clubs will take.
class _PaneSkeleton extends StatelessWidget {
  const _PaneSkeleton();

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final light = SakhninColours.of(context).onField;

    Widget club() => Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: SakhninTokens.iconXl,
          height: SakhninTokens.iconXl,
          decoration: BoxDecoration(
            color: light.withValues(alpha: 0.16),
            shape: BoxShape.circle,
          ),
        ),
        const SizedBox(height: SakhninTokens.space2),
        _LineSkeleton(
          style: theme.textTheme.labelLarge!,
          width: SakhninTokens.space16,
        ),
      ],
    );

    return DecoratedBox(
      decoration: BoxDecoration(
        color: light.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(SakhninTokens.radiusLg),
      ),
      child: Padding(
        padding: const EdgeInsetsDirectional.all(SakhninTokens.space3),
        child: Row(
          children: [
            Expanded(child: club()),
            const SizedBox(width: SakhninTokens.space16),
            Expanded(child: club()),
          ],
        ),
      ),
    );
  }
}

/// A translucent bar standing in for one line of text in [style]: the line's own height,
/// measured from an unseen line, so it follows the supporter's text size like the words it
/// stands in for.
class _LineSkeleton extends StatelessWidget {
  const _LineSkeleton({required this.style, required this.width});

  final TextStyle style;
  final double width;

  @override
  Widget build(BuildContext context) => Stack(
    alignment: Alignment.center,
    children: [
      Opacity(opacity: 0, child: Text('—', maxLines: 1, style: style)),
      SizedBox(
        width: width,
        height: SakhninTokens.space2,
        child: DecoratedBox(
          decoration: BoxDecoration(
            color: SakhninColours.of(context).onField.withValues(alpha: 0.16),
            borderRadius: BorderRadius.circular(SakhninTokens.radiusSm),
          ),
        ),
      ),
    ],
  );
}
