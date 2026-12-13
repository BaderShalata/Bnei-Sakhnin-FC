// The supporter app's shell: the lit header and the red bar around the four sections and
// the More sheet, as the club's first app laid them out.
//
// For whoever builds on the shell — the launch intro, the sections, the sweeps:
//
// * The intro lands its crest on [HeaderCrest], the crest beside the wordmark. It flies
//   under the Hero tag [HeaderCrest.heroTag] ('shell.header.crest') at [HeaderCrest.size]
//   points; for an intro drawn in an overlay rather than a route, [HomeScreen.crestKey]
//   puts a key of the caller's own (a GlobalKey) on it, to read where it sits on screen.
//   It is the real crest image: never tiles, never recoloured, never mirrored.
// * The header is `LitField(depth: 0)`: the lacquer's top colour, SakhninColours.fieldTop,
//   all the way to its bottom edge, under the floodlight sheen (which fades out inside the
//   bar).
// * The bar is the header's twin: the same `LitField(depth: 0)`, so top and bottom are one
//   red. Sections need no bottom inset for it. It is the Scaffold's bottomNavigationBar
//   without extendBody, so the body ends above it (the bar's height plus the bottom safe
//   area) whatever padding a section's list uses, and a section's snackbars and floating
//   buttons float above it.
// * Keys that hold in every language and whichever seat is lit: [HomeScreen.accountKey]
//   on the avatar, [HomeScreen.searchKey] on search, [HomeScreen.bagKey] on the bag,
//   [ShellSection.seatKey] on each section's seat and [HomeScreen.moreKey] on More.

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
import '../../../l10n/app_localizations.dart';
import '../../auth/data/auth_controller.dart';
import '../../matches/presentation/matches_screen.dart';
import '../../news/presentation/news_feed_screen.dart';
import '../../search/presentation/search_screen.dart';
import '../../shop/presentation/cart_screen.dart';
import '../../shop/presentation/shop_screen.dart';
import '../../videos/presentation/videos_screen.dart';
import 'account_screen.dart';
import 'more_sheet.dart';
import 'stand_rail.dart';

/// The four sections of the app, in the order the bar seats them from the reading start,
/// as the club's first app had them: Home, Fixtures, Videos, Shop — and then More, which
/// is not a section but the sheet of everything else.
enum ShellSection {
  home(Icons.home_outlined, Icons.home_rounded),
  fixtures(Icons.sports_soccer_outlined, Icons.sports_soccer),
  videos(Icons.videocam_outlined, Icons.videocam_rounded),
  shop(Icons.shopping_basket_outlined, Icons.shopping_basket_rounded);

  const ShellSection(this.icon, this.selectedIcon);

  final IconData icon;
  final IconData selectedIcon;

  /// On the seat's touch target: a test or a screenshot sweep finds the seat by this in
  /// any language, lit or not.
  ValueKey<String> get seatKey => ValueKey<String>('shell.seat.$name');

  String label(AppLocalizations l10n) => switch (this) {
    home => l10n.homeTab,
    fixtures => l10n.fixturesTab,
    videos => l10n.videosTab,
    // The shop's own title, not a second key saying the same word in a different place.
    shop => l10n.shopTitle,
  };

  Widget view() => switch (this) {
    home => const NewsFeedScreen(),
    fixtures => const MatchesScreen(),
    videos => const VideosScreen(),
    shop => const ShopScreen(),
  };
}

/// The supporter app shell: the club under lights at the top, its red bar at the bottom.
///
/// The header is the lit red field in both themes — the crest beside the wordmark, then
/// search, the bag and the supporter's avatar at the end, each in the white ring the
/// club's first app drew round them. The avatar opens the profile; the bag opens the
/// basket. The bar is the [StandRail]; its last seat, More, opens the [MoreSheet].
///
/// Only the chosen section's screen is built: a section opens fresh each time it is
/// chosen, and nobody's data is fetched for a section that was never opened.
class HomeScreen extends ConsumerStatefulWidget {
  const HomeScreen({
    super.key,
    this.onSignIn,
    this.crestKey,
    @visibleForTesting this.sectionView,
  });

