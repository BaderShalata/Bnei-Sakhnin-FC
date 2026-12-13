import 'dart:math' as math;

import 'package:flutter/foundation.dart';
// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../design_system/app_theme.dart';
import '../../../design_system/floodlight.dart';
import '../../../design_system/form_error.dart';
import '../../../l10n/app_localizations.dart';
import '../data/auth_controller.dart';
import '../data/social_sign_in.dart';
import 'sign_in_lock.dart';
import 'social_brand_marks.dart';

/// "Continue with Apple" (on Apple devices only) and "Continue with Google", beneath an
/// "or" divider.
///
/// Self-contained on purpose. The sign-in and register screens each insert it as a single
/// widget, so restyling either screen never has to reach in here, and the providers' brand
/// rules — which are theirs, not this app's design system's to change — live in one place.
///
/// Everything a tap can lead to is handled here too: the busy state, cancellation that says
/// nothing, a sentence in the supporter's language for every failure, and leaving the auth
/// screens once signed in. Whether a tap may start anything at all is not decided here but
/// by [signInInFlightProvider], which every way in shares: while the email form or another
/// provider is signing in, both buttons wait, and while one of these is, so does the form.
class SocialSignInButtons extends ConsumerStatefulWidget {
  const SocialSignInButtons({super.key});

  @override
  ConsumerState<SocialSignInButtons> createState() =>
      _SocialSignInButtonsState();
}

class _SocialSignInButtonsState extends ConsumerState<SocialSignInButtons> {
  SocialSignInException? _failure;

