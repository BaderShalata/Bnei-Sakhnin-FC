// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/brand.dart';
import '../../../design_system/floodlight.dart';
import '../../../design_system/form_error.dart';
import '../../../design_system/motion.dart';
import '../../../l10n/app_localizations.dart';
import '../data/auth_controller.dart';
import 'auth_layout.dart';
import 'forgot_password_screen.dart';
import 'register_screen.dart';
import 'sign_in_lock.dart';
import 'social_sign_in_buttons.dart';

/// The front door: often the first screen a new supporter sees once the intro has played.
///
/// It opens under lights. The top of the screen is a lit field with the crest on it — the
/// club's red owning a whole region, as it does in the shell's header — and the form sits
/// below on the page, in the order a supporter reaches for it: the email form and its one
/// primary action, the password reset beside the field it rescues, the Apple and Google
/// buttons beneath an "or", and creating an account last. Browsing as a guest is at the
/// field's top end edge, in the first viewport on any phone at any text size, because it
/// is the way out for somebody who has not decided yet and should never need finding.
///
/// Every control that starts a sign-in or goes past it waits while any sign-in is in
/// flight, here or on a screen above ([signInInFlightProvider]).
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
  String? _error;
  bool _obscured = true;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final lock = ref.read(signInInFlightProvider.notifier);
    // The keyboard's "done" key reaches here even while the button is disabled.
    if (lock.busy) return;
    if (!(_formKey.currentState?.validate() ?? false)) return;

    setState(() => _error = null);
    await lock.run(SignInAttempt.password, () async {
      try {
        await ref
            .read(authControllerProvider.notifier)
            .signIn(email: _email.text.trim(), password: _password.text);
      } on ApiException catch (e) {
        if (mounted) setState(() => _error = e.message);
      }
    });
  }

  void _openRegister() => Navigator.of(
    context,
  ).push(MaterialPageRoute<void>(builder: (_) => const RegisterScreen()));

  // The address already typed is carried over, because retyping it at the moment of being
  // locked out is the last thing anybody wants to do.
  void _openForgotPassword() {
    final email = _email.text.trim();
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) =>
            ForgotPasswordScreen(initialEmail: email.isEmpty ? null : email),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final inFlight = ref.watch(signInInFlightProvider);
    final idle = inFlight == null;

    return Scaffold(
      body: AuthStage(
        field: Entrance(
          child: _SignInBrandMark(
            guest: TextButton(
              // Closer to the edge than a button's usual padding, so the label lines up
              // with the end of the form rather than floating inside it.
              style: TextButton.styleFrom(
                padding: const EdgeInsetsDirectional.symmetric(
                  horizontal: SakhninTokens.space2,
                ),
              ),
              onPressed: idle ? widget.onContinueAsGuest : null,
              child: Text(l10n.actionContinueAsGuest, textAlign: TextAlign.end),
            ),
          ),
        ),
        children: [
          Entrance(
            index: 1,
            child: Form(
              key: _formKey,
              child: AutofillGroup(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    TextFormField(
                      controller: _email,
                      keyboardType: TextInputType.emailAddress,
                      autofillHints: const [AutofillHints.username],
                      autocorrect: false,
                      textInputAction: TextInputAction.next,
                      decoration: InputDecoration(labelText: l10n.fieldEmail),
                      validator: (v) => (v == null || !v.contains('@'))
                          ? l10n.errorEmailInvalid
                          : null,
                    ),
                    const FieldGap(),
                    TextFormField(
                      controller: _password,
                      obscureText: _obscured,
                      autofillHints: const [AutofillHints.password],
                      textInputAction: TextInputAction.done,
                      onFieldSubmitted: (_) => _submit(),
                      decoration: InputDecoration(
                        labelText: l10n.fieldPassword,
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
                    // Directly under the field it rescues, at the end edge, where both
                    // platforms' sign-in screens put it: findable by somebody whose
                    // password has just failed them, without competing with the button.
                    Align(
                      alignment: AlignmentDirectional.centerEnd,
                      child: TextButton(
                        onPressed: idle ? _openForgotPassword : null,
                        child: Text(l10n.forgotPasswordLink),
                      ),
                    ),
                    FormErrorText(message: _error),
                    const SizedBox(height: SakhninTokens.space4),
                    AuthSubmitButton(
                      label: l10n.actionSignIn,
                      busy: inFlight == SignInAttempt.password,
                      onPressed: idle ? _submit : null,
                    ),
                  ],
                ),
              ),
            ),
          ),
          const Entrance(index: 2, child: SocialSignInButtons()),
          const SizedBox(height: SakhninTokens.space6),
          const SeatRowDivider(),
          const SizedBox(height: SakhninTokens.space6),
          Entrance(
            index: 3,
            child: OutlinedButton(
              onPressed: idle ? _openRegister : null,
              child: Text(l10n.actionCreateAccount),
            ),
          ),
        ],
      ),
    );
  }
}

/// The crest on the lit field, above the wordmark: the first thing the app shows anyone.
///
/// The real crest image, at its own colours: on the field's red its white shield and
/// charcoal outline stand clear, so nothing is recoloured, and it is a crest, so nothing
/// mirrors it in right-to-left layouts either.
///
/// [guest] shares the crest's row, at the end edge, where both platforms put a "not now":
/// on a row of its own it cost the field a touch target's height and pushed the provider
/// buttons further down. It is given the rest of the row, so at a large text size its
/// label wraps beside the crest rather than running into it.
class _SignInBrandMark extends StatelessWidget {
  const _SignInBrandMark({required this.guest});

  final Widget guest;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    // Inside the field: white text, and the field's own muted pair, each clearing 4.5:1
    // at the field's lightest point.
    final muted = SakhninColours.of(context).onSurfaceMuted;

    return Column(
      // Start, not centre: the wordmark and the form's labels below hang from the same
      // edge, and that edge follows the language.
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Crest(size: SakhninTokens.space20),
            const SizedBox(width: SakhninTokens.space4),
            Expanded(
              child: Align(
                alignment: AlignmentDirectional.topEnd,
                child: guest,
              ),
            ),
          ],
        ),
        const SizedBox(height: SakhninTokens.space4),
        Text(l10n.appTitle, style: theme.textTheme.displayMedium),
        const SizedBox(height: SakhninTokens.space2),
        Text(
          l10n.signInSubtitle,
          style: theme.textTheme.bodyLarge?.copyWith(color: muted),
        ),
      ],
    );
  }
}