  /// The way back to signing in while a guest is browsing. The profile and the More
  /// sheet's account-bound rows offer it.
  final VoidCallback? onSignIn;

  /// A key of the caller's own for the header crest — a GlobalKey, for a launch intro that
  /// needs to know where on screen its crest lands.
  final Key? crestKey;

  /// Builds a section's screen in place of the real one, so a test can exercise the shell
  /// without four screens' worth of network. Null in the app.
  final Widget Function(ShellSection section)? sectionView;

  /// The avatar at the header's end, which opens the profile.
  static const accountKey = ValueKey<String>('shell.account');

  /// Search, the first of the header's buttons.
  static const searchKey = ValueKey<String>('shell.search');

  /// The bag, between search and the avatar.
  static const bagKey = ValueKey<String>('shell.bag');

  /// The More seat at the end of the bar.
  static const moreKey = ValueKey<String>('shell.seat.more');

  @override
  ConsumerState<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends ConsumerState<HomeScreen> {
  ShellSection _section = ShellSection.home;

  void _push(Widget screen) => Navigator.of(
    context,
  ).push(MaterialPageRoute<void>(builder: (_) => screen));

  void _openBag() => _push(const CartScreen());

  void _openMore(bool signedIn) => showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    barrierColor: const Color(0x66000000),
    builder: (_) => MoreSheet(signedIn: signedIn, onSignIn: widget.onSignIn),
  );

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final auth = ref.watch(authControllerProvider);
    final user = auth is AuthSignedIn ? auth.user : null;
    final signedIn = user != null;
    // What is in the bag, for its badge. A guest has a bag too: the basket lives on the
    // device until they sign in, when it is merged into their account's.
    final inBag = ref.watch(cartProvider).valueOrNull?.itemCount ?? 0;
    const sections = ShellSection.values;

    return Scaffold(
      appBar: AppBar(
        automaticallyImplyLeading: false,
        // The floodlight sheen from the top-start corner and, at night, the faint shaft of
        // the light: the club's red lit rather than painted flat.
        flexibleSpace: const LitField(depth: 0),
        titleSpacing: SakhninTokens.space4,
        // The crest beside the name, not instead of it. A crest alone is recognisable to
        // supporters who already know the club and meaningless to anyone else, and the
        // wordmark is what tells a new user which app they have opened.
        title: Row(
          children: [
            HeaderCrest(key: widget.crestKey),
            const SizedBox(width: SakhninTokens.space2),
            // Shrunk to fit rather than allowed to run past the toolbar: on a 320-point
            // phone the wordmark at headline size is wider than the slot the toolbar
            // gives it. Scaling down keeps the whole name.
            Flexible(
              child: FittedBox(
                fit: BoxFit.scaleDown,
                alignment: AlignmentDirectional.centerStart,
                child: Text(l10n.appTitle),
              ),
            ),
          ],
        ),
        actionsPadding: const EdgeInsetsDirectional.only(
          end: SakhninTokens.space2,
        ),
        actions: [
          HeaderButton(
            key: HomeScreen.searchKey,
            tooltip: l10n.searchTitle,
            icon: Icons.search_rounded,
            onPressed: () => _push(const SearchScreen()),
          ),
          HeaderButton(
            key: HomeScreen.bagKey,
            tooltip: l10n.cartTitle,
            icon: Icons.shopping_bag_outlined,
            badge: inBag,
            onPressed: _openBag,
          ),
          AccountButton(
            key: HomeScreen.accountKey,
            user: user,
            onPressed: () => _push(AccountScreen(onSignIn: widget.onSignIn)),
          ),
        ],
      ),
      // Keyed by the language as well as the section. Every section fetches its words —
      // team and player names, poll questions, headlines — in the language it opened in,
      // so a language chosen in settings opens the section fresh rather than leaving it
      // in the old one until the supporter happens to switch tabs.
      body: KeyedSubtree(
        key: ValueKey<(ShellSection, String)>((
          _section,
          Localizations.localeOf(context).toLanguageTag(),
        )),
        child: widget.sectionView?.call(_section) ?? _section.view(),
      ),
      bottomNavigationBar: StandRail(
        destinations: [
          for (final section in sections)
            StandRailDestination(
              key: section.seatKey,
              icon: section.icon,
              selectedIcon: section.selectedIcon,
              label: section.label(l10n),
            ),
          StandRailDestination(
            key: HomeScreen.moreKey,
            icon: Icons.add_circle_outline_rounded,
            selectedIcon: Icons.add_circle_rounded,
            label: l10n.moreTab,
            opensMenu: true,
          ),
        ],
        selectedIndex: _section.index,
        onSelected: (index) {
          if (index >= sections.length) {
            _openMore(signedIn);
            return;
          }
          setState(() => _section = sections[index]);
        },
      ),
    );
  }
}

