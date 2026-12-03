// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import 'brand.dart';

import '../l10n/app_localizations.dart';
import 'app_theme.dart';
import 'floodlight.dart';

/// The four states every feature must ship.
///
/// They live in the design system rather than being reinvented per screen, because the
/// Phase 0 audit found the opposite pattern to be the single most common defect class in
/// the legacy app: failures that printed to a console nobody reads while the UI showed
/// nothing, or worse, showed success.
///
/// A screen missing one of these is not finished.

class LoadingView extends StatelessWidget {
  const LoadingView({super.key, this.height = 96});

  final double height;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    return _Frame(
      height: height,
      // Announced to screen readers: a moving block of cards conveys nothing to a
      // supporter who cannot see it. The announcement is here, once, and the loader
      // itself stays silent so it is not read twice.
      child: Semantics(
        liveRegion: true,
        label: l10n.stateLoading,
        // Cards turning, not a spinner: in this world the tifo carries loading.
        child: const Center(child: TifoLoader(excludeSemantics: true)),
      ),
    );
  }
}

class EmptyView extends StatelessWidget {
  const EmptyView({super.key, this.message});

  final String? message;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final colours = Theme.of(context).extension<SakhninColours>()!;
    return _Frame(
      child: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            // The horse, as the design system specifies for this state and as nothing had
            // ever done. An empty screen with one grey sentence reads as a fault; the same
            // sentence under the club's own emblem reads as "nothing here yet", which is
            // what it actually means.
            //
            // Muted rather than full strength: it is a mark, not an illustration, and at
            // full contrast it would draw the eye away from the sentence that carries the
            // information.
            // Flexible, not a fixed 96. The frame is a fixed height and the message may
            // wrap to two lines — or to four, for a supporter who has turned text size up,
            // which is exactly who must not be shown a clipped screen. The mark yields the
            // space; the words never do.
            const Flexible(
              child: HorseWatermark(
                opacity: 0.22,
                size: 96,
                alignment: Alignment.center,
              ),
            ),
            const SizedBox(height: SakhninTokens.space3),
            Flexible(
              child: Text(
                message ?? l10n.stateEmpty,
                style: Theme.of(
                  context,
                ).textTheme.bodyMedium?.copyWith(color: colours.onSurfaceMuted),
                textAlign: TextAlign.center,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class ErrorView extends StatelessWidget {
  const ErrorView({super.key, required this.onRetry, this.message});

  final VoidCallback onRetry;
  final String? message;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    return _Frame(
      child: _MessageWithAction(
        icon: Icons.error_outline,
        colour: Theme.of(context).colorScheme.error,
        message: message ?? l10n.stateError,
        actionLabel: l10n.actionRetry,
        onAction: onRetry,
      ),
    );
  }
}

class OfflineView extends StatelessWidget {
  const OfflineView({super.key, required this.onRetry});

  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final colours = Theme.of(context).extension<SakhninColours>()!;
    return _Frame(
      child: _MessageWithAction(
        icon: Icons.wifi_off,
        colour: colours.warning,
        message: l10n.stateOffline,
        actionLabel: l10n.actionRetry,
        onAction: onRetry,
      ),
    );
  }
}

class _MessageWithAction extends StatelessWidget {
  const _MessageWithAction({
    required this.icon,
    required this.colour,
    required this.message,
    required this.actionLabel,
    required this.onAction,
  });

  final IconData icon;
  final Color colour;
  final String message;
  final String actionLabel;
  final VoidCallback onAction;

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        // The icon carries the state's colour; the sentence stays in the page's ink, so
        // the words are never only as legible as a warning colour happens to be.
        Icon(icon, color: colour, size: SakhninTokens.iconLg),
        const SizedBox(height: SakhninTokens.space2),
        Flexible(
          child: Text(
            message,
            style: Theme.of(context).textTheme.bodyMedium,
            textAlign: TextAlign.center,
          ),
        ),
        const SizedBox(height: SakhninTokens.space3),
        // Every error state offers a way forward. A dead end is not an error state.
        OutlinedButton(onPressed: onAction, child: Text(actionLabel)),
      ],
    );
  }
}

/// The seat a state sits in: the themed card, at a fixed height so a state replacing
/// content does not make the page jump.
///
/// A card rather than a bespoke bordered box, so a state on the concrete has the same
/// soft offset shadow as the content it stands in for, and at night the same tonal lift.
class _Frame extends StatelessWidget {
  const _Frame({required this.child, this.height = 160});

  final Widget child;
  final double height;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: height,
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(SakhninTokens.space4),
          child: child,
        ),
      ),
    );
  }
}
