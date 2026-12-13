// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';
import 'package:uuid/uuid.dart';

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
import 'shop_screen.dart'
    show
        ProductName,
        ProductPicture,
        cartProvider,
        priceFigures,
        productsProvider;

const _uuid = Uuid();

/// The full-width pill the club's first app used for the action a screen is for. The theme's
/// lacquer still paints it; the button clips that lacquer to the pill.
final ButtonStyle _pill = FilledButton.styleFrom(
  shape: const StadiumBorder(),
  minimumSize: const Size.fromHeight(
    SakhninTokens.touchTargetMinimum + SakhninTokens.space1,
  ),
);

/// The bag, and paying for it.
///
/// Laid out as the club's first app laid out its bag: the lines on one white card, each with
/// its picture, size, price and a minus-and-plus, and the total in a bar along the bottom —
/// here with the way to pay in it, so the money and the button that spends it are always on
/// screen together, however long the bag.
///
/// Every total on this screen comes from the server. Nothing is added up here — not because
/// the arithmetic is hard, but because a client that computes a price is a client that can be
/// made to compute a different one, and this project has shipped a client-trusted price once
/// already.
class CartScreen extends ConsumerStatefulWidget {
  const CartScreen({super.key});

  @override
  ConsumerState<CartScreen> createState() => _CartScreenState();
}

class _CartScreenState extends ConsumerState<CartScreen> {
  final _coupon = TextEditingController();

  Quote? _quote;
  bool _busy = false;
  String? _error;

  /// Whether [_error] came from paying, which is said in the bar beside the button, rather
  /// than from a line or the code, which are said in the list beside them.
  bool _errorFromPaying = false;
  ShopOrder? _placed;

  /// Generated once per purchase attempt and reused on retry. A fresh key per attempt would
  /// turn a failed-looking-but-succeeded request into a second order.
  String? _idempotencyKey;

