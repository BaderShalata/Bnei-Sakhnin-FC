import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../design_system/brand.dart';
import '../data/shop_models.dart';
import '../data/shop_repository.dart';
import 'cart_screen.dart';
import 'product_screen.dart';

final _productsProvider = FutureProvider.autoDispose<List<Product>>((ref) async {
  return ref.watch(shopRepositoryProvider).products('ar');
});

final cartProvider = FutureProvider.autoDispose<Cart>((ref) async {
  return ref.watch(shopRepositoryProvider).cart('ar');
});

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
              label: Text('Basket ($count)'),
              backgroundColor: SakhninTokens.red700,
              foregroundColor: Colors.white,
            ),
      body: products.when(
        loading: () => const Center(child: CircularProgressIndicator()),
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
              padding: const EdgeInsets.all(SakhninTokens.space4),
              gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
                maxCrossAxisExtent: 240,
                mainAxisSpacing: SakhninTokens.space3,
                crossAxisSpacing: SakhninTokens.space3,
                childAspectRatio: 0.72,
              ),
              itemCount: list.length,
              itemBuilder: (context, i) => _ProductCard(product: list[i]),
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

    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => Navigator.of(context).push(
          MaterialPageRoute<void>(builder: (_) => ProductScreen(slug: product.slug)),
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
                          child: const HorseWatermark(opacity: 0.18, size: 120),
                        ),
                      ),
                    )
                  else
                    // The horse rather than a grey box. Most of the shop will have no
                    // photograph for a while, and a placeholder that carries the club's
                    // imagery is the difference between "not photographed yet" and "broken".
                    Container(
                      color: theme.colorScheme.surfaceContainerHighest,
                      child: const HorseWatermark(opacity: 0.18, size: 120),
                    ),
                  if (!product.inStock)
                    Positioned(
                      left: 0,
                      right: 0,
                      bottom: 0,
                      child: Container(
                        color: Colors.black.withValues(alpha: 0.6),
                        padding: const EdgeInsets.symmetric(vertical: 4),
                        child: const Text(
                          'Sold out',
                          textAlign: TextAlign.center,
                          style: TextStyle(color: Colors.white, fontWeight: FontWeight.w600),
                        ),
                      ),
                    ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(SakhninTokens.space3),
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
                  Text(product.fromPrice, style: theme.textTheme.bodyMedium),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ShopEmpty extends StatelessWidget {
  const _ShopEmpty();

  @override
  Widget build(BuildContext context) => Center(
    child: Padding(
      padding: const EdgeInsets.all(SakhninTokens.space6),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Flexible(child: HorseWatermark(opacity: 0.25, size: 140)),
          const SizedBox(height: SakhninTokens.space4),
          Text(
            'Nothing in the shop yet',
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
    final offline = error is ApiException && (error as ApiException).code == ApiErrorCode.offline;
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(SakhninTokens.space6),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(offline ? Icons.wifi_off : Icons.error_outline, size: 40),
            const SizedBox(height: SakhninTokens.space3),
            Text(
              offline
                  ? 'No connection. Check your network and try again.'
                  : 'The shop could not be loaded.',
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: SakhninTokens.space4),
            FilledButton(onPressed: onRetry, child: const Text('Try again')),
          ],
        ),
      ),
    );
  }
}
