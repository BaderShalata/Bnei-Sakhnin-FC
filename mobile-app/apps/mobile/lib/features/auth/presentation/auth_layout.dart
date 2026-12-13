// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../design_system/floodlight.dart';

/// The pieces the four auth screens share.
///
/// They had drifted apart — one screen centred its form and the other three ran it down a
/// ListView, the gaps between fields were `space3` on one and `space4` on the next, and the
/// busy state was a spinner here and a literal `…` there. Sign-in, register, forgot and
/// reset are one flow that a supporter walks through in a single sitting, so they are laid
/// out by these widgets rather than by four sets of paddings.

/// The maximum a form may stretch. Beyond this the eye has to travel too far from a label
/// to its field; on a phone it is never reached.
const authFormMaxWidth = 420.0;

/// The page body every auth screen below an app bar sits in: centred, scrollable, capped,
/// stretched.
class AuthBody extends StatelessWidget {
  const AuthBody({super.key, required this.children});

  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: Center(
        child: SingleChildScrollView(
          // A drag down the form puts the keyboard away, so the buttons beneath it can be
          // reached without hunting for a "done" key.
          keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
          padding: const EdgeInsetsDirectional.all(SakhninTokens.space6),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: authFormMaxWidth),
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

/// A screen that opens under lights: a lit field running full bleed from under the status
/// bar, with the page's form below it, all in one scroll.
///
/// For the sign-in screen, the front door of the app. The field is a [LitField] with its
/// seat rows, so the club's red owns the top of the screen the way it owns the shell's
/// header, and the form below sits on the page — concrete by day, stand black at night —
/// where the theme's fields and buttons are already legible. [field] is built in the
/// field's theme, inside the safe area, and spans the form's width exactly, so what it
/// starts with and the first form field share a starting edge on any screen.
///
/// One scroll view for both, so with the keyboard up the focused field scrolls into view
/// and the field scrolls away rather than being squeezed.
class AuthStage extends StatelessWidget {
  const AuthStage({super.key, required this.field, required this.children});

  final Widget field;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final insets = MediaQuery.paddingOf(context);

    return SingleChildScrollView(
      keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          LitField(
            seatRows: true,
            // Under the status bar and the notch, then the side insets of a phone held
            // sideways, so nothing on the field sits beneath the hardware.
            padding: EdgeInsets.only(
              top: insets.top + SakhninTokens.space3,
              left: insets.left,
              right: insets.right,
              bottom: SakhninTokens.space8,
            ),
            child: _FormWidth(field),
          ),
          SafeArea(
            top: false,
            child: Padding(
              padding: const EdgeInsetsDirectional.only(
                top: SakhninTokens.space6,
                bottom: SakhninTokens.space8,
              ),
              child: _FormWidth(
                Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: children,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// The form's column: the full width less the side gutters, up to [authFormMaxWidth], and
/// centred beyond that.
///
/// Exactly that width rather than as wide as its content: inside `Center` a column takes
/// its widest child's width and is centred as a block, which set the crest and wordmark
/// adrift from the edge the fields below start at.
class _FormWidth extends StatelessWidget {
  const _FormWidth(this.child);

  final Widget child;

  @override
  Widget build(BuildContext context) => Center(
    child: ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: authFormMaxWidth),
      child: Padding(
        padding: const EdgeInsetsDirectional.symmetric(
          horizontal: SakhninTokens.space6,
        ),
        child: SizedBox(width: double.infinity, child: child),
      ),
    ),
  );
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
/// do. While [busy] it keeps its colours rather than fading to the disabled grey, as the
/// provider buttons do, so it is plain which action is running; its label gives way to a
/// small tifo block — the world's loading — in the label's colour, and the label stays in
/// the tree, invisible, so the button neither resizes nor loses its name for a screen
/// reader.
class AuthSubmitButton extends StatelessWidget {
  const AuthSubmitButton({
    super.key,
    required this.label,
    required this.busy,
    required this.onPressed,
  });

  final String label;
  final bool busy;

  /// Null when the form is not yet ready to send, or another sign-in holds the lock.
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;

    return FilledButton(
      onPressed: busy ? null : onPressed,
      style: busy
          ? FilledButton.styleFrom(
              disabledBackgroundColor: scheme.primary,
              disabledForegroundColor: scheme.onPrimary,
            )
          : null,
      child: Stack(
        alignment: Alignment.center,
        children: [
          Opacity(
            opacity: busy ? 0 : 1,
            alwaysIncludeSemantics: true,
            child: Text(label),
          ),
          if (busy)
            Theme(
              // The loader turns its cards to the theme's primary over blanks tinted from
              // onSurface; on the button both are the label's colour.
              data: theme.copyWith(
                colorScheme: scheme.copyWith(
                  primary: scheme.onPrimary,
                  onSurface: scheme.onPrimary,
                ),
              ),
              child: const TifoLoader(
                columns: 5,
                rows: 2,
                excludeSemantics: true,
              ),
            ),
        ],
      ),
    );
  }
}
