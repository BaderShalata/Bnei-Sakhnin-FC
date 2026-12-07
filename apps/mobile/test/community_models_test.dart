import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/features/community/data/community_models.dart';
import 'package:sakhnin_mobile/l10n/app_localizations.dart';

/// What the app believes about a post.
///
/// The failures worth testing here are the quiet ones: a missing `likedByMe` making the heart
/// lie about what a tap will do, a missing author name rendering a post that looks broken, and
/// a report reason that does not match what the API accepts.
void main() {
  Map<String, dynamic> postJson({Map<String, dynamic>? overrides}) => {
    'id': 'p1',
    'body': 'What a goal',
    'author': {'id': 'u1', 'name': 'Nour'},
    'createdAt': '2026-08-01T12:00:00.000Z',
    'likeCount': 3,
    'commentCount': 1,
    'likedByMe': false,
    'pinned': false,
    'isOfficial': false,
    'mine': false,
    ...?overrides,
  };

  group('a post', () {
    test("the club's own posts carry the club's name and their photo", () async {
      final l10n = await AppLocalizations.delegate.load(const Locale('ar'));
      final post = CommunityPost.fromJson(
        postJson(
          overrides: {
            'isOfficial': true,
            'author': {'id': 'staff-1', 'name': 'club.staff'},
            'image': {'url': 'https://cdn.test/p.jpg', 'altText': 'الجماهير'},
          },
        ),
      );
      // The staff member's account name stays out of sight: the club is speaking.
      expect(post.displayAuthorName(l10n), l10n.appTitle);
      expect(post.image!.url, 'https://cdn.test/p.jpg');
      expect(post.image!.altText, 'الجماهير');
      // A supporter's post keeps its author, and a post without a photo has none.
      final fan = CommunityPost.fromJson(postJson(overrides: {'image': null}));
      expect(fan.displayAuthorName(l10n), 'Nour');
      expect(fan.image, isNull);
      expect(post.copyWith(likeCount: 9).image!.url, post.image!.url);
    });

    test('reads the author out of the nested object', () {
      final post = CommunityPost.fromJson(postJson());

      expect(post.authorName, 'Nour');
      expect(post.authorId, 'u1');
    });

    test('falls back to "Supporter" rather than rendering nothing', () async {
      // A nameless post reads as broken software. The fallback is a translated string, so
      // the model leaves the name empty and the display getter supplies it — checked here
      // in Arabic, the primary locale.
      final post = CommunityPost.fromJson(
        postJson(overrides: {'author': <String, dynamic>{}}),
      );
      final l10n = await AppLocalizations.delegate.load(const Locale('ar'));

      expect(post.authorName, isEmpty);
      expect(post.displayAuthorName(l10n), l10n.postAuthorSupporter);
      expect(post.displayAuthorName(l10n), isNotEmpty);
    });

    test('defaults every flag to false rather than to true', () {
      // Each of these fails in the safe direction when a field goes missing: not liked, not
      // pinned, not official, not mine. `isOfficial` defaulting to true would put the club's
      // badge on a stranger's opinion.
      final post = CommunityPost.fromJson({
        'id': 'p1',
        'body': 'Hello',
        'author': {'id': 'u1', 'name': 'Nour'},
        'createdAt': '2026-08-01T12:00:00.000Z',
      });

      expect(post.likedByMe, isFalse);
      expect(post.pinned, isFalse);
      expect(post.isOfficial, isFalse);
      expect(post.mine, isFalse);
      expect(post.likeCount, 0);
    });

    test('copyWith changes only the like, for the optimistic update', () {
      final post = CommunityPost.fromJson(postJson());

      final liked = post.copyWith(likedByMe: true, likeCount: 4);

      expect(liked.likedByMe, isTrue);
      expect(liked.likeCount, 4);
      // Everything else survives, so an optimistic like cannot quietly drop the badge or the
      // comment count.
      expect(liked.body, post.body);
      expect(liked.commentCount, post.commentCount);
      expect(liked.isOfficial, post.isOfficial);
    });
  });

  group('a comment', () {
    test('knows whether it is a reply', () {
      final top = CommunityComment.fromJson({
        'id': 'c1',
        'body': 'Agreed',
        'author': {'id': 'u1', 'name': 'Nour'},
        'parentId': null,
        'createdAt': '2026-08-01T12:00:00.000Z',
        'mine': false,
      });
      final reply = CommunityComment.fromJson({
        'id': 'c2',
        'body': 'So do I',
        'author': {'id': 'u2', 'name': 'Ahmad'},
        'parentId': 'c1',
        'createdAt': '2026-08-01T12:01:00.000Z',
        'mine': false,
      });

      expect(top.isReply, isFalse);
      expect(reply.isReply, isTrue);
    });
  });

  group('a hidden post', () {
    test('carries the reason a moderator gave', () {
      // Only ever seen by the author. Making it vanish teaches nobody anything.
      final detail = PostDetail.fromJson({
        'post': postJson(),
        'comments': <dynamic>[],
        'hidden': true,
        'hiddenReason': 'Abusive language',
      });

      expect(detail.hidden, isTrue);
      expect(detail.hiddenReason, 'Abusive language');
    });

    test('is not hidden when the API says nothing', () {
      final detail = PostDetail.fromJson({
        'post': postJson(),
        'comments': <dynamic>[],
      });

      expect(detail.hidden, isFalse);
    });
  });

  group('the feed', () {
    test('reports whether there is more', () {
      final page = CommunityFeed.fromJson({
        'posts': [postJson()],
        'nextCursor': 'p1',
      });

      expect(page.hasMore, isTrue);
      expect(page.posts, hasLength(1));
    });

    test('is empty rather than broken when the API sends nothing', () {
      final page = CommunityFeed.fromJson({});

      expect(page.posts, isEmpty);
      expect(page.hasMore, isFalse);
    });
  });

  group('report reasons', () {
    test('every one sends a value the API accepts', () async {
      // The API validates against exactly this list. A mismatch would make reporting fail
      // with a validation error the supporter cannot act on.
      const accepted = {
        'spam',
        'abuse',
        'hate',
        'harassment',
        'violence',
        'illegal',
        'other',
      };
      // Every reason also has to read as something in the primary locale: an English list
      // in an Arabic reporting sheet is one nobody works their way through.
      final l10n = await AppLocalizations.delegate.load(const Locale('ar'));

      for (final reason in ReportReason.values) {
        expect(accepted, contains(reason.wire));
        expect(reason.label(l10n), isNotEmpty);
      }
    });
  });
}
