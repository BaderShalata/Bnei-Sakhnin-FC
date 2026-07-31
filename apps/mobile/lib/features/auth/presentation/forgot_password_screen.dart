import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../l10n/app_localizations.dart';
import '../data/auth_controller.dart';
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
  ConsumerState<ForgotPasswordScreen> createState() => _ForgotPasswordScreenState();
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
      await ref.read(authRepositoryProvider).requestPasswordReset(_email.text.trim());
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

    return Scaffold(
      appBar: AppBar(title: Text(l10n.forgotPasswordTitle)),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(SakhninTokens.space5),
          children: [
            Text(l10n.forgotPasswordBody, style: theme.textTheme.bodyMedium),
            const SizedBox(height: SakhninTokens.space5),

            if (_sent) ...[
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(SakhninTokens.space4),
                  child: Text(l10n.forgotPasswordSent, style: theme.textTheme.bodyMedium),
                ),
              ),
              const SizedBox(height: SakhninTokens.space4),
              // The link opens the app directly on most phones; this is the way through for
              // the ones where it does not, and for somebody reading the email on a laptop.
              OutlinedButton(
                onPressed: () => Navigator.of(context).pushReplacement(
                  MaterialPageRoute<void>(builder: (_) => const ResetPasswordScreen()),
                ),
                child: Text(l10n.resetPasswordTitle),
              ),
            ] else ...[
              TextField(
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
              if (_error != null) ...[
                const SizedBox(height: SakhninTokens.space3),
                Text(_error!, style: TextStyle(color: theme.colorScheme.error)),
              ],
              const SizedBox(height: SakhninTokens.space5),
              FilledButton(
                onPressed: _busy || _email.text.trim().isEmpty ? null : _submit,
                child: Text(_busy ? '…' : l10n.forgotPasswordAction),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
