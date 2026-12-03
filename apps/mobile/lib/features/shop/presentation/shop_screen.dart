import 'dart:math' as math;

// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart' show Bidi;
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../core/media/remote_image.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/brand.dart';
import '../../../design_system/floodlight.dart';
import '../../../design_system/motion.dart';
import '../../../design_system/state_views.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/auth_controller.dart';
import '../data/shop_models.dart';
import '../data/shop_repository.dart';
import 'product_screen.dart';

/// Everything on sale, with its sizes. The grid shows it; the bag finds its lines'
/// photographs in it, by variant, rather than asking the server for each.
final productsProvider = FutureProvider.autoDispose<List<Product>>((ref) async {
  return ref.watch(shopRepositoryProvider).products('ar');
});

/// The supporter's basket, signed in or not.
///
/// Fetched again when the session changes: the basket the server answers with belongs to
/// whoever is signed in, and a count kept alive in the header must not go on showing a
/// guest's number once the guest has signed in, or a member's once they have signed out.
final cartProvider = FutureProvider.autoDispose<Cart>((ref) async {
  ref.watch(authControllerProvider.select((state) => state is AuthSignedIn));
  return ref.watch(shopRepositoryProvider).cart('ar');
});

/// A price as the world sets numerals: the scoreboard's Inter at its heaviest, tabular, at
/// the size of the text slot it replaces.
///
/// Inter rather than the script's own face also settles the shekel sign, which Tajawal
/// does not carry: in Arabic it used to arrive from whatever fallback font the phone had.
TextStyle? priceFigures(TextStyle? slot) {
  final board = Scoreboard.compact();
  return slot?.copyWith(
    fontFamily: board.fontFamily,
    fontFamilyFallback: board.fontFamilyFallback,
    fontWeight: board.fontWeight,
    fontFeatures: board.fontFeatures,
    letterSpacing: 0,
  );
}

/// A product's name, run in the direction of its own words and aligned to the screen's
/// start.
///
/// Names arrive as the club typed them — Arabic in an English app, "JAKO" in an Arabic
/// one — and a Latin name set in an Arabic paragraph comes out in the wrong order
/// ("JAKO AWAY 2021/2022 KIT"). The paragraph takes the name's direction; the alignment
/// stays the screen's, so a column of names still starts at one edge.
class ProductName extends StatelessWidget {
  const ProductName(this.name, {super.key, this.style, this.maxLines});

  final String name;
  final TextStyle? style;
  final int? maxLines;

  @override
  Widget build(BuildContext context) {
    final screenRtl = Directionality.of(context) == TextDirection.rtl;
    return Text(
      name,
      textDirection: Bidi.detectRtlDirectionality(name)
          ? TextDirection.rtl
          : TextDirection.ltr,
      textAlign: screenRtl ? TextAlign.right : TextAlign.left,
      maxLines: maxLines,
      overflow: maxLines == null ? null : TextOverflow.ellipsis,
      style: style,
    );
  }
}

/// The club shop: a grid of white product cards, as the club's first app laid it out.
///
/// Browsable signed out, deliberately: the basket works on a token the app keeps, and folds
/// into the account on sign-in. Requiring an account before somebody can look at a shirt is
/// how a shop loses the supporter who was only browsing.
///
/// A section's body: the shell owns the bar above it, and the bag button in that bar is
/// the way to the basket (it carries the count this screen used to float as a button).
class ShopScreen extends ConsumerWidget {
  const ShopScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final products = ref.watch(productsProvider);
    final l10n = AppLocalizations.of(context)!;

    return products.when(
      loading: () => const _ShopSkeleton(),
      error: (error, _) => _Centred(
        child: error is ApiException && error.code == ApiErrorCode.offline
            ? OfflineView(onRetry: () => ref.invalidate(productsProvider))
            : ErrorView(
                onRetry: () => ref.invalidate(productsProvider),
                message: error is ApiException
                    ? error.localizedMessage(context)
                    : l10n.shopErrorLoad,
              ),
      ),
      data: (list) {
        if (list.isEmpty) return const _ShopEmpty();
        return RefreshIndicator(
          onRefresh: () async => ref.invalidate(productsProvider),
          child: LayoutBuilder(
            builder: (context, constraints) => GridView.builder(
              // A floating rail, where the shell has one, reaches this screen as bottom
              // padding; the last row clears it.
              padding: EdgeInsetsDirectional.fromSTEB(
                SakhninTokens.space4,
                SakhninTokens.space4,
                SakhninTokens.space4,
                SakhninTokens.space6 + MediaQuery.paddingOf(context).bottom,
              ),
              gridDelegate: _GridGeometry.of(
                context,
                constraints.maxWidth,
              ).delegate,
              itemCount: list.length,
              itemBuilder: (context, i) => Entrance(
                index: i,
                child: _ProductCard(product: list[i]),
              ),
            ),
          ),
        );
      },
    );
  }
}

