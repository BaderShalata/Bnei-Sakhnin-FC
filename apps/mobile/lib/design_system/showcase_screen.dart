import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../l10n/app_localizations.dart';
import '../main.dart';
import 'app_theme.dart';
import 'brand.dart';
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
                _Swatch('red.500', SakhninTokens.red500, 'crest'),
                _Swatch('red.400', SakhninTokens.red400, 'dark theme'),
                _Swatch('red.600', SakhninTokens.red600, 'AAA on white'),
                _Swatch('success', colours.success, ''),
                _Swatch('warning', colours.warning, ''),
                _Swatch('danger', theme.colorScheme.error, ''),
                _Swatch('info', colours.info, ''),
              ],
            ),
          ),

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
