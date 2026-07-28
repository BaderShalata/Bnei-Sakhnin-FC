import '../../../core/api/api_client.dart';

class SearchHit {
  const SearchHit({
    required this.kind,
    required this.slug,
    required this.title,
    required this.locale,
    required this.isFallbackLocale,
    this.subtitle,
  });

  final String kind;
  final String slug;
  final String title;
  final String? subtitle;
  final String locale;
  final bool isFallbackLocale;

  bool get isArticle => kind == 'article';

  static SearchHit fromJson(Map<String, dynamic> j) => SearchHit(
        kind: j['kind'] as String,
        slug: j['slug'] as String,
        title: j['title'] as String,
        subtitle: j['subtitle'] as String?,
        locale: j['locale'] as String,
        isFallbackLocale: j['isFallbackLocale'] as bool? ?? false,
      );
}

class SearchRepository {
  const SearchRepository(this._api);

  final ApiClient _api;

  Future<List<SearchHit>> search(String term, String locale) async {
    final data = await _api.get<Map<String, dynamic>>(
      '/search?q=${Uri.encodeQueryComponent(term)}&locale=$locale',
      authenticated: false,
    );
    return (data['results'] as List<dynamic>)
        .map((e) => SearchHit.fromJson(e as Map<String, dynamic>))
        .toList();
  }
}