/// The grid for a width: two columns on a phone, more where the screen allows, and each
/// card exactly as tall as a square picture plus its words at the supporter's text size.
///
/// Measured rather than a fixed aspect ratio. A ratio that fits English at 100% squeezes
/// the picture to a strip at 200%, or spills the price out of the card; this keeps the
/// picture square, gives every name two lines so prices line up across a row, and lets the
/// card grow with the text instead. The skeleton is laid on the same geometry, so the
/// products arrive into the exact silhouette the placeholders drew.
class _GridGeometry {
  const _GridGeometry._(this.columns, this.extent);

  factory _GridGeometry.of(BuildContext context, double width) {
    final usable = math.max(0.0, width - SakhninTokens.space4 * 2);
    final columns = math.max(2, ((usable + _gap) / (_widest + _gap)).ceil());
    final tile = (usable - _gap * (columns - 1)) / columns;
    return _GridGeometry._(columns, tile + _ProductCard.wordsHeight(context));
  }

  /// The widest a card grows before the grid adds a column.
  static const double _widest = 240;
  static const double _gap = SakhninTokens.space3;

  final int columns;
  final double extent;

  SliverGridDelegate get delegate => SliverGridDelegateWithFixedCrossAxisCount(
    crossAxisCount: columns,
    mainAxisSpacing: _gap,
    crossAxisSpacing: _gap,
    mainAxisExtent: extent,
  );
}

/// The height of one line set in [style] at the supporter's text size.
double _lineHeight(BuildContext context, TextStyle? style) =>
    MediaQuery.textScalerOf(context).scale(style?.fontSize ?? 14) *
    (style?.height ?? 1.2);

class _ProductCard extends StatelessWidget {
  const _ProductCard({required this.product});

  final Product product;

