import '../../../core/media/remote_image.dart';

/// The three languages the club publishes in, in its order of priority.
const adminLocales = ['ar', 'he', 'en'];

/// A picture already in storage and confirmed by the API: the id that gets attached to an
/// article, product or video, and a URL to preview it with.
class AdminImage {
  const AdminImage({required this.id, this.url, this.altText});

  final String id;

  /// A short-lived signed link. Null when the API could not sign one, which leaves the
  /// attachment intact and only the preview missing.
  final String? url;
  final String? altText;

  static AdminImage? fromJson(Map<String, dynamic>? json) {
    if (json == null) return null;
    return AdminImage(
      id: json['id'] as String,
      url: json['url'] as String?,
      altText: json['altText'] as String?,
    );
  }
}

/// A category an article may be filed under, with its name in each language.
class AdminCategory {
  const AdminCategory({required this.slug, required this.names});

  final String slug;
  final Map<String, String> names;

  String nameFor(String locale) =>
      names[locale] ?? names['ar'] ?? names['en'] ?? slug;

  factory AdminCategory.fromJson(Map<String, dynamic> json) => AdminCategory(
    slug: json['slug'] as String,
    names: (json['names'] as Map<String, dynamic>).map(
      (k, v) => MapEntry(k, v as String),
    ),
  );
}

// ---------------------------------------------------------------------------------------
// News
// ---------------------------------------------------------------------------------------

/// `draft`, `scheduled`, `published` or `archived`, exactly as the API spells them.
typedef ArticleStatus = String;

/// One line of the editorial list: every article, whatever its status.
class AdminArticleRow {
  const AdminArticleRow({
    required this.id,
    required this.title,
    required this.status,
    required this.isFeatured,
    required this.updatedAt,
    required this.locales,
    this.publishedAt,
    this.categorySlug,
  });

  final String id;
  final String title;
  final ArticleStatus status;
  final bool isFeatured;
  final DateTime updatedAt;
  final DateTime? publishedAt;
  final List<String> locales;

  /// Tells Sakhnin Junior stories from the News: each has its own admin list.
  final String? categorySlug;

  factory AdminArticleRow.fromJson(Map<String, dynamic> json) =>
      AdminArticleRow(
        id: json['id'] as String,
        title: json['title'] as String,
        status: json['status'] as String,
        isFeatured: json['isFeatured'] as bool? ?? false,
        updatedAt: DateTime.parse(json['updatedAt'] as String),
        publishedAt: switch (json['publishedAt']) {
          final String at => DateTime.parse(at),
          _ => null,
        },
        locales: (json['locales'] as List<dynamic>? ?? const []).cast<String>(),
        categorySlug: json['categorySlug'] as String?,
      );
}

class ArticleTranslation {
  const ArticleTranslation({
    required this.locale,
    required this.title,
    required this.body,
    this.summary,
  });

  final String locale;
  final String title;
  final String? summary;
  final String body;

  Map<String, dynamic> toJson() => {
    'locale': locale,
    'title': title,
    if (summary != null && summary!.isNotEmpty) 'summary': summary,
    'body': body,
  };

  factory ArticleTranslation.fromJson(Map<String, dynamic> json) =>
      ArticleTranslation(
        locale: json['locale'] as String,
        title: json['title'] as String,
        summary: json['summary'] as String?,
        body: json['body'] as String,
      );
}

/// An article with every translation, as the editor loads and saves it.
class AdminArticle {
  const AdminArticle({
    required this.id,
    required this.slug,
    required this.status,
    required this.version,
    required this.isFeatured,
    required this.translations,
    this.categorySlug,
    this.coverImage,
    this.publishedAt,
  });

  final String id;
  final String slug;
  final ArticleStatus status;

  /// Sent back with every save. The API refuses a save whose version has moved on, so two
  /// editors never silently overwrite each other.
  final int version;
  final bool isFeatured;
  final String? categorySlug;
  final AdminImage? coverImage;
  final DateTime? publishedAt;
  final List<ArticleTranslation> translations;

  ArticleTranslation? translation(String locale) {
    for (final t in translations) {
      if (t.locale == locale) return t;
    }
    return null;
  }

