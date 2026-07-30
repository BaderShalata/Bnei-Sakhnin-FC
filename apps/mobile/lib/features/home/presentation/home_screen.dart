import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../design_system/brand.dart';
import '../../../design_system/showcase_screen.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/auth_controller.dart';
import '../../engagement/presentation/points_screen.dart';
import '../../membership/presentation/membership_screen.dart';
import '../../tickets/presentation/wallet_screen.dart';
import '../../matches/presentation/matches_screen.dart';
import '../../community/presentation/community_screen.dart';
import '../../news/presentation/news_feed_screen.dart';
import '../../shop/presentation/shop_screen.dart';
import '../../search/presentation/search_screen.dart';
import '../../squad/presentation/followed_players_screen.dart';
import '../../settings/presentation/notification_settings_screen.dart';
import '../../squad/presentation/squad_screen.dart';

/// The signed-in shell.
///
/// News is the first tab because it is the reason most supporters open the app between
/// match days. The remaining sections arrive in later phases; rather than showing empty
/// tabs that look broken, only what exists is offered.
class HomeScreen extends ConsumerStatefulWidget {
  const HomeScreen({super.key});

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
        // warmer word for what these people are.
        label: 'Fans',
        view: const CommunityScreen(),
      ),
      (
        icon: Icons.shopping_bag_outlined,
        label: 'Shop',
        view: const ShopScreen(),
      ),
      (
        icon: Icons.person_outline,
        label: l10n.accountTab,
        view: const _AccountView(),
      ),
    ];

    return Scaffold(
      appBar: AppBar(
        // The crest beside the name, not instead of it. A crest alone is recognisable to
        // supporters who already know the club and meaningless to anyone else, and the
        // wordmark is what tells a new user which app they have opened.
        title: Row(
          children: [
            const Crest(size: 30),
            const SizedBox(width: SakhninTokens.space2),
            Text(l10n.appTitle),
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

class _AccountView extends ConsumerWidget {
  const _AccountView();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final state = ref.watch(authControllerProvider);
    final user = state is AuthSignedIn ? state.user : null;

    return ListView(
      padding: const EdgeInsets.all(SakhninTokens.space4),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(SakhninTokens.space4),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(l10n.homeSignedInTitle, style: theme.textTheme.titleLarge),
                const SizedBox(height: SakhninTokens.space2),
                Text(l10n.homeSignedInBody, style: theme.textTheme.bodyMedium),
                if (user != null) ...[
                  const SizedBox(height: SakhninTokens.space3),
                  Text(
                    '${l10n.homeAccountId}: ${user.id}',
                    style: theme.textTheme.bodySmall,
                  ),
                ],
              ],
            ),
          ),
        ),
        const SizedBox(height: SakhninTokens.space4),
        // First of the account actions: points are the thing a supporter comes back to
        // check, and burying them under settings is how a loyalty scheme goes unnoticed.
        OutlinedButton.icon(
          icon: const Icon(Icons.emoji_events_outlined),
          label: const Text('Points and leaderboard'),
          onPressed: () => Navigator.of(context).push(
            MaterialPageRoute<void>(builder: (_) => const PointsScreen()),
          ),
        ),
        const SizedBox(height: SakhninTokens.space2),
        // Above tickets, because a membership changes what a ticket costs and when it can be
        // bought — somebody deciding about tickets should see it first.
        OutlinedButton.icon(
          icon: const Icon(Icons.card_membership_outlined),
          label: const Text('Membership'),
          onPressed: () => Navigator.of(context).push(
            MaterialPageRoute<void>(builder: (_) => const MembershipScreen()),
          ),
        ),
        const SizedBox(height: SakhninTokens.space2),
        OutlinedButton.icon(
          icon: const Icon(Icons.confirmation_number_outlined),
          label: const Text('My tickets'),
          onPressed: () => Navigator.of(context).push(
            MaterialPageRoute<void>(builder: (_) => const WalletScreen()),
          ),
        ),
        const SizedBox(height: SakhninTokens.space2),
        OutlinedButton.icon(
          icon: const Icon(Icons.star_outline),
          label: Text(l10n.followedPlayers),
          onPressed: () => Navigator.of(context).push(
            MaterialPageRoute<void>(
              builder: (_) => const FollowedPlayersScreen(),
            ),
          ),
        ),
        const SizedBox(height: SakhninTokens.space2),
        OutlinedButton.icon(
          icon: const Icon(Icons.notifications_outlined),
          label: Text(l10n.notificationSettings),
          onPressed: () => Navigator.of(context).push(
            MaterialPageRoute<void>(
              builder: (_) => const NotificationSettingsScreen(),
            ),
          ),
        ),
        const SizedBox(height: SakhninTokens.space2),
        OutlinedButton.icon(
          icon: const Icon(Icons.palette_outlined),
          label: Text(l10n.designSystemTitle),
          onPressed: () => Navigator.of(context).push(
            MaterialPageRoute<void>(builder: (_) => const ShowcaseScreen()),
          ),
        ),
        const SizedBox(height: SakhninTokens.space2),
        OutlinedButton.icon(
          icon: const Icon(Icons.logout),
          label: Text(l10n.actionSignOut),
          onPressed: () => ref.read(authControllerProvider.notifier).signOut(),
        ),
      ],
    );
  }
}
