import 'package:flutter/foundation.dart' show kDebugMode;
// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../design_system/app_theme.dart';
import '../../../design_system/brand.dart';
import '../../../design_system/floodlight.dart';
import '../../../design_system/motion.dart';
import '../../../design_system/showcase_screen.dart';
import '../../../l10n/app_localizations.dart';
import '../../admin/data/admin_access.dart';
import '../../admin/presentation/admin_hub_screen.dart';
import '../../auth/data/auth_controller.dart';
import '../../auth/data/auth_repository.dart' show CurrentUser;
import '../../community/presentation/appeals_screen.dart';
import '../../engagement/presentation/points_screen.dart';
import '../../membership/presentation/membership_screen.dart';
import '../../settings/presentation/notification_settings_screen.dart';
import '../../squad/presentation/followed_players_screen.dart';
import '../../tickets/presentation/wallet_screen.dart';

/// How far down its lacquer the bar above this screen falls. The cover photograph below it
/// starts at the same red, so the bar runs on into the crowd rather than stopping at a seam.
const double _barDepth = 0.4;

/// The full-width pills of the club's first app's profile: its tickets button, and the
/// sign-in and sign-out ones. The theme's lacquer still paints the filled one; the button
/// clips it to the pill.
final ButtonStyle _filledPill = FilledButton.styleFrom(
  shape: const StadiumBorder(),
  minimumSize: const Size.fromHeight(
    SakhninTokens.touchTargetMinimum + SakhninTokens.space1,
  ),
);

final ButtonStyle _outlinedPill = OutlinedButton.styleFrom(
  shape: const StadiumBorder(),
  minimumSize: const Size.fromHeight(
    SakhninTokens.touchTargetMinimum + SakhninTokens.space1,
  ),
);

/// The supporter's profile, as the club's first app drew it: a band of the crowd, the
/// supporter's picture overlapping its lower edge, their name, then the buttons — and,
/// below them, the rest of the supporter's own corner as one card of rows.
///
/// It was the sixth tab. The platforms' tab bars hold five sections, and an account is not
/// a section a supporter browses — it is reached from the avatar at the end of the header,
/// where both platforms put it, and pushed like any other screen, so system Back and the
/// iOS edge swipe bring the supporter back to the section they left.
///
/// There is no "Manage profile" button, though the first app had one: the API has no way
/// to change a profile yet, and a button that leads to a form that cannot save is worse
/// than none. A guest sees the way in instead: [onSignIn], which the root hands the shell
/// while a guest is browsing.
class AccountScreen extends ConsumerWidget {
  const AccountScreen({super.key, this.onSignIn});

  final VoidCallback? onSignIn;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context)!;

    // The screen leaves with the session. Signing out — here, or a session the server
    // ended — swaps the root to the sign-in screen *underneath* this route, and an account
    // page for nobody left on top of it is a dead end the supporter has to back out of.
    // Whatever was opened from here goes too.
    ref.listen<AuthState>(authControllerProvider, (previous, next) {
      if (previous is AuthSignedIn && next is! AuthSignedIn) {
        Navigator.of(context).popUntil((route) => route.isFirst);
      }
    });

    final state = ref.watch(authControllerProvider);
    final user = state is AuthSignedIn ? state.user : null;

    return Scaffold(
      appBar: AppBar(
        title: Text(l10n.accountTab),
        // The lit bar the app's pushed screens wear, falling to the red the cover
        // photograph below it starts from.
        flexibleSpace: const LitField(depth: _barDepth),
      ),
      body: user == null
          ? _GuestAccount(onSignIn: onSignIn)
          : _SignedInAccount(user: user),
    );
  }
}

class _SignedInAccount extends ConsumerWidget {
  const _SignedInAccount({required this.user});

  final CurrentUser user;

  /// Where a row's words start — past the gutter, the leading icon and the gap — so the
  /// seat-row breaks line up with the text, as grouped lists do on both platforms.
  static const _rowTextInset =
      SakhninTokens.space4 + SakhninTokens.iconMd + SakhninTokens.space3;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    final safe = MediaQuery.paddingOf(context);
    final trimmed = user.displayName?.trim() ?? '';
    final name = trimmed.isEmpty ? null : trimmed;

    void open(Widget screen) => Navigator.of(
      context,
    ).push(MaterialPageRoute<void>(builder: (_) => screen));

    // The content keeps clear of a landscape notch; the cover runs edge to edge.
    Widget inset(Widget child) => Padding(
      padding: EdgeInsets.fromLTRB(
        SakhninTokens.space4 + safe.left,
        0,
        SakhninTokens.space4 + safe.right,
        0,
      ),
      child: child,
    );

