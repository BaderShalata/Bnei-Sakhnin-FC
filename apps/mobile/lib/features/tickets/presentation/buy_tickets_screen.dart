import 'dart:async';
import 'dart:math';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../design_system/action_feedback.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/brand.dart';
import '../../../design_system/motion.dart';
import '../../../design_system/state_views.dart';
import '../../../l10n/app_localizations.dart';
import '../data/ticket.dart';
import '../data/tickets_repository.dart';
import 'wallet_screen.dart';

/// Buying a ticket.
///
/// Three states in one screen, because they are one decision: choose a band, hold it, pay.
/// Splitting them across routes would mean a supporter who backs out mid-payment leaves a
/// hold behind with no obvious way to return to it.
///
/// The price is never computed here. Every figure on this screen came from the API, which
/// derives it from the catalogue — the client sends a ticket type and a quantity and never
/// an amount.
class BuyTicketsScreen extends ConsumerStatefulWidget {
  const BuyTicketsScreen({
    super.key,
    required this.matchId,
    required this.matchLabel,
  });

  final String matchId;
  final String matchLabel;

  @override
  ConsumerState<BuyTicketsScreen> createState() => _BuyTicketsScreenState();
}

class _BuyTicketsScreenState extends ConsumerState<BuyTicketsScreen> {
  List<TicketAvailability> _types = [];
  ApiException? _error;
  bool _loading = true;

  String? _selectedId;
  int _quantity = 1;

  TicketHold? _hold;
  bool _working = false;

