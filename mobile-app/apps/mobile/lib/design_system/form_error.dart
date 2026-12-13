// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import 'motion.dart';

/// The failure line under a form, present in the tree whether or not there is a failure.
///
/// It occupies a fixed slot on purpose: rendered by a conditional spread, its arrival
/// shifted every widget below it by one position, and Flutter re-created them — so a
/// rejected password made the buttons underneath replay their entrance, which reads as the
/// screen reloading rather than as an error being reported.
class FormErrorText extends StatelessWidget {
  const FormErrorText({super.key, required this.message});

  final String? message;

  @override
  Widget build(BuildContext context) {
    final message = this.message;
    if (message == null) return const SizedBox.shrink();

    final theme = Theme.of(context);
    return Entrance(
      // Keyed by the text, so a second, different failure fades in rather than swapping
      // silently under the reader's eye.
      key: ValueKey(message),
      child: Padding(
        padding: const EdgeInsetsDirectional.only(top: SakhninTokens.space4),
        // Announced, not merely coloured.
        child: Semantics(
          liveRegion: true,
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(
                Icons.error_outline,
                color: theme.colorScheme.error,
                size: SakhninTokens.iconSm,
              ),
              const SizedBox(width: SakhninTokens.space2),
              Expanded(
                child: Text(
                  message,
                  style: theme.textTheme.bodySmall?.copyWith(
                    color: theme.colorScheme.error,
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
