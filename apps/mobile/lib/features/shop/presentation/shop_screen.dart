import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/brand.dart';
import '../../../design_system/motion.dart';
import '../../../l10n/app_localizations.dart';
import '../data/shop_models.dart';
import '../data/shop_repository.dart';
import 'cart_screen.dart';
import 'product_screen.dart';

final _productsProvider = FutureProvider.autoDispose<List<Product>>((
  ref,
) async {
  return ref.watch(shopRepositoryProvider).products('ar');
});

final cartProvider = FutureProvider.autoDispose<Cart>((ref) async {
  return ref.watch(shopRepositoryProvider).cart('ar');
});

// One delegate for the real grid and its skeleton, so content arrives into the
// exact silhouette the placeholders drew.
const _gridDelegate = SliverGridDelegateWithMaxCrossAxisExtent(
  maxCrossAxisExtent: 240,
  mainAxisSpacing: SakhninTokens.space3,
  crossAxisSpacing: SakhninTokens.space3,
  childAspectRatio: 0.72,
);

/// The club shop.
///
/// Browsable signed out, deliberately: the basket works on a token the app keeps, and folds
/// into the account on sign-in. Requiring an account before somebody can look at a shirt is
/// how a shop loses the supporter who was only browsing.
class ShopScreen extends ConsumerWidget {
  const ShopScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final products = ref.watch(_productsProvider);
    final cart = ref.watch(cartProvider);
    final theme = Theme.of(context);
    final l10n = AppLocalizations.of(context)!;

    final count = cart.valueOrNull?.itemCount ?? 0;

    // No app bar of its own: this is a tab inside the signed-in shell, which already has one,
    // and a second would stack. The basket lives in a button instead — which is where a shop
    // wants it anyway, within reach of a thumb rather than at the top of the screen.
    return Scaffold(
      floatingActionButton: count == 0
          ? null
          : FloatingActionButton.extended(
              onPressed: () => Navigator.of(context).push(
                MaterialPageRoute<void>(builder: (_) => const CartScreen()),
              ),
              icon: const Icon(Icons.shopping_bag_outlined),
              // A count rather than a dot: "3" tells a supporter whether they already added
              // the shirt, and a dot does not.
              label: Text(l10n.cartWithCount(count)),
              backgroundColor: theme.colorScheme.primary,
              foregroundColor: theme.colorScheme.onPrimary,
            ),
      body: products.when(
        loading: () => const _ShopSkeleton(),
        error: (error, _) => _ShopError(
          error: error,
          onRetry: () => ref.invalidate(_productsProvider),
        ),
        data: (list) {
          if (list.isEmpty) {
            return const _ShopEmpty();
          }
          return RefreshIndicator(
            onRefresh: () async => ref.invalidate(_productsProvider),
            child: GridView.builder(
              padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
              gridDelegate: _gridDelegate,
              itemCount: list.length,
              itemBuilder: (context, i) => Entrance(
                index: i,
                child: _ProductCard(product: list[i]),
              ),
            ),
          );
        },
      ),
    );
  }
}

class _ProductCard extends StatelessWidget {
  const _ProductCard({required this.product});

  final Product product;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final l10n = AppLocalizations.of(context)!;

