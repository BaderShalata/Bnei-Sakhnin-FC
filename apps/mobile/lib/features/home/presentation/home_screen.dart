import 'package:flutter/foundation.dart' show kDebugMode;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../design_system/app_theme.dart';
import '../../../design_system/brand.dart';
import '../../../design_system/motion.dart';
import '../../../design_system/showcase_screen.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/auth_controller.dart';
import '../../engagement/presentation/points_screen.dart';
import '../../membership/presentation/membership_screen.dart';
import '../../tickets/presentation/wallet_screen.dart';
import '../../matches/presentation/matches_screen.dart';
import '../../community/presentation/appeals_screen.dart';
import '../../community/presentation/community_screen.dart';
import '../../news/presentation/news_feed_screen.dart';
import '../../shop/presentation/shop_screen.dart';
import '../../search/presentation/search_screen.dart';
import '../../squad/presentation/followed_players_screen.dart';
import '../../settings/presentation/notification_settings_screen.dart';
import '../../squad/presentation/squad_screen.dart';

/// The supporter app shell.
///
/// News is the first tab because it is the reason most supporters open the app between
/// match days. The remaining sections arrive in later phases; rather than showing empty
/// tabs that look broken, only what exists is offered.
class HomeScreen extends ConsumerStatefulWidget {
  const HomeScreen({super.key, this.onSignIn});

  final VoidCallback? onSignIn;

  @override
  ConsumerState<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends ConsumerState<HomeScreen> {
  int _index = 0;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;

    final tabs = <({IconData icon, String label, Widget view})>[
      (
        icon: Icons.article_outlined,
        label: l10n.newsTab,
        view: const NewsFeedScreen(),
      ),
      (
        icon: Icons.sports_soccer_outlined,
        label: l10n.matchesTab,
        view: const MatchesScreen(),
      ),
      (
        icon: Icons.groups_outlined,
        label: l10n.squadTab,
        view: const SquadScreen(),
      ),
      (
        icon: Icons.forum_outlined,
        // "Fans", not "Community". Six destinations leaves roughly sixty points per label on
        // a 6.1-inch phone, and "Community" wrapped onto two lines — which pushed the row
        // taller than its neighbours and read as a rendering fault. It is also the shorter,
        // warmer word for what these people are. Each translation is held to the same
        // measure: «الجمهور», "אוהדים".
        label: l10n.fansTab,
        view: const CommunityScreen(),
      ),
      (
        icon: Icons.shopping_bag_outlined,
        // The shop's own title, not a second key saying the same word in a different place.
        label: l10n.shopTitle,
        view: const ShopScreen(),
      ),
      (
        icon: Icons.person_outline,
        label: l10n.accountTab,
        view: _AccountView(onSignIn: widget.onSignIn),
      ),
    ];

    return Scaffold(
      appBar: AppBar(
        // The bar deepens toward its bottom edge instead of sitting as one flat block of
        // red — the same cut of the brand gradient the lead story carries, so the top of
        // the app and the top story agree with each other. Vertical, so there is nothing
        // to mirror. In dark mode the bar is a raised surface rather than the club red,
        // and a red band there would float above a near-black page.
        flexibleSpace: const _AppBarBackdrop(),
        // The crest beside the name, not instead of it. A crest alone is recognisable to
        // supporters who already know the club and meaningless to anyone else, and the
        // wordmark is what tells a new user which app they have opened.
        title: Row(
          children: [
            const Crest(size: 30),
            const SizedBox(width: SakhninTokens.space2),
            // Shrunk to fit rather than allowed to run past the toolbar: on a 320-point
            // phone the wordmark at headline size is wider than the slot the toolbar
            // gives it, which striped the top of the app in English. Scaling down keeps
            // the whole name; ellipsising the club's name would not be an improvement.
            Flexible(
              child: FittedBox(
                fit: BoxFit.scaleDown,
                alignment: AlignmentDirectional.centerStart,
                child: Text(l10n.appTitle),
              ),
            ),
          ],
        ),
        actions: [
          IconButton(
            tooltip: l10n.searchTitle,
            icon: const Icon(Icons.search),
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute<void>(builder: (_) => const SearchScreen()),
            ),
          ),
        ],
      ),
      body: tabs[_index].view,
      bottomNavigationBar: NavigationBar(
        selectedIndex: _index,
        onDestinationSelected: (i) => setState(() => _index = i),
        destinations: [
          for (final tab in tabs)
            NavigationDestination(icon: Icon(tab.icon), label: tab.label),
        ],
      ),
    );
  }
}

/// The depth behind the app bar's title, in the theme that has a club colour to give it.
class _AppBarBackdrop extends StatelessWidget {
  const _AppBarBackdrop();

