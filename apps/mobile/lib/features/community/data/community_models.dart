/// A post in the supporter feed.
class CommunityPost {
  const CommunityPost({
    required this.id,
    required this.body,
    required this.authorId,
    required this.authorName,
    required this.createdAt,
    required this.likeCount,
    required this.commentCount,
    required this.likedByMe,
    required this.pinned,
    required this.isOfficial,
    required this.mine,
  });

  final String id;
  final String body;
  final String authorId;
  final String authorName;
  final DateTime createdAt;
  final int likeCount;
  final int commentCount;

  /// Whether *this* supporter has liked it. Drives the filled heart, and the toggle needs it
  /// to be right or the first tap does the opposite of what the icon promised.
  final bool likedByMe;

  final bool pinned;

  /// Posted by the club. Drives the badge — supporters need to be able to tell an
  /// announcement from an opinion at a glance.
  final bool isOfficial;

  /// Written by the caller, so the app can offer delete without asking the server again.
  final bool mine;

  CommunityPost copyWith({int? likeCount, bool? likedByMe}) => CommunityPost(
    id: id,
    body: body,
    authorId: authorId,
    authorName: authorName,
    createdAt: createdAt,
    likeCount: likeCount ?? this.likeCount,
    commentCount: commentCount,
    likedByMe: likedByMe ?? this.likedByMe,
    pinned: pinned,
    isOfficial: isOfficial,
    mine: mine,
  );

  factory CommunityPost.fromJson(Map<String, dynamic> json) {
    final author = json['author'] as Map<String, dynamic>? ?? const {};
    return CommunityPost(
      id: json['id'] as String,
      body: json['body'] as String,
      authorId: author['id'] as String? ?? '',
      // "Supporter" rather than an empty string: a nameless post reads as broken software.
      authorName: author['name'] as String? ?? 'Supporter',
      createdAt: DateTime.parse(json['createdAt'] as String),
      likeCount: json['likeCount'] as int? ?? 0,
      commentCount: json['commentCount'] as int? ?? 0,
      likedByMe: json['likedByMe'] as bool? ?? false,
      pinned: json['pinned'] as bool? ?? false,
      isOfficial: json['isOfficial'] as bool? ?? false,
      mine: json['mine'] as bool? ?? false,
    );
  }
}

class CommunityComment {
  const CommunityComment({
    required this.id,
    required this.body,
    required this.authorId,
    required this.authorName,
    required this.parentId,
    required this.createdAt,
    required this.mine,
  });

  final String id;
  final String body;
  final String authorId;
  final String authorName;

  /// Null for a top-level comment. Replies nest exactly one level — the API refuses a second.
  final String? parentId;

  final DateTime createdAt;
  final bool mine;

  bool get isReply => parentId != null;

  factory CommunityComment.fromJson(Map<String, dynamic> json) {
    final author = json['author'] as Map<String, dynamic>? ?? const {};
    return CommunityComment(
      id: json['id'] as String,
      body: json['body'] as String,
      authorId: author['id'] as String? ?? '',
      authorName: author['name'] as String? ?? 'Supporter',
      parentId: json['parentId'] as String?,
      createdAt: DateTime.parse(json['createdAt'] as String),
      mine: json['mine'] as bool? ?? false,
    );
  }
}

/// A post with its comments, and whether the club has hidden it.
class PostDetail {
  const PostDetail({
    required this.post,
    required this.comments,
    required this.hidden,
    required this.hiddenReason,
  });

  final CommunityPost post;
  final List<CommunityComment> comments;

  /// True when a moderator has taken it down. Only ever seen by the author: making it vanish
  /// teaches nobody anything and produces a support ticket instead of a lesson.
  final bool hidden;
  final String? hiddenReason;

  factory PostDetail.fromJson(Map<String, dynamic> json) => PostDetail(
    post: CommunityPost.fromJson(json['post'] as Map<String, dynamic>),
    comments:
        (json['comments'] as List<dynamic>? ?? const [])
            .map((c) => CommunityComment.fromJson(c as Map<String, dynamic>))
            .toList(),
    hidden: json['hidden'] as bool? ?? false,
    hiddenReason: json['hiddenReason'] as String?,
  );
}

class CommunityFeed {
  const CommunityFeed({required this.posts, required this.nextCursor});

  const CommunityFeed.empty() : posts = const [], nextCursor = null;

  final List<CommunityPost> posts;
  final String? nextCursor;

  bool get hasMore => nextCursor != null;

  factory CommunityFeed.fromJson(Map<String, dynamic> json) => CommunityFeed(
    posts:
        (json['posts'] as List<dynamic>? ?? const [])
            .map((p) => CommunityPost.fromJson(p as Map<String, dynamic>))
            .toList(),
    nextCursor: json['nextCursor'] as String?,
  );
}

/// Why somebody is reporting something. Matches the API's enum exactly.
enum ReportReason {
  spam('spam', 'Spam'),
  abuse('abuse', 'Abuse'),
  hate('hate', 'Hate speech'),
  harassment('harassment', 'Harassment'),
  violence('violence', 'Violence'),
  illegal('illegal', 'Something illegal'),
  other('other', 'Something else');

  const ReportReason(this.wire, this.label);

  final String wire;
  final String label;
}