    return Pressable(
      child: Card(
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => Navigator.of(context).push(
            MaterialPageRoute<void>(
              builder: (_) => ProductScreen(slug: product.slug),
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    if (product.image case final image?)
                      Semantics(
                        label: image.altText,
                        image: true,
                        excludeSemantics: image.altText == null,
                        child: Image.network(
                          image.url,
                          fit: BoxFit.cover,
                          // A broken photograph must not take the product down with it: the
                          // card still shows its name and price and stays tappable.
                          errorBuilder: (context, error, stack) => Container(
                            color: theme.colorScheme.surfaceContainerHighest,
                            child: const HorseWatermark(
                              opacity: 0.18,
                              size: 120,
                              alignment: Alignment.center,
                            ),
                          ),
                        ),
                      )
                    else
                      // The horse rather than a grey box. Most of the shop will have no
                      // photograph for a while, and a placeholder that carries the club's
                      // imagery is the difference between "not photographed yet" and "broken".
                      Container(
                        color: theme.colorScheme.surfaceContainerHighest,
                        child: const HorseWatermark(
                          opacity: 0.18,
                          size: 120,
                          alignment: Alignment.center,
                        ),
                      ),
                    if (!product.inStock)
                      PositionedDirectional(
                        start: 0,
                        end: 0,
                        bottom: 0,
                        child: Container(
                          // A scrim over a photograph, so it stays dark in both themes.
                          color: SakhninTokens.ink900.withValues(alpha: 0.6),
                          padding: const EdgeInsetsDirectional.symmetric(
                            vertical: SakhninTokens.space1,
                          ),
                          child: Text(
                            l10n.shopSoldOut,
                            textAlign: TextAlign.center,
                            style: theme.textTheme.labelMedium?.copyWith(
                              color: SakhninTokens.white,
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
              ),
              Padding(
                padding: const EdgeInsetsDirectional.all(SakhninTokens.space3),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      product.name,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: theme.textTheme.titleSmall,
                    ),
                    const SizedBox(height: SakhninTokens.space1),
                    Text(
                      product.fromPrice,
                      style: theme.textTheme.titleMedium?.copyWith(
                        color: theme.colorScheme.primary,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// The grid before the products arrive: the same delegate, card-shaped shimmers.
class _ShopSkeleton extends StatelessWidget {
  const _ShopSkeleton();

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    return Semantics(
      container: true,
      liveRegion: true,
      label: l10n.stateLoading,
      child: ExcludeSemantics(
        child: GridView.builder(
          padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
          physics: const NeverScrollableScrollPhysics(),
          gridDelegate: _gridDelegate,
          itemCount: 6,
          itemBuilder: (context, i) =>
              Entrance(index: i, child: const _ProductSkeleton()),
        ),
      ),
    );
  }
}

class _ProductSkeleton extends StatelessWidget {
  const _ProductSkeleton();

  @override
  Widget build(BuildContext context) {
    final colours = Theme.of(context).extension<SakhninColours>()!;
    return Container(
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        color: colours.surfaceRaised,
        border: Border.all(color: colours.border),
        borderRadius: BorderRadius.circular(SakhninTokens.radiusLg),
      ),
      child: Shimmer(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Expanded(child: ColoredBox(color: Shimmer.baseColorOf(context))),
            Padding(
              padding: const EdgeInsetsDirectional.all(SakhninTokens.space3),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _bar(context, widthFactor: 0.8, height: SakhninTokens.space4),
                  const SizedBox(height: SakhninTokens.space2),
                  _bar(context, widthFactor: 0.4, height: SakhninTokens.space3),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _bar(
    BuildContext context, {
    required double widthFactor,
    required double height,
  }) => FractionallySizedBox(
    alignment: AlignmentDirectional.centerStart,
    widthFactor: widthFactor,
    child: Container(
      height: height,
      decoration: BoxDecoration(
        color: Shimmer.baseColorOf(context),
        borderRadius: BorderRadius.circular(SakhninTokens.radiusSm),
      ),
    ),
  );
}

class _ShopEmpty extends StatelessWidget {
  const _ShopEmpty();

  @override
  Widget build(BuildContext context) => Center(
    child: Padding(
      padding: const EdgeInsetsDirectional.all(SakhninTokens.space6),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const HorseWatermark(
            opacity: 0.25,
            size: 140,
            alignment: Alignment.center,
          ),
          const SizedBox(height: SakhninTokens.space4),
          Text(
            AppLocalizations.of(context)!.shopEmpty,
            style: Theme.of(context).textTheme.titleMedium,
            textAlign: TextAlign.center,
          ),
        ],
      ),
    ),
  );
}

class _ShopError extends StatelessWidget {
  const _ShopError({required this.error, required this.onRetry});

  final Object error;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final offline =
        error is ApiException &&
        (error as ApiException).code == ApiErrorCode.offline;
    return Center(
      child: Padding(
        padding: const EdgeInsetsDirectional.all(SakhninTokens.space6),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              offline ? Icons.wifi_off : Icons.error_outline,
              size: SakhninTokens.iconLg,
            ),
            const SizedBox(height: SakhninTokens.space3),
            Text(
              offline ? l10n.errorOffline : l10n.shopErrorLoad,
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: SakhninTokens.space4),
            FilledButton(onPressed: onRetry, child: Text(l10n.actionRetry)),
          ],
        ),
      ),
    );
  }
}
