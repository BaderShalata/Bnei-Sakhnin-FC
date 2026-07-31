import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';
import 'package:uuid/uuid.dart';

import '../../../core/api/api_exception.dart';
import '../../../design_system/brand.dart';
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

    if (_placed case final order?) {
      return Scaffold(
        appBar: AppBar(title: const Text('Order placed')),
        body: _OrderPlaced(order: order),
      );
    }

    return Scaffold(
      appBar: AppBar(title: const Text('Basket')),
      body: cart.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, _) => Center(
          child: Padding(
            padding: const EdgeInsets.all(SakhninTokens.space6),
            child: Text(
              error is ApiException
                  ? error.message
                  : 'Your basket could not be loaded.',
              textAlign: TextAlign.center,
            ),
          ),
        ),
        data: (basket) {
          if (basket.isEmpty) return const _EmptyBasket();

          return ListView(
            padding: const EdgeInsets.all(SakhninTokens.space4),
            children: [
              for (final line in basket.lines)
                Card(
                  child: ListTile(
                    title: Text(line.name),
                    subtitle: Text(
                      [
                        if (line.size != null) line.size!,
                        formatPrice(line.unitPriceMinor, basket.currency),
                        // Said out loud rather than silently trimmed. A basket that changes
                        // under a supporter is how somebody buys the wrong thing.
                        if (line.overAvailable) 'only ${line.available} left',
                      ].join(' · '),
                      style: line.overAvailable
                          ? TextStyle(color: theme.colorScheme.error)
                          : null,
                    ),
                    trailing: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        IconButton(
                          icon: const Icon(Icons.remove_circle_outline),
                          tooltip: 'One fewer',
                          onPressed: () =>
                              _setQuantity(line.variantId, line.quantity - 1),
                        ),
                        Text('${line.quantity}'),
                        IconButton(
                          icon: const Icon(Icons.add_circle_outline),
                          tooltip: 'One more',
                          onPressed: line.quantity >= line.available
                              ? null
                              : () => _setQuantity(
                                  line.variantId,
                                  line.quantity + 1,
                                ),
                        ),
                      ],
                    ),
                  ),
                ),

              const SizedBox(height: SakhninTokens.space4),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _coupon,
                      decoration: const InputDecoration(
                        labelText: 'Discount code',
                        isDense: true,
                      ),
                      textCapitalization: TextCapitalization.characters,
                      autocorrect: false,
                    ),
                  ),
                  const SizedBox(width: SakhninTokens.space2),
                  OutlinedButton(
                    onPressed: _busy ? null : _applyCoupon,
                    child: const Text('Apply'),
                  ),
                ],
              ),

              const SizedBox(height: SakhninTokens.space4),
              _Totals(basket: basket, quote: _quote),

              if (_error != null) ...[
                const SizedBox(height: SakhninTokens.space3),
                Text(_error!, style: TextStyle(color: theme.colorScheme.error)),
              ],

              const SizedBox(height: SakhninTokens.space5),
              if (!signedIn)
                // Not a dead end: the basket survives, because it is held against a token
                // the app keeps and folded into the account on sign-in.
                Text(
                  'Sign in to pay. Your basket will be waiting.',
                  style: theme.textTheme.bodyMedium,
                  textAlign: TextAlign.center,
                )
              else
                FilledButton(
                  onPressed: _busy || basket.needsAttention ? null : _pay,
                  child: Text(
                    basket.needsAttention
                        ? 'Fix your basket to continue'
                        : _busy
                        ? 'Please wait…'
                        : 'Pay ${_quote?.total ?? basket.subtotal}',
                  ),
                ),

              const SizedBox(height: SakhninTokens.space4),
              Text(
                'Orders are collected at the ground. You will be told when yours is ready.',
                style: theme.textTheme.bodySmall,
                textAlign: TextAlign.center,
              ),
            ],
          );
        },
      ),
    );
  }
}

class _Totals extends StatelessWidget {
  const _Totals({required this.basket, required this.quote});

  final Cart basket;
  final Quote? quote;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Column(
      children: [
        _row(context, 'Subtotal', quote?.subtotal ?? basket.subtotal),
        if (quote?.hasDiscount ?? false) ...[
          const SizedBox(height: SakhninTokens.space1),
          // Shown as its own line rather than folded into the total, so a supporter can see
          // what the code did — which is the only reason they typed it.
          _row(
            context,
            'Discount${quote!.couponCode == null ? '' : ' (${quote!.couponCode})'}',
            '−${quote!.discount}',
          ),
        ],
        const Divider(),
        _row(
          context,
          'Total',
          quote?.total ?? basket.subtotal,
          style: theme.textTheme.titleMedium,
        ),
      ],
    );
  }

  Widget _row(
    BuildContext context,
    String label,
    String value, {
    TextStyle? style,
  }) => Row(
    mainAxisAlignment: MainAxisAlignment.spaceBetween,
    children: [
      Text(label, style: style),
      Text(value, style: style),
    ],
  );
}

class _EmptyBasket extends StatelessWidget {
  const _EmptyBasket();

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
            'Your basket is empty',
            style: Theme.of(context).textTheme.titleMedium,
          ),
        ],
      ),
    ),
  );
}

class _OrderPlaced extends StatelessWidget {
  const _OrderPlaced({required this.order});

  final ShopOrder order;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Center(
      child: Padding(
        padding: const EdgeInsets.all(SakhninTokens.space6),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(
              Icons.check_circle_outline,
              size: 56,
              color: Colors.green,
            ),
            const SizedBox(height: SakhninTokens.space4),
            Text('Order placed', style: theme.textTheme.headlineSmall),
            const SizedBox(height: SakhninTokens.space2),
            Text(order.total, style: theme.textTheme.titleLarge),
            const SizedBox(height: SakhninTokens.space4),
            Text(
              // The last six characters, because that is what somebody reads out at a
              // counter — not a UUID they would have to spell.
              'Quote …${order.orderId.substring(order.orderId.length - 6)} when you collect.',
              textAlign: TextAlign.center,
              style: theme.textTheme.bodyMedium,
            ),
            const SizedBox(height: SakhninTokens.space5),
            FilledButton(
              onPressed: () => Navigator.of(context).popUntil((r) => r.isFirst),
              child: const Text('Done'),
            ),
          ],
        ),
      ),
    );
  }
}
