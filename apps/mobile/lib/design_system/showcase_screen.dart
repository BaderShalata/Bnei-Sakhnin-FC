// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../l10n/app_localizations.dart';
import '../main.dart';
import 'app_theme.dart';
import 'brand.dart';
import 'floodlight.dart';
import 'motion.dart';
import 'section_heading.dart';
import 'state_views.dart';

/// The design-system showcase.
///
/// Built **before** any feature screen, deliberately (DESIGN_SYSTEM.md §10). Design
/// sign-off happens against this, because fixing a design system after twenty screens
/// depend on it is how design systems die.
///
/// The language and theme switches at the top are the point, not decoration: RTL is not
/// something you verify once at the end. Every component here must be legible and
/// correctly mirrored in Arabic, Hebrew and English, in both themes, at 200% text size.
class ShowcaseScreen extends ConsumerWidget {
  const ShowcaseScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;

    return Scaffold(
      appBar: AppBar(title: Text(l10n.designSystemTitle)),
      body: ListView(
        padding: const EdgeInsets.all(SakhninTokens.space4),
        children: [
          const _Switchers(),
          const SizedBox(height: SakhninTokens.space6),

          _Section(
            title: l10n.sectionColour,
            child: Wrap(
              spacing: SakhninTokens.space2,
              runSpacing: SakhninTokens.space2,
              children: [
                _Swatch('red.500', SakhninTokens.red500, 'club red'),
                _Swatch('red.400', SakhninTokens.red400, 'dark theme'),
                _Swatch('red.600', SakhninTokens.red600, 'AAA on white'),
                _Swatch('field.top', colours.fieldTop, 'lacquer'),
                _Swatch('field.bottom', colours.fieldBottom, 'deep end'),
                _Swatch('stand.page', colours.page, 'the stand'),
                _Swatch('rail', colours.railSurface, ''),
                _Swatch('success', colours.success, ''),
                _Swatch('warning', colours.warning, ''),
                _Swatch('danger', theme.colorScheme.error, ''),
                _Swatch('info', colours.info, ''),
              ],
            ),
          ),

          // The world's own primitives, in both themes and all three languages like
          // everything else here. Nothing in this section loops, so the screen still
          // settles; the looping loaders live with the states at the end.
          _Section(title: l10n.sectionWorld, child: const _WorldDemo()),

          _Section(
            title: l10n.sectionImagery,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // The club's own photography under the mandatory scrim. Shown here so
                // sign-off covers text-over-imagery contrast in every locale and theme,
                // exactly like every other primitive on this screen.
                ClipRRect(
                  borderRadius: BorderRadius.circular(SakhninTokens.radiusLg),
                  child: SizedBox(
                    height: 120,
                    child: Stack(
                      fit: StackFit.expand,
                      children: [
                        PhotoBackdrop(
                          asset: BrandAsset.fansTifo,
                          scrimTop: SakhninTokens.red900.withValues(
                            alpha: 0.86,
                          ),
                          scrimBottom: SakhninTokens.surfaceBgDark.withValues(
                            alpha: 0.96,
                          ),
                        ),
                        Center(
                          child: Text(
                            'PhotoBackdrop — fans_tifo',
                            style: theme.textTheme.labelLarge?.copyWith(
                              color: SakhninTokens.white,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: SakhninTokens.space3),
                BrandHero(
                  image: BrandAsset.stadium,
                  child: Text(
                    'BrandHero — stadium',
                    style: theme.textTheme.labelLarge?.copyWith(
                      color: SakhninTokens.white,
                    ),
                  ),
                ),
              ],
            ),
          ),

          _Section(
            title: l10n.sectionTypography,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('display.lg', style: theme.textTheme.displayLarge),
                Text('heading.xl', style: theme.textTheme.headlineLarge),
                Text('heading.md', style: theme.textTheme.titleLarge),
                Text(
                  'body.lg — ${l10n.appTitle}',
                  style: theme.textTheme.bodyLarge,
                ),
                Text(
                  'body.md — ${l10n.appTitle}',
                  style: theme.textTheme.bodyMedium,
                ),
                Text('body.sm', style: theme.textTheme.bodySmall),
                Text('label.md', style: theme.textTheme.labelMedium),
                // Tabular figures: proportional digits cause visible jitter in a
                // live-updating scoreline.
                Text('0123456789  2 – 1', style: theme.textTheme.displayMedium),
              ],
            ),
          ),

          _Section(
            title: l10n.sectionSpacing,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                for (final (label, value) in const [
                  ('space.1', SakhninTokens.space1),
                  ('space.2', SakhninTokens.space2),
                  ('space.4', SakhninTokens.space4),
                  ('space.6', SakhninTokens.space6),
                  ('space.8', SakhninTokens.space8),
                ])
                  Padding(
                    padding: const EdgeInsets.only(
                      bottom: SakhninTokens.space1,
                    ),
                    child: Row(
                      children: [
                        SizedBox(
                          width: 72,
                          child: Text(
                            label,
                            style: theme.textTheme.labelMedium,
                          ),
                        ),
                        Container(
                          width: value,
                          height: SakhninTokens.space3,
                          color: theme.colorScheme.primary,
                        ),
                      ],
                    ),
                  ),
              ],
            ),
          ),

          _Section(
            title: l10n.sectionRadius,
            child: Wrap(
              spacing: SakhninTokens.space2,
              runSpacing: SakhninTokens.space2,
              children: [
                for (final (label, value) in const [
                  ('sm', SakhninTokens.radiusSm),
                  ('md', SakhninTokens.radiusMd),
                  ('lg', SakhninTokens.radiusLg),
                  ('xl', SakhninTokens.radiusXl),
                ])
                  Container(
                    width: 64,
                    height: 64,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: colours.surfaceRaised,
                      border: Border.all(color: colours.border),
                      borderRadius: BorderRadius.circular(value),
                    ),
                    child: Text(label, style: theme.textTheme.labelMedium),
                  ),
              ],
            ),
          ),

          _Section(
            title: l10n.sectionTouchTargets,
            child: Row(
              children: [
                // 48x48 minimum regardless of the icon inside — one-handed, in a crowd,
                // at a stadium.
                Container(
                  width: SakhninTokens.touchTargetMinimum,
                  height: SakhninTokens.touchTargetMinimum,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    border: Border.all(color: theme.colorScheme.primary),
                    borderRadius: BorderRadius.circular(SakhninTokens.radiusMd),
                  ),
                  child: Icon(Icons.favorite, size: SakhninTokens.iconMd),
                ),
                const SizedBox(width: SakhninTokens.space3),
                Expanded(
                  child: Text(
                    l10n.touchTargetNote,
                    style: theme.textTheme.bodySmall,
                  ),
                ),
              ],
            ),
          ),

          _Section(title: l10n.sectionMotion, child: const _MotionDemo()),

          // Every feature must ship these four. Listing them here makes their absence in a
          // feature screen an obvious omission rather than an oversight nobody named.
          _Section(
            title: l10n.sectionStates,
            child: Column(
              children: [
                const LoadingView(),
                const SizedBox(height: SakhninTokens.space3),
                // The skeleton beside the loader: cards cut from the placeholder, a quiet
                // wave of lit cards stepping across.
                const SkeletonCard(),
                const SizedBox(height: SakhninTokens.space3),
                const EmptyView(),
                const SizedBox(height: SakhninTokens.space3),
                ErrorView(onRetry: () {}),
                const SizedBox(height: SakhninTokens.space3),
                OfflineView(onRetry: () {}),
              ],
            ),
          ),

          const SizedBox(height: SakhninTokens.space10),
        ],
      ),
    );
  }
}