  @override
  void initState() {
    super.initState();
    // The header keeps the basket alive for its count, so what is held may be from before
    // the last sign-in. Asked again on opening: the bag shows what it has at once and
    // settles on the server's answer a moment later. Only when something is held — a
    // basket nobody was watching is fetched fresh by this screen anyway.
    if (ref.exists(cartProvider)) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) ref.invalidate(cartProvider);
      });
    }
  }

  @override
  void dispose() {
    _coupon.dispose();
    super.dispose();
  }

  void _fail(String message, {bool paying = false}) {
    if (!mounted) return;
    setState(() {
      _error = message;
      _errorFromPaying = paying;
    });
  }

  Future<void> _setQuantity(String variantId, int quantity) async {
    setState(() => _error = null);
    try {
      await ref
          .read(shopRepositoryProvider)
          .setQuantity(variantId, quantity, 'ar');
      ref.invalidate(cartProvider);
      // The quote is now wrong. Dropping it is honest; recomputing it silently would show a
      // total that belongs to a basket the supporter no longer has.
      if (mounted) setState(() => _quote = null);
    } on ApiException catch (e) {
      _fail(e.message);
    }
  }

  Future<void> _applyCoupon() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final quote = await ref
          .read(shopRepositoryProvider)
          .quote(_coupon.text.trim(), 'ar');
      if (mounted) setState(() => _quote = quote);
    } on ApiException catch (e) {
      // The API says exactly why — expired, already used, needs a bigger basket — and each
      // sends a supporter somewhere different. Passing it straight through is the point.
      _fail(e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _pay() async {
    final key = _idempotencyKey ??= _uuid.v4();
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final order = await ref
          .read(shopRepositoryProvider)
          .checkout(
            key,
            _coupon.text.trim().isEmpty ? null : _coupon.text.trim(),
            'ar',
          );
      ref.invalidate(cartProvider);
      if (mounted) setState(() => _placed = order);
    } on ApiException catch (e) {
      _fail(e.message, paying: true);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final cart = ref.watch(cartProvider);
    final signedIn = ref.watch(authControllerProvider) is AuthSignedIn;
    final theme = Theme.of(context);
    final l10n = AppLocalizations.of(context)!;

    if (_placed case final order?) {
      return Scaffold(
        appBar: AppBar(
          title: Text(l10n.cartOrderPlaced),
          flexibleSpace: const LitField(depth: 0.4),
        ),
        body: _OrderPlaced(order: order),
      );
    }

    // The bar shows exactly when the list does: a basket with lines in it, on screen.
    final shown = cart.hasError ? null : cart.valueOrNull;
    final barError = _errorFromPaying ? _error : null;
    final listError = _errorFromPaying ? null : _error;

    return Scaffold(
      appBar: AppBar(
        title: Text(l10n.cartTitle),
        flexibleSpace: const LitField(depth: 0.4),
      ),
      // In the Scaffold's bottom slot, so the keyboard covers it while a code is typed
      // rather than pushing it up over the field.
      bottomNavigationBar: shown == null || shown.isEmpty
          ? null
          : _CheckoutBar(
              basket: shown,
              quote: _quote,
              signedIn: signedIn,
              busy: _busy,
              error: barError,
              onPay: _pay,
            ),
      body: cart.when(
        loading: () => const _CartSkeleton(),
        error: (error, _) => Center(
          child: SingleChildScrollView(
            padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
            // Every error state offers a way forward; the basket is still on the server.
            child: error is ApiException && error.code == ApiErrorCode.offline
                ? OfflineView(onRetry: () => ref.invalidate(cartProvider))
                : ErrorView(
                    onRetry: () => ref.invalidate(cartProvider),
                    message: error is ApiException
                        ? error.localizedMessage(context)
                        : l10n.cartErrorLoad,
                  ),
          ),
        ),
        data: (basket) {
          if (basket.isEmpty) return const _EmptyBasket();

          // The lines' pictures, found by variant in the catalogue the shop already
          // fetched: the basket carries names and prices, not photographs. Until it
          // arrives, or if it never does, each line has the horse.
          final catalogue =
              ref.watch(productsProvider).valueOrNull ?? const <Product>[];
          final pictures = <String, RemoteImage?>{
            for (final product in catalogue)
              for (final variant in product.variants) variant.id: product.image,
          };

          return ListView(
            padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
            children: [
              Card(
                clipBehavior: Clip.antiAlias,
                child: SeatRows(
                  // From where a line's words start, past its picture.
                  indent: _LineRow.wordsStart,
                  children: [
                    for (final (i, line) in basket.lines.indexed)
                      Entrance(
                        // Keyed on the variant: the list rebuilds on every quantity change,
                        // and an unkeyed entrance would replay its fade each time a
                        // supporter taps plus.
                        key: ValueKey(line.variantId),
                        index: i,
                        child: _LineRow(
                          line: line,
                          currency: basket.currency,
                          picture: pictures[line.variantId],
                          onQuantity: (quantity) =>
                              _setQuantity(line.variantId, quantity),
                        ),
                      ),
                  ],
                ),
              ),

              const SizedBox(height: SakhninTokens.space5),
              _CouponField(
                controller: _coupon,
                busy: _busy,
                onApply: _applyCoupon,
              ),

              // Under the field: the failure may be the code's or a line's, and this is the
              // one place near both. A failure to pay is said in the bar, beside the button.
              if (listError != null) ...[
                const SizedBox(height: SakhninTokens.space3),
                _ErrorNote(message: listError),
              ],

              const SizedBox(height: SakhninTokens.space5),
              Text(
                l10n.cartCollectionNotice,
                style: theme.textTheme.bodySmall?.copyWith(
                  color: SakhninColours.of(context).onSurfaceMuted,
                ),
                textAlign: TextAlign.center,
              ),
            ],
          );
        },
      ),
    );
  }
}

/// One line of the bag: its picture, what it is, its size and price, and how many.
class _LineRow extends StatelessWidget {
  const _LineRow({
    required this.line,
    required this.currency,
    required this.picture,
    required this.onQuantity,
  });

  final CartLine line;
  final String currency;
  final RemoteImage? picture;
  final ValueChanged<int> onQuantity;

  static const double _thumb = SakhninTokens.space12 + SakhninTokens.space3;

  /// Where the words start: the row's own inset, the picture and the gap after it.
  static const double wordsStart =
      SakhninTokens.space3 + _thumb + SakhninTokens.space3;

  /// The narrowest the words may get, at 100% text, before the stepper moves under them.
  static const double _shortestMeasure = 100;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    final l10n = AppLocalizations.of(context)!;
    final scaler = MediaQuery.textScalerOf(context);

    return LayoutBuilder(
      builder: (context, constraints) {
        // The stepper at the end of the row where the words keep a reasonable measure
        // beside it, as in the first app; on a narrow phone or at a large text size it
        // moves onto the price's line, so the name is not left a few letters a line.
        // Its buttons stay a touch target wide whatever the text size; its count grows.
        final stepperWidth =
            SakhninTokens.touchTargetMinimum * 2 +
            scaler.scale(SakhninTokens.space6);
        final words =
            constraints.maxWidth -
            wordsStart -
            SakhninTokens.space1 -
            stepperWidth -
            SakhninTokens.space1;
        final beside = words >= scaler.scale(_shortestMeasure);

        final stepper = _QuantityStepper(line: line, onQuantity: onQuantity);
        final price = Text(
          formatPrice(line.unitPriceMinor, currency),
          style: priceFigures(
            theme.textTheme.titleSmall,
          )?.copyWith(color: theme.colorScheme.primary),
        );

        return Padding(
          padding: const EdgeInsetsDirectional.fromSTEB(
            SakhninTokens.space3,
            SakhninTokens.space3,
            SakhninTokens.space1,
            SakhninTokens.space3,
          ),
          child: Row(
            children: [
              _Thumbnail(picture: picture),
              const SizedBox(width: SakhninTokens.space3),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    ProductName(
                      line.name,
                      maxLines: 3,
                      style: theme.textTheme.titleSmall,
                    ),
                    if (line.size case final size?) ...[
                      const SizedBox(height: SakhninTokens.space1 / 2),
                      Text(
                        l10n.cartLineSize(size),
                        style: theme.textTheme.bodySmall?.copyWith(
                          color: colours.onSurfaceMuted,
                        ),
                      ),
                    ],
                    const SizedBox(height: SakhninTokens.space1 / 2),
                    if (beside)
                      price
                    else
                      Wrap(
                        alignment: WrapAlignment.spaceBetween,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [price, stepper],
                      ),
                    if (line.overAvailable) ...[
                      const SizedBox(height: SakhninTokens.space1),
                      // Said out loud rather than silently trimmed. A basket that changes
                      // under a supporter is how somebody buys the wrong thing.
                      Row(
                        children: [
                          Icon(
                            Icons.error_outline,
                            size: SakhninTokens.iconXs,
                            color: theme.colorScheme.error,
                          ),
                          const SizedBox(width: SakhninTokens.space1),
                          Flexible(
                            child: Text(
                              l10n.shopOnlyLeft(line.available),
                              style: theme.textTheme.bodySmall?.copyWith(
                                color: theme.colorScheme.error,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ],
                ),
              ),
              if (beside) ...[
                const SizedBox(width: SakhninTokens.space1),
                stepper,
              ],
            ],
          ),
        );
      },
    );
  }
}

/// A line's picture, small: the product's photograph on white, or the horse.
class _Thumbnail extends StatelessWidget {
  const _Thumbnail({required this.picture});

  final RemoteImage? picture;

  @override
  Widget build(BuildContext context) {
    final radius = BorderRadius.circular(SakhninTokens.radiusMd);
    return SizedBox.square(
      dimension: _LineRow._thumb,
      child: DecoratedBox(
        // A hairline on top, so a photograph on white still has an edge on the white card.
        position: DecorationPosition.foreground,
        decoration: BoxDecoration(
          borderRadius: radius,
          border: Border.all(color: SakhninColours.of(context).border),
        ),
        child: ClipRRect(
          borderRadius: radius,
          child: ProductPicture(image: picture, inset: SakhninTokens.space1),
        ),
      ),
    );
  }
}

/// Minus, the number, plus — with the number itself carrying the change.
///
/// The count is the only thing on the row that moves, and it rolls upward on both directions
/// of change, like a scoreboard digit: an animation that mirrored the arithmetic would be a
/// second, slower way of reading a digit that is already there. At one, the minus is a bin:
/// one fewer than one takes the line out of the bag, and the button says so before it does.
class _QuantityStepper extends StatelessWidget {
  const _QuantityStepper({required this.line, required this.onQuantity});

  final CartLine line;
  final ValueChanged<int> onQuantity;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    // AnimatedSwitcher has no reduced-motion behaviour of its own, unlike the primitives in
    // motion.dart, so the OS setting has to be honoured here by hand.
    final reduced = MediaQuery.disableAnimationsOf(context);
    final l10n = AppLocalizations.of(context)!;
    final last = line.quantity <= 1;

    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        IconButton(
          icon: Icon(last ? Icons.delete_outline : Icons.remove_circle_outline),
          tooltip: last ? l10n.cartRemoveItem : l10n.actionOneFewer,
          onPressed: () => onQuantity(line.quantity - 1),
        ),
        SizedBox(
          // Wide enough for two digits at the supporter's text size: the count is centred
          // in a fixed box so the two buttons either side of it do not shuffle when it
          // changes.
          width: MediaQuery.textScalerOf(context).scale(SakhninTokens.space6),
          child: AnimatedSwitcher(
            duration: reduced ? Duration.zero : Motion.digitRoll,
            switchInCurve: Motion.enter,
            switchOutCurve: Motion.standard,
            // Vertical only, so it needs no mirroring under RTL.
            transitionBuilder: (child, animation) => FadeTransition(
              opacity: animation,
              child: SlideTransition(
                position: Tween<Offset>(
                  begin: const Offset(0, 0.35),
                  end: Offset.zero,
                ).animate(animation),
                child: child,
              ),
            ),
            child: Text(
              '${line.quantity}',
              key: ValueKey(line.quantity),
              textAlign: TextAlign.center,
              maxLines: 1,
              style: priceFigures(theme.textTheme.titleMedium),
            ),
          ),
        ),
        IconButton(
          icon: const Icon(Icons.add_circle_outline),
          tooltip: l10n.actionOneMore,
          onPressed: line.quantity >= line.available
              ? null
              : () => onQuantity(line.quantity + 1),
        ),
      ],
    );
  }
}

