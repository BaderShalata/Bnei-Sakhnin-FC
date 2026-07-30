import 'dart:math';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../design_system/action_feedback.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/brand.dart';
import '../../../design_system/state_views.dart';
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
  const BuyTicketsScreen({super.key, required this.matchId, required this.matchLabel});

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
        builder: (context) => AlertDialog(
          title: const Text('Payment started'),
          content: const Text(
            'Your tickets appear in your wallet as soon as the payment is confirmed.',
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(context).pop(),
              child: const Text('OK'),
            ),
          ],
        ),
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
    return List.generate(24, (_) => random.nextInt(16).toRadixString(16)).join();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;

    return Scaffold(
      appBar: AppBar(title: const Text('Tickets')),
      body: Builder(
        builder: (context) {
          if (_loading) return const LoadingView(height: 240);
          if (_error != null) {
            return Padding(
              padding: const EdgeInsets.all(SakhninTokens.space4),
              child: _error!.code == ApiErrorCode.offline
                  ? OfflineView(onRetry: _load)
                  : ErrorView(onRetry: _load, message: _error!.localizedMessage(context)),
            );
          }
          if (_types.isEmpty) {
            return const EmptyView(message: 'Tickets are not on sale for this match yet.');
          }

          final selected = _selected;
          final hold = _hold;

          return ListView(
            padding: const EdgeInsets.all(SakhninTokens.space4),
            children: [
              BrandHero(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Match tickets',
                      style: theme.textTheme.labelMedium?.copyWith(
                        color: Colors.white.withValues(alpha: 0.82),
                      ),
                    ),
                    const SizedBox(height: SakhninTokens.space1),
                    Text(
                      widget.matchLabel,
                      style: theme.textTheme.titleLarge?.copyWith(color: Colors.white),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: SakhninTokens.space5),

              for (final type in _types)
                Padding(
                  padding: const EdgeInsets.only(bottom: SakhninTokens.space2),
                  child: InkWell(
                    onTap: type.onSale && hold == null
                        ? () => setState(() {
                            _selectedId = type.id;
                            _quantity = 1;
                          })
                        : null,
                    borderRadius: BorderRadius.circular(SakhninTokens.radiusMd),
                    child: Container(
                      padding: const EdgeInsets.all(SakhninTokens.space3),
                      decoration: BoxDecoration(
                        border: Border.all(
                          color: _selectedId == type.id
                              ? colours.brandPrimary
                              : colours.border,
                          width: _selectedId == type.id ? 2 : 1,
                        ),
                        borderRadius: BorderRadius.circular(SakhninTokens.radiusMd),
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(type.name, style: theme.textTheme.bodyLarge),
                                Text(
                                  type.onSale
                                      ? '${type.available} available'
                                      : 'Not on sale',
                                  style: theme.textTheme.labelSmall?.copyWith(
                                    color: colours.onSurfaceMuted,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          Text(
                            formatPrice(type.priceMinor, type.currency),
                            style: theme.textTheme.titleMedium?.copyWith(
                              fontFeatures: const [FontFeature.tabularFigures()],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),

              if (selected != null && hold == null) ...[
                const SizedBox(height: SakhninTokens.space4),
                Row(
                  children: [
                    Text('How many?', style: theme.textTheme.bodyMedium),
                    const Spacer(),
                    IconButton(
                      onPressed: _quantity > 1
                          ? () => setState(() => _quantity -= 1)
                          : null,
                      icon: const Icon(Icons.remove_circle_outline),
                    ),
                    Text(
                      '$_quantity',
                      style: theme.textTheme.titleMedium?.copyWith(
                        fontFeatures: const [FontFeature.tabularFigures()],
                      ),
                    ),
                    IconButton(
                      // Capped by both limits, since either can be the binding one.
                      onPressed:
                          _quantity < min(selected.maxPerUser, selected.available)
                          ? () => setState(() => _quantity += 1)
                          : null,
                      icon: const Icon(Icons.add_circle_outline),
                    ),
                  ],
                ),
                const SizedBox(height: SakhninTokens.space3),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton(
                    onPressed: selected.onSale && !_working ? _holdTickets : null,
                    child: Text(
                      _working
                          ? 'Reserving…'
                          // Shown, not computed: this multiplication is for the label only,
                          // and the figure that is charged comes back from the API.
                          : 'Reserve ${formatPrice(selected.priceMinor * _quantity, selected.currency)}',
                    ),
                  ),
                ),
              ],

              if (hold != null) ...[
                const SizedBox(height: SakhninTokens.space4),
                Container(
                  padding: const EdgeInsets.all(SakhninTokens.space4),
                  decoration: BoxDecoration(
                    color: colours.surfaceRaised,
                    border: Border.all(color: colours.brandPrimary),
                    borderRadius: BorderRadius.circular(SakhninTokens.radiusMd),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Reserved for you', style: theme.textTheme.titleMedium),
                      const SizedBox(height: SakhninTokens.space1),
                      // The deadline in plain words. A countdown that runs out silently is
                      // how a supporter loses a seat without noticing.
                      _HoldCountdown(expiresAt: hold.expiresAt, onExpired: () {
                        if (mounted) {
                          setState(() {
                            _hold = null;
                            _idempotencyKey = null;
                          });
                          _load();
                        }
                      }),
                      const SizedBox(height: SakhninTokens.space3),
                      Text(
                        formatPrice(hold.totalMinor, selected?.currency ?? 'ILS'),
                        style: theme.textTheme.displaySmall?.copyWith(
                          fontFeatures: const [FontFeature.tabularFigures()],
                        ),
                      ),
                      const SizedBox(height: SakhninTokens.space3),
                      SizedBox(
                        width: double.infinity,
                        child: FilledButton(
                          onPressed: _working ? null : _pay,
                          child: Text(_working ? 'Starting payment…' : 'Pay'),
                        ),
                      ),
                    ],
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

/// How long the reservation has left.
class _HoldCountdown extends StatefulWidget {
  const _HoldCountdown({required this.expiresAt, required this.onExpired});

  final DateTime expiresAt;
  final VoidCallback onExpired;

  @override
  State<_HoldCountdown> createState() => _HoldCountdownState();
}

class _HoldCountdownState extends State<_HoldCountdown> {
  late Duration _left = widget.expiresAt.difference(DateTime.now());
  bool _fired = false;

  @override
  void initState() {
    super.initState();
    _tick();
  }

  void _tick() {
    if (!mounted) return;
    final left = widget.expiresAt.difference(DateTime.now());
    setState(() => _left = left);
    if (left.isNegative) {
      // Once, not on every tick — the parent reloads availability and rebuilding into a
      // second reload would loop.
      if (!_fired) {
        _fired = true;
        widget.onExpired();
      }
      return;
    }
    Future<void>.delayed(const Duration(seconds: 1), _tick);
  }

  @override
  Widget build(BuildContext context) {
    final colours = Theme.of(context).extension<SakhninColours>()!;
    if (_left.isNegative) {
      return Text(
        'This reservation has expired.',
        style: Theme.of(context).textTheme.bodySmall?.copyWith(color: colours.onSurfaceMuted),
      );
    }
    final minutes = _left.inMinutes;
    final seconds = _left.inSeconds % 60;
    return Text(
      'Held for $minutes:${seconds.toString().padLeft(2, '0')}',
      style: Theme.of(context).textTheme.bodySmall?.copyWith(
        color: colours.onSurfaceMuted,
        fontFeatures: const [FontFeature.tabularFigures()],
      ),
    );
  }
}
