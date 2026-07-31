import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../design_system/brand.dart';
import '../data/shop_models.dart';
import '../data/shop_repository.dart';
import 'cart_screen.dart';
import 'shop_screen.dart' show cartProvider;

final _productProvider = FutureProvider.autoDispose.family<Product, String>((
  ref,
  slug,
) {
  return ref.watch(shopRepositoryProvider).product(slug, 'ar');
});

/// One product, and the decision to buy it.
///
/// Sizes are laid out as choices rather than hidden in a dropdown, and a size with none left
/// stays visible but unselectable. Removing it entirely is worse: a supporter who wears large
/// and cannot find large assumes the app is broken, rather than learning that large has gone.
class ProductScreen extends ConsumerStatefulWidget {
  const ProductScreen({super.key, required this.slug});

  final String slug;

  @override
  ConsumerState<ProductScreen> createState() => _ProductScreenState();
}

class _ProductScreenState extends ConsumerState<ProductScreen> {
  String? _variantId;
  bool _adding = false;
  String? _error;

  Future<void> _add(ProductVariant variant) async {
    setState(() {
      _adding = true;
      _error = null;
    });
    try {
      await ref.read(shopRepositoryProvider).add(variant.id, 1, 'ar');
      // The badge on the shop screen reads from this, so it has to be refreshed here rather
      // than left to go stale until the next visit.
      ref.invalidate(cartProvider);
      // And the product itself: adding one changes what is left, which is on this screen.
      ref.invalidate(_productProvider(widget.slug));
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('${variant.label} added to your basket'),
          action: SnackBarAction(
            label: 'Basket',
            onPressed: () => Navigator.of(
              context,
            ).push(MaterialPageRoute<void>(builder: (_) => const CartScreen())),
          ),
        ),
      );
    } on ApiException catch (e) {
      // Said where the decision is being made, not in a toast that disappears. "Only 1 left
      // in that size" is the whole answer.
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _adding = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final product = ref.watch(_productProvider(widget.slug));
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(title: Text(product.valueOrNull?.name ?? 'Shop')),
      body: product.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, _) => Center(
          child: Padding(
            padding: const EdgeInsets.all(SakhninTokens.space6),
            child: Text(
              error is ApiException
                  ? error.message
                  : 'This product could not be loaded.',
              textAlign: TextAlign.center,
            ),
          ),
        ),
        data: (p) {
          final selected = p.variants
              .where((v) => v.id == _variantId)
              .firstOrNull;

          return ListView(
            padding: const EdgeInsets.all(SakhninTokens.space4),
            children: [
              AspectRatio(
                aspectRatio: 1,
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(SakhninTokens.radiusLg),
                  child: switch (p.image) {
                    final image? => Semantics(
                      label: image.altText,
                      image: true,
                      excludeSemantics: image.altText == null,
                      child: Image.network(
                        image.url,
                        fit: BoxFit.cover,
                        // A broken photograph must not take the product page down with it —
                        // the name, the price and the sizes are what somebody came for.
                        errorBuilder: (context, error, stack) => Container(
                          color: theme.colorScheme.surfaceContainerHighest,
                          child: const HorseWatermark(
                            opacity: 0.18,
                            size: 200,
                            alignment: Alignment.center,
                          ),
                        ),
                      ),
                    ),
                    null => Container(
                      color: theme.colorScheme.surfaceContainerHighest,
                      child: const HorseWatermark(
                        opacity: 0.18,
                        size: 200,
                        alignment: Alignment.center,
                      ),
                    ),
                  },
                ),
              ),
              const SizedBox(height: SakhninTokens.space4),
              Text(p.name, style: theme.textTheme.headlineSmall),
              const SizedBox(height: SakhninTokens.space2),
              Text(
                selected?.price ?? p.fromPrice,
                style: theme.textTheme.titleLarge?.copyWith(
                  color: SakhninTokens.red700,
                ),
              ),
              if (p.description != null) ...[
                const SizedBox(height: SakhninTokens.space3),
                Text(p.description!, style: theme.textTheme.bodyMedium),
              ],
              const SizedBox(height: SakhninTokens.space5),
              Text('Size', style: theme.textTheme.titleSmall),
              const SizedBox(height: SakhninTokens.space2),
              Wrap(
                spacing: SakhninTokens.space2,
                runSpacing: SakhninTokens.space2,
                children: [
                  for (final v in p.variants)
                    ChoiceChip(
                      label: Text(
                        v.inStock ? v.label : '${v.label} — sold out',
                      ),
                      selected: v.id == _variantId,
                      // Visible but unselectable. A supporter who wears large and cannot find
                      // large assumes the app is broken; one who sees "L — sold out" learns
                      // something true.
                      onSelected: v.inStock
                          ? (_) => setState(() => _variantId = v.id)
                          : null,
                    ),
                ],
              ),
              if (selected != null && selected.available <= 3) ...[
                const SizedBox(height: SakhninTokens.space2),
                Text(
                  'Only ${selected.available} left',
                  style: theme.textTheme.bodySmall?.copyWith(
                    color: SakhninTokens.red700,
                  ),
                ),
              ],
              if (_error != null) ...[
                const SizedBox(height: SakhninTokens.space3),
                Text(_error!, style: TextStyle(color: theme.colorScheme.error)),
              ],
              const SizedBox(height: SakhninTokens.space5),
              FilledButton.icon(
                icon: const Icon(Icons.add_shopping_cart),
                label: Text(
                  !p.inStock
                      ? 'Sold out'
                      : selected == null
                      ? 'Choose a size'
                      : _adding
                      ? 'Adding…'
                      : 'Add to basket',
                ),
                onPressed: selected == null || _adding
                    ? null
                    : () => _add(selected),
              ),
              const SizedBox(height: SakhninTokens.space4),
              Text(
                'Orders are collected at the ground. There is no delivery.',
                style: theme.textTheme.bodySmall,
              ),
            ],
          );
        },
      ),
    );
  }
}
