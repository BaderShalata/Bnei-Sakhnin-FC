import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../auth/data/auth_controller.dart';
import 'community_models.dart';

class CommunityRepository {
  const CommunityRepository(this._api);

  final ApiClient _api;

  /// The feed.
  ///
  /// Unauthenticated works: a supporter can read before signing in. The API attaches their
  /// identity when they are signed in, which is what makes `likedByMe` and the block filter
  /// mean anything.
  Future<CommunityFeed> feed({String? cursor}) async {
    final query = cursor == null ? '' : '?cursor=$cursor';
    final data = await _api.get<Map<String, dynamic>>('/community/feed$query');
    return CommunityFeed.fromJson(data);
  }

  Future<PostDetail> post(String id) async {
    final data = await _api.get<Map<String, dynamic>>('/community/posts/$id');
    return PostDetail.fromJson(data);
  }

  Future<String> createPost(String body) async {
    final data = await _api.post<Map<String, dynamic>>(
      '/community/posts',
      body: {'body': body},
    );
    return data['id'] as String;
  }

  Future<void> deletePost(String id) =>
      _api.delete<void>('/community/posts/$id');

  Future<void> comment(String postId, String body, {String? parentId}) =>
      _api.post<Map<String, dynamic>>(
        '/community/posts/$postId/comments',
        body: {'body': body, if (parentId != null) 'parentId': parentId},
      );

  /// Returns the server's count, not a guess.
  ///
  /// The screen shows the optimistic value first and then corrects to this. Two supporters
  /// liking at once means the optimistic number is wrong by one, and a count that stays wrong
  /// until a refresh is the kind of small lie that makes a whole feed feel unreliable.
  Future<({bool liked, int count})> toggleLike(String postId) async {
    final data = await _api.post<Map<String, dynamic>>(
      '/community/posts/$postId/like',
    );
    return (liked: data['liked'] as bool, count: data['count'] as int);
  }

  Future<void> reportPost(
    String postId,
    ReportReason reason, {
    String? detail,
  }) => _api.post<Map<String, dynamic>>(
    '/community/posts/$postId/report',
    body: {
      'reason': reason.wire,
      if (detail != null && detail.isNotEmpty) 'detail': detail,
    },
  );

  Future<void> reportComment(String commentId, ReportReason reason) =>
      _api.post<Map<String, dynamic>>(
        '/community/comments/$commentId/report',
        body: {'reason': reason.wire},
      );

  Future<void> block(String userId) =>
      _api.post<Map<String, dynamic>>('/community/block/$userId');

  /// Moderation decisions that targeted the caller, with any appeal already filed.
  Future<List<AppealableDecision>> myAppeals() async {
    final data = await _api.get<List<dynamic>>('/community/appeals/mine');
    return data
        .map((d) => AppealableDecision.fromJson(d as Map<String, dynamic>))
        .toList();
  }

  Future<void> fileAppeal(String moderationEventId, String body) =>
      _api.post<Map<String, dynamic>>(
        '/community/appeals',
        body: {'moderationEventId': moderationEventId, 'body': body},
      );
}

final communityRepositoryProvider = Provider<CommunityRepository>(
  (ref) => CommunityRepository(ref.watch(apiClientProvider)),
);
