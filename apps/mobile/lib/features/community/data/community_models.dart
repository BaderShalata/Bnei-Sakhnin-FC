import '../../../l10n/app_localizations.dart';

/// A photo on a post: the club's posts may carry one.
class PostImage {
  const PostImage({required this.url, this.altText});

  final String url;

  /// What the photo shows, for screen readers.
  final String? altText;

  static PostImage? fromJson(Object? json) => switch (json) {
    {'url': final String url} => PostImage(
      url: url,
      altText: (json as Map<String, dynamic>)['altText'] as String?,
    ),
    _ => null,
  };
}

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
    this.image,
  });

  final String id;
  final String body;
  final String authorId;
  final String authorName;
  final DateTime createdAt;
  final int likeCount;
  final int commentCount;
  final PostImage? image;

  /// Whether *this* supporter has liked it. Drives the filled heart, and the toggle needs it
  /// to be right or the first tap does the opposite of what the icon promised.
  final bool likedByMe;

  final bool pinned;

  /// Posted by the club. Drives the badge — supporters need to be able to tell an
  /// announcement from an opinion at a glance.
  final bool isOfficial;

  /// Written by the caller, so the app can offer delete without asking the server again.
  final bool mine;

  /// The name to show. Empty when the API sent no author name — a nameless post reads as
  /// broken software, so it falls back to "Supporter". The sentence lives in the .arb files
  /// rather than here: a string baked into the model reaches an Arabic screen in English.
  ///
  /// The club's own posts carry the club's name, not the account of whoever on the staff
  /// wrote them: an announcement speaks for the club.
  String displayAuthorName(AppLocalizations l10n) => isOfficial
      ? l10n.appTitle
      : authorName.isEmpty
      ? l10n.postAuthorSupporter
      : authorName;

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
    image: image,
  );

  factory CommunityPost.fromJson(Map<String, dynamic> json) {
    final author = json['author'] as Map<String, dynamic>? ?? const {};
    return CommunityPost(
      id: json['id'] as String,
      body: json['body'] as String,
      authorId: author['id'] as String? ?? '',
      // Left empty when the API sends no name; `displayAuthorName` supplies the translated
      // "Supporter" at the point where there is a locale to translate it into.
      authorName: author['name'] as String? ?? '',
      createdAt: DateTime.parse(json['createdAt'] as String),
      likeCount: json['likeCount'] as int? ?? 0,
      commentCount: json['commentCount'] as int? ?? 0,
      likedByMe: json['likedByMe'] as bool? ?? false,
      pinned: json['pinned'] as bool? ?? false,
      isOfficial: json['isOfficial'] as bool? ?? false,
      mine: json['mine'] as bool? ?? false,
      image: PostImage.fromJson(json['image']),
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

  /// The name to show, with the translated "Supporter" standing in for a missing one.
  String displayAuthorName(AppLocalizations l10n) =>
      authorName.isEmpty ? l10n.postAuthorSupporter : authorName;

  factory CommunityComment.fromJson(Map<String, dynamic> json) {
    final author = json['author'] as Map<String, dynamic>? ?? const {};
    return CommunityComment(
      id: json['id'] as String,
      body: json['body'] as String,
      authorId: author['id'] as String? ?? '',
      authorName: author['name'] as String? ?? '',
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
    comments: (json['comments'] as List<dynamic>? ?? const [])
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
    posts: (json['posts'] as List<dynamic>? ?? const [])
        .map((p) => CommunityPost.fromJson(p as Map<String, dynamic>))
        .toList(),
    nextCursor: json['nextCursor'] as String?,
  );
}

/// Why somebody is reporting something. Matches the API's enum exactly.
///
/// `wire` is the value the API validates against and is never shown to anybody. The words a
/// supporter reads live in the .arb files, because a reporting sheet is exactly where an
/// untranslated English list would stop somebody reporting at all.
enum ReportReason {
  spam('spam'),
  abuse('abuse'),
  hate('hate'),
  harassment('harassment'),
  violence('violence'),
  illegal('illegal'),
  other('other');

  const ReportReason(this.wire);

  final String wire;
}

extension ReportReasonLabel on ReportReason {
  String label(AppLocalizations l10n) => switch (this) {
    ReportReason.spam => l10n.postReportSpam,
    ReportReason.abuse => l10n.postReportAbuse,
    ReportReason.hate => l10n.postReportHate,
    ReportReason.harassment => l10n.postReportHarassment,
    ReportReason.violence => l10n.postReportViolence,
    ReportReason.illegal => l10n.postReportIllegal,
    ReportReason.other => l10n.postReportOther,
  };
}

/// The outcome of an appeal a supporter has filed.
enum AppealStatus {
  open,
  upheld,
  overturned;

  static AppealStatus fromWire(String v) => switch (v) {
    'upheld' => AppealStatus.upheld,
    'overturned' => AppealStatus.overturned,
    _ => AppealStatus.open,
  };
}

/// A moderation decision that targeted the supporter, with any appeal they filed against
/// it. This is the honest version of content silently disappearing: what was decided,
/// why, and — once they appeal — what the answer was.
class AppealableDecision {
  const AppealableDecision({
    required this.moderationEventId,
    required this.action,
    required this.reason,
    required this.decidedAt,
    required this.appeal,
  });

  final String moderationEventId;

  /// hide, remove, or suspend — the only decisions that can be appealed.
  final String action;
  final String reason;
  final DateTime decidedAt;

  /// Null until the supporter files one.
  final MyAppeal? appeal;

  factory AppealableDecision.fromJson(Map<String, dynamic> json) =>
      AppealableDecision(
        moderationEventId: json['moderationEventId'] as String,
        action: json['action'] as String,
        reason: json['reason'] as String,
        decidedAt: DateTime.parse(json['decidedAt'] as String),
        appeal: json['appeal'] == null
            ? null
            : MyAppeal.fromJson(json['appeal'] as Map<String, dynamic>),
      );
}

class MyAppeal {
  const MyAppeal({
    required this.id,
    required this.status,
    required this.body,
    required this.decisionNote,
    required this.createdAt,
  });

  final String id;
  final AppealStatus status;
  final String body;

  /// The moderator's reply, once decided. Null while open.
  final String? decisionNote;
  final DateTime createdAt;

  factory MyAppeal.fromJson(Map<String, dynamic> json) => MyAppeal(
    id: json['id'] as String,
    status: AppealStatus.fromWire(json['status'] as String),
    body: json['body'] as String,
    decisionNote: json['decisionNote'] as String?,
    createdAt: DateTime.parse(json['createdAt'] as String),
  );
}