  /// Generated once per purchase attempt and reused on retry. A fresh key per tap would
  /// turn a double-tap into two orders, which is the exact thing the header exists to stop.
  String? _idempotencyKey;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final locale = Localizations.localeOf(context).languageCode;
      final types = await ref
          .read(ticketsRepositoryProvider)
          .availability(widget.matchId, locale);
      if (!mounted) return;
      setState(() {
        _types = types;
        _selectedId = types.where((t) => t.onSale).firstOrNull?.id;
        _loading = false;
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e;
        _loading = false;
      });
    }
  }

  TicketAvailability? get _selected =>
      _types.where((t) => t.id == _selectedId).firstOrNull;

  Future<void> _holdTickets() async {
    final type = _selected;
    if (type == null || _working) return;
    setState(() => _working = true);
    try {
      final hold = await ref
          .read(ticketsRepositoryProvider)
          .hold(type.id, _quantity);
      if (mounted) setState(() => _hold = hold);
    } on ApiException catch (e) {
      if (mounted) {
        showActionFailed(context, e);
        // Availability is re-read on failure: "sold out" usually means the numbers on
        // screen are stale, and leaving them there invites the supporter to try again into
        // the same wall.
        await _load();
      }
    } finally {
      if (mounted) setState(() => _working = false);
    }
  }

  Future<void> _pay() async {
    final hold = _hold;
    if (hold == null || _working) return;
    setState(() => _working = true);
    _idempotencyKey ??= _newKey();
    try {
      await ref
          .read(ticketsRepositoryProvider)
          .checkout(hold.holdId, _idempotencyKey!);
      if (!mounted) return;
      // The order is pending until the provider's webhook lands. Saying so is more honest
      // than a success screen for a payment that has not been confirmed.
      await showDialog<void>(
        context: context,
        builder: (context) {
          final l10n = AppLocalizations.of(context)!;
          return AlertDialog(
            title: Text(l10n.ticketPaymentStartedTitle),
            content: Text(l10n.ticketPaymentStartedBody),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(context).pop(),
                child: Text(l10n.actionOk),
              ),
            ],
          );
        },
      );
      if (mounted) {
        Navigator.of(context).pushReplacement(
          MaterialPageRoute<void>(builder: (_) => const WalletScreen()),
        );
      }
    } on ApiException catch (e) {
      if (mounted) showActionFailed(context, e);
    } finally {
      if (mounted) setState(() => _working = false);
    }
  }

  String _newKey() {
    final random = Random.secure();
    return List.generate(
      24,
      (_) => random.nextInt(16).toRadixString(16),
    ).join();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final l10n = AppLocalizations.of(context)!;

    return Scaffold(
      appBar: AppBar(title: Text(l10n.ticketsTitle)),
      body: Builder(
        builder: (context) {
          if (_loading) return const _BuyTicketsSkeleton();
          if (_error != null) {
            return Padding(
              padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
              child: _error!.code == ApiErrorCode.offline
                  ? OfflineView(onRetry: _load)
                  : ErrorView(
                      onRetry: _load,
                      message: _error!.localizedMessage(context),
                    ),
            );
          }
          if (_types.isEmpty) {
            return Padding(
              padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
              child: EmptyView(message: l10n.ticketsNotOnSaleYet),
            );
          }

          final selected = _selected;
          final hold = _hold;

          return ListView(
            padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
            children: [
              Entrance(
                child: BrandHero(
                  // The ticket is for a seat at the Doha — show the ground itself.
                  image: BrandAsset.stadium,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        l10n.ticketsMatchTickets,
                        style: theme.textTheme.labelMedium?.copyWith(
                          color: Colors.white.withValues(alpha: 0.82),
                        ),
                      ),
                      const SizedBox(height: SakhninTokens.space1),
                      Text(
                        widget.matchLabel,
                        style: theme.textTheme.titleLarge?.copyWith(
                          color: Colors.white,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: SakhninTokens.space5),

              for (final (index, type) in _types.indexed)
                Entrance(
                  // Offset by one so the bands cascade in behind the hero rather than with it.
                  index: index + 1,
                  child: _TicketOptionTile(
                    type: type,
                    selected: _selectedId == type.id,
                    // A live hold froze the choice already; the rows stay as the record of
                    // what was chosen rather than pretending it can still be changed.
                    onTap: type.onSale && hold == null
                        ? () => setState(() {
                            _selectedId = type.id;
                            _quantity = 1;
                          })
                        : null,
                  ),
                ),

              if (selected != null && hold == null) ...[
                const SizedBox(height: SakhninTokens.space4),
                _QuantityRow(
                  quantity: _quantity,
                  // Capped by both limits, since either can be the binding one.
                  maximum: min(selected.maxPerUser, selected.available),
                  onChanged: (value) => setState(() => _quantity = value),
                ),
                const SizedBox(height: SakhninTokens.space3),
                _PriceSummary(type: selected, quantity: _quantity),
                const SizedBox(height: SakhninTokens.space3),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton(
                    onPressed: selected.onSale && !_working
                        ? _holdTickets
                        : null,
                    child: Text(
                      _working
                          ? l10n.ticketReserving
                          // Shown, not computed: this multiplication is for the label only,
                          // and the figure that is charged comes back from the API.
                          : l10n.ticketReserveAmount(
                              formatPrice(
                                selected.priceMinor * _quantity,
                                selected.currency,
                              ),
                            ),
                    ),
                  ),
                ),
              ],

              if (hold != null) ...[
                const SizedBox(height: SakhninTokens.space4),
                Entrance(
                  // Keyed so the panel gets a fresh element — and therefore its entrance —
                  // rather than inheriting the finished animation of the quantity block it
                  // replaces at the same position in this list.
                  key: ValueKey('hold-${hold.holdId}'),
                  child: _HoldPanel(
                    hold: hold,
                    currency: selected?.currency ?? 'ILS',
                    working: _working,
                    onPay: _pay,
                    onExpired: () {
                      if (!mounted) return;
                      setState(() {
                        _hold = null;
                        _idempotencyKey = null;
                      });
                      _load();
                    },
                  ),
                ),
              ],
              const SizedBox(height: SakhninTokens.space10),
            ],
          );
        },
      ),
    );
  }
}

/// The page's silhouette while availability is in flight: hero, then the bands.
///
/// Sized to what actually arrives, so the swap to real content does not move the rows the
/// supporter has already started reading.
class _BuyTicketsSkeleton extends StatelessWidget {
  const _BuyTicketsSkeleton();

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
      children: const [
        Entrance(child: SkeletonCard(height: 104)),
        SizedBox(height: SakhninTokens.space5),
        SkeletonList(
          items: 3,
          itemHeight: 76,
          padding: EdgeInsetsDirectional.zero,
        ),
      ],
    );
  }
}

/// One band on sale: what it is called, how many are left, what it costs.
///
/// The state of the choice is carried three ways — the check mark, the red edge and the
/// tinted fill — because a single one of them is not enough on a phone in sunlight, and
/// colour alone is not enough for a supporter who cannot distinguish it.
class _TicketOptionTile extends StatelessWidget {
  const _TicketOptionTile({
    required this.type,
    required this.selected,
    required this.onTap,
  });

  final TicketAvailability type;
  final bool selected;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final l10n = AppLocalizations.of(context)!;
    final muted = !type.onSale;