class _Switchers extends ConsumerWidget {
  const _Switchers();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context)!;
    final locale = ref.watch(localeProvider);
    final mode = ref.watch(themeModeProvider);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          l10n.languageLabel,
          style: Theme.of(context).textTheme.labelMedium,
        ),
        const SizedBox(height: SakhninTokens.space2),
        Wrap(
          spacing: SakhninTokens.space2,
          children: [
            for (final (code, label) in const [
              ('ar', 'العربية'),
              ('he', 'עברית'),
              ('en', 'English'),
            ])
              ChoiceChip(
                label: Text(label),
                selected: locale?.languageCode == code,
                onSelected: (_) =>
                    ref.read(localeProvider.notifier).state = Locale(code),
              ),
          ],
        ),
        const SizedBox(height: SakhninTokens.space3),
        SegmentedButton<ThemeMode>(
          segments: [
            ButtonSegment(value: ThemeMode.light, label: Text(l10n.themeLight)),
            ButtonSegment(value: ThemeMode.dark, label: Text(l10n.themeDark)),
          ],
          selected: {mode == ThemeMode.system ? ThemeMode.light : mode},
          onSelectionChanged: (s) =>
              ref.read(themeModeProvider.notifier).state = s.first,
        ),
      ],
    );
  }
}

/// Floodlight & Tifo, primitive by primitive: the lit header with the scoreboard on it,
/// buttons on the field and on the stand, seat rows, and a tifo of the horse that turns —
/// and kicks — on demand.
class _WorldDemo extends StatefulWidget {
  const _WorldDemo();

