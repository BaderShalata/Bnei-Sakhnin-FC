// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/floodlight.dart';
import '../../../design_system/form_error.dart';
import '../../../design_system/motion.dart';
import '../../../l10n/app_localizations.dart';
import '../data/auth_controller.dart';
import 'auth_layout.dart';
import 'sign_in_lock.dart';
import 'social_sign_in_buttons.dart';

/// Registration.
///
/// On success this shows "check your email" and nothing else — no session, no navigation
/// into the app. That is not a limitation, it is the design: the API issues no tokens
/// until the address is verified, and it returns an identical response whether or not the
/// address was already registered. Showing anything more specific here would undo that,
/// and hand an attacker the enumeration oracle the API refuses to give them.
///
/// The Apple and Google buttons under the form are the exception, and sign straight in:
/// the provider has already verified the address, so there is nothing to wait for.
///
/// Registering takes the same lock as signing in ([signInInFlightProvider]): while the
/// form is being sent, the provider buttons wait, and while a provider is signing in, so
/// does the form — on this screen and on the sign-in screen beneath it.
class RegisterScreen extends ConsumerStatefulWidget {
  const RegisterScreen({super.key});

  @override
  ConsumerState<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends ConsumerState<RegisterScreen> {
  final _formKey = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _sent = false;
  String? _error;

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final lock = ref.read(signInInFlightProvider.notifier);
    if (lock.busy) return;
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() => _error = null);
    final locale = Localizations.localeOf(context).languageCode;

    await lock.run(SignInAttempt.registration, () async {
      try {
        await ref
            .read(authRepositoryProvider)
            .register(
              email: _email.text.trim(),
              password: _password.text,
              displayName: _name.text.trim(),
              locale: locale,
            );
        if (mounted) setState(() => _sent = true);
      } on ApiException catch (e) {
        if (mounted) setState(() => _error = e.message);
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final inFlight = ref.watch(signInInFlightProvider);

    return Scaffold(
      appBar: AppBar(
        // Lit like every other screen's bar: the lacquer and the floodlight sheen over the
        // field red the theme already paints, so the screen belongs to the one the
        // supporter has just come from.
        flexibleSpace: const LitField(depth: 0.4),
        title: Text(l10n.actionCreateAccount),
      ),
      body: AuthBody(
        children: [
          _sent
              ? _CheckYourEmail(email: _email.text.trim())
              : _form(l10n, inFlight),
        ],
      ),
    );
  }

  Widget _form(AppLocalizations l10n, SignInAttempt? inFlight) => Form(
    key: _formKey,
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Entrance(
          child: TextFormField(
            controller: _name,
            autofillHints: const [AutofillHints.nickname],
            textInputAction: TextInputAction.next,
            decoration: InputDecoration(labelText: l10n.fieldDisplayName),
          ),
        ),
        const FieldGap(),
        Entrance(
          index: 1,
          child: TextFormField(
            controller: _email,
            keyboardType: TextInputType.emailAddress,
            autofillHints: const [AutofillHints.newUsername],
            textInputAction: TextInputAction.next,
            autocorrect: false,
            decoration: InputDecoration(labelText: l10n.fieldEmail),
            validator: (v) =>
                (v == null || !v.contains('@')) ? l10n.errorEmailInvalid : null,
          ),
        ),
        const FieldGap(),
        Entrance(
          index: 2,
          child: TextFormField(
            controller: _password,
            obscureText: true,
            autofillHints: const [AutofillHints.newPassword],
            textInputAction: TextInputAction.done,
            // The keyboard's own key sends the form; _submit checks the lock itself.
            onFieldSubmitted: (_) => _submit(),
            decoration: InputDecoration(
              labelText: l10n.fieldPassword,
              // Length over composition rules: mandatory symbols push people towards
              // Password1! and towards reuse, while length is what resists cracking.
              helperText: l10n.passwordHint,
              helperMaxLines: 3,
            ),
            validator: (v) => (v == null || v.length < 12)
                ? l10n.errorPasswordTooShort
                : null,
          ),
        ),
        FormErrorText(message: _error),
        const SizedBox(height: SakhninTokens.space6),
        Entrance(
          index: 3,
          child: AuthSubmitButton(
            label: l10n.actionCreateAccount,
            busy: inFlight == SignInAttempt.registration,
            onPressed: inFlight == null ? _submit : null,
          ),
        ),
        const Entrance(index: 4, child: SocialSignInButtons()),
      ],
    ),
  );
}

class _CheckYourEmail extends StatelessWidget {
  const _CheckYourEmail({required this.email});

  final String email;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Entrance(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(
                Icons.mark_email_unread_outlined,
                size: SakhninTokens.iconXl,
                color: theme.colorScheme.primary,
              ),
              const SizedBox(height: SakhninTokens.space4),
              Text(
                l10n.checkYourEmailTitle,
                style: theme.textTheme.headlineMedium,
              ),
              const SizedBox(height: SakhninTokens.space2),
              Text(
                l10n.checkYourEmailBody(email),
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: colours.onSurfaceMuted,
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: SakhninTokens.space6),
        // Not a FilledButton: there is nothing left to do here, and dressing "go back" as
        // the primary action would suggest otherwise. The work is in the inbox now.
        Entrance(
          index: 1,
          child: OutlinedButton(
            onPressed: () => Navigator.of(context).pop(),
            child: Text(l10n.actionBackToSignIn),
          ),
        ),
      ],
    );
  }
}
