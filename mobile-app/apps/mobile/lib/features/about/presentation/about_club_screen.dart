// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../design_system/app_theme.dart';
import '../../../design_system/brand.dart';
import '../../../design_system/floodlight.dart';
import '../../../design_system/motion.dart';
import '../../../design_system/section_heading.dart';
import '../../../l10n/app_localizations.dart';
import '../../matches/presentation/matches_screen.dart';
import '../../matches/presentation/next_match.dart' show fieldCardShadow;
import '../../squad/presentation/squad_screen.dart';
import '../data/about_content.dart';

/// Opens a page that is not one of the app's own — a document, a season's record at the
/// Football Association, the website's contact form — and throws when it cannot.
///
/// Its answer is not whether the page opened. In the in-app browser url_launcher answers
/// false for one thing only: on iOS (url_launcher_ios 6.4), the supporter closed the
/// browser before the page had loaded. On Android (url_launcher_android 6.3) it never
/// answers false; it throws when nothing can open the page.
typedef LinkOpener = Future<bool> Function(Uri uri);

/// In the platform's in-app browser (Safari View Controller, Custom Tabs): over the app
/// rather than out of it, so closing it is coming back to the page. A provider so a test
/// can record what the page asked to open instead of opening anything.
final aboutLinkOpenerProvider = Provider<LinkOpener>(
  (ref) =>
      (uri) => launchUrl(uri, mode: LaunchMode.inAppBrowserView),
);