  @override
  State<_WorldDemo> createState() => _WorldDemoState();
}

class _WorldDemoState extends State<_WorldDemo>
    with SingleTickerProviderStateMixin {
  /// Small enough to fit a 320-point phone inside the showcase's padding.
  static const _grid = TifoGrid(columns: 24, rows: 15);

  /// Starts finished, so the horse is on show; the button plays the turn from blank.
  late final AnimationController _turn = AnimationController(
    vsync: this,
    duration: Motion.introShort,
    value: 1,
  );

  /// The leg holds while the cards turn, swings through as the last of them land, and
  /// comes back down: the kick, as a group transform on the leg's cards.
  late final Animation<double> _kick = TweenSequence<double>([
    TweenSequenceItem(tween: ConstantTween<double>(0), weight: 55),
    TweenSequenceItem(
      tween: Tween<double>(
        begin: 0,
        end: -0.55,
      ).chain(CurveTween(curve: Curves.easeOutCubic)),
      weight: 20,
    ),
    TweenSequenceItem(
      tween: Tween<double>(
        begin: -0.55,
        end: 0,
      ).chain(CurveTween(curve: Curves.easeInOutCubic)),
      weight: 25,
    ),
  ]).animate(_turn);

  late final Future<TifoSilhouette> _horse = TifoSilhouette.fromAsset(
    BrandAsset.horse,
    columns: _grid.columns,
    rows: _grid.rows,
    region: Rect.fromLTWH(1, 1, _grid.columns - 2.0, _grid.rows - 2.0),
  );

  @override
  void dispose() {
    _turn.dispose();
    super.dispose();
  }

  void _play() {
    if (MediaQuery.disableAnimationsOf(context)) {
      _turn.value = 1;
    } else {
      _turn.forward(from: 0);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final xl = BorderRadius.circular(SakhninTokens.radiusXl);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          'LitField — header, scoreboard',
          style: theme.textTheme.labelMedium,
        ),
        const SizedBox(height: SakhninTokens.space2),
        LitField(
          borderRadius: xl,
          seatRows: true,
          padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
          child: Builder(
            // Built inside the field, so it reads the field's theme: white text, white
            // icons, a white-card button.
            builder: (context) {
              final field = Theme.of(context);
              return Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      const Crest(size: 32),
                      const SizedBox(width: SakhninTokens.space2),
                      Expanded(
                        child: Text(
                          l10n.appTitle,
                          style: field.textTheme.headlineMedium,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                      const Icon(Icons.account_circle_outlined),
                    ],
                  ),
                  const SizedBox(height: SakhninTokens.space6),
                  FittedBox(
                    fit: BoxFit.scaleDown,
                    child: Row(
                      children: [
                        for (final (value, unit) in [
                          ('02', l10n.unitDays),
                          ('14', l10n.unitHours),
                          ('37', l10n.unitMinutes),
                        ])
                          Padding(
                            padding: const EdgeInsetsDirectional.symmetric(
                              horizontal: SakhninTokens.space3,
                            ),
                            child: Column(
                              children: [
                                ScoreboardFigure(value),
                                Text(
                                  unit,
                                  style: field.textTheme.labelMedium?.copyWith(
                                    color: SakhninColours.of(
                                      context,
                                    ).onSurfaceMuted,
                                  ),
                                ),
                              ],
                            ),
                          ),
                      ],
                    ),
                  ),
                  const SizedBox(height: SakhninTokens.space4),
                  FilledButton.icon(
                    onPressed: () {},
                    icon: const Icon(Icons.confirmation_number_outlined),
                    label: Text(l10n.actionBuyTickets),
                  ),
                ],
              );
            },
          ),
        ),
        const SizedBox(height: SakhninTokens.space4),
        Text('Buttons on the stand', style: theme.textTheme.labelMedium),
        const SizedBox(height: SakhninTokens.space2),
        Wrap(
          spacing: SakhninTokens.space2,
          runSpacing: SakhninTokens.space2,
          children: [
            FilledButton(onPressed: () {}, child: Text(l10n.actionSignIn)),
            OutlinedButton(onPressed: () {}, child: Text(l10n.actionRetry)),
            TextButton(onPressed: () {}, child: Text(l10n.actionRetry)),
            FilledButton(onPressed: null, child: Text(l10n.actionSignIn)),
          ],
        ),
        const SizedBox(height: SakhninTokens.space4),
        Text('SectionHeading, SeatRows', style: theme.textTheme.labelMedium),
        const SizedBox(height: SakhninTokens.space2),
        SectionHeading(l10n.sectionFixtures, trailing: '2026/27'),
        const SizedBox(height: SakhninTokens.space2),
        Card(
          clipBehavior: Clip.antiAlias,
          child: SeatRows(
            // The breaks start where the words do, past the icons.
            indent: SakhninTokens.space4 * 2 + SakhninTokens.iconMd,
            children: [
              for (final (icon, label) in [
                (Icons.confirmation_number_outlined, l10n.ticketsMyTickets),
                (Icons.card_membership_outlined, l10n.membershipTitle),
                (Icons.notifications_outlined, l10n.notificationSettings),
              ])
                ListTile(
                  leading: Icon(icon),
                  title: Text(label),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () {},
                ),
            ],
          ),
        ),
        const SizedBox(height: SakhninTokens.space4),
        Text('Scoreboard.compact', style: theme.textTheme.labelMedium),
        const SizedBox(height: SakhninTokens.space2),
        // A scoreline is the home figure beside the home side and the away figure beside
        // the away side, as separate widgets, so it mirrors with the teams.
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            ScoreboardFigure('2', compact: true, colour: colours.brandPrimary),
            Padding(
              padding: const EdgeInsetsDirectional.symmetric(
                horizontal: SakhninTokens.space3,
              ),
              child: ScoreboardFigure(
                '–',
                compact: true,
                colour: colours.border,
              ),
            ),
            const ScoreboardFigure('1', compact: true),
          ],
        ),
        const SizedBox(height: SakhninTokens.space4),
        Text('TifoMosaic — horse, kick', style: theme.textTheme.labelMedium),
        const SizedBox(height: SakhninTokens.space2),
        LitField(
          borderRadius: xl,
          padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
          child: Center(
            child: FutureBuilder<TifoSilhouette>(
              future: _horse,
              builder: (context, snapshot) {
                var pattern = TifoPattern(_grid);
                final motions = <int, TifoMotion>{};
                final horse = snapshot.data;
                final bounds = horse?.bounds();
                if (horse != null && bounds != null) {
                  // The raised foreleg, as a share of the horse's own bounds, turning
                  // about the shoulder. Card space is never mirrored, so neither is this.
                  final leg = Rect.fromLTRB(
                    bounds.left + bounds.width * 0.17,
                    bounds.top + bounds.height * 0.55,
                    bounds.left + bounds.width * 0.40,
                    bounds.bottom,
                  );
                  pattern = pattern
                      .withBack(horse, face: 1)
                      .withGroup(1, horse.within(leg));
                  motions[1] = TifoMotion(
                    pivot: Offset(
                      bounds.left + bounds.width * 0.32,
                      bounds.top + bounds.height * 0.56,
                    ),
                    angle: _kick,
                  );
                }
                return FittedBox(
                  fit: BoxFit.scaleDown,
                  child: TifoMosaic(
                    pattern: pattern,
                    palette: [
                      colours.onField.withValues(alpha: 0.14),
                      colours.onField,
                    ],
                    progress: _turn,
                    flash: colours.beam,
                    motions: motions,
                    semanticLabel: l10n.appTitle,
                  ),
                );
              },
            ),
          ),
        ),
        const SizedBox(height: SakhninTokens.space2),
        Align(
          alignment: AlignmentDirectional.centerStart,
          child: OutlinedButton.icon(
            onPressed: _play,
            icon: const Icon(Icons.replay),
            label: Text(l10n.showcaseTurnCards),
          ),
        ),
      ],
    );
  }
}

