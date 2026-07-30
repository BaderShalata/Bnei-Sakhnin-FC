import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../l10n/app_localizations.dart';
import '../data/auth_controller.dart';
import '../data/reset_link.dart';

/// The minimum the API enforces. Mirrored here so the button can be disabled rather than the
/// server refusing after somebody has typed it — 12 characters is a passphrase, not a word.
const _minPasswordLength = 12;

/// Choosing a new password.
///
/// Reached two ways: from the emailed link (which fills the token in), and by hand from the
/// screen that asked for the email, for somebody reading their mail on a laptop.
///
/// It says up front that every device will be signed out, **including this one**. That is
/// true, it is the point of the feature, and a supporter discovering it afterwards would
/// reasonably think something had gone wrong.
class ResetPasswordScreen extends ConsumerStatefulWidget {
  const ResetPasswordScreen({super.key, this.token});

  /// Supplied when the app was opened from the emailed link.
  final String? token;

  @override
  ConsumerState<ResetPasswordScreen> createState() => _ResetPasswordScreenState();
}

class _ResetPasswordScreenState extends ConsumerState<ResetPasswordScreen> {
  late final _token = TextEditingController(text: widget.token ?? '');
  final _password = TextEditingController();

  bool _busy = false;
  bool _done = false;
  bool _obscured = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    // Rebuilds so the button's enabled state tracks what has been typed, rather than only
    // updating when something else happens to trigger a build.
    _token.addListener(() => setState(() {}));
    _password.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _token.dispose();
    _password.dispose();
    super.dispose();
  }

  /// What is actually in the field, whether that is a token or the whole pasted link.
  String? get _extractedToken => extractResetToken(_token.text);

  Future<void> _submit() async {
    final token = _extractedToken;
    if (token == null) return;

    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref
          .read(authRepositoryProvider)
          .resetPassword(token: token, password: _password.text);
      if (mounted) setState(() => _done = true);
    } on ApiException catch (e) {
      // The API is specific here on purpose — expired, already used, not valid — and each
      // sends somebody somewhere different. Passing it through is the whole value.
      if (mounted) setState(() => _error = e.localizedMessage(context));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final ready = _extractedToken != null && _password.text.length >= _minPasswordLength;

    if (_done) {
      return Scaffold(
        appBar: AppBar(title: Text(l10n.resetPasswordTitle)),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(SakhninTokens.space6),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.check_circle_outline, size: 56, color: Colors.green),
                const SizedBox(height: SakhninTokens.space4),
                Text(
                  l10n.resetPasswordDone,
                  textAlign: TextAlign.center,
                  style: theme.textTheme.titleMedium,
                ),
                const SizedBox(height: SakhninTokens.space5),
                FilledButton(
                  // Back to the very start. The session this app was holding is gone — it was
                  // revoked by the reset — so there is nothing to return to.
                  onPressed: () => Navigator.of(context).popUntil((r) => r.isFirst),
                  child: Text(l10n.actionSignIn),
                ),
              ],
            ),
          ),
        ),
      );
    }

    return Scaffold(
      appBar: AppBar(title: Text(l10n.resetPasswordTitle)),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(SakhninTokens.space5),
          children: [
            Text(l10n.resetPasswordBody, style: theme.textTheme.bodyMedium),
            const SizedBox(height: SakhninTokens.space5),

            TextField(
              controller: _token,
              autocorrect: false,
              enableSuggestions: false,
              maxLines: 2,
              minLines: 1,
              decoration: InputDecoration(
                labelText: l10n.resetPasswordTokenLabel,
                border: const OutlineInputBorder(),
                // Says that pasting the whole link is fine, because it is — and because
                // somebody who does not know that will go back to the email and try to
                // select just the code out of the middle of a URL.
                helperText: 'Paste the whole link if that is easier',
              ),
            ),
            const SizedBox(height: SakhninTokens.space4),

            TextField(
              controller: _password,
              obscureText: _obscured,
              autofillHints: const [AutofillHints.newPassword],
              decoration: InputDecoration(
                labelText: l10n.newPasswordLabel,
                border: const OutlineInputBorder(),
                // Shown rather than hidden by default *and* revealable: a passphrase this
                // long is mistyped often, and hiding it is what makes somebody choose a
                // shorter one.
                helperText: '$_minPasswordLength+',
                suffixIcon: IconButton(
                  icon: Icon(_obscured ? Icons.visibility : Icons.visibility_off),
                  tooltip: _obscured ? 'Show' : 'Hide',
                  onPressed: () => setState(() => _obscured = !_obscured),
                ),
              ),
            ),

            if (_error != null) ...[
              const SizedBox(height: SakhninTokens.space3),
              Text(_error!, style: TextStyle(color: theme.colorScheme.error)),
            ],

            const SizedBox(height: SakhninTokens.space5),
            FilledButton(
              onPressed: _busy || !ready ? null : _submit,
              child: Text(_busy ? '…' : l10n.resetPasswordAction),
            ),
          ],
        ),
      ),
    );
  }
}
