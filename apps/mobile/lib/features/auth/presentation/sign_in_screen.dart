import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../l10n/app_localizations.dart';
import '../data/auth_controller.dart';
import 'forgot_password_screen.dart';
import 'register_screen.dart';

class SignInScreen extends ConsumerStatefulWidget {
  const SignInScreen({super.key});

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
    final theme = Theme.of(context);

    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(SakhninTokens.space6),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Form(
                key: _formKey,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Container(
                      height: SakhninTokens.space1,
                      width: SakhninTokens.space10,
                      decoration: BoxDecoration(
                        color: theme.colorScheme.primary,
                        borderRadius: BorderRadius.circular(
                          SakhninTokens.radiusFull,
                        ),
                      ),
                    ),
                    const SizedBox(height: SakhninTokens.space4),
                    Text(l10n.appTitle, style: theme.textTheme.displayMedium),
                    const SizedBox(height: SakhninTokens.space1),
                    Text(
                      l10n.signInSubtitle,
                      style: theme.textTheme.bodyMedium,
                    ),
                    const SizedBox(height: SakhninTokens.space6),

                    TextFormField(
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
                    const SizedBox(height: SakhninTokens.space3),

                    TextFormField(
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
                          onPressed: () =>
                              setState(() => _obscured = !_obscured),
                        ),
                      ),
                      validator: (v) => (v == null || v.isEmpty)
                          ? l10n.errorPasswordRequired
                          : null,
                    ),

                    if (_error != null) ...[
                      const SizedBox(height: SakhninTokens.space3),
                      // Announced, not merely coloured.
                      Semantics(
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
                                _error!,
                                style: theme.textTheme.bodySmall?.copyWith(
                                  color: theme.colorScheme.error,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],

                    const SizedBox(height: SakhninTokens.space5),
                    FilledButton(
                      onPressed: _busy ? null : _submit,
                      child: _busy
                          ? const SizedBox(
                              width: SakhninTokens.iconSm,
                              height: SakhninTokens.iconSm,
                              child: CircularProgressIndicator(strokeWidth: 2),
                            )
                          : Text(l10n.actionSignIn),
                    ),
                    const SizedBox(height: SakhninTokens.space2),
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
                    const SizedBox(height: SakhninTokens.space2),
                    // A text button rather than a third outlined one: it is the path somebody
                    // takes when the first two have failed them, and it should be findable
                    // without competing with them. The address already typed is carried over,
                    // because retyping it at the moment of being locked out is the last thing
                    // anybody wants to do.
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
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
