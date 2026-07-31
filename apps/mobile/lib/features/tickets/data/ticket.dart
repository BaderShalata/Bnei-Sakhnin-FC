/// What is on sale for a fixture.
///
/// `available` already discounts holds that have lapsed but not been swept, because the API
/// computes it that way — a match must not look sold out because of ten minutes of
/// abandoned baskets.
class TicketAvailability {
  const TicketAvailability({
    required this.id,
    required this.name,
    required this.priceMinor,
    required this.currency,
    required this.available,
    required this.maxPerUser,
    required this.onSale,
  });

  final String id;
  final String name;
  final int priceMinor;
  final String currency;
  final int available;
  final int maxPerUser;
  final bool onSale;

  factory TicketAvailability.fromJson(Map<String, dynamic> json) =>
      TicketAvailability(
        id: json['id'] as String,
        name: json['name'] as String,
        priceMinor: json['priceMinor'] as int,
        currency: json['currency'] as String? ?? 'ILS',
        available: json['available'] as int? ?? 0,
        maxPerUser: json['maxPerUser'] as int? ?? 6,
        onSale: json['onSale'] as bool? ?? false,
      );
}

class TicketHold {
  const TicketHold({
    required this.holdId,
    required this.expiresAt,
    required this.totalMinor,
  });

  final String holdId;
  final DateTime expiresAt;
  final int totalMinor;

  factory TicketHold.fromJson(Map<String, dynamic> json) => TicketHold(
    holdId: json['holdId'] as String,
    expiresAt: DateTime.parse(json['expiresAt'] as String),
    totalMinor: json['totalMinor'] as int,
  );
}

class OrderResult {
  const OrderResult({
    required this.orderId,
    required this.status,
    required this.totalMinor,
    this.redirectUrl,
  });

  final String orderId;
  final String status;
  final int totalMinor;
  final String? redirectUrl;

  factory OrderResult.fromJson(Map<String, dynamic> json) => OrderResult(
    orderId: json['orderId'] as String,
    status: json['status'] as String? ?? 'pending',
    totalMinor: json['totalMinor'] as int? ?? 0,
    redirectUrl: json['redirectUrl'] as String?,
  );
}

/// A ticket in the supporter's wallet.
///
/// `token` is minted per request and expires. That is why the wallet refetches rather than
/// caching: a stored token is a permanent credential, and a screenshot of one taken last
/// week should not open a gate this week.
class MyTicket {
  const MyTicket({
    required this.id,
    required this.typeName,
    required this.matchId,
    required this.kickoffAt,
    required this.token,
    required this.tokenExpiresAt,
  });

  final String id;
  final String typeName;
  final String matchId;
  final DateTime kickoffAt;
  final String token;
  final DateTime tokenExpiresAt;

  factory MyTicket.fromJson(Map<String, dynamic> json) => MyTicket(
    id: json['id'] as String,
    typeName: json['typeName'] as String,
    matchId: json['matchId'] as String,
    kickoffAt: DateTime.parse(json['kickoffAt'] as String),
    token: json['token'] as String,
    tokenExpiresAt: DateTime.parse(json['tokenExpiresAt'] as String),
  );
}

/// Agorot to a readable price. Integer arithmetic throughout — a price is never a double.
String formatPrice(int minor, String currency) {
  final major = minor ~/ 100;
  final rest = minor % 100;
  final symbol = currency == 'ILS' ? '₪' : currency;
  return '$symbol$major.${rest.toString().padLeft(2, '0')}';
}