/// One of the header's round buttons: an icon in a white ring on the red, as the club's
/// first app drew them, with a count on it when [badge] is above zero.
class HeaderButton extends StatelessWidget {
  const HeaderButton({
    super.key,
    required this.icon,
    required this.tooltip,
    required this.onPressed,
    this.badge = 0,
  });

  final IconData icon;
  final String tooltip;
  final VoidCallback onPressed;
  final int badge;

  /// The ring's diameter, inside a full touch target.
  static const double ring = 38;

  @override
  Widget build(BuildContext context) {
    final colours = SakhninColours.of(context);
    final onField = colours.onField;
    final count = badge > 99 ? '99+' : '$badge';
    return Semantics(
      button: true,
      label: badge > 0 ? '$tooltip, $count' : tooltip,
      excludeSemantics: true,
      child: Tooltip(
        message: tooltip,
        child: SizedBox.square(
          dimension: SakhninTokens.touchTargetMinimum,
          child: Center(
            child: Stack(
              clipBehavior: Clip.none,
              children: [
                Material(
                  type: MaterialType.transparency,
                  shape: CircleBorder(
                    side: BorderSide(
                      color: onField.withValues(alpha: 0.9),
                      width: 1.6,
                    ),
                  ),
                  child: InkWell(
                    customBorder: const CircleBorder(),
                    onTap: onPressed,
                    splashColor: onField.withValues(alpha: 0.16),
                    highlightColor: onField.withValues(alpha: 0.08),
                    child: SizedBox.square(
                      dimension: ring,
                      child: Icon(icon, size: 21, color: onField),
                    ),
                  ),
                ),
                if (badge > 0)
                  PositionedDirectional(
                    top: -3,
                    end: -4,
                    child: IgnorePointer(
                      child: Container(
                        constraints: const BoxConstraints(minWidth: 18),
                        height: 18,
                        padding: const EdgeInsets.symmetric(horizontal: 5),
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: onField,
                          borderRadius: BorderRadius.circular(9),
                          border: Border.all(
                            color: colours.fieldTop,
                            width: 1.5,
                          ),
                        ),
                        child: Text(
                          count,
                          style: Theme.of(context).textTheme.labelSmall
                              ?.copyWith(
                                color: colours.fieldTop,
                                fontWeight: FontWeight.w800,
                                height: 1,
                              ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// The crest in the shell's header, where the launch intro's crest comes to rest.
///
/// Public so the intro can name its landing place: the Hero [heroTag] for an intro played
/// as a route, [size] to arrive at the right scale. One per shell; nothing else in the app
/// may carry the tag.
class HeaderCrest extends StatelessWidget {
  const HeaderCrest({super.key});

  /// The Hero tag the intro's crest flies to.
  static const heroTag = 'shell.header.crest';

  /// The crest's size in the header, in points: the toolbar's height less a spacing step
  /// above and below.
  static const double size = kToolbarHeight - SakhninTokens.space6;

  @override
  Widget build(BuildContext context) => const Hero(
    tag: heroTag,
    child: Crest(size: size),
  );
}
