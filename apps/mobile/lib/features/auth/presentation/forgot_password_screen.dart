// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/form_error.dart';
import '../../../design_system/motion.dart';
import '../../../l10n/app_localizations.dart';
import '../data/auth_controller.dart';
import 'auth_layout.dart';
import 'reset_password_screen.dart';

/// Asking for a reset link.
///
/// The confirmation is deliberately the same sentence whether or not the address has an
/// account — because that is what the API answers, and a screen that said "no such account"
/// would hand back exactly the enumeration the endpoint was built to withhold.
///
/// It also stays on screen rather than popping straight back: somebody who has just asked for
/// an email needs to be told to go and read it, and a screen that vanishes reads as a failure.
class ForgotPasswordScreen extends ConsumerStatefulWidget {
  const ForgotPasswordScreen({super.key, this.initialEmail});

  /// Carried over from the sign-in screen, so nobody types their address twice at the moment
  /// they are already frustrated.
  final String? initialEmail;

  @override
  ConsumerState<ForgotPasswordScreen> createState() =>
      _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends ConsumerState<ForgotPasswordScreen> {
  late final _email = TextEditingController(text: widget.initialEmail ?? '');
  bool _busy = false;
  bool _sent = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    // The button below is gated on this field being non-empty. Without the listener the
    // gate is only evaluated when something *else* rebuilds — so somebody who arrived
    // without a carried-over address could type their email and sit in front of a button
    // that never enables.
    _email.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _email.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref
          .read(authRepositoryProvider)
          .requestPasswordReset(_email.text.trim());
      if (mounted) setState(() => _sent = true);
    } on ApiException catch (e) {
      // Only a transport or server failure can land here — the endpoint answers 200 for an
      // unknown address on purpose.
      if (mounted) setState(() => _error = e.localizedMessage(context));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;

    return Scaffold(
      appBar: AppBar(title: Text(l10n.forgotPasswordTitle)),
      body: AuthBody(
        children: _sent
            ? [
                Entrance(
                  child: _Notice(
                    icon: Icons.mark_email_read_outlined,
                    message: l10n.forgotPasswordSent,
                  ),
                ),
                const SizedBox(height: SakhninTokens.space6),
                // The link opens the app directly on most phones; this is the way through
                // for the ones where it does not, and for somebody reading the email on a
                // laptop.
                Entrance(
                  index: 1,
                  child: OutlinedButton(
                    onPressed: () => Navigator.of(context).pushReplacement(
                      MaterialPageRoute<void>(
                        builder: (_) => const ResetPasswordScreen(),
                      ),
                    ),
                    child: Text(l10n.resetPasswordTitle),
                  ),
                ),
              ]
            : [
                Entrance(
                  child: Text(
                    l10n.forgotPasswordBody,
                    style: theme.textTheme.bodyMedium?.copyWith(
                      color: colours.onSurfaceMuted,
                    ),
                  ),
                ),
                const SizedBox(height: SakhninTokens.space6),
                Entrance(
                  index: 1,
                  child: TextField(
                    controller: _email,
                    autofocus: true,
                    keyboardType: TextInputType.emailAddress,
                    autocorrect: false,
                    autofillHints: const [AutofillHints.email],
                    decoration: InputDecoration(
                      labelText: l10n.fieldEmail,
                      border: const OutlineInputBorder(),
                    ),
                  ),
                ),
                FormErrorText(message: _error),
                const SizedBox(height: SakhninTokens.space6),
                Entrance(
                  index: 2,
                  child: AuthSubmitButton(
                    label: l10n.forgotPasswordAction,
                    busy: _busy,
                    // Nothing to send until an address has been typed; the listener in
                    // initState is what keeps this in step with the field.
                    onPressed: _email.text.trim().isEmpty ? null : _submit,
                  ),
                ),
              ],
      ),
    );
  }
}

/// A calm confirmation: the club's red mark, then the sentence.
///
/// A bordered panel rather than a Material `Card`, so it matches the surfaces the rest of
/// the app builds out of `surfaceRaised` and `border` instead of floating on an elevation
/// nothing else here uses.
class _Notice extends StatelessWidget {
  const _Notice({required this.icon, required this.message});

  final IconData icon;
  final String message;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;

    return Container(
      padding: const EdgeInsetsDirectional.all(SakhninTokens.space5),
      decoration: BoxDecoration(
        color: colours.surfaceRaised,
        border: Border.all(color: colours.border),
        borderRadius: BorderRadius.circular(SakhninTokens.radiusLg),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: theme.colorScheme.primary),
          const SizedBox(width: SakhninTokens.space3),
          Expanded(child: Text(message, style: theme.textTheme.bodyMedium)),
        ],
      ),
    );
  }
}
