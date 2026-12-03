import 'dart:math' as math;

// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/floodlight.dart';
import '../../../design_system/motion.dart';
import '../../../design_system/state_views.dart';
import '../../../l10n/app_localizations.dart';
import '../data/shop_models.dart';
import '../data/shop_repository.dart';
import 'cart_screen.dart';
import 'shop_screen.dart'
    show ProductName, ProductPicture, cartProvider, priceFigures;

final _productProvider = FutureProvider.autoDispose.family<Product, String>((
  ref,
  slug,
) {
  return ref.watch(shopRepositoryProvider).product(slug, 'ar');
});

/// The full-width pill the club's first app used for the action a screen is for.
///
/// The theme's lacquer still paints it; the button clips that lacquer to the pill, since
/// the theme draws it with the radius of an ordinary button.
final ButtonStyle _pill = FilledButton.styleFrom(
  shape: const StadiumBorder(),
  minimumSize: const Size.fromHeight(
    SakhninTokens.touchTargetMinimum + SakhninTokens.space1,
  ),
);

/// One product, and the decision to buy it: the picture on white, the name, the price in
/// the club's red, the sizes, and "Add to bag".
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
      // The bag's count in the header reads from this, so it has to be refreshed here
      // rather than left to go stale until the next visit.
      ref.invalidate(cartProvider);
      // And the product itself: adding one changes what is left, which is on this screen.
      ref.invalidate(_productProvider(widget.slug));
      if (!mounted) return;
      final l10n = AppLocalizations.of(context)!;
      // Captured now, not looked up in the action: a floating snackbar outlives this
      // screen, and a supporter who adds a shirt, taps back, and then taps the action
      // was reaching through an unmounted State's context — a crash, found by driving
      // exactly that sequence. The navigator itself survives the pop, and opening the
      // bag from wherever they are now is precisely what the action promises.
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
    final colours = SakhninColours.of(context);
    final reduced = MediaQuery.disableAnimationsOf(context);
    final l10n = AppLocalizations.of(context)!;
    final safe = MediaQuery.paddingOf(context);

    return Scaffold(
      appBar: AppBar(
        // The shop, not the product: the name is the page's own headline a little lower,
        // and a bar repeating it would say it twice on the first screen.
        title: Text(l10n.shopTitle),
        flexibleSpace: const LitField(depth: 0.4),
      ),
      body: product.when(
        loading: () => const _ProductSkeleton(),
        error: (error, _) => Center(
          child: SingleChildScrollView(
            padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
            child: error is ApiException && error.code == ApiErrorCode.offline
                ? OfflineView(
                    onRetry: () =>
                        ref.invalidate(_productProvider(widget.slug)),
                  )
                : ErrorView(
                    onRetry: () =>
                        ref.invalidate(_productProvider(widget.slug)),
                    message: error is ApiException
                        ? error.localizedMessage(context)
                        : l10n.shopErrorProduct,
                  ),
          ),
        ),
        data: (p) {
          final selected = p.variants
              .where((v) => v.id == _variantId)
              .firstOrNull;
          final price = selected?.price ?? p.fromPrice;

          return ListView(
            // No side padding on the list itself: the picture runs to both edges, and the
            // words below it carry their own margin. A product page whose picture is inset
            // like a paragraph reads as a form with an illustration attached.
            padding: EdgeInsetsDirectional.only(
              bottom: SakhninTokens.space8 + safe.bottom,
            ),
            children: [
              Entrance(
                child: AspectRatio(
                  aspectRatio: 1,
                  child: ProductPicture(
                    image: p.image,
                    soldOut: !p.inStock,
                    inset: SakhninTokens.space6,
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsetsDirectional.fromSTEB(
                  SakhninTokens.space4,
                  SakhninTokens.space5,
                  SakhninTokens.space4,
                  0,
                ),
                child: Entrance(
                  index: 1,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      ProductName(
                        p.name,
                        style: theme.textTheme.headlineMedium,
                      ),
                      const SizedBox(height: SakhninTokens.space2),
                      // The answer to the question that brought somebody here, in the
                      // club's red; and it changes as sizes are picked, so it moves when
                      // it changes.
                      Align(
                        alignment: AlignmentDirectional.centerStart,
                        child: AnimatedSwitcher(
                          duration: reduced ? Duration.zero : Motion.base,
                          switchInCurve: Motion.enter,
                          switchOutCurve: Motion.standard,
                          child: Text(
                            price,
                            key: ValueKey(price),
                            style: priceFigures(
                              theme.textTheme.headlineSmall,
                            )?.copyWith(color: theme.colorScheme.primary),
                          ),
                        ),
                      ),
                      if (p.description != null) ...[
                        const SizedBox(height: SakhninTokens.space3),
                        Text(p.description!, style: theme.textTheme.bodyMedium),
                      ],
                      const SizedBox(height: SakhninTokens.space6),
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
                            _SizeChip(
                              variant: v,
                              selected: v.id == _variantId,
                              // Visible but unselectable. A supporter who wears large and
                              // cannot find large assumes the app is broken; one who sees
                              // large struck out learns something true.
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
                      const SizedBox(height: SakhninTokens.space6),
                      FilledButton(
                        style: _pill,
                        clipBehavior: Clip.antiAlias,
                        onPressed: selected == null || _adding
                            ? null
                            : () => _add(selected),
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
                        textAlign: TextAlign.center,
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

/// One size: a quiet grey chip, the club's red once chosen, an outline struck through once
/// gone.
///
/// A full touch target rather than a compact chip: sizes are the only choice on this screen
/// and the whole purchase stops at them. Rounded like the first app's, and filled with the
/// theme's primary pair when chosen, so the label clears 4.5:1 in both themes (white on
/// red by day; at night white on the lighter red would not, and the pair's deep red does).
class _SizeChip extends StatelessWidget {
  const _SizeChip({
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
    final scheme = theme.colorScheme;
    final colours = SakhninColours.of(context);
    final reduced = MediaQuery.disableAnimationsOf(context);
    final soldOut = !variant.inStock;

    final fill = selected
        ? scheme.primary
        : soldOut
        ? Colors.transparent
        : scheme.surfaceContainerHighest;
    final ink = selected
        ? scheme.onPrimary
        : soldOut
        ? colours.onSurfaceMuted
        : scheme.onSurface;
    final radius = BorderRadius.circular(SakhninTokens.radiusMd);

    final chip = Semantics(
      selected: selected,
      child: AnimatedContainer(
        duration: reduced ? Duration.zero : Motion.fast,
        curve: Motion.standard,
        decoration: BoxDecoration(
          color: fill,
          // A rule only on a size that has gone, keeping its place in the row. Constant
          // width in every state, colour alone varying: a border is laid out inside the
          // box, so one that thickened on selection would grow the chip under the thumb
          // that had just tapped it and reflow the whole row.
          border: Border.all(
            color: soldOut ? colours.border : Colors.transparent,
          ),
          borderRadius: radius,
        ),
        child: Material(
          type: MaterialType.transparency,
          child: InkWell(
            onTap: onTap,
            borderRadius: radius,
            child: ConstrainedBox(
              constraints: const BoxConstraints(
                minWidth:
                    SakhninTokens.touchTargetMinimum + SakhninTokens.space2,
                minHeight: SakhninTokens.touchTargetMinimum,
              ),
              child: Padding(
                padding: const EdgeInsetsDirectional.symmetric(
                  horizontal: SakhninTokens.space4,
                ),
                child: Center(
                  widthFactor: 1,
                  child: Text(
                    variant.label,
                    // Struck through to the eye; in words to a screen reader, which says
                    // "L — sold out" rather than reading a decoration it cannot see.
                    semanticsLabel: soldOut
                        ? AppLocalizations.of(
                            context,
                          )!.shopVariantSoldOut(variant.label)
                        : null,
                    style: theme.textTheme.titleSmall?.copyWith(
                      color: ink,
                      decoration: soldOut ? TextDecoration.lineThrough : null,
                      decorationColor: ink,
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );

    return onTap == null ? chip : Pressable(child: chip);
  }
}

class _LowStock extends StatelessWidget {
  const _LowStock({required this.remaining});

  final int remaining;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);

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
      child: Semantics(
        // Announced as it arrives: it answers the tap that was just made.
        liveRegion: true,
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
      ),
    );
  }
}

/// The page before the product arrives: the square the picture will fill, then the shapes
/// of the name, the price, the sizes and the button.
///
/// Laid on the tifo grid like every skeleton in this world — the picture a panel of whole
/// cards, each bar one card row tall and starting on a row, each size a block of four by
/// four — so the mask never cuts a sliver of a card.
class _ProductSkeleton extends StatelessWidget {
  const _ProductSkeleton();

  static const _pitch = SakhninTokens.tifoTile + SakhninTokens.tifoGutter;

  static double _span(int cards) => cards * _pitch - SakhninTokens.tifoGutter;

  static double _wholeCards(double extent) => _span(
    math.max(1, ((extent + SakhninTokens.tifoGutter) / _pitch).floor()),
  );

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final blank = Shimmer.baseColorOf(context);

    Widget block(double width, double height) => SizedBox(
      width: width,
      height: height,
      child: ColoredBox(color: blank),
    );

    return Semantics(
      container: true,
      liveRegion: true,
      label: l10n.stateLoading,
      child: ExcludeSemantics(
        // Scrollable but locked: the square plus its text can be taller than a short
        // viewport, and a placeholder that reports an overflow is worse than none.
        child: SingleChildScrollView(
          physics: const NeverScrollableScrollPhysics(),
          child: LayoutBuilder(
            builder: (context, constraints) {
              final width = constraints.maxWidth;
              final text = width - SakhninTokens.space4 * 2;
              return Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  SizedBox.square(
                    dimension: width,
                    child: Center(
                      child: Shimmer(
                        child: block(
                          _wholeCards(width * 0.7),
                          _wholeCards(width * 0.7),
                        ),
                      ),
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsetsDirectional.fromSTEB(
                      SakhninTokens.space4,
                      SakhninTokens.space5,
                      SakhninTokens.space4,
                      0,
                    ),
                    child: Shimmer(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          block(_wholeCards(text * 0.7), _span(2)),
                          SizedBox(height: _pitch + SakhninTokens.tifoGutter),
                          block(_wholeCards(text * 0.3), _span(2)),
                          SizedBox(
                            height: _pitch * 2 + SakhninTokens.tifoGutter,
                          ),
                          Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              for (var i = 0; i < 4; i++) ...[
                                if (i > 0)
                                  const SizedBox(
                                    width: _pitch + SakhninTokens.tifoGutter,
                                  ),
                                block(_span(4), _span(4)),
                              ],
                            ],
                          ),
                          SizedBox(
                            height: _pitch * 2 + SakhninTokens.tifoGutter,
                          ),
                          block(_wholeCards(text), _span(4)),
                        ],
                      ),
                    ),
                  ),
                ],
              );
            },
          ),
        ),
      ),
    );
  }
}