class _CouponField extends StatelessWidget {
  const _CouponField({
    required this.controller,
    required this.busy,
    required this.onApply,
  });

  final TextEditingController controller;
  final bool busy;
  final VoidCallback onApply;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        Expanded(
          // The theme's field — filled, with a rule a supporter can find — rather than a
          // bare outline of its own, so this reads as the same control as every other.
          child: TextField(
            controller: controller,
            decoration: InputDecoration(
              labelText: l10n.fieldDiscountCode,
              isDense: true,
            ),
            textCapitalization: TextCapitalization.characters,
            autocorrect: false,
          ),
        ),
        const SizedBox(width: SakhninTokens.space2),
        OutlinedButton(
          onPressed: busy ? null : onApply,
          style: OutlinedButton.styleFrom(
            // Matches the field it sits beside rather than floating a short button against
            // a tall one.
            minimumSize: const Size(0, SakhninTokens.touchTargetMinimum),
          ),
          child: Text(l10n.actionApply),
        ),
      ],
    );
  }
}

/// The money and the way to pay it, along the bottom of the screen.
///
/// The total as the first app showed it — the word, and the figure in the club's red — with
/// a receipt's discount lines above it once a code has done something, and the pay button,
/// carrying the figure it is about to charge, beneath. A failure to pay is said here, over
/// the button that was pressed.
class _CheckoutBar extends StatelessWidget {
  const _CheckoutBar({
    required this.basket,
    required this.quote,
    required this.signedIn,
    required this.busy,
    required this.error,
    required this.onPay,
  });