    return ListView(
      // A pushed screen has no rail under it, so the end of the list clears the home
      // indicator itself.
      padding: EdgeInsets.only(bottom: SakhninTokens.space8 + safe.bottom),
      children: [
        const _ProfileHeader(),
        const SizedBox(height: SakhninTokens.space3),
        inset(
          Entrance(
            child: Column(
              children: [
                // The person, not the connection state: their name, and the address they
                // signed in with beneath it — or the address alone, for an account that
                // skipped the name at registration.
                Text(
                  name ?? user.email,
                  textAlign: TextAlign.center,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: theme.textTheme.headlineSmall,
                ),
                if (name != null) ...[
                  const SizedBox(height: SakhninTokens.space1),
                  Text(
                    user.email,
                    textAlign: TextAlign.center,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: theme.textTheme.bodyMedium?.copyWith(
                      color: colours.onSurfaceMuted,
                    ),
                  ),
                ],
              ],
            ),
          ),
        ),
        const SizedBox(height: SakhninTokens.space6),
        // The first app's two pills, in its order: the red one for tickets — what a
        // supporter opens this screen for on a match day, at the turnstile — and the
        // outlined one for signing out, the one thing here that undoes something rather
        // than going somewhere. The screen closes itself once the session has gone (see
        // AccountScreen).
        inset(
          Entrance(
            index: 1,
            child: FilledButton.icon(
              style: _filledPill,
              clipBehavior: Clip.antiAlias,
              icon: const Icon(Icons.confirmation_number_outlined),
              label: Text(l10n.ticketsMyTickets),
              onPressed: () => open(const WalletScreen()),
            ),
          ),
        ),
        const SizedBox(height: SakhninTokens.space3),
        inset(
          Entrance(
            index: 2,
            child: OutlinedButton(
              style: _outlinedPill,
              onPressed: () =>
                  ref.read(authControllerProvider.notifier).signOut(),
              child: Text(l10n.actionSignOut),
            ),
          ),
        ),
        const SizedBox(height: SakhninTokens.space8),
        // The rest of the supporter's corner, below the first app's screen: one white card
        // of rows rather than more pills. Seven identical pills read as seven equally
        // weighted decisions; a list of rows reads as a place to go, which is what these
        // are.
        inset(
          Entrance(
            index: 3,
            child: Card(
              clipBehavior: Clip.antiAlias,
              child: SeatRows(
                indent: _rowTextInset,
                children: [
                  // Staff only, and first for them: an account that can run part of the
                  // club opens this screen mostly to do that. A supporter never sees it —
                  // and an account that reached the screens anyway would be refused by
                  // the API, which checks the same permissions on every call.
                  if (AdminAccess.of(user).any)
                    _AccountRow(
                      icon: Icons.admin_panel_settings_outlined,
                      label: l10n.adminTitle,
                      onTap: () => open(const AdminHubScreen()),
                    ),
                  // First of the rows: points are the thing a supporter comes back to
                  // check, and burying them under settings is how a loyalty scheme goes
                  // unnoticed.
                  _AccountRow(
                    icon: Icons.emoji_events_outlined,
                    label: l10n.pointsAndLeaderboard,
                    onTap: () => open(const PointsScreen()),
                  ),
                  _AccountRow(
                    icon: Icons.card_membership_outlined,
                    label: l10n.membershipTitle,
                    onTap: () => open(const MembershipScreen()),
                  ),
                  _AccountRow(
                    icon: Icons.star_outline,
                    label: l10n.followedPlayers,
                    onTap: () => open(const FollowedPlayersScreen()),
                  ),
                  _AccountRow(
                    icon: Icons.notifications_outlined,
                    label: l10n.notificationSettings,
                    onTap: () => open(const NotificationSettingsScreen()),
                  ),
                  // The screen decides for itself whether the community is switched on —
                  // a 404 reads as "not launched yet", the same as the feed — so this row
                  // is always present rather than gated on a flag the app does not hold.
                  // A supporter who was moderated needs the route to exist.
                  _AccountRow(
                    icon: Icons.gavel_outlined,
                    label: l10n.appealsTitle,
                    onTap: () => open(const AppealsScreen()),
                  ),
                  // Debug builds only. The showcase is how a design review happens
                  // without installing the toolchain — a tool for the people building the
                  // app, not a destination for a supporter, to whom a "Design system" row
                  // reads as something left switched on by accident.
                  if (kDebugMode)
                    _AccountRow(
                      icon: Icons.palette_outlined,
                      label: l10n.designSystemTitle,
                      onTap: () => open(const ShowcaseScreen()),
                    ),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }
}

/// The band of the crowd and the supporter's picture overlapping its lower edge.
class _ProfileHeader extends StatelessWidget {
  const _ProfileHeader();

  static const double _cover = 176;
  static const double _portrait = 124;

  @override
  Widget build(BuildContext context) {
    return const SizedBox(
      height: _cover + _portrait / 2,
      child: Stack(
        children: [
          PositionedDirectional(
            top: 0,
            start: 0,
            end: 0,
            height: _cover,
            child: _Cover(),
          ),
          PositionedDirectional(
            start: 0,
            end: 0,
            bottom: 0,
            child: Center(child: _Portrait(size: _portrait)),
          ),
        ],
      ),
    );
  }
}

/// The club's own crowd: red and white flags in the north stand, under a wash of the bar's
/// red that thins towards the bottom, so the lit bar runs on into the photograph.
class _Cover extends StatelessWidget {
  const _Cover();

  @override
  Widget build(BuildContext context) {
    final colours = SakhninColours.of(context);
    final bar = Color.lerp(colours.fieldTop, colours.fieldBottom, _barDepth)!;
    return PhotoBackdrop(
      asset: BrandAsset.fansCrowd,
      scrimTop: bar.withValues(alpha: 0.9),
      scrimBottom: bar.withValues(alpha: 0.15),
      // Enlarged into the flags, which crops the pitch-side advertising along the bottom
      // edge and the photographer's mark along the top.
      alignment: const Alignment(0, -0.1),
      zoom: 1.3,
    );
  }
}

/// The supporter's picture: the crest on a white disc, ringed in white.
///
/// The API keeps no photograph of a supporter, so for now it is always the crest — as it
/// was in the club's first app whenever there was no photograph, and as the club asked for
/// wherever an image is missing. Excluded from semantics: the crest would announce the
/// club, and the name beneath already says whose page this is.
class _Portrait extends StatelessWidget {
  const _Portrait({required this.size});

  final double size;

  static const double _ring = SakhninTokens.space1 + 1;

  @override
  Widget build(BuildContext context) {
    final day = Theme.of(context).brightness == Brightness.light;
    final disc = size - _ring * 2;
    return ExcludeSemantics(
      child: Container(
        width: size,
        height: size,
        padding: const EdgeInsets.all(_ring),
        decoration: BoxDecoration(
          color: SakhninTokens.white,
          shape: BoxShape.circle,
          // Lit from above: the shadow falls below the disc, onto the page.
          boxShadow: [
            BoxShadow(
              color: SakhninTokens.ink900.withValues(alpha: day ? 0.22 : 0.6),
              offset: const Offset(0, SakhninTokens.space1 + 2),
              blurRadius: SakhninTokens.space5,
            ),
          ],
        ),
        child: DecoratedBox(
          // A hairline inside the ring, so the ring reads as a ring around the disc and
          // not as more of it.
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: SakhninTokens.white,
            border: Border.all(color: SakhninTokens.ink100),
          ),
          child: Center(child: Crest(size: disc * 0.7)),
        ),
      ),
    );
  }
}

/// A guest's profile: the same band and crest, the reason to sign in, and the way in.
class _GuestAccount extends StatelessWidget {
  const _GuestAccount({required this.onSignIn});

  final VoidCallback? onSignIn;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final safe = MediaQuery.paddingOf(context);
    final sides = EdgeInsets.fromLTRB(
      SakhninTokens.space4 + safe.left,
      0,
      SakhninTokens.space4 + safe.right,
      0,
    );

    return ListView(
      padding: EdgeInsets.only(bottom: SakhninTokens.space8 + safe.bottom),
      children: [
        const _ProfileHeader(),
        const SizedBox(height: SakhninTokens.space5),
        Padding(
          padding: sides,
          child: Entrance(
            child: Text(
              l10n.signInSubtitle,
              textAlign: TextAlign.center,
              style: theme.textTheme.titleMedium,
            ),
          ),
        ),
        if (onSignIn != null) ...[
          const SizedBox(height: SakhninTokens.space6),
          Padding(
            padding: sides,
            child: Entrance(
              index: 1,
              child: FilledButton(
                style: _filledPill,
                clipBehavior: Clip.antiAlias,
                onPressed: () {
                  // The root swaps to the sign-in screen beneath this route first, so
                  // closing it reveals the form rather than the shell for a frame.
                  onSignIn!();
                  Navigator.of(context).pop();
                },
                child: Text(l10n.actionSignIn),
              ),
            ),
          ),
        ],
      ],
    );
  }
}

/// A row in the account list: an icon, a destination, and the chevron that says so.
class _AccountRow extends StatelessWidget {
  const _AccountRow({
    required this.icon,
    required this.label,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);

    return Pressable(
      child: ListTile(
        onTap: onTap,
        leading: Icon(icon, color: theme.colorScheme.primary),
        title: Text(label, style: theme.textTheme.bodyLarge),
        // `chevron_right` carries `matchTextDirection`, so it turns around in Arabic on
        // its own — pointing at the edge the row actually leads towards.
        trailing: Icon(
          Icons.chevron_right,
          size: SakhninTokens.iconSm,
          color: colours.onSurfaceMuted,
        ),
      ),
    );
  }
}

/// The header's way to the account: the supporter's avatar at the end of the lit bar.
///
/// A full touch target around a smaller disc, and announced as "account" — the initial
/// inside it is a picture of the supporter, not a word a screen reader should spell out.
class AccountButton extends StatelessWidget {
  const AccountButton({super.key, required this.user, required this.onPressed});

  /// Null for a guest, who gets the crest.
  final CurrentUser? user;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    final label = AppLocalizations.of(context)!.accountTab;
    final light = SakhninColours.of(context).onField;
    return Tooltip(
      message: label,
      excludeFromSemantics: true,
      child: Semantics(
        container: true,
        button: true,
        label: label,
        child: InkResponse(
          onTap: onPressed,
          radius: SakhninTokens.touchTargetMinimum / 2,
          // The field's light, as every press on the lit bar is.
          splashColor: light.withValues(alpha: 0.24),
          highlightColor: light.withValues(alpha: 0.12),
          focusColor: light.withValues(alpha: 0.24),
          hoverColor: light.withValues(alpha: 0.08),
          child: SizedBox.square(
            dimension: SakhninTokens.touchTargetMinimum,
            child: Center(
              child: ExcludeSemantics(child: SupporterAvatar(user: user)),
            ),
          ),
        ),
      ),
    );
  }
}

/// The supporter as a disc on the club's red: their initial, or the crest.
///
/// Always on a field — the header, the identity card — so it is a white card with the
/// field's red on it, the way a button is drawn on a field. The crest stands in when there
/// is nobody to draw an initial for (a guest), never a grey silhouette: the club's own mark
/// says more than a placeholder does. The crest keeps its own colours on the white disc.
class SupporterAvatar extends StatelessWidget {
  const SupporterAvatar({super.key, required this.user, this.size = compact});

  final CurrentUser? user;
  final double size;

  /// In the header, inside its touch target: the crest's own size, so the bar is framed by
  /// two marks of one size, the club's at the start and the supporter's at the end.
  static const double compact =
      SakhninTokens.touchTargetMinimum - SakhninTokens.space4;

  /// For a screen that shows the supporter larger than the header does. The account's
  /// own picture is the crest on a ringed disc of its own, since no photograph is kept.
  static const double large = SakhninTokens.space12 + SakhninTokens.space2;

  /// The letter that stands for [user]: the first of their name, or of their address when
  /// they skipped the name at registration. Null for a guest.
  static String? initialOf(CurrentUser? user) {
    if (user == null) return null;
    final name = user.displayName?.trim() ?? '';
    final source = name.isNotEmpty ? name : user.email.trim();
    if (source.isEmpty) return null;
    // `characters`, not `[0]`: an Arabic or Hebrew letter can be more than one code unit,
    // and slicing by index would draw half a glyph.
    return source.characters.first.toUpperCase();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    final initial = initialOf(user);
    final style =
        (size < SakhninTokens.touchTargetMinimum
                ? theme.textTheme.titleMedium
                : theme.textTheme.headlineMedium)
            ?.copyWith(
              color: colours.fieldTop,
              fontWeight: FontWeight.w700,
              height: 1,
            );

    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(color: colours.onField, shape: BoxShape.circle),
      child: initial == null
          ? Crest(size: size * 0.72)
          // A letter in a fixed disc is a picture, so it scales with the disc rather than
          // with the text setting, and never spills over its edge.
          : Padding(
              padding: EdgeInsets.all(size * 0.18),
              child: FittedBox(
                fit: BoxFit.scaleDown,
                child: Text(initial, style: style, maxLines: 1),
              ),
            ),
    );
  }
}
