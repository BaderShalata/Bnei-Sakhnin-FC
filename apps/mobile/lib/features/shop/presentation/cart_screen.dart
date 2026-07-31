import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';
import 'package:uuid/uuid.dart';

import '../../../core/api/api_exception.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/brand.dart';
import '../../../design_system/motion.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/auth_controller.dart';
import '../data/shop_models.dart';
import '../data/shop_repository.dart';
import 'shop_screen.dart' show cartProvider;

const _uuid = Uuid();

/// The basket, and paying for it.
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
  ShopOrder? _placed;

  /// Generated once per purchase attempt and reused on retry. A fresh key per attempt would
  /// turn a failed-looking-but-succeeded request into a second order.
  String? _idempotencyKey;

  @override
  void dispose() {
    _coupon.dispose();
    super.dispose();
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
      setState(() => _quote = null);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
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
      if (mounted) setState(() => _error = e.message);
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
      if (mounted) setState(() => _error = e.message);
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
        appBar: AppBar(title: Text(l10n.cartOrderPlaced)),
        body: _OrderPlaced(order: order),
      );
    }

    return Scaffold(
      appBar: AppBar(title: Text(l10n.cartTitle)),
      body: cart.when(
        loading: () => const _CartSkeleton(),
        error: (error, _) => _CartError(
          error: error,
          onRetry: () => ref.invalidate(cartProvider),
        ),
        data: (basket) {
          if (basket.isEmpty) return const _EmptyBasket();

          return ListView(
            padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
            children: [
              for (final (i, line) in basket.lines.indexed)
                Entrance(
                  // Keyed on the variant: the list rebuilds on every quantity change, and an
                  // unkeyed entrance would replay its fade each time a supporter taps plus.
                  key: ValueKey(line.variantId),
                  index: i,
                  child: _LineCard(
                    line: line,
                    currency: basket.currency,
                    onQuantity: (quantity) =>
                        _setQuantity(line.variantId, quantity),
                  ),
                ),

              const SizedBox(height: SakhninTokens.space3),
              _CouponField(
                controller: _coupon,
                busy: _busy,
                onApply: _applyCoupon,
              ),

              const SizedBox(height: SakhninTokens.space4),
              _Receipt(basket: basket, quote: _quote),

              if (_error != null) ...[
                const SizedBox(height: SakhninTokens.space3),
                _ErrorNote(message: _error!),
              ],

              const SizedBox(height: SakhninTokens.space5),
              if (!signedIn)
                // Not a dead end: the basket survives, because it is held against a token
                // the app keeps and folded into the account on sign-in.
                _Note(icon: Icons.lock_outline, text: l10n.cartSignInToPay)
              else
                FilledButton(
                  onPressed: _busy || basket.needsAttention ? null : _pay,
                  // The one thing on the screen that takes money: full width, a full touch
                  // target tall, and carrying the figure it is about to charge.
                  style: FilledButton.styleFrom(
                    minimumSize: const Size.fromHeight(
                      SakhninTokens.touchTargetMinimum,
                    ),
                    textStyle: theme.textTheme.titleMedium,
                  ),
                  child: Text(
                    basket.needsAttention
                        ? l10n.cartFixBasket
                        : _busy
                        ? l10n.statePleaseWait
                        : l10n.cartPayAmount(_quote?.total ?? basket.subtotal),
                  ),
                ),

              const SizedBox(height: SakhninTokens.space4),
              Text(
                l10n.cartCollectionNotice,
                style: theme.textTheme.bodySmall?.copyWith(
                  color: theme.extension<SakhninColours>()!.onSurfaceMuted,
                ),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: SakhninTokens.space4),
            ],
          );
        },
      ),
    );
  }
}

/// One line of the basket: what it is, what it costs, and how many.
class _LineCard extends StatelessWidget {
  const _LineCard({
    required this.line,
    required this.currency,
    required this.onQuantity,
  });

  final CartLine line;
  final String currency;
  final ValueChanged<int> onQuantity;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;