  Future<void> _signIn(SocialProvider provider) async {
    final lock = ref.read(signInInFlightProvider.notifier);
    // The button was disabled by the rebuild that took the slot, but a second tap can
    // land in the same frame; the lock refuses it, and this keeps the error line as it is.
    if (lock.busy) return;
    // Both read before the first await. A successful sign-in replaces the screen this sits
    // on, so the context may be gone by the time it returns.
    final locale = Localizations.localeOf(context).languageCode;
    final navigator = Navigator.of(context);
    setState(() => _failure = null);

    await lock.run(SignInAttempt.social(provider), () async {
      try {
        await ref
            .read(authControllerProvider.notifier)
            .signInWithSocial(provider, locale: locale);
        // On the register screen a route sits above the root, and the root has already
        // swapped to home underneath it; popping back is what shows the supporter they are
        // in. On the sign-in screen there is nothing to pop.
        navigator.popUntil((route) => route.isFirst);
      } on SocialSignInException catch (e) {
        // The supporter sees a sentence; the developer needs the cause behind it. Debug
        // builds only: the cause is an SDK message that can name internal configuration.
        if (kDebugMode) debugPrint('$e');
        // Closing the Google sheet or the Apple dialog is a decision, not a failure.
        if (e.failure != SocialSignInFailure.cancelled && mounted) {
          setState(() => _failure = e);
        }
      } catch (e) {
        // The controller promises SocialSignInException and nothing else. This is the belt
        // to that brace: a broken promise is still a sentence on screen, never a crash.
        if (mounted) {
          setState(
            () => _failure = SocialSignInException(
              provider,
              SocialSignInFailure.failed,
              e,
            ),
          );
        }
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final inFlight = ref.watch(signInInFlightProvider);
    final idle = inFlight == null;
    final backdrop = _Backdrop.of(context);
    final platform = Theme.of(context).platform;
    final failure = _failure;

    final apple = switch (backdrop) {
      // Black on a light screen; white on a dark one and on a coloured one: the styles
      // Apple's guidelines name for those backgrounds. The logo and title always take the
      // opposite colour.
      _Backdrop.light => (fill: _Brand.black, ink: _Brand.white),
      _Backdrop.dark ||
      _Backdrop.colour => (fill: _Brand.white, ink: _Brand.black),
    };
    final google = switch (backdrop) {
      _Backdrop.light => GoogleButtonTheme.light,
      _Backdrop.dark => GoogleButtonTheme.dark,
      // Neutral has no stroke, which on the club's red would read as a grey seam.
      _Backdrop.colour => GoogleButtonTheme.neutral,
    };

    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _OrDivider(label: l10n.socialDividerOr),
        if (offersApple(platform)) ...[
          _BrandButton(
            title: l10n.socialContinueWithApple,
            fill: apple.fill,
            foreground: apple.ink,
            titleStyle: _titleStyle,
            markSlot: SocialButtonGeometry.markSlot(platform),
            mark: Padding(
              padding: EdgeInsetsDirectional.only(
                start: SocialButtonGeometry.appleLogoStart(platform),
              ),
              child: AppleLogo(
                height: SocialButtonGeometry.height,
                colour: apple.ink,
              ),
            ),
            endPadding: (width) =>
                SocialButtonGeometry.endPadding(width, platform),
            busy: inFlight == SignInAttempt.apple,
            onPressed: idle ? () => _signIn(SocialProvider.apple) : null,
          ),
          const SizedBox(height: SakhninTokens.space3),
        ],
        _BrandButton(
          title: l10n.socialContinueWithGoogle,
          fill: google.fill,
          foreground: google.text,
          stroke: google.stroke,
          titleStyle: _titleStyle,
          markSlot: SocialButtonGeometry.markSlot(platform),
          mark: Padding(
            padding: EdgeInsetsDirectional.only(
              start: SocialButtonGeometry.googleInset(platform),
            ),
            child: const GoogleLogo(size: SocialButtonGeometry.googleMark),
          ),
          endPadding: (width) =>
              SocialButtonGeometry.endPadding(width, platform),
          busy: inFlight == SignInAttempt.google,
          onPressed: idle ? () => _signIn(SocialProvider.google) : null,
        ),
        FormErrorText(
          message: failure == null ? null : _messageFor(failure, l10n),
        ),
      ],
    );
  }

  /// One title style for both buttons. Stacked together, two sizes read as a mistake, so
  /// Apple's title takes Google's size and line height rather than its own 43 percent of
  /// the button's height — which the Human Interface Guidelines give only as a general
  /// rule ("in general"), not a requirement.
  static const _titleStyle = TextStyle(
    fontSize: SocialButtonGeometry.titleSize,
    height:
        SocialButtonGeometry.titleLineHeight / SocialButtonGeometry.titleSize,
    fontWeight: FontWeight.w500,
  );

  static String _messageFor(SocialSignInException e, AppLocalizations l10n) {
    final name = e.provider.brandName;
    return switch (e.failure) {
      SocialSignInFailure.notConfigured => l10n.socialSignInNotInThisBuild(
        name,
      ),
      SocialSignInFailure.unavailable => l10n.socialSignInUnavailable(name),
      SocialSignInFailure.temporarilyUnavailable =>
        l10n.socialSignInTryAgainShortly(name),
      SocialSignInFailure.invalidToken => l10n.socialSignInInvalidToken(name),
      SocialSignInFailure.emailRequired => l10n.socialSignInEmailRequired(name),
      SocialSignInFailure.accountUnavailable =>
        l10n.socialSignInAccountUnavailable,
      SocialSignInFailure.differentMethod => l10n.socialSignInDifferentMethod,
      SocialSignInFailure.offline => l10n.errorOffline,
      SocialSignInFailure.rateLimited => l10n.errorRateLimited,
      // Cancellation never gets this far. It is listed rather than covered by a wildcard,
      // so a failure added later cannot reach the screen without words of its own.
      SocialSignInFailure.cancelled ||
      SocialSignInFailure.failed => l10n.socialSignInFailed(name),
    };
  }
}

/// Whether "Continue with Apple" is offered on [platform]: only on Apple's own devices.
///
/// On Android, Apple sign-in is a web page rather than the system sheet, it needs a
/// Services ID the club's Apple account has not set up, and supporters there do not expect
/// it. Google is offered everywhere.
@visibleForTesting
bool offersApple(TargetPlatform platform) =>
    platform == TargetPlatform.iOS || platform == TargetPlatform.macOS;

/// What the buttons sit on, which is what both providers choose their styles by.
enum _Backdrop {
  light,
  dark,

  /// A lit field: the club's red, in either theme.
  colour;

  static _Backdrop of(BuildContext context) {
    final theme = Theme.of(context);
    // Inside a LitField the theme's surface is the field's own red (LitField.themeOf),
    // so a later restyle that moves these buttons onto a field gets the right styles
    // without anyone remembering to ask for them.
    final colours = theme.extension<SakhninColours>();
    if (colours != null && theme.colorScheme.surface == colours.fieldTop) {
      return _Backdrop.colour;
    }
    return theme.brightness == Brightness.dark
        ? _Backdrop.dark
        : _Backdrop.light;
  }
}

/// Google's three button themes, from its Sign in with Google branding guidelines: the
/// fill, the one-pixel stroke inside the edge (none for neutral), and the title colour.
@visibleForTesting
enum GoogleButtonTheme {
  light(
    fill: Color(0xFFFFFFFF),
    stroke: Color(0xFF747775),
    text: Color(0xFF1F1F1F),
  ),
  dark(
    fill: Color(0xFF131314),
    stroke: Color(0xFF8E918F),
    text: Color(0xFFE3E3E3),
  ),
  neutral(fill: Color(0xFFF2F2F2), stroke: null, text: Color(0xFF1F1F1F));

