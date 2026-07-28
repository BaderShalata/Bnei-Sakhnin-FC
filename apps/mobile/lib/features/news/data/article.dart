class ArticleSummary {
  const ArticleSummary({
    required this.id,
    required this.slug,
    required this.title,
    required this.locale,
    required this.isFallbackLocale,
    this.summary,
    this.coverImageUrl,
    this.publishedAt,
    this.categoryName,
    this.isFeatured = false,
  });

  final String id;
  final String slug;
  final String title;
  final String? summary;
  final String? coverImageUrl;
  final DateTime? publishedAt;
  final String? categoryName;
  final bool isFeatured;

  /// The locale actually served. When it differs from what was asked for, the UI says so
  /// — quietly showing Arabic to someone who selected English, with no indication, looks
  /// like a bug rather than a fallback.
  final String locale;
  final bool isFallbackLocale;

  static ArticleSummary fromJson(Map<String, dynamic> json) => ArticleSummary(
        id: json['id'] as String,
        slug: json['slug'] as String,
        title: json['title'] as String,
        summary: json['summary'] as String?,
        coverImageUrl: json['coverImageUrl'] as String?,
        publishedAt: json['publishedAt'] != null
            ? DateTime.parse(json['publishedAt'] as String)
            : null,
        categoryName: (json['category'] as Map<String, dynamic>?)?['name'] as String?,
        isFeatured: json['isFeatured'] as bool? ?? false,
        locale: json['locale'] as String,
        isFallbackLocale: json['isFallbackLocale'] as bool? ?? false,
      );
}

class ArticleDetail extends ArticleSummary {
  const ArticleDetail({
    required super.id,
    required super.slug,
    required super.title,
    required super.locale,
    required super.isFallbackLocale,
    required this.body,
    super.summary,
    super.coverImageUrl,
    super.publishedAt,
    super.categoryName,
    super.isFeatured,
  });

  final String body;

  static ArticleDetail fromJson(Map<String, dynamic> json) {
    final s = ArticleSummary.fromJson(json);
    return ArticleDetail(
      id: s.id,
      slug: s.slug,
      title: s.title,
      locale: s.locale,
      isFallbackLocale: s.isFallbackLocale,
      body: json['body'] as String,
      summary: s.summary,
      coverImageUrl: s.coverImageUrl,
      publishedAt: s.publishedAt,
      categoryName: s.categoryName,
      isFeatured: s.isFeatured,
    );
  }
}