  factory AdminArticle.fromJson(Map<String, dynamic> json) => AdminArticle(
    id: json['id'] as String,
    slug: json['slug'] as String,
    status: json['status'] as String,
    version: json['version'] as int,
    isFeatured: json['isFeatured'] as bool? ?? false,
    categorySlug: json['categorySlug'] as String?,
    coverImage: AdminImage.fromJson(
      json['coverImage'] as Map<String, dynamic>?,
    ),
    publishedAt: switch (json['publishedAt']) {
      final String at => DateTime.parse(at),
      _ => null,
    },
    translations: (json['translations'] as List<dynamic>)
        .map((t) => ArticleTranslation.fromJson(t as Map<String, dynamic>))
        .toList(),
  );
}

/// What the editor sends: the same for a new article and an edited one.
class ArticleDraft {
  const ArticleDraft({
    required this.slug,
    required this.translations,
    this.categorySlug,
    this.isFeatured = false,
    this.coverImageId,
  });

  final String slug;
  final List<ArticleTranslation> translations;
  final String? categorySlug;
  final bool isFeatured;
  final String? coverImageId;

  Map<String, dynamic> toJson() => {
    'slug': slug,
    if (categorySlug != null) 'categorySlug': categorySlug,
    'isFeatured': isFeatured,
    if (coverImageId != null) 'coverImageId': coverImageId,
    'translations': translations.map((t) => t.toJson()).toList(),
  };
}

// ---------------------------------------------------------------------------------------
// Shop
// ---------------------------------------------------------------------------------------

/// `draft`, `active` (on sale) or `archived`.
typedef ProductStatus = String;

class AdminVariant {
  const AdminVariant({
    required this.id,
    required this.sku,
    required this.priceMinor,
    required this.onHand,
    required this.reserved,
    required this.available,
    required this.isActive,
    this.size,
    this.colour,
  });

  final String id;
  final String sku;
  final String? size;
  final String? colour;

  /// Agorot. What a supporter is actually charged for this size.
  final int priceMinor;
  final int onHand;

  /// Somebody part-way through paying, not missing stock.
  final int reserved;
  final int available;
  final bool isActive;

  factory AdminVariant.fromJson(Map<String, dynamic> json) => AdminVariant(
    id: json['id'] as String,
    sku: json['sku'] as String,
    size: json['size'] as String?,
    colour: json['colour'] as String?,
    priceMinor: json['priceMinor'] as int,
    onHand: json['onHand'] as int,
    reserved: json['reserved'] as int,
    available: json['available'] as int,
    isActive: json['isActive'] as bool? ?? true,
  );
}

class AdminProduct {
  const AdminProduct({
    required this.id,
    required this.slug,
    required this.status,
    required this.nameAr,
    required this.fromPriceMinor,
    required this.currency,
    required this.variants,
    required this.totalAvailable,
    required this.lowStock,
    this.nameHe,
    this.nameEn,
    this.descriptionAr,
    this.descriptionHe,
    this.descriptionEn,
    this.categorySlug,
    this.image,
  });

  final String id;
  final String slug;
  final ProductStatus status;
  final String nameAr;
  final String? nameHe;
  final String? nameEn;
  final String? descriptionAr;
  final String? descriptionHe;
  final String? descriptionEn;
  final String? categorySlug;

  /// The shop-window price, in agorot. Each size carries the price actually charged.
  final int fromPriceMinor;
  final String currency;
  final AdminImage? image;
  final List<AdminVariant> variants;
  final int totalAvailable;
  final bool lowStock;

  String? name(String locale) => switch (locale) {
    'ar' => nameAr,
    'he' => nameHe,
    _ => nameEn,
  };

  String? description(String locale) => switch (locale) {
    'ar' => descriptionAr,
    'he' => descriptionHe,
    _ => descriptionEn,
  };

  /// In the reader's language when there is one, otherwise the Arabic every product has.
  String displayName(String locale) {
    final localised = name(locale)?.trim();
    return localised == null || localised.isEmpty ? nameAr : localised;
  }

  factory AdminProduct.fromJson(Map<String, dynamic> json) => AdminProduct(
    id: json['id'] as String,
    slug: json['slug'] as String,
    status: json['status'] as String,
    // Older API builds sent only `name` (the Arabic one).
    nameAr: (json['nameAr'] ?? json['name']) as String,
    nameHe: json['nameHe'] as String?,
    nameEn: json['nameEn'] as String?,
    descriptionAr: json['descriptionAr'] as String?,
    descriptionHe: json['descriptionHe'] as String?,
    descriptionEn: json['descriptionEn'] as String?,
    categorySlug: json['categorySlug'] as String?,
    fromPriceMinor: json['fromPriceMinor'] as int,
    currency: json['currency'] as String? ?? 'ILS',
    image: AdminImage.fromJson(json['image'] as Map<String, dynamic>?),
    variants: (json['variants'] as List<dynamic>)
        .map((v) => AdminVariant.fromJson(v as Map<String, dynamic>))
        .toList(),
    totalAvailable: json['totalAvailable'] as int? ?? 0,
    lowStock: json['lowStock'] as bool? ?? false,
  );
}

