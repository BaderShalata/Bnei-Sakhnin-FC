import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/brand.dart';
import '../../../design_system/form_error.dart';
import '../../../design_system/motion.dart';
import '../../../l10n/app_localizations.dart';
import '../data/auth_controller.dart';
import 'auth_layout.dart';
import 'forgot_password_screen.dart';
import 'register_screen.dart';

class SignInScreen extends ConsumerStatefulWidget {
  const SignInScreen({super.key, required this.onContinueAsGuest});

  final VoidCallback onContinueAsGuest;

  @override
  ConsumerState<SignInScreen> createState() => _SignInScreenState();
}

class _SignInScreenState extends ConsumerState<SignInScreen> {
  final _formKey = GlobalKey<FormState>();
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _busy = false;
  String? _error;
  bool _obscured = true;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;

    setState(() {
      _busy = true;
      _error = null;
    });

    try {
      await ref
          .read(authControllerProvider.notifier)
          .signIn(email: _email.text.trim(), password: _password.text);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;

    return Scaffold(
      body: AuthBody(
        children: [
          Form(
            key: _formKey,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Entrance(child: _SignInBrandMark()),
                const SizedBox(height: SakhninTokens.space8),

                Entrance(
                  index: 1,
                  child: TextFormField(
                    controller: _email,
                    keyboardType: TextInputType.emailAddress,
                    autofillHints: const [AutofillHints.username],
                    textInputAction: TextInputAction.next,
                    decoration: InputDecoration(
                      labelText: l10n.fieldEmail,
                      border: const OutlineInputBorder(),
                    ),
                    validator: (v) => (v == null || !v.contains('@'))
                        ? l10n.errorEmailInvalid
                        : null,
                  ),
                ),
                const FieldGap(),

                Entrance(
                  index: 2,
                  child: TextFormField(
                    controller: _password,
                    obscureText: _obscured,
                    autofillHints: const [AutofillHints.password],
                    textInputAction: TextInputAction.done,
                    onFieldSubmitted: (_) => _submit(),
                    decoration: InputDecoration(
                      labelText: l10n.fieldPassword,
                      border: const OutlineInputBorder(),
                      suffixIcon: IconButton(
                        // Revealing the password is an accessibility feature, not a
                        // convenience: long passphrases are easy to mistype and
                        // impossible to correct blind.
                        tooltip: _obscured
                            ? l10n.showPassword
                            : l10n.hidePassword,
                        icon: Icon(
                          _obscured ? Icons.visibility : Icons.visibility_off,
                        ),
                        onPressed: () => setState(() => _obscured = !_obscured),
                      ),
                    ),
                    validator: (v) => (v == null || v.isEmpty)
                        ? l10n.errorPasswordRequired
                        : null,
                  ),
                ),

                FormErrorText(message: _error),

                const SizedBox(height: SakhninTokens.space6),
                Entrance(
                  index: 3,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      AuthSubmitButton(
                        label: l10n.actionSignIn,
                        busy: _busy,
                        onPressed: _submit,
                      ),
                      const SizedBox(height: SakhninTokens.space3),
                      OutlinedButton(
                        onPressed: _busy
                            ? null
                            : () => Navigator.of(context).push(
                                MaterialPageRoute<void>(
                                  builder: (_) => const RegisterScreen(),
                                ),
                              ),
                        child: Text(l10n.actionCreateAccount),
                      ),
                      const SizedBox(height: SakhninTokens.space1),
                      // A text button rather than a third outlined one: it is the path
                      // somebody takes when the first two have failed them, and it should
                      // be findable without competing with them. The address already typed
                      // is carried over, because retyping it at the moment of being locked
                      // out is the last thing anybody wants to do.
                      TextButton(
                        onPressed: _busy
                            ? null
                            : () => Navigator.of(context).push(
                                MaterialPageRoute<void>(
                                  builder: (_) => ForgotPasswordScreen(
                                    initialEmail: _email.text.trim().isEmpty
                                        ? null
                                        : _email.text.trim(),
                                  ),
                                ),
                              ),
                        child: Text(l10n.forgotPasswordLink),
                      ),
                      TextButton(
                        onPressed: _busy ? null : widget.onContinueAsGuest,
                        child: Text(l10n.actionContinueAsGuest),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// The crest above the wordmark: the first thing the app shows anyone.
///
/// This screen opened on a four-pixel red bar and two lines of text, which is a login form
/// belonging to no one in particular. The crest is the club's own mark and it is bundled —
/// there is no reason for the front door not to carry it.
class _SignInBrandMark extends StatelessWidget {
  const _SignInBrandMark();

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;

    return Column(
      // Start, not centre: the wordmark and the labels below it hang from the same edge,
      // and that edge follows the language.
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Crest(size: SakhninTokens.space16),
        const SizedBox(height: SakhninTokens.space5),
        Text(l10n.appTitle, style: theme.textTheme.displayMedium),
        const SizedBox(height: SakhninTokens.space2),
        Text(
          l10n.signInSubtitle,
          style: theme.textTheme.bodyMedium?.copyWith(
            color: colours.onSurfaceMuted,
          ),
        ),
      ],
    );
  }
}