/// About the club, from the More sheet: the club website's About page, in the app.
///
/// The website's words ([AboutContent]) in the website's order — the opening, the story,
/// six seasons, the values, the academy, the community, the club's documents and a closing
/// call — set the way this app sets a page: the opening on the lit field, every section
/// under the shared heading, long text at a reading width. Nothing on it is the app's own
/// wording but its title.
///
/// Its links go to the app's own screens where the app has the thing itself (the squad,
/// the fixtures), and to the website or the Football Association in the in-app browser
/// where it does not — the first heard as buttons, the second as links to their pages. A
/// link that cannot be opened says so, rather than leaving the tap unanswered.
class AboutClubScreen extends ConsumerWidget {
  const AboutClubScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context)!;
    final content = aboutContentFor(Localizations.localeOf(context));
    final safe = MediaQuery.paddingOf(context);

    void open(Uri uri) => _openLink(context, ref, uri);
    void push(String title, Widget section) => Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => _SectionPage(title: title, child: section),
      ),
    );

    final sections = [
      _Opening(content: content),
      _Story(
        content: content,
        onSquad: () => push(l10n.squadTab, const SquadScreen()),
      ),
      _Timeline(content: content, onRecord: open),
      _Values(content: content),
      _Academy(content: content, onOpen: open),
      _Community(
        content: content,
        onMatches: () => push(l10n.fixturesTab, const MatchesScreen()),
      ),
      _Documents(content: content, onOpen: open),
      _Closing(content: content, onOpen: open),
    ];

    return Scaffold(
      appBar: AppBar(
        title: Text(l10n.aboutClubTitle),
        flexibleSpace: const LitField(depth: 0.4),
      ),
      // One child in a scroll view, not in a list. On Flutter 3.50, scrolling a list does
      // not refresh what a screen reader has of a child that has not changed, so the
      // reader kept the first screenful: the seasons and everything after them never
      // reached it, and what had scrolled away was still offered as on screen. A scroll
      // view refreshes it at every scroll and holds the whole page, the part off screen
      // marked hidden, so the reader can move on past the bottom of the screen.
      body: SingleChildScrollView(
        // A pushed screen has no rail under it, so the end of the page clears the home
        // indicator itself, and the sides a landscape notch.
        padding: EdgeInsets.fromLTRB(
          SakhninTokens.space4 + safe.left,
          SakhninTokens.space4,
          SakhninTokens.space4 + safe.right,
          SakhninTokens.space10 + safe.bottom,
        ),
        child: Center(
          child: ConstrainedBox(
            // A reading measure, as a story has: past the width at which this app stops
            // being a phone layout, lines run too long to find the next one.
            constraints: const BoxConstraints(
              maxWidth: SakhninTokens.breakpointMd,
            ),
            // One column, built at once: the sections cascade in as the page opens and
            // are settled by the time anyone scrolls to them, rather than each fading in
            // late under the thumb.
            //
            // Each heading, paragraph, picture and link is its own stop for a screen
            // reader, as on the website: left to merge, the page's plain words would
            // run together into one label as long as the page.
            child: Semantics(
              container: true,
              explicitChildNodes: true,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  for (final (i, section) in sections.indexed)
                    Entrance(index: i, child: section),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Opens [uri] through [aboutLinkOpenerProvider], and says so when it could not, rather
/// than leaving the tap unanswered.
///
/// Only an error is a failure. A false answer is the supporter closing the browser before
/// the page had loaded ([LinkOpener]): their choice, and nothing to tell them about, least
/// of all to try again.
Future<void> _openLink(BuildContext context, WidgetRef ref, Uri uri) async {
  // Read before the wait: by the time the platform answers the page may be gone.
  final messenger = ScaffoldMessenger.maybeOf(context);
  final failed = AppLocalizations.of(context)!.aboutLinkFailed;
  try {
    await ref.read(aboutLinkOpenerProvider)(uri);
  } catch (error) {
    debugPrint('About the club: $uri did not open: $error');
    messenger
      ?..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(content: Text(failed), behavior: SnackBarBehavior.floating),
      );
  }
}

/// The arrow the website's links carry: up and out, toward the reading end.
IconData _outward(BuildContext context) =>
    Directionality.of(context) == TextDirection.rtl
    ? Icons.north_west
    : Icons.north_east;

/// One of the app's sections pushed over the page under a header naming it, as the More
/// sheet opens the squad — so Back returns to where the supporter was reading.
class _SectionPage extends StatelessWidget {
  const _SectionPage({required this.title, required this.child});

  final String title;
  final Widget child;

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: Text(title),
      flexibleSpace: const LitField(depth: 0.4),
    ),
    body: child,
  );
}

// ---------------------------------------------------------------------------------------
// The opening
// ---------------------------------------------------------------------------------------

/// The opening: the club's name, the two-line headline and the sentence under it, then
/// the website's photograph of the stand — one card on the lit field, the one lit surface
/// on the page, as the next match is on Fixtures.
class _Opening extends StatelessWidget {
  const _Opening({required this.content});

  final AboutContent content;

  static const _radius = BorderRadius.all(
    Radius.circular(SakhninTokens.radiusXl),
  );

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: BoxDecoration(
      borderRadius: _radius,
      boxShadow: fieldCardShadow(context),
    ),
    child: LitField(
      borderRadius: _radius,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Stack(
            children: [
              // White, as on every lit hero: the asset's red horse is invisible on red.
              Positioned.fill(
                child: HorseWatermark(
                  opacity: 0.14,
                  size: 200,
                  tint: SakhninColours.of(context).onField,
                ),
              ),
              Padding(
                padding: const EdgeInsets.all(SakhninTokens.space5),
                child: _OpeningWords(content: content),
              ),
            ],
          ),
          _StandPhoto(caption: content.copy.fans),
        ],
      ),
    ),
  );
}

/// Built inside the field, so its words take the field's white and its muted tint.
class _OpeningWords extends StatelessWidget {
  const _OpeningWords({required this.content});

  final AboutContent content;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final muted = SakhninColours.of(context).onSurfaceMuted;
    final copy = content.copy;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          copy.club,
          style: theme.textTheme.labelLarge?.copyWith(
            color: muted,
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: SakhninTokens.space2),
        // One heading of two lines, as the website breaks it. The second is the one the
        // website sets apart in the club's red; on the red field it takes the field's own
        // second voice instead.
        Semantics(
          header: true,
          child: Text.rich(
            TextSpan(
              text: '${copy.line1}\n',
              children: [
                TextSpan(
                  text: copy.line2,
                  style: TextStyle(color: muted),
                ),
              ],
            ),
            style: theme.textTheme.displaySmall,
          ),
        ),
        const SizedBox(height: SakhninTokens.space3),
        Text(content.t.aboutSubtitle, style: theme.textTheme.bodyLarge),
      ],
    );
  }
}

/// The website's photograph of the stand, with its caption — the crest and the sentence —
/// across the foot of it.
///
/// The picture keeps its own proportion (3:2) and the website's crop, and the frame grows
/// rather than letting a caption at a large text size climb off the top of it. It is
/// announced once, as a picture with its description: the caption is that description word
/// for word, and hearing the same sentence twice is noise.
class _StandPhoto extends StatelessWidget {
  const _StandPhoto({required this.caption});