class _MotionDemo extends StatefulWidget {
  const _MotionDemo();

  @override
  State<_MotionDemo> createState() => _MotionDemoState();
}

class _MotionDemoState extends State<_MotionDemo> {
  bool _moved = false;

  @override
  Widget build(BuildContext context) {
    // Under OS reduced-motion, durations collapse to the cap. The state change still
    // happens — the information arrives either way, only the animation goes.
    final reduced = MediaQuery.disableAnimationsOf(context);
    final duration = reduced
        ? SakhninTokens.durationInstant
        : SakhninTokens.durationNormal;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          height: 56,
          child: AnimatedAlign(
            duration: duration,
            curve: Curves.easeInOut,
            // Directional alignment, so the demo mirrors correctly under RTL.
            alignment: _moved
                ? AlignmentDirectional.centerEnd
                : AlignmentDirectional.centerStart,
            child: Container(
              width: 40,
              height: 40,
              decoration: BoxDecoration(
                color: Theme.of(context).colorScheme.primary,
                borderRadius: BorderRadius.circular(SakhninTokens.radiusMd),
              ),
            ),
          ),
        ),
        OutlinedButton(
          onPressed: () => setState(() => _moved = !_moved),
          child: Text(
            '${duration.inMilliseconds}ms${reduced ? ' (reduced)' : ''}',
          ),
        ),
      ],
    );
  }
}

class _Section extends StatelessWidget {
  const _Section({required this.title, required this.child});

  final String title;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: SakhninTokens.space6),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title, style: Theme.of(context).textTheme.headlineMedium),
          const SizedBox(height: SakhninTokens.space3),
          child,
        ],
      ),
    );
  }
}

class _Swatch extends StatelessWidget {
  const _Swatch(this.label, this.colour, this.note);

  final String label;
  final Color colour;
  final String note;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          width: 88,
          height: 56,
          decoration: BoxDecoration(
            color: colour,
            borderRadius: BorderRadius.circular(SakhninTokens.radiusSm),
            border: Border.all(
              color: theme.extension<SakhninColours>()!.border,
            ),
          ),
        ),
        const SizedBox(height: SakhninTokens.space1),
        SizedBox(
          width: 88,
          child: Text(label, style: theme.textTheme.labelSmall),
        ),
        if (note.isNotEmpty)
          SizedBox(
            width: 88,
            child: Text(note, style: theme.textTheme.labelSmall),
          ),
      ],
    );
  }
}
