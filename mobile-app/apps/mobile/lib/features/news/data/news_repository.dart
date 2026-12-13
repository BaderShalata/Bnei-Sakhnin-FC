import '../../../core/api/api_client.dart';
import 'article.dart';

/// The category the club files Sakhnin Junior stories under. The API creates it in every
/// environment; the News feed leaves it out and the Junior page shows only it.
const juniorCategorySlug = 'sakhnin-junior';

class ArticlePage {
  const ArticlePage({required this.items, this.nextCursor});

  final List<ArticleSummary> items;
  final String? nextCursor;

  bool get hasMore => nextCursor != null;
}

class NewsRepository {
  const NewsRepository(this._api);

  final ApiClient _api;

  /// The News feed: every category except Sakhnin Junior, which has a page of its own.
  ///
  /// Reading the news does not require an account — the club's journalism is public, and
  /// forcing a sign-in to read it would lose exactly the casual supporter the app is
  /// meant to reach.
  Future<ArticlePage> fetch({
    required String locale,
    String? cursor,
    int limit = 20,
  }) => _page(
    '/content/articles?locale=$locale&limit=$limit'
    '&excludeCategory=$juniorCategorySlug',
    cursor,
  );

  /// One category's stories, newest first — the Sakhnin Junior page.
  Future<ArticlePage> fetchCategory(
    String category, {
    required String locale,
    String? cursor,
    int limit = 20,
  }) => _page(
    '/content/articles?locale=$locale&limit=$limit&category=$category',
    cursor,
  );

  Future<ArticlePage> _page(String path, String? cursor) async {
    final query = StringBuffer(path);
    if (cursor != null) query.write('&cursor=$cursor');

    final data = await _api.get<Map<String, dynamic>>(
      query.toString(),
      authenticated: false,
    );

    return ArticlePage(
      items: (data['items'] as List<dynamic>)
          .map((e) => ArticleSummary.fromJson(e as Map<String, dynamic>))
          .toList(),
      nextCursor: data['nextCursor'] as String?,
    );
  }

  Future<ArticleDetail> bySlug(String slug, {required String locale}) async {
    final data = await _api.get<Map<String, dynamic>>(
      '/content/articles/$slug?locale=$locale',
      authenticated: false,
    );
    return ArticleDetail.fromJson(data);
  }
}