    final tile = Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(SakhninTokens.radiusLg),
        child: Ink(
          decoration: BoxDecoration(
            color: selected
                ? Color.alphaBlend(
                    colours.brandPrimary.withValues(alpha: 0.06),
                    colours.surfaceRaised,
                  )
                : colours.surfaceRaised,
            // The same width whether or not this row is the chosen one: a border that
            // thickens on selection shifts every row below it by two pixels, which reads
            // as the list twitching each time a thumb lands.
            border: Border.all(
              color: selected ? colours.brandPrimary : colours.border,
              width: 2,
            ),
            borderRadius: BorderRadius.circular(SakhninTokens.radiusLg),
          ),
          child: Padding(
            padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
            child: Row(
              children: [
                Icon(
                  selected ? Icons.check_circle : Icons.circle_outlined,
                  size: SakhninTokens.iconMd,
                  color: selected ? colours.brandPrimary : colours.border,
                ),
                const SizedBox(width: SakhninTokens.space3),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        type.name,
                        style: theme.textTheme.titleMedium?.copyWith(
                          color: muted ? colours.onSurfaceMuted : null,
                        ),
                      ),
                      const SizedBox(height: SakhninTokens.space1),
                      Text(
                        type.onSale
                            ? l10n.ticketAvailableCount(type.available)
                            : l10n.ticketNotOnSale,
                        style: theme.textTheme.labelMedium?.copyWith(
                          color: colours.onSurfaceMuted,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: SakhninTokens.space3),
                Text(
                  formatPrice(type.priceMinor, type.currency),
                  style: theme.textTheme.titleMedium?.copyWith(
                    color: muted ? colours.onSurfaceMuted : null,
                    fontFeatures: const [FontFeature.tabularFigures()],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );

    return Padding(
      padding: const EdgeInsetsDirectional.only(bottom: SakhninTokens.space2),
      child: Semantics(
        selected: selected,
        // Press feedback only where there is something to press: a row that shrinks under
        // a thumb and then does nothing promises a tap it will not honour.
        child: onTap == null ? tile : Pressable(child: tile),
      ),
    );
  }
}

/// How many tickets, as a stepper with real touch targets.
class _QuantityRow extends StatelessWidget {
  const _QuantityRow({
    required this.quantity,
    required this.maximum,
    required this.onChanged,
  });

  final int quantity;
  final int maximum;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;

    return Row(
      children: [
        Text(
          AppLocalizations.of(context)!.ticketHowMany,
          style: theme.textTheme.bodyLarge,
        ),
        const Spacer(),
        Container(
          decoration: BoxDecoration(
            color: colours.surfaceRaised,
            border: Border.all(color: colours.border),
            borderRadius: BorderRadius.circular(SakhninTokens.radiusFull),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              IconButton(
                onPressed: quantity > 1 ? () => onChanged(quantity - 1) : null,
                icon: const Icon(Icons.remove_circle_outline),
              ),
              // Fixed width, so the two buttons hold still as the count crosses from one
              // digit to two.
              SizedBox(
                width: SakhninTokens.space6,
                child: Text(
                  '$quantity',
                  textAlign: TextAlign.center,
                  style: theme.textTheme.titleLarge?.copyWith(
                    fontFeatures: const [FontFeature.tabularFigures()],
                  ),
                ),
              ),
              IconButton(
                onPressed: quantity < maximum
                    ? () => onChanged(quantity + 1)
                    : null,
                icon: const Icon(Icons.add_circle_outline),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

/// What the reserve button is about to cost, broken down.
///
/// The arithmetic is three separate widgets in a directional row rather than one
/// interpolated string: "2 × ₪45.00" put through the bidi algorithm in Arabic is not
/// reliably the same sentence, and a price a supporter has to parse twice is a price they
/// do not trust.
class _PriceSummary extends StatelessWidget {
  const _PriceSummary({required this.type, required this.quantity});

  final TicketAvailability type;
  final int quantity;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final numerals = theme.textTheme.bodyMedium?.copyWith(
      color: colours.onSurfaceMuted,
      fontFeatures: const [FontFeature.tabularFigures()],
    );

    return Container(
      padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
      decoration: BoxDecoration(
        color: colours.surfaceRaised,
        border: Border.all(color: colours.border),
        borderRadius: BorderRadius.circular(SakhninTokens.radiusLg),
      ),
      child: Row(
        children: [
          Text('$quantity', style: numerals),
          Padding(
            padding: const EdgeInsetsDirectional.symmetric(
              horizontal: SakhninTokens.space2,
            ),
            child: Text('×', style: numerals),
          ),
          Expanded(
            child: Text(
              formatPrice(type.priceMinor, type.currency),
              style: numerals,
            ),
          ),
          Text(
            formatPrice(type.priceMinor * quantity, type.currency),
            style: theme.textTheme.titleLarge?.copyWith(
              fontFeatures: const [FontFeature.tabularFigures()],
            ),
          ),
        ],
      ),
    );
  }
}

/// The held reservation: the deadline, the total, and the way to pay it.
class _HoldPanel extends StatelessWidget {
  const _HoldPanel({
    required this.hold,
    required this.currency,
    required this.working,
    required this.onPay,
    required this.onExpired,
  });

  final TicketHold hold;
  final String currency;
  final bool working;
  final VoidCallback onPay;
  final VoidCallback onExpired;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final l10n = AppLocalizations.of(context)!;

    return Container(
      padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
      decoration: BoxDecoration(
        color: colours.surfaceRaised,
        border: Border.all(color: colours.brandPrimary, width: 2),
        borderRadius: BorderRadius.circular(SakhninTokens.radiusLg),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(l10n.ticketReservedForYou, style: theme.textTheme.titleMedium),
          const SizedBox(height: SakhninTokens.space3),
          // The deadline in plain words. A countdown that runs out silently is how a
          // supporter loses a seat without noticing.
          _HoldCountdown(expiresAt: hold.expiresAt, onExpired: onExpired),
          const SizedBox(height: SakhninTokens.space4),
          Text(
            formatPrice(hold.totalMinor, currency),
            style: theme.textTheme.headlineMedium?.copyWith(
              fontFeatures: const [FontFeature.tabularFigures()],
            ),
          ),
          const SizedBox(height: SakhninTokens.space3),
          SizedBox(
            width: double.infinity,
            child: FilledButton(
              onPressed: working ? null : onPay,
              child: Text(
                working ? l10n.ticketStartingPayment : l10n.actionPay,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// How long the reservation has left.
///
/// Deliberately not red and deliberately not pulsing. This is the one number on the screen
/// a supporter cannot influence by hurrying, and dressing it as an alarm only makes the
/// last thirty seconds harder to read.
class _HoldCountdown extends StatefulWidget {
  const _HoldCountdown({required this.expiresAt, required this.onExpired});

  final DateTime expiresAt;
  final VoidCallback onExpired;

  @override
  State<_HoldCountdown> createState() => _HoldCountdownState();
}

class _HoldCountdownState extends State<_HoldCountdown> {
  Timer? _timer;
  late Duration _left = widget.expiresAt.difference(DateTime.now());
  bool _fired = false;

  @override
  void initState() {
    super.initState();
    if (_left.isNegative) {
      // Already gone before the first frame: the parent's callback rebuilds this screen,
      // and doing that during initState would be a setState in the middle of a build.
      WidgetsBinding.instance.addPostFrameCallback((_) => _expire());
      return;
    }
    // A second, even under reduced motion, unlike the kick-off countdown. That one drops to
    // a minute because "three days to go" does not change meaningfully in between; a
    // five-minute hold refreshed once a minute would leave a supporter watching a number
    // that is wrong for fifty-nine seconds at a time.
    _timer = Timer.periodic(const Duration(seconds: 1), (_) => _tick());
  }

  void _tick() {
    if (!mounted) return;
    final left = widget.expiresAt.difference(DateTime.now());
    setState(() => _left = left);
    if (left.isNegative) _expire();
  }

  void _expire() {
    _timer?.cancel();
    // Once, not on every tick — the parent reloads availability and rebuilding into a
    // second reload would loop.
    if (_fired || !mounted) return;
    _fired = true;
    widget.onExpired();
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final l10n = AppLocalizations.of(context)!;

    if (_left.isNegative) {
      return Text(
        l10n.ticketHoldExpired,
        style: theme.textTheme.bodyMedium?.copyWith(
          color: colours.onSurfaceMuted,
        ),
      );
    }

    final minutes = _left.inMinutes;
    final seconds = _left.inSeconds % 60;
    return Container(
      padding: const EdgeInsetsDirectional.symmetric(
        horizontal: SakhninTokens.space3,
        vertical: SakhninTokens.space2,
      ),
      decoration: BoxDecoration(
        color: colours.border,
        borderRadius: BorderRadius.circular(SakhninTokens.radiusFull),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(
            Icons.schedule,
            size: SakhninTokens.iconSm,
            color: colours.onSurfaceMuted,
          ),
          const SizedBox(width: SakhninTokens.space2),
          Text(
            // Tabular figures matter more here than anywhere else on the screen: without
            // them the whole chip changes width every second as the digits do.
            l10n.ticketHeldFor(
              '$minutes:${seconds.toString().padLeft(2, '0')}',
            ),
            style: theme.textTheme.titleMedium?.copyWith(
              fontFeatures: const [FontFeature.tabularFigures()],
            ),
          ),
        ],
      ),
    );
  }
}