  @override
  Widget build(BuildContext context) {
    if (Theme.of(context).brightness == Brightness.dark) {
      return const SizedBox.shrink();
    }
    return const DecoratedBox(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [SakhninTokens.red700, SakhninTokens.red800],
        ),
      ),
    );
  }
}

class _AccountView extends ConsumerWidget {
  const _AccountView({required this.onSignIn});

  final VoidCallback? onSignIn;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final state = ref.watch(authControllerProvider);
    final user = state is AuthSignedIn ? state.user : null;
    if (onSignIn != null && user == null) {
      return Center(
        child: FilledButton(
          onPressed: onSignIn,
          child: Text(l10n.actionSignIn),
        ),
      );
    }

    return ListView(
      padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
      children: [
        Entrance(
          child: Card(
            child: Padding(
              padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // The crest, not a generic avatar glyph: there is no photo and no display
                  // name to draw an initial from, and a grey silhouette says nothing that
                  // the club's own mark does not say better.
                  const Crest(size: 40),
                  const SizedBox(width: SakhninTokens.space3),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        // The person, not the connection state. "Signed in — your account
                        // is connected to the server" was Phase 1 scaffolding copy, and a
                        // card that greets a supporter with their own UUID reads as a
                        // debug build. Name first, address underneath; the title key
                        // stays as the fallback for an account with no display name.
                        Text(
                          user?.displayName ?? l10n.homeSignedInTitle,
                          style: theme.textTheme.titleLarge,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                        if (user != null) ...[
                          const SizedBox(height: SakhninTokens.space1),
                          Text(
                            user.email,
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
                ],
              ),
            ),
          ),
        ),
        const SizedBox(height: SakhninTokens.space4),
        // One grouped surface instead of a stack of outlined buttons. Seven identical
        // pills read as seven equally weighted decisions; a list of rows reads as a place
        // to go, which is what these are.
        Entrance(
          index: 1,
          child: Card(
            clipBehavior: Clip.antiAlias,
            child: Column(
              children: [
                // First of the account actions: points are the thing a supporter comes
                // back to check, and burying them under settings is how a loyalty scheme
                // goes unnoticed.
                _AccountRow(
                  icon: Icons.emoji_events_outlined,
                  label: l10n.pointsAndLeaderboard,
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute<void>(
                      builder: (_) => const PointsScreen(),
                    ),
                  ),
                ),
                const Divider(),
                // Above tickets, because a membership changes what a ticket costs and when
                // it can be bought — somebody deciding about tickets should see it first.
                _AccountRow(
                  icon: Icons.card_membership_outlined,
                  label: l10n.membershipTitle,
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute<void>(
                      builder: (_) => const MembershipScreen(),
                    ),
                  ),
                ),
                const Divider(),
                _AccountRow(
                  icon: Icons.confirmation_number_outlined,
                  label: l10n.ticketsMyTickets,
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute<void>(
                      builder: (_) => const WalletScreen(),
                    ),
                  ),
                ),
                const Divider(),
                _AccountRow(
                  icon: Icons.star_outline,
                  label: l10n.followedPlayers,
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute<void>(
                      builder: (_) => const FollowedPlayersScreen(),
                    ),
                  ),
                ),
                const Divider(),
                _AccountRow(
                  icon: Icons.notifications_outlined,
                  label: l10n.notificationSettings,
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute<void>(
                      builder: (_) => const NotificationSettingsScreen(),
                    ),
                  ),
                ),
                const Divider(),
                // The screen decides for itself whether the community is switched on — a
                // 404 reads as "not launched yet", the same as the feed — so this row is
                // always present rather than gated on a flag the app does not hold. A
                // supporter who was moderated needs the route to exist.
                _AccountRow(
                  icon: Icons.gavel_outlined,
                  label: l10n.appealsTitle,
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute<void>(
                      builder: (_) => const AppealsScreen(),
                    ),
                  ),
                ),
                // Debug builds only. The showcase is how a design review happens without
                // installing the toolchain — a tool for the people building the app, not
                // a destination for a supporter, to whom a "Design system" row reads as
                // something left switched on by accident.
                if (kDebugMode) ...[
                  const Divider(),
                  _AccountRow(
                    icon: Icons.palette_outlined,
                    label: l10n.designSystemTitle,
                    onTap: () => Navigator.of(context).push(
                      MaterialPageRoute<void>(
                        builder: (_) => const ShowcaseScreen(),
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ),
        const SizedBox(height: SakhninTokens.space4),
        // Left outside the group, and still a button: signing out is the one thing here
        // that undoes something rather than going somewhere.
        Entrance(
          index: 2,
          child: OutlinedButton.icon(
            icon: const Icon(Icons.logout),
            label: Text(l10n.actionSignOut),
            onPressed: () =>
                ref.read(authControllerProvider.notifier).signOut(),
          ),
        ),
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
    final colours = theme.extension<SakhninColours>()!;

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