/// The product form, for creating and for editing. On an edit, a field left empty is
/// cleared: the API replaces the whole record.
class ProductDraft {
  const ProductDraft({
    required this.nameAr,
    required this.fromPriceMinor,
    this.nameHe,
    this.nameEn,
    this.descriptionAr,
    this.descriptionHe,
    this.descriptionEn,
    this.categorySlug,
    this.imageAssetId,
  });

  final String nameAr;
  final String? nameHe;
  final String? nameEn;
  final String? descriptionAr;
  final String? descriptionHe;
  final String? descriptionEn;
  final String? categorySlug;
  final int fromPriceMinor;
  final String? imageAssetId;

  Map<String, dynamic> toJson() {
    final json = <String, dynamic>{
      'nameAr': nameAr,
      'fromPriceMinor': fromPriceMinor,
    };
    void put(String key, String? value) {
      if (value != null && value.trim().isNotEmpty) json[key] = value.trim();
    }

    put('nameHe', nameHe);
    put('nameEn', nameEn);
    put('descriptionAr', descriptionAr);
    put('descriptionHe', descriptionHe);
    put('descriptionEn', descriptionEn);
    put('categorySlug', categorySlug);
    put('imageAssetId', imageAssetId);
    return json;
  }
}

class ShopCategory {
  const ShopCategory({required this.slug, required this.name});

  final String slug;
  final String name;

  factory ShopCategory.fromJson(Map<String, dynamic> json) => ShopCategory(
    slug: json['slug'] as String,
    name: (json['name'] ?? json['slug']) as String,
  );
}

// ---------------------------------------------------------------------------------------
// Videos
// ---------------------------------------------------------------------------------------

/// `draft` or `published`.
typedef VideoStatus = String;

class AdminVideoRow {
  const AdminVideoRow({
    required this.id,
    required this.title,
    required this.status,
    required this.isFeatured,
    required this.duration,
    required this.updatedAt,
    this.publishedAt,
    this.thumbnailUrl,
  });

  final String id;
  final String title;
  final VideoStatus status;
  final bool isFeatured;

  /// Null for a highlight read from the club website without a length.
  final Duration? duration;
  final DateTime updatedAt;
  final DateTime? publishedAt;
  final String? thumbnailUrl;

  factory AdminVideoRow.fromJson(Map<String, dynamic> json) => AdminVideoRow(
    id: json['id'] as String,
    title: json['title'] as String,
    status: json['status'] as String,
    isFeatured: json['isFeatured'] as bool? ?? false,
    duration: _videoLength(json['durationSeconds']),
    updatedAt: DateTime.parse(json['updatedAt'] as String),
    publishedAt: switch (json['publishedAt']) {
      final String at => DateTime.parse(at),
      _ => null,
    },
    thumbnailUrl: json['thumbnailUrl'] as String?,
  );
}

class VideoTranslation {
  const VideoTranslation({
    required this.locale,
    required this.title,
    this.description,
  });

  final String locale;
  final String title;
  final String? description;

  Map<String, dynamic> toJson() => {
    'locale': locale,
    'title': title,
    if (description != null && description!.isNotEmpty)
      'description': description,
  };

  factory VideoTranslation.fromJson(Map<String, dynamic> json) =>
      VideoTranslation(
        locale: json['locale'] as String,
        title: json['title'] as String,
        description: json['description'] as String?,
      );
}

class AdminVideo {
  const AdminVideo({
    required this.id,
    required this.status,
    required this.sourceUrl,
    required this.duration,
    required this.isFeatured,
    required this.translations,
    this.publishedAt,
    this.thumbnail,
  });

  final String id;
  final VideoStatus status;
  final String sourceUrl;

  /// Null for a YouTube video without a length, as the club website's highlights often
  /// are; the form then starts empty, and saving keeps it without one.
  final Duration? duration;
  final bool isFeatured;
  final DateTime? publishedAt;
  final AdminImage? thumbnail;
  final List<VideoTranslation> translations;

  VideoTranslation? translation(String locale) {
    for (final t in translations) {
      if (t.locale == locale) return t;
    }
    return null;
  }

