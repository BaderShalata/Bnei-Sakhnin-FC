import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../auth/data/auth_controller.dart';
import 'video.dart';

final videosRepositoryProvider = Provider<VideosRepository>(
  (ref) => VideosRepository(ref.watch(apiClientProvider)),
);

class VideoPage {
  const VideoPage({required this.items, this.nextCursor});

  final List<Video> items;
  final String? nextCursor;

  bool get hasMore => nextCursor != null;
}

class VideosRepository {
  const VideosRepository(this._api);

  final ApiClient _api;

  /// Published videos, newest first. Public, like the news: a highlight is exactly what a
  /// casual supporter opens the app for, and a sign-in wall in front of it loses them.
  Future<VideoPage> fetch({
    required String locale,
    String? cursor,
    int limit = 20,
  }) async {
    final path = Uri(
      path: '/videos',
      queryParameters: {'locale': locale, 'limit': '$limit', 'cursor': ?cursor},
    ).toString();

    final data = await _api.get<Map<String, dynamic>>(
      path,
      authenticated: false,
    );

    return VideoPage(
      items: (data['items'] as List<dynamic>)
          .map((e) => Video.fromJson(e as Map<String, dynamic>))
          .toList(),
      nextCursor: data['nextCursor'] as String?,
    );
  }

  Future<Video> byId(String id, {required String locale}) async {
    final data = await _api.get<Map<String, dynamic>>(
      Uri(path: '/videos/$id', queryParameters: {'locale': locale}).toString(),
      authenticated: false,
    );
    return Video.fromJson(data);
  }
}