  final String caption;

  /// The scrim behind the caption, toward the stand's black, in two parts as the lead
  /// story's is: a fade of a fixed depth above the words, so they always start on the dark
  /// rather than partway up a gradient stretched to fit them, and a deepening under them.
  static final _fade = LinearGradient(
    begin: Alignment.topCenter,
    end: Alignment.bottomCenter,
    colors: [
      SakhninTokens.standPageDark.withValues(alpha: 0),
      SakhninTokens.standPageDark.withValues(alpha: 0.7),
    ],
  );
  static final _underWords = LinearGradient(
    begin: Alignment.topCenter,
    end: Alignment.bottomCenter,
    colors: [
      SakhninTokens.standPageDark.withValues(alpha: 0.7),
      SakhninTokens.standPageDark.withValues(alpha: 0.88),
    ],
  );

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return LayoutBuilder(
      builder: (context, constraints) => Semantics(
        // A node of its own, so "image" describes the picture and nothing around it.
        container: true,
        image: true,
        label: caption,
        child: ExcludeSemantics(
          child: Stack(
            children: [
              Positioned.fill(
                child: Image.asset(
                  BrandAsset.aboutHero,
                  fit: BoxFit.cover,
                  // The website's crop (`object-position: 45%`). Not directional: a
                  // photograph is not mirrored for a language.
                  alignment: const Alignment(-0.1, 0),
                ),
              ),
              ConstrainedBox(
                constraints: BoxConstraints(
                  minHeight: constraints.maxWidth * 2 / 3,
                ),
                child: Align(
                  alignment: Alignment.bottomCenter,
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      SizedBox(
                        height: SakhninTokens.space12,
                        child: DecoratedBox(
                          decoration: BoxDecoration(gradient: _fade),
                        ),
                      ),
                      DecoratedBox(
                        decoration: BoxDecoration(gradient: _underWords),
                        child: Padding(
                          padding: const EdgeInsetsDirectional.fromSTEB(
                            SakhninTokens.space4,
                            0,
                            SakhninTokens.space4,
                            SakhninTokens.space4,
                          ),
                          child: Row(
                            children: [
                              const Crest(size: SakhninTokens.iconLg),
                              const SizedBox(width: SakhninTokens.space3),
                              Expanded(
                                child: Text(
                                  caption,
                                  style: theme.textTheme.labelLarge,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------------------
// The sections
// ---------------------------------------------------------------------------------------

/// A section of the page: the website's small label over it, its heading with the
/// seat-row rule, the sentence under the heading where it has one, then what it holds.
///
/// The label keeps the website's words and number ("01 / Our story") but not its red: in
/// this world red owns whole fields, and a red line over every heading would spend it on
/// accents. A screen reader hears the label's name without the number, which only orders
/// the sections on the page.
class _Section extends StatelessWidget {
  const _Section({
    required this.name,
    required this.title,
    required this.children,
    this.number,
    this.intro,
  });

  final String? number;
  final String name;
  final String title;
  final String? intro;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final muted = SakhninColours.of(context).onSurfaceMuted;
    final number = this.number;
    final intro = this.intro;
    return Padding(
      // More room above a heading than below it: the heading belongs to what it opens.
      padding: const EdgeInsetsDirectional.only(top: SakhninTokens.space10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            number == null ? name : '$number / $name',
            semanticsLabel: name,
            style: theme.textTheme.labelMedium?.copyWith(
              color: muted,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: SakhninTokens.space1),
          Semantics(header: true, child: SectionHeading(title)),
          if (intro != null) ...[
            const SizedBox(height: SakhninTokens.space2),
            Text(
              intro,
              style: theme.textTheme.bodyMedium?.copyWith(color: muted),
            ),
          ],
          const SizedBox(height: SakhninTokens.space4),
          ...children,
        ],
      ),
    );
  }
}

/// 01 — the story: where the club comes from, the way to the squad, and what it is for.
class _Story extends StatelessWidget {
  const _Story({required this.content, required this.onSquad});

  final AboutContent content;
  final VoidCallback onSquad;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final copy = content.copy;
    final t = content.t;
    return _Section(
      number: '01',
      name: copy.story,
      title: copy.identity,
      children: [
        Text(t.aboutHistoryBody, style: theme.textTheme.bodyLarge),
        const SizedBox(height: SakhninTokens.space1),
        _Link(label: copy.team, onPressed: onSquad),
        const SizedBox(height: SakhninTokens.space4),
        Card(
          child: SeatRows(
            indent: _rowTextInset,
            endIndent: SakhninTokens.space4,
            children: [
              _Purpose(
                number: '01',
                title: t.aboutMissionTitle,
                body: t.aboutMissionBody,
              ),
              _Purpose(
                number: '02',
                title: t.aboutVisionTitle,
                body: t.aboutVisionBody,
              ),
            ],
          ),
        ),
      ],
    );
  }
}

/// 02 — six seasons, oldest first, down a rail: each its year, the season, what it was,
/// and its record at the Football Association.
class _Timeline extends StatelessWidget {
  const _Timeline({required this.content, required this.onRecord});

  final AboutContent content;
  final ValueChanged<Uri> onRecord;

  @override
  Widget build(BuildContext context) {
    final history = content.history;
    final seasons = content.milestones;
    return _Section(
      // The years it covers, as the website labels it — its first season's and its last's.
      number: '${seasons.first.year} — ${seasons.last.year}',
      name: history.label,
      title: history.title,
      intro: history.intro,
      children: [
        for (final (i, season) in seasons.indexed)
          _Season(
            milestone: season,
            history: history,
            first: i == 0,
            last: i == seasons.length - 1,
            onRecord: onRecord,
          ),
      ],
    );
  }
}

/// 03 — the club's four values, each with the website's mark for it.
class _Values extends StatelessWidget {
  const _Values({required this.content});

  final AboutContent content;

  @override
  Widget build(BuildContext context) {
    final t = content.t;
    // The website's marks (lucide Heart, Users, Shield, Target), drawn from the app's own
    // icon set.
    final values = [
      (
        Icons.favorite_border_rounded,
        t.aboutValuePrideTitle,
        t.aboutValuePrideBody,
      ),
      (
        Icons.people_outline_rounded,
        t.aboutValueUnityTitle,
        t.aboutValueUnityBody,
      ),
      (
        Icons.shield_outlined,
        t.aboutValueRespectTitle,
        t.aboutValueRespectBody,
      ),
      (
        Icons.track_changes_rounded,
        t.aboutValueExcellenceTitle,
        t.aboutValueExcellenceBody,
      ),
    ];
    return _Section(
      number: '03',
      name: content.copy.club,
      title: t.aboutValuesTitle,
      children: [
        Card(
          child: SeatRows(
            indent: _rowTextInset,
            endIndent: SakhninTokens.space4,
            children: [
              for (final (i, (icon, title, body)) in values.indexed)
                _Feature(
                  icon: icon,
                  title: title,
                  body: body,
                  number: '0${i + 1}',
                ),
            ],
          ),
        ),
      ],
    );
  }
}

/// 04 — the academy, and the way to ask about it.
class _Academy extends StatelessWidget {
  const _Academy({required this.content, required this.onOpen});

  final AboutContent content;
  final ValueChanged<Uri> onOpen;

  @override
  Widget build(BuildContext context) {
    final t = content.t;
    return _Section(
      number: '04',
      name: t.aboutAcademyTitle,
      title: content.copy.future,
      children: [
        Text(t.aboutAcademyBody, style: Theme.of(context).textTheme.bodyLarge),
        const SizedBox(height: SakhninTokens.space1),
        _Link(
          label: t.contacts,
          to: content.contactsPage,
          onPressed: () => onOpen(content.contactsPage),
        ),
      ],
    );
  }
}

/// 05 — the club in its community, and its ground, with the way to its matches.
class _Community extends StatelessWidget {
  const _Community({required this.content, required this.onMatches});

  final AboutContent content;
  final VoidCallback onMatches;

  @override
  Widget build(BuildContext context) {
    final t = content.t;
    return _Section(
      number: '05',
      name: t.aboutCommunityTitle,
      title: content.copy.together,
      children: [
        Card(
          child: SeatRows(
            indent: _rowTextInset,
            endIndent: SakhninTokens.space4,
            children: [
              _Feature(
                icon: Icons.people_outline_rounded,
                title: t.aboutCommunityTitle,
                body: t.aboutCommunityBody,
              ),
              _Feature(
                icon: Icons.track_changes_rounded,
                title: t.aboutStadiumTitle,
                body: t.aboutStadiumBody,
                link: _Link(label: content.copy.fixtures, onPressed: onMatches),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

/// 06 — the club's documents, the PDFs the website publishes.
class _Documents extends StatelessWidget {
  const _Documents({required this.content, required this.onOpen});

  final AboutContent content;
  final ValueChanged<Uri> onOpen;

  @override
  Widget build(BuildContext context) {
    final documents = content.documents;
    return _Section(
      number: '06',
      name: documents.label,
      title: documents.title,
      intro: documents.intro,
      children: [
        // A Card is a Material, so each row's press has somewhere to paint, and the clip
        // keeps the first and last rows' splashes inside its corners.
        Card(
          clipBehavior: Clip.antiAlias,
          child: SeatRows(
            indent: _rowTextInset,
            endIndent: SakhninTokens.space4,
            children: [
              _Document(
                title: documents.financialReport,
                note: documents.open,
                uri: AboutDocumentsCopy.financialReportUrl,
                onOpen: onOpen,
              ),
              _Document(
                title: documents.activity,
                note: documents.open,
                uri: AboutDocumentsCopy.activityUrl,
                onOpen: onOpen,
              ),
            ],
          ),
        ),
      ],
    );
  }
}

/// The closing call: the club's name, the invitation, and the way to get in touch.
class _Closing extends StatelessWidget {
  const _Closing({required this.content, required this.onOpen});

  final AboutContent content;
  final ValueChanged<Uri> onOpen;

  @override
  Widget build(BuildContext context) {
    final t = content.t;
    final page = content.contactsPage;
    void open() => onOpen(page);
    return _Section(
      name: content.copy.club,
      title: content.copy.join,
      children: [
        Text(t.aboutCtaBody, style: Theme.of(context).textTheme.bodyLarge),
        const SizedBox(height: SakhninTokens.space5),
        Align(
          alignment: AlignmentDirectional.centerStart,
          child: _WebLink(
            uri: page,
            label: t.contacts,
            onOpen: open,
            child: FilledButton.icon(
              onPressed: open,
              iconAlignment: IconAlignment.end,
              icon: Icon(_outward(context), size: SakhninTokens.iconSm),
              label: Text(t.contacts),
            ),
          ),
        ),
      ],
    );
  }
}

// ---------------------------------------------------------------------------------------
// Rows and links
// ---------------------------------------------------------------------------------------

/// The diameter of the tinted disc a row's mark sits in, and of the column a row's
/// number stands in, so every card's words start on one line.
const double _mark = SakhninTokens.space10;

/// Where a card row's words start: past the gutter, the mark and the gap. The seat-row
/// breaks begin here, so they underline words rather than marks.
const double _rowTextInset =
    SakhninTokens.space4 + _mark + SakhninTokens.space3;

/// The mission or the vision: its number where the squad sets a shirt number, then its
/// heading and its sentence.
///
/// The number is the website's ornament, set as quietly as it sets it, and silent to a
/// screen reader — it only counts two things.
class _Purpose extends StatelessWidget {
  const _Purpose({
    required this.number,
    required this.title,
    required this.body,
  });

  final String number;
  final String title;
  final String body;

  @override
  Widget build(BuildContext context) {
    final muted = SakhninColours.of(context).onSurfaceMuted;
    return Padding(
      padding: const EdgeInsets.all(SakhninTokens.space4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          ExcludeSemantics(
            child: SizedBox(
              width: _mark,
              // Scaled down rather than run into the words at a large text size.
              child: FittedBox(
                fit: BoxFit.scaleDown,
                child: ScoreboardFigure(
                  number,
                  compact: true,
                  colour: muted.withValues(alpha: 0.45),
                ),
              ),
            ),
          ),
          const SizedBox(width: SakhninTokens.space3),
          Expanded(
            child: _Words(title: title, body: body),
          ),
        ],
      ),
    );
  }
}

/// A value, the community or the ground: the website's mark in the club's tint, then its
/// heading and its sentence — and, where it has one, its number or its link.
class _Feature extends StatelessWidget {
  const _Feature({
    required this.icon,
    required this.title,
    required this.body,
    this.number,
    this.link,
  });

  final IconData icon;
  final String title;
  final String body;

  /// The website's ornament on a value, set quietly and silent to a screen reader.
  final String? number;

  final Widget? link;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final number = this.number;
    final link = this.link;
    return Padding(
      padding: const EdgeInsets.all(SakhninTokens.space4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // The mark is the heading's picture, not news of its own: the words say it.
          ExcludeSemantics(
            child: Container(
              width: _mark,
              height: _mark,
              decoration: BoxDecoration(
                color: scheme.primaryContainer,
                shape: BoxShape.circle,
              ),
              child: Icon(
                icon,
                size: SakhninTokens.iconSm,
                color: scheme.onPrimaryContainer,
              ),
            ),
          ),
          const SizedBox(width: SakhninTokens.space3),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                _Words(title: title, body: body, number: number),
                ?link,
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// A row's heading over its sentence, with a quiet number at the heading's end — heard
/// together, as one item.
class _Words extends StatelessWidget {
  const _Words({required this.title, required this.body, this.number});

  final String title;
  final String body;
  final String? number;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final muted = SakhninColours.of(context).onSurfaceMuted;
    final number = this.number;
    return MergeSemantics(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Text(
                  title,
                  style: theme.textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              if (number != null) ...[
                const SizedBox(width: SakhninTokens.space2),
                ExcludeSemantics(
                  child: Text(
                    number,
                    textDirection: TextDirection.ltr,
                    style: theme.textTheme.labelSmall?.copyWith(color: muted),
                  ),
                ),
              ],
            ],
          ),
          const SizedBox(height: SakhninTokens.space1),
          Text(body, style: theme.textTheme.bodyMedium?.copyWith(color: muted)),
        ],
      ),
    );
  }
}

/// One season on the rail: a dot on the line at its year, then the season, what it was,
/// what happened, and its record.
///
/// The year is a scoreboard figure in the page's ink, as the squad's shirt numbers are,
/// and the season — Latin digits and a slash — is laid out left to right in every
/// language: in a right-to-left line the bidi algorithm is free to reorder it.
class _Season extends StatelessWidget {
  const _Season({
    required this.milestone,
    required this.history,
    required this.first,
    required this.last,
    required this.onRecord,
  });

  final AboutMilestone milestone;
  final AboutHistoryCopy history;
  final bool first;
  final bool last;
  final ValueChanged<Uri> onRecord;

  /// The rail's column, at the reading start.
  static const double _rail = SakhninTokens.space6;
  static const double _dot = SakhninTokens.space3;
  static const double _line = SeatRowDivider.height;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    final season = milestone;
    // The dot sits level with the year, at whatever size the supporter reads at.
    final yearLine =
        MediaQuery.textScalerOf(
          context,
        ).scale(SakhninTokens.fontSizeScoreboardCompact) *
        SakhninTokens.lineHeightScoreboardCompact /
        SakhninTokens.fontSizeScoreboardCompact;
    final small = theme.textTheme.labelMedium?.copyWith(
      color: colours.onSurfaceMuted,
    );

    return Stack(
      children: [
        // The line runs from the season before to the season after, through this dot.
        if (!first)
          PositionedDirectional(
            start: (_rail - _line) / 2,
            top: 0,
            width: _line,
            height: yearLine / 2,
            child: ColoredBox(color: colours.border),
          ),
        if (!last)
          PositionedDirectional(
            start: (_rail - _line) / 2,
            top: yearLine / 2,
            bottom: 0,
            width: _line,
            child: ColoredBox(color: colours.border),
          ),
        PositionedDirectional(
          start: (_rail - _dot) / 2,
          top: (yearLine - _dot) / 2,
          width: _dot,
          height: _dot,
          child: DecoratedBox(
            decoration: BoxDecoration(
              color: theme.colorScheme.onSurface,
              shape: BoxShape.circle,
            ),
          ),
        ),
        Padding(
          padding: EdgeInsetsDirectional.only(
            start: _rail + SakhninTokens.space2,
            bottom: last ? 0 : SakhninTokens.space5,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // The season heard as one item — its year, its name, what happened — and
              // its record as the link after it.
              MergeSemantics(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    ScoreboardFigure('${season.year}', compact: true),
                    Wrap(
                      spacing: SakhninTokens.space1,
                      children: [
                        Text(history.season, style: small),
                        Directionality(
                          textDirection: TextDirection.ltr,
                          child: Text(season.season, style: small),
                        ),
                      ],
                    ),
                    const SizedBox(height: SakhninTokens.space2),
                    Text(
                      season.title,
                      style: theme.textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: SakhninTokens.space1),
                    Text(season.text, style: theme.textTheme.bodyMedium),
                  ],
                ),
              ),
              _Link(
                label: history.source,
                // Six links with the same words: each says which season it is the record
                // of, so a list of a screen's links is not six of the same.
                semanticsLabel: '${history.source} ${season.season}',
                to: season.record,
                onPressed: () => onRecord(season.record),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

/// One of the club's documents: what it is, what opening it does, and the arrow out.
///
/// A list row, so the whole row is the target, and a screen reader hears one link named by
/// the document, to its PDF.
class _Document extends StatelessWidget {
  const _Document({
    required this.title,
    required this.note,
    required this.uri,
    required this.onOpen,
  });

  final String title;
  final String note;
  final Uri uri;
  final ValueChanged<Uri> onOpen;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    void open() => onOpen(uri);
    return _WebLink(
      uri: uri,
      // The row's two lines, as the row itself would say them.
      label: '$title\n$note',
      onOpen: open,
      child: ListTile(
        onTap: open,
        leading: SizedBox(
          width: _mark,
          child: Icon(Icons.description_outlined, color: colours.brandPrimary),
        ),
        title: Text(
          title,
          style: theme.textTheme.titleMedium?.copyWith(
            fontWeight: FontWeight.w700,
          ),
        ),
        subtitle: Text(note),
        trailing: Icon(
          _outward(context),
          size: SakhninTokens.iconSm,
          color: colours.onSurfaceMuted,
        ),
      ),
    );
  }
}

/// One of the website's text links: its words in the club's red with the arrow toward the
/// reading end, at the start of the line.
///
/// Flush with the words above it, but never smaller than a full touch target; the words
/// wrap rather than run off at a large text size. A way to one of the app's own screens is
/// heard as a button named by its words. A way out of the app, given the page it opens as
/// [to], is heard as a link to that page ([_WebLink]), named by its words or by
/// [semanticsLabel] where the words alone do not say where it goes.
class _Link extends StatelessWidget {
  const _Link({
    required this.label,
    required this.onPressed,
    this.to,
    this.semanticsLabel,
  });

  final String label;
  final VoidCallback onPressed;

  /// The page outside the app that [onPressed] opens; null for one of the app's own
  /// screens.
  final Uri? to;

  final String? semanticsLabel;

  @override
  Widget build(BuildContext context) {
    final to = this.to;
    final Widget button = TextButton.icon(
      onPressed: onPressed,
      style: TextButton.styleFrom(padding: EdgeInsets.zero),
      iconAlignment: IconAlignment.end,
      icon: Icon(_outward(context), size: SakhninTokens.iconXs),
      label: Text(
        label,
        semanticsLabel: semanticsLabel,
        style: const TextStyle(fontWeight: FontWeight.w700),
      ),
    );
    return Align(
      alignment: AlignmentDirectional.centerStart,
      // Around the button, not the line, so what a screen reader outlines is what a
      // thumb can press.
      child: to == null
          ? button
          : _WebLink(
              uri: to,
              label: semanticsLabel ?? label,
              onOpen: onPressed,
              child: button,
            ),
    );
  }
}

/// A way out of the app, to [uri], heard as the link it is.
///
/// [child] — a text link, a document's row, the closing button — would be heard as a
/// button, and a screen reader keeps links apart: VoiceOver says "link" and gathers them in
/// its Links rotor, TalkBack offers them in its links menu. Android takes a node for a link
/// only when it carries its address and is not also a button, so [child]'s own semantics
/// are replaced rather than added to: one stop, named by [label], that a double tap opens
/// as a tap does.
class _WebLink extends StatelessWidget {
  const _WebLink({
    required this.uri,
    required this.label,
    required this.onOpen,
    required this.child,
  });

  final Uri uri;
  final String label;

  /// Opens [uri], as tapping [child] does.
  final VoidCallback onOpen;

  final Widget child;

  @override
  Widget build(BuildContext context) => Semantics(
    container: true,
    link: true,
    linkUrl: uri,
    label: label,
    onTap: onOpen,
    excludeSemantics: true,
    child: child,
  );
}