    return Card(
      margin: const EdgeInsetsDirectional.only(bottom: SakhninTokens.space3),
      child: Padding(
        padding: const EdgeInsetsDirectional.all(SakhninTokens.space3),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(line.name, style: theme.textTheme.titleSmall),
                  const SizedBox(height: SakhninTokens.space1),
                  Text(
                    [
                      if (line.size != null) line.size!,
                      formatPrice(line.unitPriceMinor, currency),
                    ].join(' · '),
                    style: theme.textTheme.bodySmall?.copyWith(
                      color: colours.onSurfaceMuted,
                    ),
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
                            AppLocalizations.of(
                              context,
                            )!.shopOnlyLeft(line.available),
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
            const SizedBox(width: SakhninTokens.space2),
            _QuantityStepper(line: line, onQuantity: onQuantity),
          ],
        ),
      ),
    );
  }
}

/// Minus, the number, plus — with the number itself carrying the change.
///
/// The count is the only thing on the row that moves, and it moves upward on both directions
/// of change: an animation that mirrored the arithmetic would be a second, slower way of
/// reading a digit that is already there.
class _QuantityStepper extends StatelessWidget {
  const _QuantityStepper({required this.line, required this.onQuantity});

  final CartLine line;
  final ValueChanged<int> onQuantity;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    // AnimatedSwitcher has no reduced-motion behaviour of its own, unlike the primitives in
    // motion.dart, so the OS setting has to be honoured here by hand.
    final reduced = MediaQuery.disableAnimationsOf(context);
    final l10n = AppLocalizations.of(context)!;

