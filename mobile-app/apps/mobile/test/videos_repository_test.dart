import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/core/api/api_client.dart';
import 'package:sakhnin_mobile/core/api/api_exception.dart';
import 'package:sakhnin_mobile/core/storage/token_storage.dart';
import 'package:sakhnin_mobile/features/videos/data/video.dart';
import 'package:sakhnin_mobile/features/videos/data/videos_repository.dart';

/// The videos repository through the real client and a fake transport: what it asks the
/// API for, and what it makes of the answer.
class _Adapter implements HttpClientAdapter {
  _Adapter(this.respond);

  final ResponseBody Function(RequestOptions options) respond;
  final requests = <RequestOptions>[];

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    requests.add(options);
    return respond(options);
  }

  @override
  void close({bool force = false}) {}
}

/// Signed in, so a test can tell that the videos are asked for without the session.
class _SignedIn implements TokenStorage {
  @override
  Future<String?> readAccessToken() async => 'access-token';

  @override
  Future<String?> readRefreshToken() async => 'refresh-token';

  @override
  Future<void> save({
    required String accessToken,
    required String refreshToken,
  }) async {}

  @override
  Future<void> clear() async {}

  @override
  Future<String> deviceIdentifier() async => 'device-under-test';
}

ResponseBody _json(Object body, {int status = 200}) => ResponseBody.fromString(
  jsonEncode(body),
  status,
  headers: {
    Headers.contentTypeHeader: [Headers.jsonContentType],
  },
);

const _bunny = {
  'id': '24363632-d537-4224-bf4e-ab442d131ff1',
  'title': 'DEV DEMO: Big Buck Bunny — adaptive HLS stream',
  'description': 'A public test stream for development, not club footage.',
  'sourceUrl': 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
  'thumbnail': null,
  'durationSeconds': 635,
  'publishedAt': '2026-11-30T17:17:23.285Z',
  'isFeatured': true,
  'locale': 'en',
  'isFallbackLocale': false,
};

({VideosRepository repository, _Adapter adapter}) _repository(
  ResponseBody Function(RequestOptions options) respond,
) {
  final adapter = _Adapter(respond);
  final dio = Dio()..httpClientAdapter = adapter;
  return (
    repository: VideosRepository(
      ApiClient(baseUrl: 'http://api.test', storage: _SignedIn(), dio: dio),
    ),
    adapter: adapter,
  );
}