  static TextStyle? _nameStyle(ThemeData theme) =>
      theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w700);

  /// In the club red, as the first app set it: on a white card the price is the one
  /// coloured thing, and it is the figure a supporter is looking for.
  static TextStyle? _priceStyle(ThemeData theme) => priceFigures(
    theme.textTheme.titleSmall,
  )?.copyWith(color: theme.colorScheme.primary);

  /// Everything under the picture: two lines of name, the price, and the padding.
  static double wordsHeight(BuildContext context) {
    final theme = Theme.of(context);
    return SakhninTokens.space3 * 2 +
        _lineHeight(context, _nameStyle(theme)) * 2 +
        SakhninTokens.space1 +
        _lineHeight(context, _priceStyle(theme)) +
        // A pixel of slack for rounding, so the text never has less than it measured.
        1;
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final nameStyle = _nameStyle(theme);

    return Pressable(
      child: Card(
        clipBehavior: Clip.antiAlias,
        // One stop for a screen reader, as the card is one target: the picture's
        // description if it has one, "sold out" where it applies, the name and the price.
        child: MergeSemantics(
          child: InkWell(
            onTap: () => Navigator.of(context).push(
              MaterialPageRoute<void>(
                builder: (_) => ProductScreen(slug: product.slug),
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // Flexible, so a measurement a pixel short costs the picture a pixel rather
                // than overflowing the card.
                Expanded(
                  child: ProductPicture(
                    image: product.image,
                    soldOut: !product.inStock,
                  ),
                ),
                Padding(
                  padding: const EdgeInsetsDirectional.all(
                    SakhninTokens.space3,
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      // Always two lines tall, so the prices along a row sit on one line.
                      ConstrainedBox(
                        constraints: BoxConstraints(
                          minHeight: _lineHeight(context, nameStyle) * 2,
                        ),
                        child: ProductName(
                          product.name,
                          maxLines: 2,
                          style: nameStyle,
                        ),
                      ),
                      const SizedBox(height: SakhninTokens.space1),
                      Text(
                        product.fromPrice,
                        maxLines: 1,
                        style: _priceStyle(theme),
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
}

/// A product's photograph on the white it was shot on — or the club's horse while it
/// loads, when it fails, and when there is none.
///
/// One treatment for the grid, the product page and the bag, so a product looks the same
/// wherever it appears. White in both themes: product photography is made on white, and a
/// photograph cut out against stand black shows its own white edges. Most of the shop has
/// no photograph yet, and the club asked for the horse wherever something is empty: a
/// placeholder in its colours says "not photographed yet", where a grey box says "broken".
class ProductPicture extends StatelessWidget {
  const ProductPicture({
    super.key,
    required this.image,
    this.soldOut = false,
    this.inset = SakhninTokens.space3,
  });

  final RemoteImage? image;

  /// Lays the "sold out" mark over the picture's top corner.
  final bool soldOut;

  /// The white kept around the photograph, so a shirt shot to its edges does not touch
  /// the card's.
  final double inset;

  @override
  Widget build(BuildContext context) {
    final image = this.image;
    final picture = image == null
        ? const _NoPhoto()
        : _Photograph(image: image, inset: inset);
    if (!soldOut) return picture;

    return Stack(
      fit: StackFit.expand,
      children: [
        picture,
        const PositionedDirectional(
          top: SakhninTokens.space2,
          start: SakhninTokens.space2,
          child: _SoldOutBadge(),
        ),
      ],
    );
  }
}

class _Photograph extends StatelessWidget {
  const _Photograph({required this.image, required this.inset});

  final RemoteImage image;
  final double inset;

  @override
  Widget build(BuildContext context) {
    final reduced = MediaQuery.disableAnimationsOf(context);
    final ratio = MediaQuery.devicePixelRatioOf(context);

    final picture = LayoutBuilder(
      builder: (context, constraints) => Image.network(
        image.url,
        fit: BoxFit.contain,
        // Decoded at the size it is shown, not at the size it was uploaded: a grid of
        // full-resolution product shots is how a phone runs out of memory.
        cacheWidth: constraints.hasBoundedWidth && constraints.maxWidth >= 1
            ? (constraints.maxWidth * ratio).round()
            : null,
        // The horse until the first frame, then the photograph on its white over it. A
        // photograph already in memory arrives without the fade.
        frameBuilder: (context, child, frame, synchronous) {
          final shown = synchronous || frame != null;
          return Stack(
            fit: StackFit.expand,
            children: [
              const _NoPhoto(),
              AnimatedOpacity(
                opacity: shown ? 1 : 0,
                duration: reduced || synchronous ? Duration.zero : Motion.base,
                curve: Motion.enter,
                child: ColoredBox(
                  color: SakhninTokens.white,
                  child: Padding(
                    padding: EdgeInsetsDirectional.all(inset),
                    child: child,
                  ),
                ),
              ),
            ],
          );
        },
        // A broken photograph must not take the product down with it: the card still
        // shows its name and price and stays tappable.
        errorBuilder: (context, error, stack) => const _NoPhoto(),
      ),
    );

    // With alt text the picture says what it shows. Without it there is nothing worth
    // saying, so it is left out entirely rather than announced as "image": the flag would
    // survive an empty label, and costs a screen-reader user a stop for nothing.
    final description = image.altText;
    return description == null
        ? ExcludeSemantics(child: picture)
        : Semantics(
            label: description,
            image: true,
            container: true,
            child: picture,
          );
  }
}

/// The horse on the club's quiet red: what a product looks like before it has a
/// photograph.
class _NoPhoto extends StatelessWidget {
  const _NoPhoto();

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    final day = theme.brightness == Brightness.light;
    final red = theme.colorScheme.primary;

    return ColoredBox(
      // Solid, so it covers the white of a photograph that never arrived. Barely tinted:
      // the horse carries the colour, and a stronger red wash over the night surface
      // turns brown.
      color: Color.alphaBlend(
        red.withValues(alpha: 0.05),
        colours.surfaceRaised,
      ),
      child: Center(
        child: FractionallySizedBox(
          widthFactor: 0.56,
          // The tint carries the strength rather than an opacity layer, so a grid of
          // these paints without a layer per card.
          child: HorseWatermark(
            opacity: 1,
            size: 400,
            alignment: Alignment.center,
            tint: red.withValues(alpha: day ? 0.16 : 0.36),
          ),
        ),
      ),
    );
  }
}

/// "Sold out", held up on the picture's corner: a dark pill that reads on a white
/// photograph and on the horse alike.
class _SoldOutBadge extends StatelessWidget {
  const _SoldOutBadge();

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return DecoratedBox(
      decoration: BoxDecoration(
        // A scrim colour, not a theme surface: it sits on a photograph, which is white in
        // both themes.
        color: SakhninTokens.ink900.withValues(alpha: 0.82),
        borderRadius: BorderRadius.circular(SakhninTokens.radiusFull),
      ),
      child: Padding(
        padding: const EdgeInsetsDirectional.symmetric(
          horizontal: SakhninTokens.space2,
          vertical: SakhninTokens.space1 / 2,
        ),
        child: Text(
          AppLocalizations.of(context)!.shopSoldOut,
          maxLines: 1,
          style: theme.textTheme.labelSmall?.copyWith(
            color: SakhninTokens.white,
          ),
        ),
      ),
    );
  }
}

/// The grid before the products arrive: the same geometry, product-shaped cards.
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
        child: LayoutBuilder(
          builder: (context, constraints) => GridView.builder(
            padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
            physics: const NeverScrollableScrollPhysics(),
            gridDelegate: _GridGeometry.of(
              context,
              constraints.maxWidth,
            ).delegate,
            itemCount: 6,
            itemBuilder: (context, i) =>
                Entrance(index: i, child: const _ProductSkeleton()),
          ),
        ),
      ),
    );
  }
}

/// One product card waiting for its product: the card it will arrive in, a panel of blank
/// tifo cards where the picture goes, and a row of cards each for the name and the price.
///
/// Every shape is a whole number of cards, so the mask never cuts a sliver: the picture
/// panel is the largest block of whole cards the space holds, centred in it, and the bars
/// are one card row tall and start on a card row.
class _ProductSkeleton extends StatelessWidget {
  const _ProductSkeleton();

  static const _pitch = SakhninTokens.tifoTile + SakhninTokens.tifoGutter;

  /// The widest run of whole cards that fits [extent].
  static double _wholeCards(double extent) =>
      math.max(1, ((extent + SakhninTokens.tifoGutter) / _pitch).floor()) *
          _pitch -
      SakhninTokens.tifoGutter;

  @override
  Widget build(BuildContext context) {
    final blank = Shimmer.baseColorOf(context);

    Widget bar(double width) => SizedBox(
      width: width,
      height: SakhninTokens.tifoTile,
      child: ColoredBox(color: blank),
    );

    return Card(
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Expanded(
            child: LayoutBuilder(
              builder: (context, constraints) => Center(
                child: Shimmer(
                  child: SizedBox(
                    width: _wholeCards(constraints.maxWidth * 0.8),
                    height: _wholeCards(constraints.maxHeight * 0.8),
                    child: ColoredBox(color: blank),
                  ),
                ),
              ),
            ),
          ),
          SizedBox(
            height: _ProductCard.wordsHeight(context),
            child: Padding(
              padding: const EdgeInsetsDirectional.all(SakhninTokens.space3),
              child: LayoutBuilder(
                builder: (context, constraints) => Shimmer(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      bar(_wholeCards(constraints.maxWidth * 0.8)),
                      // Two card rows apart, so the second bar also starts on a row.
                      const SizedBox(
                        height: _pitch * 2 - SakhninTokens.tifoTile,
                      ),
                      bar(_wholeCards(constraints.maxWidth * 0.4)),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _ShopEmpty extends StatelessWidget {
  const _ShopEmpty();

  @override
  Widget build(BuildContext context) => Center(
    child: SingleChildScrollView(
      padding: const EdgeInsetsDirectional.all(SakhninTokens.space6),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          // Centred, not at its directional default: here the horse is the subject.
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

/// Holds a state panel at its own size in the middle of the page, rather than letting it
/// stretch to the full height of an empty screen.
class _Centred extends StatelessWidget {
  const _Centred({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => Center(
    child: SingleChildScrollView(
      padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
      child: child,
    ),
  );
}
