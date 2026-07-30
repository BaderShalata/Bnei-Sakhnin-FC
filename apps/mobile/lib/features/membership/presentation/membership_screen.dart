import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';
import 'package:uuid/uuid.dart';

import '../../../core/api/api_exception.dart';
import '../../../design_system/brand.dart';
import '../../auth/data/auth_controller.dart';
import '../../tickets/data/ticket.dart' show formatPrice;

const _uuid = Uuid();

/// A tier a supporter can join, and what it is worth.
class MembershipTier {
  const MembershipTier({
    required this.id,
    required this.key,
    required this.name,
    required this.description,
    required this.priceMinor,
    required this.currency,
    required this.loyaltyMultiplier,
    required this.shopDiscountPercent,
    required this.ticketPriorityHours,
    required this.seasonTicket,
  });

  final String id;
  final String key;
  final String name;
  final String? description;
  final int priceMinor;
  final String currency;
  final String loyaltyMultiplier;
  final int shopDiscountPercent;
  final int ticketPriorityHours;
  final bool seasonTicket;

  String get price => formatPrice(priceMinor, currency);

  /// The benefits, as sentences. Rendered from the numbers rather than stored as marketing
  /// copy, so a tier whose configuration changes cannot keep advertising the old one.
  List<String> get benefits => [
    if (loyaltyMultiplier != '×1') '$loyaltyMultiplier points on everything',
    if (shopDiscountPercent > 0) '$shopDiscountPercent% off the club shop',
    if (ticketPriorityHours > 0) 'Tickets ${ticketPriorityHours}h before general sale',
    if (seasonTicket) 'A season ticket for every home match',
  ];

  factory MembershipTier.fromJson(Map<String, dynamic> json) {
    final b = json['benefits'] as Map<String, dynamic>? ?? const {};
    return MembershipTier(
      id: json['id'] as String,
      key: json['key'] as String,
      name: json['name'] as String,
      description: json['description'] as String?,
      priceMinor: json['priceMinor'] as int,
      currency: json['currency'] as String? ?? 'ILS',
      loyaltyMultiplier: b['loyaltyMultiplier'] as String? ?? '×1',
      shopDiscountPercent: b['shopDiscountPercent'] as int? ?? 0,
      ticketPriorityHours: b['ticketPriorityHours'] as int? ?? 0,
      seasonTicket: b['seasonTicket'] as bool? ?? false,
    );
  }
}

class MembershipCard {
  const MembershipCard({
    required this.cardNumber,
    required this.tierName,
    required this.endsAt,
    required this.daysRemaining,
    required this.expiringSoon,
  });

  final String cardNumber;
  final String tierName;
  final DateTime endsAt;
  final int daysRemaining;
  final bool expiringSoon;

  factory MembershipCard.fromJson(Map<String, dynamic> json) => MembershipCard(
    cardNumber: json['cardNumber'] as String,
    tierName: json['tierName'] as String,
    endsAt: DateTime.parse(json['endsAt'] as String),
    daysRemaining: json['daysRemaining'] as int? ?? 0,
    expiringSoon: json['expiringSoon'] as bool? ?? false,
  );
}

final _tiersProvider = FutureProvider.autoDispose<List<MembershipTier>>((ref) async {
  final data = await ref
      .watch(apiClientProvider)
      .get<List<dynamic>>('/membership/tiers?locale=ar', authenticated: false);
  return data.map((t) => MembershipTier.fromJson(t as Map<String, dynamic>)).toList();
});

final _cardProvider = FutureProvider.autoDispose<MembershipCard?>((ref) async {
  final data = await ref
      .watch(apiClientProvider)
      .get<Map<String, dynamic>?>('/membership/me?locale=ar');
  return data == null ? null : MembershipCard.fromJson(data);
});

/// Membership.
///
/// A member sees their card; everybody else sees what joining is worth. The benefits are
/// rendered from the tier's own numbers rather than from marketing copy, so a tier whose
/// configuration changes cannot keep advertising the old one — which matters because these
/// benefits are enforced server-side and a card promising the wrong thing is a refund.
class MembershipScreen extends ConsumerStatefulWidget {
  const MembershipScreen({super.key});

  @override
  ConsumerState<MembershipScreen> createState() => _MembershipScreenState();
}

class _MembershipScreenState extends ConsumerState<MembershipScreen> {
  bool _busy = false;
  String? _error;

  /// Generated once per join attempt and reused on retry — the same rule as every other
  /// checkout in this app. A fresh key per attempt turns a double-tap into a second charge.
  String? _idempotencyKey;

