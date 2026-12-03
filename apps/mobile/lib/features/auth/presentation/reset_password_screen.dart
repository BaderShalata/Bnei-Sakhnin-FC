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
import '../data/reset_link.dart';
import 'auth_layout.dart';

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
  ConsumerState<ResetPasswordScreen> createState() =>
      _ResetPasswordScreenState();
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
    final colours = theme.extension<SakhninColours>()!;
    final ready =
        _extractedToken != null && _password.text.length >= _minPasswordLength;

    if (_done) {
      return Scaffold(
        appBar: AppBar(title: Text(l10n.resetPasswordTitle)),
        body: AuthBody(
          children: [
            Entrance(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(
                    Icons.check_circle_outline,
                    size: SakhninTokens.iconXl,
                    color: colours.success,
                  ),
                  const SizedBox(height: SakhninTokens.space4),
                  Text(
                    l10n.resetPasswordDone,
                    style: theme.textTheme.titleMedium,
                  ),
                ],
              ),
            ),
            const SizedBox(height: SakhninTokens.space6),
            Entrance(
              index: 1,
              child: FilledButton(
                // Back to the very start. The session this app was holding is gone — it was
                // revoked by the reset — so there is nothing to return to.
                onPressed: () =>
                    Navigator.of(context).popUntil((r) => r.isFirst),
                child: Text(l10n.actionSignIn),
              ),
            ),
          ],
        ),
      );
    }

    return Scaffold(
      appBar: AppBar(title: Text(l10n.resetPasswordTitle)),
      body: AuthBody(
        children: [
          Entrance(
            child: Text(
              l10n.resetPasswordBody,
              style: theme.textTheme.bodyMedium?.copyWith(
                color: colours.onSurfaceMuted,
              ),
            ),
          ),
          const SizedBox(height: SakhninTokens.space6),

          Entrance(
            index: 1,
            child: TextField(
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
                helperText: l10n.resetPasswordPasteHint,
                helperMaxLines: 2,
              ),
            ),
          ),
          const FieldGap(),

          Entrance(
            index: 2,
            child: TextField(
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
                  icon: Icon(
                    _obscured ? Icons.visibility : Icons.visibility_off,
                  ),
                  // The same pair the sign-in screen uses for the same icon, rather than a
                  // second key holding a bare "Show" that says nothing on its own.
                  tooltip: _obscured ? l10n.showPassword : l10n.hidePassword,
                  onPressed: () => setState(() => _obscured = !_obscured),
                ),
              ),
            ),
          ),

          FormErrorText(message: _error),

          const SizedBox(height: SakhninTokens.space6),
          Entrance(
            index: 3,
            child: AuthSubmitButton(
              label: l10n.resetPasswordAction,
              busy: _busy,
              onPressed: ready ? _submit : null,
            ),
          ),
        ],
      ),
    );
  }
}