  factory AdminVideo.fromJson(Map<String, dynamic> json) => AdminVideo(
    id: json['id'] as String,
    status: json['status'] as String,
    sourceUrl: json['sourceUrl'] as String,
    duration: _videoLength(json['durationSeconds']),
    isFeatured: json['isFeatured'] as bool? ?? false,
    publishedAt: switch (json['publishedAt']) {
      final String at => DateTime.parse(at),
      _ => null,
    },
    thumbnail: AdminImage.fromJson(json['thumbnail'] as Map<String, dynamic>?),
    translations: (json['translations'] as List<dynamic>)
        .map((t) => VideoTranslation.fromJson(t as Map<String, dynamic>))
        .toList(),
  );
}

/// A video's length as the API sends it: positive seconds, or null for none recorded.
Duration? _videoLength(Object? seconds) =>
    seconds is num && seconds > 0 ? Duration(seconds: seconds.toInt()) : null;

class VideoDraft {
  const VideoDraft({
    required this.sourceUrl,
    required this.duration,
    required this.translations,
    this.isFeatured = false,
    this.thumbnailImageId,
  });

  final String sourceUrl;

  /// Null only for a YouTube video: nothing can read the length from a YouTube link, and
  /// the card then shows none. The API refuses a file or a stream without one.
  final Duration? duration;
  final List<VideoTranslation> translations;
  final bool isFeatured;
  final String? thumbnailImageId;

  Map<String, dynamic> toJson() => {
    'sourceUrl': sourceUrl,
    // Null rather than left out: the details are replaced as a whole, and "no length" is
    // what this says.
    'durationSeconds': duration?.inSeconds,
    'isFeatured': isFeatured,
    if (thumbnailImageId != null) 'thumbnailImageId': thumbnailImageId,
    'translations': translations.map((t) => t.toJson()).toList(),
  };
}

/// Re-exported for screens that show an admin picture through the app's image widgets.
RemoteImage? asRemoteImage(AdminImage? image) => image?.url == null
    ? null
    : RemoteImage(url: image!.url!, altText: image.altText);

// -- Fan Page ------------------------------------------------------------------------------

/// A post the club made on the Fan Page, as staff see it.
class AdminFanPost {
  const AdminFanPost({
    required this.id,
    required this.body,
    required this.pinned,
    required this.status,
    required this.likeCount,
    required this.commentCount,
    required this.createdAt,
    this.image,
  });

  final String id;
  final String body;
  final AdminImage? image;
  final bool pinned;

  /// `visible`, or `hidden` when a moderator took it down.
  final String status;
  final int likeCount;
  final int commentCount;
  final DateTime createdAt;

  factory AdminFanPost.fromJson(Map<String, dynamic> json) => AdminFanPost(
    id: json['id'] as String,
    body: json['body'] as String? ?? '',
    image: AdminImage.fromJson(json['image'] as Map<String, dynamic>?),
    pinned: json['pinned'] as bool? ?? false,
    status: json['status'] as String? ?? 'visible',
    likeCount: json['likeCount'] as int? ?? 0,
    commentCount: json['commentCount'] as int? ?? 0,
    createdAt: DateTime.parse(json['createdAt'] as String),
  );
}

/// The club's posts, and whether supporters can see the Fan Page at all yet.
class AdminFanPosts {
  const AdminFanPosts({
    required this.items,
    required this.feedOpen,
    required this.fansCanPost,
  });

  final List<AdminFanPost> items;

  /// The `community.enabled` switch in the web admin. While it is off the page is closed
  /// to supporters and the club's posts wait for it to open.
  final bool feedOpen;
  final bool fansCanPost;

  factory AdminFanPosts.fromJson(Map<String, dynamic> json) => AdminFanPosts(
    items: (json['items'] as List<dynamic>? ?? const [])
        .map((p) => AdminFanPost.fromJson(p as Map<String, dynamic>))
        .toList(),
    feedOpen: json['feedOpen'] as bool? ?? false,
    fansCanPost: json['fansCanPost'] as bool? ?? false,
  );
}

class FanPostDraft {
  const FanPostDraft({required this.body, required this.pinned, this.imageId});

  final String body;
  final String? imageId;
  final bool pinned;

  /// The whole post every time: a photo left out is a photo removed.
  Map<String, dynamic> toJson() => {
    'body': body.trim(),
    'imageAssetId': imageId,
    'pinned': pinned,
  };
}
