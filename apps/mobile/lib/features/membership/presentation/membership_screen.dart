import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';
import 'package:uuid/uuid.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/brand.dart';
import '../../../design_system/motion.dart';
import '../../../design_system/state_views.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/auth_controller.dart';
import '../../tickets/data/ticket.dart' show formatPrice;

const _uuid = Uuid();

/// The card's own height, before the hero's padding.
///
/// A minimum rather than a fixed size: a membership card should read as a card, but a
/// supporter with text scaling turned up must get a taller one, not a clipped one.
const _cardContentHeight = 160.0;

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
  List<String> benefits(AppLocalizations l10n) => [
    if (loyaltyMultiplier != '×1')
      l10n.membershipBenefitPoints(loyaltyMultiplier),
    if (shopDiscountPercent > 0)
      l10n.membershipBenefitShopDiscount(shopDiscountPercent),
    if (ticketPriorityHours > 0)
      l10n.membershipBenefitTicketPriority(ticketPriorityHours),
    if (seasonTicket) l10n.membershipBenefitSeasonTicket,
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

final _tiersProvider = FutureProvider.autoDispose<List<MembershipTier>>((
  ref,
) async {
  final data = await ref
      .watch(apiClientProvider)
      .get<List<dynamic>>('/membership/tiers?locale=ar', authenticated: false);
  return data
      .map((t) => MembershipTier.fromJson(t as Map<String, dynamic>))
      .toList();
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
  /// The tier a payment is currently being started for, or null. Held per tier rather than
  /// as one screen-wide flag so the spinner appears on the button that was actually pressed.
  String? _joining;
  String? _error;

  /// One key per tier, generated on the first attempt and reused on retry — the same rule as
  /// every other checkout in this app. A fresh key per attempt turns a double-tap into a
  /// second charge; a *shared* key across tiers is the opposite failure, and replays the
  /// first tier's response for a supporter who has since chosen a different one.
  final _idempotencyKeys = <String, String>{};

  Future<void> _join(MembershipTier tier) async {
    final key = _idempotencyKeys.putIfAbsent(tier.id, () => _uuid.v4());
    setState(() {
      _joining = tier.id;
      _error = null;
    });
    try {
      await ref
          .read(apiClientProvider)
          .post<Map<String, dynamic>>(
            '/membership/join',
            body: {'tierId': tier.id},
            headers: {'Idempotency-Key': key},
          );
      if (!mounted) return;
      // The attempt is finished, so the next one is a new purchase and needs its own key.
      _idempotencyKeys.remove(tier.id);
      // Deliberately not "you are now a member". Nothing is granted until the payment lands,
      // and telling somebody they have joined before that is a promise the club has not kept.
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(AppLocalizations.of(context)!.membershipPaymentStarted),
        ),
      );
      ref.invalidate(_cardProvider);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _joining = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    final card = ref.watch(_cardProvider);
    final tiers = ref.watch(_tiersProvider);
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final signedIn = ref.watch(authControllerProvider) is AuthSignedIn;
    final l10n = AppLocalizations.of(context)!;

    final held = card.valueOrNull;
    // Everything above the tier list occupies three entrance slots, so the tiers carry on
    // the same cascade instead of restarting it under the card.
    final tierIndexBase = held == null ? 0 : 3;

    return Scaffold(
      appBar: AppBar(title: Text(l10n.membershipTitle)),
      body: ListView(
        padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
        children: [
          if (held == null && card.isLoading)
            const _CardSkeleton()
          else if (held != null) ...[
            Entrance(child: _MemberCard(card: held)),
            if (held.expiringSoon) ...[
              const SizedBox(height: SakhninTokens.space3),
              Entrance(index: 1, child: _ExpiryNotice(card: held)),
            ],
            const SizedBox(height: SakhninTokens.space6),
            Entrance(
              index: 2,
              child: Text(
                l10n.membershipChangeOrRenew,
                style: theme.textTheme.titleMedium,
              ),
            ),
            const SizedBox(height: SakhninTokens.space3),
          ],

          tiers.when(
            // The tier list is three cards of a known shape, so the wait shows that shape
            // rather than a spinner over an empty screen.
            loading: () => const SkeletonList(
              items: 3,
              itemHeight: 172,
              padding: EdgeInsetsDirectional.zero,
            ),
            error: (error, _) =>
                error is ApiException && error.code == ApiErrorCode.offline
                ? OfflineView(onRetry: () => ref.invalidate(_tiersProvider))
                : ErrorView(
                    onRetry: () => ref.invalidate(_tiersProvider),
                    message: error is ApiException
                        ? error.localizedMessage(context)
                        : l10n.membershipErrorLoad,
                  ),
            data: (list) => Column(
              children: [
                for (final (i, tier) in list.indexed)
                  Entrance(
                    index: tierIndexBase + i,
                    child: Padding(
                      padding: const EdgeInsetsDirectional.only(
                        bottom: SakhninTokens.space3,
                      ),
                      child: _TierCard(
                        tier: tier,
                        // Named by the API in the same locale as the tier list, so the two
                        // match; a rename between the two calls simply leaves it unmarked.
                        current: held?.tierName == tier.name,
                        busy: _joining != null,
                        joining: _joining == tier.id,
                        canJoin: signedIn,
                        onJoin: () => _join(tier),
                      ),
                    ),
                  ),
              ],
            ),
          ),

          if (_error != null) ...[
            const SizedBox(height: SakhninTokens.space3),
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(
                  Icons.error_outline,
                  size: SakhninTokens.iconSm,
                  color: theme.colorScheme.error,
                ),
                const SizedBox(width: SakhninTokens.space2),
                Expanded(
                  child: Text(
                    _error!,
                    style: theme.textTheme.bodyMedium?.copyWith(
                      color: theme.colorScheme.error,
                    ),
                  ),
                ),
              ],
            ),
          ],
          if (!signedIn) ...[
            const SizedBox(height: SakhninTokens.space3),
            Text(
              l10n.membershipSignInToJoin,
              style: theme.textTheme.bodySmall?.copyWith(
                color: colours.onSurfaceMuted,
              ),
            ),
          ],
        ],
      ),
    );
  }
}