  const GoogleButtonTheme({
    required this.fill,
    required this.stroke,
    required this.text,
  });

  final Color fill;
  final Color? stroke;
  final Color text;
}

/// The two buttons' measurements, worked out from each provider's own specification.
///
/// Public for the tests that hold them to it.
@visibleForTesting
abstract final class SocialButtonGeometry {
  /// The app's touch target. Apple asks for at least 44 points and Google's artwork is 40
  /// high but may be scaled; 48 satisfies both and the rule every other control here keeps.
  static const double height = SakhninTokens.touchTargetMinimum;

  /// Google's buttons are specified at 40 high. Google lets the button be scaled as long
  /// as the "G" is never stretched, so every one of its measurements below is scaled by
  /// the same factor as the height, which keeps the "G" and its padding in the proportion
  /// to the button that the artwork has.
  static const double googleScale = height / 40;

  /// The "G", 20 in the 40-high artwork.
  static const double googleMark = 20 * googleScale;

  /// Google's title size and line height, 14 on 20 in the 40-high artwork: 16.8 on 24 at
  /// 48. Both buttons use it, so the two titles match.
  static const double titleSize = 14 * googleScale;
  static const double titleLineHeight = 20 * googleScale;

  /// Padding before the "G": 12 on Android (and the web), 16 on iOS.
  static double googleInset(TargetPlatform platform) =>
      (platform == TargetPlatform.iOS ? 16 : 12) * googleScale;

  /// Space between the "G" and the title: 10 on Android, 12 on iOS.
  static double googleGap(TargetPlatform platform) =>
      (platform == TargetPlatform.iOS ? 12 : 10) * googleScale;

  /// Padding after the title: 12 on Android, 16 on iOS.
  static double googleEnd(TargetPlatform platform) =>
      (platform == TargetPlatform.iOS ? 16 : 12) * googleScale;

  /// The slot both marks share at the start edge: Google's padding, "G" and gap.
  static double markSlot(TargetPlatform platform) =>
      googleInset(platform) + googleMark + googleGap(platform);

  /// Where the "G"'s centre falls from the start edge.
  static double googleMarkCentre(TargetPlatform platform) =>
      googleInset(platform) + googleMark / 2;

  /// The space before Apple's logo artwork, so its glyph centres on the "G"'s line and the
  /// two marks stack in a column. Apple allows the space before its logo to be adjusted
  /// for exactly that, keeping the artwork itself the button's full height, uncropped.
  static double appleLogoStart(TargetPlatform platform) =>
      googleMarkCentre(platform) - AppleLogo.glyphCentreFor(height);

  /// The end padding both buttons keep, so their titles centre on the same line: at least
  /// Google's padding after the title, and at least the 8 percent of the button's width
  /// Apple asks to be left between its title and the button's edge.
  static double endPadding(double width, TargetPlatform platform) =>
      math.max(googleEnd(platform), width * 0.08);
}

/// The providers' fixed colours. Not design tokens, deliberately: these are the one part
/// of the screen this app's design system does not own.
abstract final class _Brand {
  static const black = Color(0xFF000000);
  static const white = Color(0xFFFFFFFF);

  /// Material's opacity for disabled content.
  static const disabledOpacity = 0.38;
}

/// One provider's button.
///
/// The colours, mark and title wording are the provider's, and so are the title's size and
/// the mark's size and spacing ([SocialButtonGeometry]). The corner radius and the title's
/// typeface are the app's. Apple's guidelines let a custom button use the app's corner
/// radius and font. Google's specify Google Sans Medium for the title; this app may not
/// ship another font, so the title is set in the app's own bundled face at Google's size
/// and weight — a knowing departure, and the only one. Google does allow the title to be
/// translated, and rectangular as well as pill shapes.
///
/// Drawn from a bare `Material` and `InkWell` rather than as a `FilledButton`, on purpose.
/// A themed button inherits whatever the app's button theme says — and the first restyle
/// painted both of these in the club's red lacquer, square-cornered, over the colours set
/// here. The app's theme is free to change; a provider's brand is not, so nothing here
/// reads it except the title's typeface.
class _BrandButton extends StatelessWidget {
  const _BrandButton({
    required this.title,
    required this.fill,
    required this.foreground,
    required this.titleStyle,
    required this.markSlot,
    required this.mark,
    required this.endPadding,
    required this.busy,
    required this.onPressed,
    this.stroke,
  });