  Future<void> _join(MembershipTier tier) async {
    final key = _idempotencyKey ??= _uuid.v4();
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(apiClientProvider).post<Map<String, dynamic>>(
        '/membership/join',
        body: {'tierId': tier.id},
        headers: {'Idempotency-Key': key},
      );
      if (!mounted) return;
      // Deliberately not "you are now a member". Nothing is granted until the payment lands,
      // and telling somebody they have joined before that is a promise the club has not kept.
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Payment started. Your card appears once it clears.')),
      );
      ref.invalidate(_cardProvider);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final card = ref.watch(_cardProvider);
    final tiers = ref.watch(_tiersProvider);
    final theme = Theme.of(context);
    final signedIn = ref.watch(authControllerProvider) is AuthSignedIn;

    return Scaffold(
      appBar: AppBar(title: const Text('Membership')),
      body: ListView(
        padding: const EdgeInsets.all(SakhninTokens.space4),
        children: [
          if (card.valueOrNull case final held?) ...[
            _Card(card: held),
            const SizedBox(height: SakhninTokens.space5),
            if (held.expiringSoon)
              Card(
                color: theme.colorScheme.errorContainer,
                child: Padding(
                  padding: const EdgeInsets.all(SakhninTokens.space4),
                  child: Text(
                    // On the card itself, not only in an email — the email is the thing most
                    // likely to have been filtered.
                    'Your membership ends in ${held.daysRemaining} days. Renewing now adds a '
                    'year to the end date, so you lose nothing by doing it early.',
                    style: TextStyle(color: theme.colorScheme.onErrorContainer),
                  ),
                ),
              ),
            const SizedBox(height: SakhninTokens.space4),
            Text('Change or renew', style: theme.textTheme.titleMedium),
            const SizedBox(height: SakhninTokens.space3),
          ],

          tiers.when(
            loading: () => const Center(child: Padding(
              padding: EdgeInsets.all(SakhninTokens.space6),
              child: CircularProgressIndicator(),
            )),
            error: (error, _) => Text(
              error is ApiException ? error.message : 'Membership could not be loaded.',
            ),
            data: (list) => Column(
              children: [
                for (final tier in list)
                  Padding(
                    padding: const EdgeInsets.only(bottom: SakhninTokens.space3),
                    child: _TierCard(
                      tier: tier,
                      busy: _busy,
                      canJoin: signedIn,
                      onJoin: () => _join(tier),
                    ),
                  ),
              ],
            ),
          ),

          if (_error != null) ...[
            const SizedBox(height: SakhninTokens.space3),
            Text(_error!, style: TextStyle(color: theme.colorScheme.error)),
          ],
          if (!signedIn) ...[
            const SizedBox(height: SakhninTokens.space3),
            Text('Sign in to join.', style: theme.textTheme.bodySmall),
          ],
        ],
      ),
    );
  }
}

/// The card itself.
class _Card extends StatelessWidget {
  const _Card({required this.card});

  final MembershipCard card;

  @override
  Widget build(BuildContext context) {
    return BrandHero(
      height: 200,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            children: [
              const Crest(size: 34),
              const SizedBox(width: SakhninTokens.space2),
              Text(
                card.tierName,
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: SakhninTokens.fontSizeHeadingMd,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                card.cardNumber,
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: SakhninTokens.fontSizeHeadingLg,
                  // Monospaced-ish spacing, because this is a number people read out over the
                  // phone one group at a time.
                  letterSpacing: 2,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: SakhninTokens.space1),
              Text(
                'Valid until ${card.endsAt.day}/${card.endsAt.month}/${card.endsAt.year}',
                style: const TextStyle(color: Colors.white70),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _TierCard extends StatelessWidget {
  const _TierCard({
    required this.tier,
    required this.busy,
    required this.canJoin,
    required this.onJoin,
  });

  final MembershipTier tier;
  final bool busy;
  final bool canJoin;
  final VoidCallback onJoin;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(SakhninTokens.space4),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(child: Text(tier.name, style: theme.textTheme.titleMedium)),
                Text(
                  tier.price,
                  style: theme.textTheme.titleLarge?.copyWith(color: SakhninTokens.red700),
                ),
              ],
            ),
            if (tier.description != null) ...[
              const SizedBox(height: SakhninTokens.space2),
              Text(tier.description!, style: theme.textTheme.bodySmall),
            ],
            const SizedBox(height: SakhninTokens.space3),
            for (final benefit in tier.benefits)
              Padding(
                padding: const EdgeInsets.only(bottom: SakhninTokens.space1),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Icon(Icons.check, size: 18, color: SakhninTokens.red700),
                    const SizedBox(width: SakhninTokens.space2),
                    Expanded(child: Text(benefit, style: theme.textTheme.bodyMedium)),
                  ],
                ),
              ),
            const SizedBox(height: SakhninTokens.space3),
            FilledButton(
              onPressed: busy || !canJoin ? null : onJoin,
              child: Text(busy ? 'Please wait…' : 'Join for a year'),
            ),
          ],
        ),
      ),
    );
  }
}