/// The card itself: the club's colours, the crest, and the number a supporter is asked for
/// at the gate.
class _MemberCard extends StatelessWidget {
  const _MemberCard({required this.card});

  final MembershipCard card;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return BrandHero(
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: _cardContentHeight),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Row(
              children: [
                const Crest(size: SakhninTokens.iconLg),
                const SizedBox(width: SakhninTokens.space3),
                Expanded(
                  child: Text(
                    card.tierName,
                    style: theme.textTheme.titleLarge?.copyWith(
                      color: SakhninTokens.white,
                    ),
                  ),
                ),
              ],
            ),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Laid out left-to-right whatever the app's language is: a card number is a
                // fixed sequence, and letting the bidi algorithm reorder its groups hands a
                // supporter a number that is not theirs.
                Directionality(
                  textDirection: TextDirection.ltr,
                  child: Text(
                    card.cardNumber,
                    style: theme.textTheme.headlineMedium?.copyWith(
                      color: SakhninTokens.white,
                      // Read out over the phone one group at a time, so the groups are
                      // spaced apart rather than run together.
                      letterSpacing: 2,
                    ),
                  ),
                ),
                const SizedBox(height: SakhninTokens.space1),
                Text(
                  // Formatted by MaterialLocalizations and converted to local time first,
                  // like the wallet does. Assembled as d/m/y it read as December 7th to an
                  // English supporter, and a UTC expiry could show the day before.
                  AppLocalizations.of(context)!.membershipValidUntil(
                    MaterialLocalizations.of(
                      context,
                    ).formatMediumDate(card.endsAt.toLocal()),
                  ),
                  style: theme.textTheme.bodyMedium?.copyWith(
                    color: SakhninTokens.white.withValues(alpha: 0.82),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

/// The card's silhouette while it is being fetched, so the page does not jump when it lands.
class _CardSkeleton extends StatelessWidget {
  const _CardSkeleton();

  @override
  Widget build(BuildContext context) {
    final colours = Theme.of(context).extension<SakhninColours>()!;

    return Container(
      height: _cardContentHeight + SakhninTokens.space5 * 2,
      padding: const EdgeInsetsDirectional.all(SakhninTokens.space5),
      decoration: BoxDecoration(
        color: colours.surfaceRaised,
        border: Border.all(color: colours.border),
        borderRadius: BorderRadius.circular(SakhninTokens.radiusLg),
      ),
      child: Shimmer(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Row(
              children: [
                Container(
                  width: SakhninTokens.iconLg,
                  height: SakhninTokens.iconLg,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: Shimmer.baseColorOf(context),
                  ),
                ),
                const SizedBox(width: SakhninTokens.space3),
                Expanded(
                  child: _shimmerBar(
                    context,
                    widthFactor: 0.4,
                    height: SakhninTokens.space4,
                  ),
                ),
              ],
            ),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _shimmerBar(
                  context,
                  widthFactor: 0.7,
                  height: SakhninTokens.space5,
                ),
                const SizedBox(height: SakhninTokens.space2),
                _shimmerBar(
                  context,
                  widthFactor: 0.45,
                  height: SakhninTokens.space3,
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

Widget _shimmerBar(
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

/// The renewal warning. Amber rather than the error red it used to wear: a membership with
/// three weeks left is a reminder, and dressing it as a failure teaches supporters to
/// dismiss the colour that means something has actually gone wrong.
class _ExpiryNotice extends StatelessWidget {
  const _ExpiryNotice({required this.card});

  final MembershipCard card;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;

    return Container(
      padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
      decoration: BoxDecoration(
        color: colours.warning.withValues(alpha: 0.12),
        border: Border.all(color: colours.warning.withValues(alpha: 0.5)),
        borderRadius: BorderRadius.circular(SakhninTokens.radiusLg),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(
            Icons.schedule,
            size: SakhninTokens.iconSm,
            color: colours.warning,
          ),
          const SizedBox(width: SakhninTokens.space3),
          Expanded(
            child: Text(
              // On the card itself, not only in an email — the email is the thing most
              // likely to have been filtered.
              AppLocalizations.of(
                context,
              )!.membershipExpiryNotice(card.daysRemaining),
              style: theme.textTheme.bodyMedium,
            ),
          ),
        ],
      ),
    );
  }
}

class _TierCard extends StatelessWidget {
  const _TierCard({
    required this.tier,
    required this.current,
    required this.busy,
    required this.joining,
    required this.canJoin,
    required this.onJoin,
  });

  final MembershipTier tier;

  /// The tier the supporter already holds. Marked with the crest red and a tick — not with
  /// colour alone, which says nothing in direct sun or to a supporter who cannot see it.
  final bool current;

  /// A payment is being started somewhere on the screen: every button waits.
  final bool busy;

  /// …and this is the one that was pressed.
  final bool joining;
  final bool canJoin;
  final VoidCallback onJoin;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final l10n = AppLocalizations.of(context)!;

    return Semantics(
      selected: current,
      container: true,
      child: Card(
        shape: current
            ? RoundedRectangleBorder(
                side: BorderSide(color: colours.brandPrimary, width: 2),
                borderRadius: BorderRadius.circular(SakhninTokens.radiusLg),
              )
            : null,
        child: Padding(
          padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (current) ...[
                    Icon(
                      Icons.check_circle,
                      size: SakhninTokens.iconSm,
                      color: colours.brandPrimary,
                    ),
                    const SizedBox(width: SakhninTokens.space2),
                  ],
                  Expanded(
                    child: Text(tier.name, style: theme.textTheme.titleMedium),
                  ),
                  const SizedBox(width: SakhninTokens.space3),
                  // The price sits on the same line as the name in every tier, so the three
                  // are comparable by running an eye down one column.
                  Text(
                    tier.price,
                    style: theme.textTheme.titleLarge?.copyWith(
                      color: colours.brandPrimary,
                    ),
                  ),
                ],
              ),
              if (tier.description != null) ...[
                const SizedBox(height: SakhninTokens.space2),
                Text(
                  tier.description!,
                  style: theme.textTheme.bodySmall?.copyWith(
                    color: colours.onSurfaceMuted,
                  ),
                ),
              ],
              const SizedBox(height: SakhninTokens.space3),
              for (final (i, benefit) in tier.benefits(l10n).indexed)
                Entrance(
                  index: i,
                  child: Padding(
                    padding: const EdgeInsetsDirectional.only(
                      bottom: SakhninTokens.space2,
                    ),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Icon(
                          Icons.check,
                          size: SakhninTokens.iconSm,
                          color: colours.brandPrimary,
                        ),
                        const SizedBox(width: SakhninTokens.space2),
                        Expanded(
                          child: Text(
                            benefit,
                            style: theme.textTheme.bodyMedium,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              const SizedBox(height: SakhninTokens.space2),
              SizedBox(
                width: double.infinity,
                child: FilledButton(
                  onPressed: busy || !canJoin ? null : onJoin,
                  child: joining
                      ? const SizedBox(
                          height: SakhninTokens.iconSm,
                          width: SakhninTokens.iconSm,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : Text(l10n.membershipJoinForYear),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