    return Container(
      decoration: BoxDecoration(
        border: Border.all(color: colours.border),
        borderRadius: BorderRadius.circular(SakhninTokens.radiusFull),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          IconButton(
            icon: const Icon(Icons.remove, size: SakhninTokens.iconSm),
            tooltip: l10n.actionOneFewer,
            onPressed: () => onQuantity(line.quantity - 1),
          ),
          SizedBox(
            // Wide enough for two digits: the count is centred in a fixed box so the two
            // buttons either side of it do not shuffle when it changes.
            width: SakhninTokens.space8,
            child: AnimatedSwitcher(
              duration: reduced ? Duration.zero : Motion.fast,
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
                style: theme.textTheme.titleMedium,
              ),
            ),
          ),
          IconButton(
            icon: const Icon(Icons.add, size: SakhninTokens.iconSm),
            tooltip: l10n.actionOneMore,
            onPressed: line.quantity >= line.available
                ? null
                : () => onQuantity(line.quantity + 1),
          ),
        ],
      ),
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
          child: TextField(
            controller: controller,
            decoration: InputDecoration(
              labelText: l10n.fieldDiscountCode,
              isDense: true,
              border: const OutlineInputBorder(),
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

/// The money, laid out the way a paper receipt lays it out.
class _Receipt extends StatelessWidget {
  const _Receipt({required this.basket, required this.quote});

  final Cart basket;
  final Quote? quote;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final reduced = MediaQuery.disableAnimationsOf(context);
    final l10n = AppLocalizations.of(context)!;
    final total = quote?.total ?? basket.subtotal;

    return Container(
      padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
      decoration: BoxDecoration(
        color: colours.surfaceRaised,
        border: Border.all(color: colours.border),
        borderRadius: BorderRadius.circular(SakhninTokens.radiusLg),
      ),
      child: Column(
        children: [
          _row(
            context,
            l10n.cartSubtotal,
            quote?.subtotal ?? basket.subtotal,
            valueColour: colours.onSurfaceMuted,
          ),
          if (quote?.hasDiscount ?? false) ...[
            const SizedBox(height: SakhninTokens.space2),
            // Shown as its own line rather than folded into the total, so a supporter can see
            // what the code did — which is the only reason they typed it.
            _row(
              context,
              quote!.couponCode == null
                  ? l10n.cartDiscount
                  : l10n.cartDiscountWithCode(quote!.couponCode!),
              '−${quote!.discount}',
              valueColour: colours.success,
            ),
          ],
          Divider(height: SakhninTokens.space6, color: colours.border),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            crossAxisAlignment: CrossAxisAlignment.baseline,
            textBaseline: TextBaseline.alphabetic,
            children: [
              Text(l10n.cartTotal, style: theme.textTheme.titleMedium),
              // The figure changes the moment a code is accepted, and that change is the
              // whole answer to "did it work?".
              AnimatedSwitcher(
                duration: reduced ? Duration.zero : Motion.base,
                switchInCurve: Motion.enter,
                switchOutCurve: Motion.standard,
                child: Text(
                  total,
                  key: ValueKey(total),
                  style: theme.textTheme.titleLarge?.copyWith(
                    color: colours.brandPrimary,
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _row(
    BuildContext context,
    String label,
    String value, {
    Color? valueColour,
  }) {
    final theme = Theme.of(context);
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Flexible(child: Text(label, style: theme.textTheme.bodyMedium)),
        Text(
          value,
          style: theme.textTheme.bodyMedium?.copyWith(color: valueColour),
        ),
      ],
    );
  }
}

/// A quiet bordered aside — used for the sign-in prompt, which is information rather than a
/// failure and must not be dressed as one.
class _Note extends StatelessWidget {
  const _Note({required this.icon, required this.text});

  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;

    return Container(
      padding: const EdgeInsetsDirectional.all(SakhninTokens.space3),
      decoration: BoxDecoration(
        color: colours.surfaceRaised,
        border: Border.all(color: colours.border),
        borderRadius: BorderRadius.circular(SakhninTokens.radiusMd),
      ),
      child: Row(
        children: [
          Icon(icon, size: SakhninTokens.iconSm, color: colours.onSurfaceMuted),
          const SizedBox(width: SakhninTokens.space3),
          Expanded(child: Text(text, style: theme.textTheme.bodyMedium)),
        ],
      ),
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

/// The basket before it arrives: line-shaped rows and a receipt-shaped block, so the real
/// content lands in the silhouette the placeholders drew.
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
          children: [
            const SkeletonList(
              items: 3,
              itemHeight: 84,
              padding: EdgeInsetsDirectional.zero,
            ),
            const SizedBox(height: SakhninTokens.space4),
            const Entrance(index: 3, child: SkeletonCard(height: 120)),
          ],
        ),
      ),
    );
  }
}

class _CartError extends StatelessWidget {
  const _CartError({required this.error, required this.onRetry});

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
                    : l10n.cartErrorLoad,
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: SakhninTokens.space4),
              // Every error state offers a way forward; the basket is still on the server.
              FilledButton(onPressed: onRetry, child: Text(l10n.actionRetry)),
            ],
          ),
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
    final colours = theme.extension<SakhninColours>()!;
    final l10n = AppLocalizations.of(context)!;

    return Center(
      child: Padding(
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

class _OrderPlaced extends StatelessWidget {
  const _OrderPlaced({required this.order});

  final ShopOrder order;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final l10n = AppLocalizations.of(context)!;

    return Center(
      child: Padding(
        padding: const EdgeInsetsDirectional.all(SakhninTokens.space6),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Entrance(
              child: Icon(
                Icons.check_circle_outline,
                size: SakhninTokens.iconXl,
                // The themed success tone, not Material's green: the dark theme needs the
                // lighter one to stay legible on a near-black surface.
                color: colours.success,
              ),
            ),
            const SizedBox(height: SakhninTokens.space4),
            Entrance(
              index: 1,
              child: Text(
                l10n.cartOrderPlaced,
                style: theme.textTheme.headlineSmall,
              ),
            ),
            const SizedBox(height: SakhninTokens.space2),
            Entrance(
              index: 2,
              child: Text(
                order.total,
                style: theme.textTheme.titleLarge?.copyWith(
                  color: colours.brandPrimary,
                ),
              ),
            ),
            const SizedBox(height: SakhninTokens.space4),
            Entrance(
              index: 3,
              child: Container(
                padding: const EdgeInsetsDirectional.all(SakhninTokens.space3),
                decoration: BoxDecoration(
                  color: colours.surfaceRaised,
                  border: Border.all(color: colours.border),
                  borderRadius: BorderRadius.circular(SakhninTokens.radiusMd),
                ),
                child: Text(
                  // The last six characters, because that is what somebody reads out at a
                  // counter — not a UUID they would have to spell.
                  l10n.cartQuoteReference(
                    order.orderId.substring(order.orderId.length - 6),
                  ),
                  textAlign: TextAlign.center,
                  style: theme.textTheme.bodyMedium,
                ),
              ),
            ),
            const SizedBox(height: SakhninTokens.space5),
            FilledButton(
              onPressed: () => Navigator.of(context).popUntil((r) => r.isFirst),
              style: FilledButton.styleFrom(
                minimumSize: const Size(
                  SakhninTokens.space20,
                  SakhninTokens.touchTargetMinimum,
                ),
              ),
              child: Text(l10n.actionDone),
            ),
          ],
        ),
      ),
    );
  }
}
