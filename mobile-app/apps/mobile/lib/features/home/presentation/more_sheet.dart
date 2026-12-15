// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../design_system/app_theme.dart';
import '../../../design_system/floodlight.dart';
import '../../../design_system/motion.dart';
import '../../../l10n/app_localizations.dart';
import '../../about/presentation/about_club_screen.dart';
import '../../community/presentation/community_screen.dart';
import '../../engagement/presentation/points_screen.dart';
import '../../membership/presentation/membership_screen.dart';
import '../../settings/presentation/notification_settings_screen.dart';
import '../../settings/presentation/settings_screen.dart';
import '../../squad/presentation/squad_screen.dart';
import '../../tickets/presentation/wallet_screen.dart';
import 'sakhnin_junior_screen.dart';

/// One row of the More sheet.
@immutable
class _MoreItem {
  const _MoreItem({
    required this.key,
    required this.icon,
    required this.label,
    required this.screen,
    this.needsAccount = false,
  });

  final Key key;
  final IconData icon;
  final String label;
  final Widget Function(String title) screen;

  /// Only a signed-in supporter has one: a guest is offered the way to sign in.
  final bool needsAccount;
}

/// The sheet the bar's More seat opens: everything that is not one of the four sections,
/// as a column of white rows on a raised panel, and a red Close beneath — the club's first
/// app's menu, kept in its shape.
///
/// A row pushes its screen over the shell once the sheet has gone. Rows that belong to a
/// signed-in supporter (their tickets, membership, points, notifications) carry a lock
/// for a guest and lead to signing in.
class MoreSheet extends StatelessWidget {
  const MoreSheet({super.key, required this.signedIn, this.onSignIn});

  final bool signedIn;
  final VoidCallback? onSignIn;

  /// Keys on the rows, for tests and screenshot sweeps in any language.
  static const settingsKey = ValueKey<String>('more.settings');
  static const notificationsKey = ValueKey<String>('more.notifications');
  static const fanPageKey = ValueKey<String>('more.fan-page');
  static const ticketsKey = ValueKey<String>('more.tickets');
  static const squadKey = ValueKey<String>('more.squad');
  static const membershipKey = ValueKey<String>('more.membership');
  static const pointsKey = ValueKey<String>('more.points');
  static const juniorKey = ValueKey<String>('more.junior');
  static const aboutKey = ValueKey<String>('more.about');
  static const closeKey = ValueKey<String>('more.close');

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    final dark = theme.brightness == Brightness.dark;
    final navigator = Navigator.of(context);

    final items = [
      _MoreItem(
        key: settingsKey,
        icon: Icons.settings_rounded,
        label: l10n.settingsTitle,
        screen: (_) => const SettingsScreen(),
      ),
      _MoreItem(
        key: notificationsKey,
        icon: Icons.notifications_rounded,
        label: l10n.notificationSettings,
        screen: (_) => const NotificationSettingsScreen(),
        needsAccount: true,
      ),
      _MoreItem(
        key: fanPageKey,
        icon: Icons.groups_rounded,
        label: l10n.fanPageTitle,
        screen: (title) => _Page(title: title, child: const CommunityScreen()),
      ),
      _MoreItem(
        key: ticketsKey,
        icon: Icons.confirmation_number_rounded,
        label: l10n.ticketsTitle,
        screen: (_) => const WalletScreen(),
        needsAccount: true,
      ),
      _MoreItem(
        key: squadKey,
        icon: Icons.sports_rounded,
        label: l10n.squadTab,
        screen: (title) => _Page(title: title, child: const SquadScreen()),
      ),
      _MoreItem(
        key: membershipKey,
        icon: Icons.card_membership_rounded,
        label: l10n.membershipTitle,
        screen: (_) => const MembershipScreen(),
        needsAccount: true,
      ),
      _MoreItem(
        key: pointsKey,
        icon: Icons.emoji_events_rounded,
        label: l10n.pointsTitle,
        screen: (_) => const PointsScreen(),
        needsAccount: true,
      ),
      _MoreItem(
        key: juniorKey,
        icon: Icons.star_rounded,
        label: l10n.sakhninJuniorTitle,
        screen: (_) => const SakhninJuniorScreen(),
      ),
      // The club's own story, the website's About page — anyone's to read.
      _MoreItem(
        key: aboutKey,
        icon: Icons.info_rounded,
        label: l10n.aboutClubTitle,
        screen: (_) => const AboutClubScreen(),
      ),
    ];

    void open(_MoreItem item) {
      navigator.pop();
      if (item.needsAccount && !signedIn) {
        onSignIn?.call();
        return;
      }
      navigator.push(
        MaterialPageRoute<void>(builder: (_) => item.screen(item.label)),
      );
    }

    final panel = dark ? colours.surfaceRaised : const Color(0xFFF2F1F4);

