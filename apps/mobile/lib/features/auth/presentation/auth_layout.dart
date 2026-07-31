import 'package:flutter/material.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

/// The pieces the four auth screens share.
///
/// They had drifted apart — one screen centred its form and the other three ran it down a
/// ListView, the gaps between fields were `space3` on one and `space4` on the next, and the
/// busy state was a spinner here and a literal `…` there. Sign-in, register, forgot and
/// reset are one flow that a supporter walks through in a single sitting, so they are laid
/// out by one widget rather than by four sets of paddings.

/// The maximum a form may stretch. Beyond this the eye has to travel too far from a label
/// to its field; on a phone it is never reached.
const _formMaxWidth = 420.0;

/// The page body every auth screen sits in: centred, scrollable, capped, stretched.
class AuthBody extends StatelessWidget {
  const AuthBody({super.key, required this.children});

  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsetsDirectional.all(SakhninTokens.space6),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: _formMaxWidth),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: children,
            ),
          ),
        ),
      ),
    );
  }
}

/// The gap between two consecutive fields. One value, so the forms breathe alike.
class FieldGap extends StatelessWidget {
  const FieldGap({super.key});

  @override
  Widget build(BuildContext context) =>
      const SizedBox(height: SakhninTokens.space4);
}

/// The one primary action on an auth screen.
///
/// Exactly one of these per screen — the flow only ever has a single thing it wants you to
/// do — and it swaps its label for a spinner sized to the label's line, so pressing it does
/// not resize the button.
class AuthSubmitButton extends StatelessWidget {
  const AuthSubmitButton({
    super.key,
    required this.label,
    required this.busy,
    required this.onPressed,
  });

  final String label;
  final bool busy;

  /// Null when the form is not yet ready to send.
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    return FilledButton(
      onPressed: busy ? null : onPressed,
      child: busy
          ? const SizedBox(
              width: SakhninTokens.iconSm,
              height: SakhninTokens.iconSm,
              child: CircularProgressIndicator(strokeWidth: 2),
            )
          : Text(label),
    );
  }
}