  final String title;
  final Color fill;
  final Color foreground;
  final Color? stroke;

  /// The provider's size and weight for the title; the typeface is the theme's.
  final TextStyle titleStyle;

  /// The width at the start edge the mark sits in.
  final double markSlot;

  /// The provider's mark, already placed within the start slot.
  final Widget mark;

  /// The padding after the title, for a given button width.
  final double Function(double width) endPadding;

  final bool busy;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    final stroke = this.stroke;
    final enabled = onPressed != null;
    final shape = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(SakhninTokens.radiusMd),
      // Inside the edge, as Google specifies its stroke.
      side: stroke == null ? BorderSide.none : BorderSide(color: stroke),
    );
    final style = (Theme.of(context).textTheme.labelLarge ?? const TextStyle())
        .merge(titleStyle)
        .copyWith(color: foreground);

    // What a Material button would tell a screen reader, said here instead: one node, a
    // button, enabled or not, labelled by the title.
    return Semantics(
      container: true,
      button: true,
      enabled: enabled,
      child: Opacity(
        // A disabled button fades, as Material's do. The one in flight stays solid behind
        // its spinner, so it is plain which sign-in is running.
        opacity: enabled || busy ? 1 : _Brand.disabledOpacity,
        child: Material(
          color: fill,
          shape: shape,
          clipBehavior: Clip.antiAlias,
          textStyle: style,
          child: InkWell(
            onTap: onPressed,
            customBorder: shape,
            overlayColor: WidgetStateProperty.resolveWith((states) {
              if (states.contains(WidgetState.pressed)) {
                return foreground.withValues(alpha: 0.12);
              }
              if (states.contains(WidgetState.hovered) ||
                  states.contains(WidgetState.focused)) {
                return foreground.withValues(alpha: 0.08);
              }
              return null;
            }),
            child: ConstrainedBox(
              constraints: const BoxConstraints(
                minHeight: SocialButtonGeometry.height,
              ),
              child: LayoutBuilder(
                builder: (context, constraints) =>
                    _content(endPadding(constraints.maxWidth)),
              ),
            ),
          ),
        ),
      ),
    );
  }

  /// A Row, so the mark goes to the start edge in Arabic and Hebrew by itself; the mark is
  /// painted, so it never mirrors.
  Widget _content(double end) => Row(
    children: [
      SizedBox(
        width: markSlot,
        height: SocialButtonGeometry.height,
        child: Align(alignment: AlignmentDirectional.centerStart, child: mark),
      ),
      Expanded(
        child: Padding(
          padding: const EdgeInsetsDirectional.symmetric(
            vertical: SakhninTokens.space1,
          ),
          child: Stack(
            alignment: Alignment.center,
            children: [
              // Kept while busy: invisible, but still the button's label for a screen
              // reader, and still holding its size so the spinner causes no jump.
              Opacity(
                opacity: busy ? 0 : 1,
                alwaysIncludeSemantics: true,
                child: Text(
                  title,
                  textAlign: TextAlign.center,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
              if (busy)
                ExcludeSemantics(
                  child: SizedBox.square(
                    dimension: SakhninTokens.iconSm,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: foreground,
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
      SizedBox(width: end),
    ],
  );
}

/// "or", between two seat-row breaks: the stand's own separator rather than a plain rule.
class _OrDivider extends StatelessWidget {
  const _OrDivider({required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final muted =
        theme.extension<SakhninColours>()?.onSurfaceMuted ??
        theme.colorScheme.onSurfaceVariant;

    return Padding(
      padding: const EdgeInsetsDirectional.symmetric(
        vertical: SakhninTokens.space5,
      ),
      child: Row(
        children: [
          const Expanded(child: SeatRowDivider()),
          Padding(
            padding: const EdgeInsetsDirectional.symmetric(
              horizontal: SakhninTokens.space3,
            ),
            child: Text(
              label,
              style: theme.textTheme.bodySmall?.copyWith(color: muted),
            ),
          ),
          const Expanded(child: SeatRowDivider()),
        ],
      ),
    );
  }
}