  final Cart basket;
  final Quote? quote;
  final bool signedIn;
  final bool busy;
  final String? error;
  final VoidCallback onPay;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    final day = theme.brightness == Brightness.light;
    final reduced = MediaQuery.disableAnimationsOf(context);
    final l10n = AppLocalizations.of(context)!;
    final quote = this.quote;
    final error = this.error;
    final total = quote?.total ?? basket.subtotal;

    return DecoratedBox(
      decoration: BoxDecoration(
        color: colours.surfaceRaised,
        // By day a soft shadow cast up onto the list it floats over; at night a shadow is
        // lost on stand black, so a hairline marks the edge instead.
        boxShadow: day
            ? [
                BoxShadow(
                  color: SakhninTokens.ink900.withValues(alpha: 0.10),
                  offset: const Offset(0, -SakhninTokens.space1),
                  blurRadius: SakhninTokens.space4,
                ),
              ]
            : null,
        border: day ? null : Border(top: BorderSide(color: colours.border)),
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsetsDirectional.fromSTEB(
            SakhninTokens.space4,
            SakhninTokens.space3,
            SakhninTokens.space4,
            SakhninTokens.space3,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (error != null) ...[
                _ErrorNote(message: error),
                const SizedBox(height: SakhninTokens.space3),
              ],
              if (quote != null && quote.hasDiscount) ...[
                _ReceiptRow(label: l10n.cartSubtotal, value: quote.subtotal),
                const SizedBox(height: SakhninTokens.space1),
                // Shown as its own line rather than folded into the total, so a supporter
                // can see what the code did — which is the only reason they typed it.
                _ReceiptRow(
                  label: quote.couponCode == null
                      ? l10n.cartDiscount
                      : l10n.cartDiscountWithCode(quote.couponCode!),
                  value: '−${quote.discount}',
                ),
                const SizedBox(height: SakhninTokens.space2),
              ],
              Row(
                children: [
                  Expanded(
                    child: Text(
                      l10n.cartTotal,
                      style: theme.textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  // The figure changes the moment a code is accepted, and that change is
                  // the whole answer to "did it work?".
                  AnimatedSwitcher(
                    duration: reduced ? Duration.zero : Motion.base,
                    switchInCurve: Motion.enter,
                    switchOutCurve: Motion.standard,
                    child: Text(
                      total,
                      key: ValueKey(total),
                      style: priceFigures(
                        theme.textTheme.titleLarge,
                      )?.copyWith(color: theme.colorScheme.primary),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: SakhninTokens.space3),
              if (!signedIn)
                // Not a dead end: the basket survives, because it is held against a token
                // the app keeps and folded into the account on sign-in.
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Icon(
                      Icons.lock_outline,
                      size: SakhninTokens.iconSm,
                      color: colours.onSurfaceMuted,
                    ),
                    const SizedBox(width: SakhninTokens.space3),
                    Expanded(
                      child: Text(
                        l10n.cartSignInToPay,
                        style: theme.textTheme.bodyMedium,
                      ),
                    ),
                  ],
                )
              else
                // The one thing on the screen that takes money: full width, a full touch
                // target tall, and carrying the figure it is about to charge.
                FilledButton(
                  style: _pill,
                  clipBehavior: Clip.antiAlias,
                  onPressed: busy || basket.needsAttention ? null : onPay,
                  child: Text(
                    basket.needsAttention
                        ? l10n.cartFixBasket
                        : busy
                        ? l10n.statePleaseWait
                        : l10n.cartPayAmount(total),
                    // The shekel sign is not in Tajawal; the bundled Inter, which every
                    // other price here is set in, carries it, rather than whatever font
                    // the phone falls back to.
                    style: TextStyle(
                      fontFamilyFallback: [
                        SakhninTokens.fontFamilyLatin.first,
                        ...AppTheme.fontFallbackFor(
                          Localizations.localeOf(context),
                        ),
                      ],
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

class _ReceiptRow extends StatelessWidget {
  const _ReceiptRow({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final muted = SakhninColours.of(context).onSurfaceMuted;
    return Row(
      children: [
        Expanded(
          child: Text(
            label,
            style: theme.textTheme.bodyMedium?.copyWith(color: muted),
          ),
        ),
        const SizedBox(width: SakhninTokens.space3),
        Text(
          value,
          style: priceFigures(
            theme.textTheme.bodyMedium,
          )?.copyWith(color: muted),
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
      key: ValueKey(message),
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

/// The bag before it arrives: the card its lines will sit on and the code's field, so the
/// real content lands in the silhouette the placeholders drew.
class _CartSkeleton extends StatelessWidget {
  const _CartSkeleton();

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    return Semantics(
      container: true,
      liveRegion: true,
      label: l10n.stateLoading,
      child: ExcludeSemantics(
        child: ListView(
          padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
          physics: const NeverScrollableScrollPhysics(),
          children: const [
            Entrance(child: SkeletonCard(height: 264)),
            SizedBox(height: SakhninTokens.space5),
            Entrance(index: 1, child: SkeletonCard(height: 56)),
          ],
        ),
      ),
    );
  }
}

class _EmptyBasket extends StatelessWidget {
  const _EmptyBasket();

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    final l10n = AppLocalizations.of(context)!;

    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsetsDirectional.all(SakhninTokens.space6),
        child: Entrance(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              // Centred and unflexed: here the mark is the subject, not a backdrop, and its
              // directional default would drift it off to one side of an otherwise empty
              // screen.
              const HorseWatermark(
                opacity: 0.25,
                size: 140,
                alignment: Alignment.center,
              ),
              const SizedBox(height: SakhninTokens.space4),
              Text(
                l10n.cartEmpty,
                style: theme.textTheme.titleMedium,
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: SakhninTokens.space2),
              Text(
                l10n.cartEmptyHint,
                style: theme.textTheme.bodySmall?.copyWith(
                  color: colours.onSurfaceMuted,
                ),
                textAlign: TextAlign.center,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// The order, confirmed under the lights: the total that was charged and the reference a
/// supporter reads out at the counter.
class _OrderPlaced extends StatelessWidget {
  const _OrderPlaced({required this.order});

  final ShopOrder order;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;

    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Entrance(
              child: LitField(
                borderRadius: BorderRadius.circular(SakhninTokens.radiusXl),
                seatRows: true,
                padding: const EdgeInsetsDirectional.all(SakhninTokens.space6),
                child: Builder(
                  builder: (context) {
                    final theme = Theme.of(context);
                    return Column(
                      children: [
                        // A tick in the field's own white: on the club's red the success
                        // green would be the one colour on screen fighting the field, and
                        // the words below already say what happened.
                        const Icon(
                          Icons.check_circle_outline,
                          size: SakhninTokens.iconXl,
                        ),
                        const SizedBox(height: SakhninTokens.space3),
                        Text(
                          l10n.cartOrderPlaced,
                          textAlign: TextAlign.center,
                          style: theme.textTheme.headlineSmall,
                        ),
                        const SizedBox(height: SakhninTokens.space2),
                        Text(
                          order.total,
                          style: Scoreboard.compact(
                            colour: theme.colorScheme.onSurface,
                          ),
                        ),
                        const SizedBox(height: SakhninTokens.space5),
                        Text(
                          // The last six characters, because that is what somebody reads
                          // out at a counter — not a UUID they would have to spell.
                          l10n.cartQuoteReference(
                            order.orderId.substring(order.orderId.length - 6),
                          ),
                          textAlign: TextAlign.center,
                          style: theme.textTheme.bodyLarge,
                        ),
                      ],
                    );
                  },
                ),
              ),
            ),
            const SizedBox(height: SakhninTokens.space5),
            Entrance(
              index: 1,
              child: FilledButton(
                style: _pill,
                clipBehavior: Clip.antiAlias,
                onPressed: () =>
                    Navigator.of(context).popUntil((r) => r.isFirst),
                child: Text(l10n.actionDone),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
