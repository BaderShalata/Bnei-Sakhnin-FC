import '../../../core/api/api_client.dart';
import 'article.dart';

class ArticlePage {
  const ArticlePage({required this.items, this.nextCursor});

  final List<ArticleSummary> items;
  final String? nextCursor;

  bool get hasMore => nextCursor != null;
}

class NewsRepository {
  const NewsRepository(this._api);

  final ApiClient _api;

  /// Reading the news does not require an account — the club's journalism is public, and
  /// forcing a sign-in to read it would lose exactly the casual supporter the app is
  /// meant to reach.
  Future<ArticlePage> fetch({
    required String locale,
    String? cursor,
    int limit = 20,
  }) async {
    final query = StringBuffer('/content/articles?locale=$locale&limit=$limit');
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
