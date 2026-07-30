import '../../../core/media/remote_image.dart';
import '../../tickets/data/ticket.dart' show formatPrice;

export '../../tickets/data/ticket.dart' show formatPrice;

/// One buyable thing: a size, a colour.
class ProductVariant {
  const ProductVariant({
    required this.id,
    required this.sku,
    required this.size,
    required this.colour,
    required this.priceMinor,
    required this.currency,
    required this.available,
  });

  final String id;
  final String sku;
  final String? size;
  final String? colour;
  final int priceMinor;
  final String currency;

  /// On hand minus reserved. Never the shelf count — a shirt somebody is part-way through
  /// paying for is not one to offer again.
  final int available;

  bool get inStock => available > 0;

  /// What appears on the button. Falls back to the stock code rather than to an empty
  /// string: a nameless option is one nobody can choose between.
  String get label => size ?? colour ?? sku;

  String get price => formatPrice(priceMinor, currency);

  factory ProductVariant.fromJson(Map<String, dynamic> json) => ProductVariant(
    id: json['id'] as String,
    sku: json['sku'] as String,
    size: json['size'] as String?,
    colour: json['colour'] as String?,
    priceMinor: json['priceMinor'] as int,
    currency: json['currency'] as String? ?? 'ILS',
    // Defaulted to none, not to unlimited. A missing field must not read as "plenty left" —
    // the same rule the ticket availability model follows, for the same reason.
    available: json['available'] as int? ?? 0,
  );
}

class Product {
  const Product({
    required this.id,
    required this.slug,
    required this.name,
    required this.description,
    required this.fromPriceMinor,
    required this.currency,
    required this.image,
    required this.inStock,
    required this.variants,
  });

  final String id;
  final String slug;
  final String name;
  final String? description;
  final int fromPriceMinor;
  final String currency;
  /// The picture and its alternative text together. An image without alt text is one a
  /// supporter using a screen reader cannot perceive at all.
  final RemoteImage? image;
  final bool inStock;
  final List<ProductVariant> variants;

  String get fromPrice => formatPrice(fromPriceMinor, currency);

  factory Product.fromJson(Map<String, dynamic> json) => Product(
    id: json['id'] as String,
    slug: json['slug'] as String,
    name: json['name'] as String,
    description: json['description'] as String?,
    fromPriceMinor: json['fromPriceMinor'] as int,
    currency: json['currency'] as String? ?? 'ILS',
    image: RemoteImage.fromJson(json['image'] as Map<String, dynamic>?),
    inStock: json['inStock'] as bool? ?? false,
    variants:
        (json['variants'] as List<dynamic>? ?? const [])
            .map((v) => ProductVariant.fromJson(v as Map<String, dynamic>))
            .toList(),
  );
}

class CartLine {
  const CartLine({
    required this.variantId,
    required this.name,
    required this.size,
    required this.quantity,
    required this.unitPriceMinor,
    required this.lineTotalMinor,
    required this.available,
  });

  final String variantId;
  final String name;
  final String? size;
  final int quantity;
  final int unitPriceMinor;
  final int lineTotalMinor;
  final int available;

  /// True when the basket is asking for more than exists. Shown rather than silently
  /// trimmed: a basket that changes under a supporter between opening it and paying is how
  /// somebody ends up buying the wrong thing.
  bool get overAvailable => quantity > available;

  factory CartLine.fromJson(Map<String, dynamic> json) => CartLine(
    variantId: json['variantId'] as String,
    name: json['name'] as String,
    size: json['size'] as String?,
    quantity: json['quantity'] as int,
    unitPriceMinor: json['unitPriceMinor'] as int,
    lineTotalMinor: json['lineTotalMinor'] as int,
    available: json['available'] as int? ?? 0,
  );
}

class Cart {
  const Cart({
    required this.currency,
    required this.lines,
    required this.subtotalMinor,
    required this.needsAttention,
  });

  const Cart.empty()
    : currency = 'ILS',
      lines = const [],
      subtotalMinor = 0,
      needsAttention = false;

  final String currency;
  final List<CartLine> lines;
  final int subtotalMinor;
  final bool needsAttention;

  bool get isEmpty => lines.isEmpty;
  int get itemCount => lines.fold(0, (sum, l) => sum + l.quantity);
  String get subtotal => formatPrice(subtotalMinor, currency);

  factory Cart.fromJson(Map<String, dynamic> json) => Cart(
    currency: json['currency'] as String? ?? 'ILS',
    lines:
        (json['lines'] as List<dynamic>? ?? const [])
            .map((l) => CartLine.fromJson(l as Map<String, dynamic>))
            .toList(),
    subtotalMinor: json['subtotalMinor'] as int? ?? 0,
    needsAttention: json['needsAttention'] as bool? ?? false,
  );
}

/// What a basket costs with a code applied, before committing to it.
class Quote {
  const Quote({
    required this.subtotalMinor,
    required this.discountMinor,
    required this.totalMinor,
    required this.currency,
    required this.couponCode,
  });

  final int subtotalMinor;
  final int discountMinor;
  final int totalMinor;
  final String currency;
  final String? couponCode;

  bool get hasDiscount => discountMinor > 0;
  String get subtotal => formatPrice(subtotalMinor, currency);
  String get discount => formatPrice(discountMinor, currency);
  String get total => formatPrice(totalMinor, currency);

  factory Quote.fromJson(Map<String, dynamic> json) => Quote(
    subtotalMinor: json['subtotalMinor'] as int,
    discountMinor: json['discountMinor'] as int? ?? 0,
    totalMinor: json['totalMinor'] as int,
    currency: json['currency'] as String? ?? 'ILS',
    couponCode: json['couponCode'] as String?,
  );
}

class ShopOrder {
  const ShopOrder({required this.orderId, required this.totalMinor, required this.currency});

  final String orderId;
  final int totalMinor;
  final String currency;

  String get total => formatPrice(totalMinor, currency);

  factory ShopOrder.fromJson(Map<String, dynamic> json) => ShopOrder(
    orderId: json['orderId'] as String,
    totalMinor: json['totalMinor'] as int,
    currency: json['currency'] as String? ?? 'ILS',
  );
}
