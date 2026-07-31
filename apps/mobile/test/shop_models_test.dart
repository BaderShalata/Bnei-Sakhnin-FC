import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/features/shop/data/shop_models.dart';

/// What the app believes about stock and money.
///
/// Both of these have a wrong answer that fails quietly. A missing availability field read as
/// "unlimited" offers a supporter a shirt that is not there; a price read a factor of ten out
/// shows the wrong number on the button they are about to press.
void main() {
  group('a size', () {
    test('is out of stock when the API says nothing about it', () {
      // Defaulted to none, never to unlimited. A field that goes missing must fail in the
      // direction that refuses a sale, not the one that promises a shirt.
      final variant = ProductVariant.fromJson({
        'id': 'v1',
        'sku': 'SHIRT-M',
        'size': 'M',
        'colour': null,
        'priceMinor': 24900,
      });

      expect(variant.available, 0);
      expect(variant.inStock, isFalse);
    });

    test('falls back to the stock code when it has no size or colour', () {
      // A nameless option is one nobody can choose between.
      final variant = ProductVariant.fromJson({
        'id': 'v1',
        'sku': 'SCARF-ONE',
        'size': null,
        'colour': null,
        'priceMinor': 6500,
        'available': 10,
      });

      expect(variant.label, 'SCARF-ONE');
    });

    test('prefers the size over the stock code', () {
      final variant = ProductVariant.fromJson({
        'id': 'v1',
        'sku': 'SHIRT-M',
        'size': 'M',
        'colour': 'Red',
        'priceMinor': 24900,
        'available': 4,
      });

      expect(variant.label, 'M');
      expect(variant.price, '₪249.00');
    });
  });

  group('a product', () {
    test('is out of stock when the API says nothing', () {
      final product = Product.fromJson({
        'id': 'p1',
        'slug': 'shirt',
        'name': 'Shirt',
        'fromPriceMinor': 24900,
      });

      expect(product.inStock, isFalse);
      expect(product.variants, isEmpty);
      expect(product.image, isNull);
    });

    test('keeps a picture together with its description', () {
      // An image without alternative text is one a supporter using a screen reader cannot
      // perceive at all, so the two travel as one value.
      final product = Product.fromJson({
        'id': 'p1',
        'slug': 'shirt',
        'name': 'Shirt',
        'fromPriceMinor': 24900,
        'image': {
          'url': 'https://example.test/a.png',
          'altText': 'The 2026 home shirt',
        },
      });

      expect(product.image?.altText, 'The 2026 home shirt');
    });
  });

  group('a basket', () {
    Map<String, dynamic> line(int quantity, int available) => {
      'variantId': 'v1',
      'name': 'Shirt',
      'size': 'M',
      'quantity': quantity,
      'unitPriceMinor': 24900,
      'lineTotalMinor': 24900 * quantity,
      'available': available,
    };

    test('counts items rather than lines', () {
      // Three of one shirt is three items in the basket badge, not one.
      final cart = Cart.fromJson({
        'currency': 'ILS',
        'lines': [line(3, 10)],
        'subtotalMinor': 74700,
      });

      expect(cart.itemCount, 3);
      expect(cart.subtotal, '₪747.00');
    });

    test('flags a line asking for more than exists', () {
      final cart = Cart.fromJson({
        'currency': 'ILS',
        'lines': [line(5, 2)],
        'subtotalMinor': 124500,
      });

      expect(cart.lines.single.overAvailable, isTrue);
    });

    test('is empty rather than broken when the API sends nothing', () {
      final cart = Cart.fromJson({});

      expect(cart.isEmpty, isTrue);
      expect(cart.itemCount, 0);
      expect(cart.subtotal, '₪0.00');
    });
  });

  group('a quote', () {
    test('shows agorot as two places, not one', () {
      // ₪249.05, never ₪249.5 — the same integer arithmetic as the ticket prices, and the
      // same failure if it is wrong.
      final quote = Quote.fromJson({
        'subtotalMinor': 24905,
        'discountMinor': 5,
        'totalMinor': 24900,
        'currency': 'ILS',
        'couponCode': 'YALLA',
      });

      expect(quote.subtotal, '₪249.05');
      expect(quote.discount, '₪0.05');
      expect(quote.total, '₪249.00');
      expect(quote.hasDiscount, isTrue);
    });

    test('has no discount when none was applied', () {
      final quote = Quote.fromJson({
        'subtotalMinor': 24900,
        'totalMinor': 24900,
        'currency': 'ILS',
      });

      expect(quote.hasDiscount, isFalse);
      expect(quote.couponCode, isNull);
    });
  });
}
