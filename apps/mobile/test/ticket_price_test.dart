import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/features/tickets/data/ticket.dart';

/// Money is integer agorot everywhere, and this is the only place it becomes a string.
///
/// A float would be a defect rather than a rounding preference: 45.10 is not representable
/// in binary floating point, and a stadium's worth of tickets accumulates the difference.
void main() {
  group('formatPrice', () {
    test('renders whole shekels', () {
      expect(formatPrice(4500, 'ILS'), '₪45.00');
    });

    test('keeps both agora digits', () {
      // The case a naive implementation gets wrong: 5 agorot is .05, not .5.
      expect(formatPrice(4505, 'ILS'), '₪45.05');
      expect(formatPrice(4550, 'ILS'), '₪45.50');
    });

    test('handles free and small amounts', () {
      expect(formatPrice(0, 'ILS'), '₪0.00');
      expect(formatPrice(1, 'ILS'), '₪0.01');
      expect(formatPrice(99, 'ILS'), '₪0.99');
    });

    test('does not lose precision on a large total', () {
      // 500 standing tickets. A double would have started drifting well before here.
      expect(formatPrice(4500 * 500, 'ILS'), '₪22500.00');
    });

    test('falls back to the code for an unknown currency', () {
      expect(formatPrice(1000, 'USD'), 'USD10.00');
    });
  });

  group('parsing what the API sends', () {
    test('reads availability', () {
      final t = TicketAvailability.fromJson({
        'id': 'x',
        'name': 'مدرج',
        'priceMinor': 4500,
        'currency': 'ILS',
        'available': 12,
        'maxPerUser': 6,
        'onSale': true,
      });

      expect(t.name, 'مدرج');
      expect(t.priceMinor, 4500);
      expect(t.onSale, isTrue);
    });

    test('treats a missing availability as none rather than unlimited', () {
      // Defaulting the other way would offer tickets the API never said existed.
      final t = TicketAvailability.fromJson({
        'id': 'x',
        'name': 'n',
        'priceMinor': 1,
        'available': null,
        'onSale': null,
      });

      expect(t.available, 0);
      expect(t.onSale, isFalse);
    });

    test('reads a ticket and its short-lived token', () {
      final t = MyTicket.fromJson({
        'id': 'x',
        'typeName': 'مدرج',
        'matchId': 'm',
        'kickoffAt': '2026-08-01T18:00:00.000Z',
        'token': 'abc.def',
        'tokenExpiresAt': '2026-08-01T20:00:00.000Z',
      });

      expect(t.token, 'abc.def');
      expect(t.tokenExpiresAt.isAfter(t.kickoffAt), isTrue);
    });
  });
}
