// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../design_system/app_theme.dart';
import '../../../design_system/floodlight.dart';
import '../../../design_system/motion.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/auth_controller.dart';
import '../data/admin_access.dart';
import 'fan_page_admin_screen.dart';
import 'news_admin_screen.dart';
import 'shop_admin_screen.dart';
import 'videos_admin_screen.dart';

/// The club admin: the sections this account may manage from the phone.
///
/// Reached from a row on the account screen that only staff see. The rest of running the
/// club — match day, tickets, polls, moderation — lives in the web admin panel, and the
/// footnote says so rather than leaving staff to wonder where it went.
class AdminHubScreen extends ConsumerWidget {
  const AdminHubScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    final safe = MediaQuery.paddingOf(context);
    final state = ref.watch(authControllerProvider);
    final access = AdminAccess.of(state is AuthSignedIn ? state.user : null);

    void open(Widget screen) => Navigator.of(
      context,
    ).push(MaterialPageRoute<void>(builder: (_) => screen));

    final sections = [
      if (access.news)
        _Section(
          icon: Icons.newspaper_outlined,
          title: l10n.adminNews,
          subtitle: l10n.adminNewsSubtitle,
          onTap: () => open(const NewsAdminScreen()),
        ),
      if (access.junior)
        _Section(
          icon: Icons.child_care_outlined,
          title: l10n.sakhninJuniorTitle,
          subtitle: l10n.adminJuniorSubtitle,
          onTap: () => open(const NewsAdminScreen(junior: true)),
        ),
      if (access.fanPage)
        _Section(
          icon: Icons.forum_outlined,
          title: l10n.fanPageTitle,
          subtitle: l10n.adminFanPageSubtitle,
          onTap: () => open(const FanPageAdminScreen()),
        ),
      if (access.shop)
        _Section(
          icon: Icons.storefront_outlined,
          title: l10n.adminShop,
          subtitle: l10n.adminShopSubtitle,
          onTap: () => open(const ShopAdminScreen()),
        ),
      if (access.videos)
        _Section(
          icon: Icons.smart_display_outlined,
          title: l10n.adminVideos,
          subtitle: l10n.adminVideosSubtitle,
          onTap: () => open(const VideosAdminScreen()),
        ),
    ];

    return Scaffold(
      appBar: AppBar(
        title: Text(l10n.adminTitle),
        flexibleSpace: const LitField(depth: 0.4),
      ),
      body: ListView(
        padding: EdgeInsets.fromLTRB(
          SakhninTokens.space4 + safe.left,
          SakhninTokens.space5,
          SakhninTokens.space4 + safe.right,
          SakhninTokens.space8 + safe.bottom,
        ),
        children: [
          Entrance(
            child: Text(l10n.adminSubtitle, style: theme.textTheme.titleMedium),
          ),
          const SizedBox(height: SakhninTokens.space4),
          Entrance(
            index: 1,
            child: Card(
              clipBehavior: Clip.antiAlias,
              child: SeatRows(
                indent:
                    SakhninTokens.space4 +
                    SakhninTokens.iconMd +
                    SakhninTokens.space3,
                children: sections,
              ),
            ),
          ),
          const SizedBox(height: SakhninTokens.space5),
          Entrance(
            index: 2,
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(
                  Icons.computer_outlined,
                  size: SakhninTokens.iconSm,
                  color: colours.onSurfaceMuted,
                ),
                const SizedBox(width: SakhninTokens.space2),
                Expanded(
                  child: Text(
                    l10n.adminMoreOnWeb,
                    style: theme.textTheme.bodySmall?.copyWith(
                      color: colours.onSurfaceMuted,
                    ),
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

class _Section extends StatelessWidget {
  const _Section({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    return Pressable(
      child: ListTile(
        onTap: onTap,
        leading: Icon(icon, color: theme.colorScheme.primary),
        title: Text(title, style: theme.textTheme.bodyLarge),
        subtitle: Text(
          subtitle,
          style: theme.textTheme.bodySmall?.copyWith(
            color: colours.onSurfaceMuted,
          ),
        ),
        trailing: Icon(
          Icons.chevron_right,
          size: SakhninTokens.iconSm,
          color: colours.onSurfaceMuted,
        ),
      ),
    );
  }
}