void main() {
  test(
    'asks for the videos in the reader\'s language, without the session',
    () async {
      final (:repository, :adapter) = _repository(
        (_) => _json({'items': [], 'nextCursor': null}),
      );

      await repository.fetch(locale: 'he');

      final uri = adapter.requests.single.uri;
      expect(uri.path, '/api/v1/videos');
      expect(uri.queryParameters, {'locale': 'he', 'limit': '20'});
      // Public, like the news: the session is not sent where it is not needed.
      expect(adapter.requests.single.headers['Authorization'], isNull);
    },
  );

  test('asks for the next page after the cursor', () async {
    final (:repository, :adapter) = _repository(
      (_) => _json({'items': [], 'nextCursor': null}),
    );

    await repository.fetch(locale: 'ar', cursor: 'c-1');

    expect(adapter.requests.single.uri.queryParameters['cursor'], 'c-1');
  });

  test(
    'reads a page: the length, the date, no picture, and the cursor',
    () async {
      final (:repository, adapter: _) = _repository(
        (_) => _json({
          'items': [_bunny],
          'nextCursor': 'next',
        }),
      );

      final page = await repository.fetch(locale: 'en');

      expect(page.hasMore, isTrue);
      expect(page.nextCursor, 'next');
      final video = page.items.single;
      expect(video.title, 'DEV DEMO: Big Buck Bunny — adaptive HLS stream');
      expect(video.duration, const Duration(minutes: 10, seconds: 35));
      expect(video.publishedAt, DateTime.utc(2026, 11, 30, 17, 17, 23, 285));
      expect(video.thumbnail, isNull);
      expect(video.isFeatured, isTrue);
      expect(video.sourceUrl, startsWith('https://'));
    },
  );

  test('a picture arrives with its alternative text', () async {
    final (:repository, adapter: _) = _repository(
      (_) => _json({
        'items': [
          {
            ..._bunny,
            'thumbnail': {
              'url': 'https://media.test/a.jpg',
              'altText': 'The goal',
            },
          },
        ],
        'nextCursor': null,
      }),
    );

    final video = (await repository.fetch(locale: 'en')).items.single;

    expect(video.thumbnail?.url, 'https://media.test/a.jpg');
    expect(video.thumbnail?.altText, 'The goal');
  });

  test('asks for one video by its id', () async {
    final (:repository, :adapter) = _repository((_) => _json(_bunny));

    final video = await repository.byId(_bunny['id']! as String, locale: 'ar');

    expect(adapter.requests.single.uri.path, '/api/v1/videos/${_bunny['id']}');
    expect(adapter.requests.single.uri.queryParameters, {'locale': 'ar'});
    expect(video.id, _bunny['id']);
  });

  test(
    'a missing video is the API\'s NOT_FOUND, as a code the screen can act on',
    () async {
      final (:repository, adapter: _) = _repository(
        (_) => _json({
          'error': {'code': 'NOT_FOUND', 'message': 'Video not found'},
        }, status: 404),
      );

      await expectLater(
        repository.byId('0193a5c0-0000-7000-8000-000000000000', locale: 'en'),
        throwsA(
          isA<ApiException>().having(
            (e) => e.code,
            'code',
            ApiErrorCode.notFound,
          ),
        ),
      );
    },
  );

  test(
    'a website highlight: no length, a YouTube address, and where it plays',
    () async {
      final (:repository, adapter: _) = _repository(
        (_) => _json({
          'items': [
            {
              ..._bunny,
              'sourceUrl': 'https://www.youtube.com/watch?v=Rpm1pksvWzA',
              'durationSeconds': null,
              'isFeatured': false,
            },
          ],
          'nextCursor': null,
        }),
      );

      final video = (await repository.fetch(locale: 'he')).items.single;

      // Read, not dropped: the website shows its highlights without a length.
      expect(video.duration, isNull);
      expect(video.youTubeId, 'Rpm1pksvWzA');
    },
  );

  test('a stream the platform plays is not taken for YouTube', () {
    final stream = Video.fromJson(_bunny);
    expect(stream.youTubeId, isNull);
    expect(stream.duration, const Duration(minutes: 10, seconds: 35));
    // A zero length is none, not "0:00".
    expect(Video.fromJson({..._bunny, 'durationSeconds': 0}).duration, isNull);
  });

  test('finds the video in every shape of YouTube link the website stores', () {
    const id = 'Rpm1pksvWzA';
    for (final link in [
      'https://www.youtube.com/watch?v=$id',
      'https://youtube.com/watch?v=$id&t=42s',
      'https://m.youtube.com/watch?v=$id',
      'https://youtu.be/$id',
      'https://youtu.be/$id?si=share',
      'https://www.youtube.com/shorts/$id',
      'https://www.youtube.com/embed/$id',
      'https://www.youtube.com/live/$id',
      'https://www.youtube-nocookie.com/embed/$id',
      // Shapes a link pasted into the admin form may take.
      'https://music.youtube.com/watch?v=$id&feature=share',
      'https://www.youtube.com/watch/?v=$id',
      'https://www.youtube.com/e/$id',
      'https://www.youtube.com/embed/$id/',
    ]) {
      expect(youTubeVideoId(link), id, reason: link);
    }
    for (final other in [
      'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
      'https://www.youtube.com/watch?v=short',
      'https://www.youtube.com/channel/UC123',
      'https://notyoutube.com/watch?v=$id',
      'https://vimeo.com/123456',
      'not a link',
      // Not readable text: Dart's own reading of it would throw.
      'https://www.youtube.com/watch?v=%FF',
    ]) {
      expect(youTubeVideoId(other), isNull, reason: other);
    }
  });

  test('tells a link to YouTube from a stream, a video in it or not', () {
    for (final link in [
      'https://www.youtube.com/watch?v=Rpm1pksvWzA',
      'https://youtu.be/Rpm1pksvWzA',
      'https://music.youtube.com/watch?v=Rpm1pksvWzA',
      'https://www.youtube-nocookie.com/embed/Rpm1pksvWzA',
      // No video the app can read: still not a stream for the platform's player.
      'https://www.youtube.com/@BneiSakhninFC',
      'https://www.youtube.com/playlist?list=PL0123456789',
    ]) {
      expect(isYouTubeLink(link), isTrue, reason: link);
    }
    for (final other in [
      'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
      'https://cdn.test/goal.mp4',
      'https://notyoutube.com/watch?v=Rpm1pksvWzA',
      'https://youtube.com.evil.test/watch?v=Rpm1pksvWzA',
      'not a link',
    ]) {
      expect(isYouTubeLink(other), isFalse, reason: other);
    }
  });
}