    return Semantics(
      container: true,
      explicitChildNodes: true,
      label: l10n.moreTab,
      child: Padding(
        // Clear of the gesture bar or the system buttons, with room to breathe above them.
        padding: EdgeInsets.fromLTRB(
          SakhninTokens.space4,
          0,
          SakhninTokens.space4,
          SakhninTokens.space6 + MediaQuery.viewPaddingOf(context).bottom,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Flexible(
              child: Container(
                decoration: BoxDecoration(
                  color: panel,
                  borderRadius: BorderRadius.circular(SakhninTokens.radiusXl + 4),
                  boxShadow: dark
                      ? null
                      : const [
                          BoxShadow(
                            color: Color(0x33000000),
                            blurRadius: 30,
                            offset: Offset(0, 10),
                          ),
                        ],
                ),
                child: ListView.separated(
                  shrinkWrap: true,
                  padding: const EdgeInsets.fromLTRB(
                    SakhninTokens.space3,
                    SakhninTokens.space2,
                    SakhninTokens.space3,
                    SakhninTokens.space3,
                  ),
                  itemCount: items.length + 1,
                  separatorBuilder: (_, index) => SizedBox(
                    height: index == 0 ? SakhninTokens.space1 : SakhninTokens.space2,
                  ),
                  itemBuilder: (context, index) {
                    if (index == 0) return const _Handle();
                    final item = items[index - 1];
                    return Entrance(
                      index: index - 1,
                      child: _MoreRow(
                        key: item.key,
                        icon: item.icon,
                        label: item.label,
                        locked: item.needsAccount && !signedIn,
                        onTap: () => open(item),
                      ),
                    );
                  },
                ),
              ),
            ),
            const SizedBox(height: SakhninTokens.space3),
            Padding(
              padding: const EdgeInsetsDirectional.symmetric(
                horizontal: SakhninTokens.space8,
              ),
              child: FilledButton(
                key: closeKey,
                onPressed: navigator.pop,
                style: FilledButton.styleFrom(
                  minimumSize: const Size.fromHeight(50),
                  shape: const StadiumBorder(),
                ),
                child: Text(l10n.moreClose),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// The sheet's grip: says the panel can be pulled down to close.
class _Handle extends StatelessWidget {
  const _Handle();

  @override
  Widget build(BuildContext context) => Center(
    child: Container(
      width: 36,
      height: 4,
      margin: const EdgeInsets.only(top: SakhninTokens.space1),
      decoration: BoxDecoration(
        color: SakhninColours.of(context).onSurfaceMuted.withValues(alpha: 0.4),
        borderRadius: BorderRadius.circular(2),
      ),
    ),
  );
}

/// One white row: the club-red icon in its tint, the name, and the way in.
class _MoreRow extends StatelessWidget {
  const _MoreRow({
    super.key,
    required this.icon,
    required this.label,
    required this.locked,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final bool locked;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    final dark = theme.brightness == Brightness.dark;
    final card = dark ? theme.colorScheme.surface : SakhninTokens.white;

    return Material(
      color: card,
      borderRadius: BorderRadius.circular(SakhninTokens.radiusLg),
      elevation: dark ? 0 : 0.6,
      shadowColor: const Color(0x33000000),
      child: InkWell(
        borderRadius: BorderRadius.circular(SakhninTokens.radiusLg),
        onTap: onTap,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 56),
          child: Padding(
            padding: const EdgeInsetsDirectional.symmetric(
              horizontal: SakhninTokens.space3,
              vertical: SakhninTokens.space2,
            ),
            child: Row(
              children: [
                Container(
                  width: 34,
                  height: 34,
                  decoration: BoxDecoration(
                    color: dark ? SakhninTokens.red900 : SakhninTokens.red50,
                    shape: BoxShape.circle,
                  ),
                  child: Icon(
                    icon,
                    size: 19,
                    color: dark ? SakhninTokens.red200 : SakhninTokens.red600,
                  ),
                ),
                const SizedBox(width: SakhninTokens.space3),
                Expanded(
                  child: Text(
                    label,
                    style: theme.textTheme.bodyLarge?.copyWith(
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
                if (locked) ...[
                  Icon(
                    Icons.lock_outline_rounded,
                    size: 18,
                    color: colours.onSurfaceMuted,
                  ),
                  const SizedBox(width: SakhninTokens.space1),
                ],
                Icon(
                  Icons.chevron_right_rounded,
                  color: colours.onSurfaceMuted,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// A section's screen pushed on its own, under a header that names it.
class _Page extends StatelessWidget {
  const _Page({required this.title, required this.child});

  final String title;
  final Widget child;

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: Text(title),
      flexibleSpace: const LitField(depth: 0.4),
    ),
    body: child,
  );
}
