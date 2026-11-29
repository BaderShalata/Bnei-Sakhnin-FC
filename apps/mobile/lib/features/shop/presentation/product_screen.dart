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
      final l10n = AppLocalizations.of(context)!;
      // Captured now, not looked up in the action: a floating snackbar outlives this
      // screen, and a supporter who adds a shirt, taps back, and then taps the action
      // was reaching through an unmounted State's context — a crash, found by driving
      // exactly that sequence. The navigator itself survives the pop, and opening the
      // cart from wherever they are now is precisely what the action promises.
      final navigator = Navigator.of(context);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(l10n.shopAddedToBasket(variant.label)),
          behavior: SnackBarBehavior.floating,
          action: SnackBarAction(
            label: l10n.cartTitle,
            onPressed: () => navigator.push(
              MaterialPageRoute<void>(builder: (_) => const CartScreen()),
            ),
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
    final colours = theme.extension<SakhninColours>()!;
    final reduced = MediaQuery.disableAnimationsOf(context);
    final l10n = AppLocalizations.of(context)!;

    return Scaffold(
      appBar: AppBar(title: Text(product.valueOrNull?.name ?? l10n.shopTitle)),
      body: product.when(
        loading: () => const _ProductSkeleton(),
        error: (error, _) => _ProductError(
          error: error,
          onRetry: () => ref.invalidate(_productProvider(widget.slug)),
        ),
        data: (p) {
          final selected = p.variants
              .where((v) => v.id == _variantId)
              .firstOrNull;

          return ListView(
            // No side padding on the list itself: the photograph runs to both edges, and the
            // words below it carry their own margin. A product page whose picture is inset
            // like a paragraph reads as a form with an illustration attached.
            padding: const EdgeInsetsDirectional.only(
              bottom: SakhninTokens.space8,
            ),
            children: [
              Entrance(child: _ProductImage(product: p)),
              Padding(
                padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
                child: Entrance(
                  index: 1,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(p.name, style: theme.textTheme.headlineSmall),
                      const SizedBox(height: SakhninTokens.space2),
                      // The price is the answer to the question that brought somebody here,
                      // and it changes as sizes are picked — so it moves when it changes.
                      AnimatedSwitcher(
                        duration: reduced ? Duration.zero : Motion.base,
                        switchInCurve: Motion.enter,
                        switchOutCurve: Motion.standard,
                        child: Text(
                          selected?.price ?? p.fromPrice,
                          key: ValueKey(selected?.price ?? p.fromPrice),
                          style: theme.textTheme.headlineSmall?.copyWith(
                            color: colours.brandPrimary,
                          ),
                        ),
                      ),
                      if (p.description != null) ...[
                        const SizedBox(height: SakhninTokens.space3),
                        Text(p.description!, style: theme.textTheme.bodyMedium),
                      ],
                      const SizedBox(height: SakhninTokens.space5),
                      Text(
                        l10n.shopSizeLabel,
                        style: theme.textTheme.titleSmall,
                      ),
                      const SizedBox(height: SakhninTokens.space3),
                      Wrap(
                        spacing: SakhninTokens.space2,
                        runSpacing: SakhninTokens.space2,
                        children: [
                          for (final v in p.variants)
                            _SizeOption(
                              variant: v,
                              selected: v.id == _variantId,
                              // Visible but unselectable. A supporter who wears large and
                              // cannot find large assumes the app is broken; one who sees
                              // "L — sold out" learns something true.
                              onTap: v.inStock
                                  ? () => setState(() => _variantId = v.id)
                                  : null,
                            ),
                        ],
                      ),
                      if (selected != null && selected.available <= 3) ...[
                        const SizedBox(height: SakhninTokens.space3),
                        _LowStock(remaining: selected.available),
                      ],
                      if (_error != null) ...[
                        const SizedBox(height: SakhninTokens.space3),
                        _ErrorNote(message: _error!),
                      ],
                      const SizedBox(height: SakhninTokens.space5),
                      FilledButton(
                        onPressed: selected == null || _adding
                            ? null
                            : () => _add(selected),
                        style: FilledButton.styleFrom(
                          minimumSize: const Size.fromHeight(
                            SakhninTokens.touchTargetMinimum,
                          ),
                          textStyle: theme.textTheme.titleMedium,
                        ),
                        child: Text(
                          !p.inStock
                              ? l10n.shopSoldOut
                              : selected == null
                              ? l10n.shopChooseSize
                              : _adding
                              ? l10n.shopAdding
                              : l10n.shopAddToBasket,
                        ),
                      ),
                      const SizedBox(height: SakhninTokens.space4),
                      Text(
                        l10n.shopCollectionNotice,
                        style: theme.textTheme.bodySmall?.copyWith(
                          color: colours.onSurfaceMuted,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}

/// The photograph, edge to edge, with the one fact that overrides it.
class _ProductImage extends StatelessWidget {
  const _ProductImage({required this.product});

  final Product product;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return AspectRatio(
      aspectRatio: 1,
      child: Stack(
        fit: StackFit.expand,
        children: [
          switch (product.image) {
            final image? => Semantics(
              label: image.altText,
              image: true,
              excludeSemantics: image.altText == null,
              child: Image.network(
                image.url,
                fit: BoxFit.cover,
                // A broken photograph must not take the product page down with it —
                // the name, the price and the sizes are what somebody came for.
                errorBuilder: (context, error, stack) => const _NoPhoto(),
              ),
            ),
            null => const _NoPhoto(),
          },
          if (!product.inStock)
            PositionedDirectional(
              start: 0,
              end: 0,
              bottom: 0,
              child: Container(
                // A scrim over a photograph, so it stays dark in both themes.
                color: SakhninTokens.ink900.withValues(alpha: 0.6),
                padding: const EdgeInsetsDirectional.symmetric(
                  vertical: SakhninTokens.space2,
                ),
                child: Text(
                  AppLocalizations.of(context)!.shopSoldOut,
                  textAlign: TextAlign.center,
                  style: theme.textTheme.titleSmall?.copyWith(
                    color: SakhninTokens.white,
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

/// The horse rather than a grey box: the difference between "not photographed yet" and
/// "broken".
class _NoPhoto extends StatelessWidget {
  const _NoPhoto();

  @override
  Widget build(BuildContext context) => ColoredBox(
    color: Theme.of(context).colorScheme.surfaceContainerHighest,
    child: const HorseWatermark(
      opacity: 0.18,
      size: 200,
      alignment: Alignment.center,
    ),
  );
}

/// One size, as a target big enough to hit while standing up.
///
/// A full touch target rather than a compact chip: sizes are the only choice on this screen
/// and the whole purchase stops at them.
class _SizeOption extends StatelessWidget {
  const _SizeOption({
    required this.variant,
    required this.selected,
    required this.onTap,
  });

  final ProductVariant variant;
  final bool selected;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final reduced = MediaQuery.disableAnimationsOf(context);
    final soldOut = !variant.inStock;

    final foreground = selected
        ? colours.brandOnPrimary
        : soldOut
        ? colours.onSurfaceMuted
        : theme.colorScheme.onSurface;

    final radius = BorderRadius.circular(SakhninTokens.radiusMd);

    return Pressable(
      child: Semantics(
        selected: selected,
        child: AnimatedContainer(
          duration: reduced ? Duration.zero : Motion.fast,
          curve: Motion.standard,
          decoration: BoxDecoration(
            color: selected ? colours.brandPrimary : colours.surfaceRaised,
            border: Border.all(
              color: selected ? colours.brandPrimary : colours.border,
              // Constant width, colour alone varying. A border is laid out inside the box,
              // so thickening it on selection grew the chip by two pixels in each axis and
              // reflowed the whole Wrap under the thumb that had just tapped it. The fill
              // and the tick already carry the choice without relying on colour.
              width: 2,
            ),
            borderRadius: radius,
          ),
          child: Material(
            color: Colors.transparent,
            child: InkWell(
              onTap: onTap,
              borderRadius: radius,
              child: ConstrainedBox(
                constraints: const BoxConstraints(
                  minWidth: SakhninTokens.touchTargetMinimum,
                  minHeight: SakhninTokens.touchTargetMinimum,
                ),
                child: Padding(
                  padding: const EdgeInsetsDirectional.symmetric(
                    horizontal: SakhninTokens.space4,
                  ),
                  child: Center(
                    widthFactor: 1,
                    child: Text(
                      soldOut
                          ? AppLocalizations.of(
                              context,
                            )!.shopVariantSoldOut(variant.label)
                          : variant.label,
                      style: theme.textTheme.titleSmall?.copyWith(
                        color: foreground,
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _LowStock extends StatelessWidget {
  const _LowStock({required this.remaining});

  final int remaining;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;

    return Row(
      children: [
        Icon(
          Icons.inventory_2_outlined,
          size: SakhninTokens.iconXs,
          color: colours.warning,
        ),
        const SizedBox(width: SakhninTokens.space2),
        Flexible(
          child: Text(
            AppLocalizations.of(context)!.shopOnlyLeft(remaining),
            style: theme.textTheme.bodySmall?.copyWith(color: colours.warning),
          ),
        ),
      ],
    );
  }
}

class _ErrorNote extends StatelessWidget {
  const _ErrorNote({required this.message});

  final String message;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Entrance(
      child: Container(
        padding: const EdgeInsetsDirectional.all(SakhninTokens.space3),
        decoration: BoxDecoration(
          color: theme.colorScheme.errorContainer,
          borderRadius: BorderRadius.circular(SakhninTokens.radiusMd),
        ),
        child: Row(
          children: [
            Icon(
              Icons.error_outline,
              size: SakhninTokens.iconSm,
              color: theme.colorScheme.onErrorContainer,
            ),
            const SizedBox(width: SakhninTokens.space3),
            Expanded(
              child: Text(
                message,
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: theme.colorScheme.onErrorContainer,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// The page before the product arrives: the square the photograph will fill, then the shapes
/// of the name, the price and the sizes.
class _ProductSkeleton extends StatelessWidget {
  const _ProductSkeleton();

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;

    return Semantics(
      container: true,
      liveRegion: true,
      label: l10n.stateLoading,
      child: ExcludeSemantics(
        // Scrollable but locked: the square plus its text can be taller than a short
        // viewport, and a placeholder that reports an overflow is worse than none.
        child: SingleChildScrollView(
          physics: const NeverScrollableScrollPhysics(),
          child: Shimmer(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                AspectRatio(
                  aspectRatio: 1,
                  child: ColoredBox(color: Shimmer.baseColorOf(context)),
                ),
                Padding(
                  padding: const EdgeInsetsDirectional.all(
                    SakhninTokens.space4,
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      _bar(
                        context,
                        widthFactor: 0.7,
                        height: SakhninTokens.space5,
                      ),
                      const SizedBox(height: SakhninTokens.space3),
                      _bar(
                        context,
                        widthFactor: 0.3,
                        height: SakhninTokens.space4,
                      ),
                      const SizedBox(height: SakhninTokens.space5),
                      Row(
                        children: [
                          for (var i = 0; i < 4; i++) ...[
                            if (i > 0)
                              const SizedBox(width: SakhninTokens.space2),
                            Container(
                              width: SakhninTokens.touchTargetMinimum,
                              height: SakhninTokens.touchTargetMinimum,
                              decoration: BoxDecoration(
                                color: Shimmer.baseColorOf(context),
                                borderRadius: BorderRadius.circular(
                                  SakhninTokens.radiusMd,
                                ),
                              ),
                            ),
                          ],
                        ],
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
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

class _ProductError extends StatelessWidget {
  const _ProductError({required this.error, required this.onRetry});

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
        child: Entrance(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                offline ? Icons.wifi_off : Icons.error_outline,
                size: SakhninTokens.iconLg,
              ),
              const SizedBox(height: SakhninTokens.space3),
              Text(
                offline
                    ? l10n.errorOffline
                    : error is ApiException
                    ? (error as ApiException).message
                    : l10n.shopErrorProduct,
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: SakhninTokens.space4),
              FilledButton(onPressed: onRetry, child: Text(l10n.actionRetry)),
            ],
          ),
        ),
      ),
    );
  }
}
