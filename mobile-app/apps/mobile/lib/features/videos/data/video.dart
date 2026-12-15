import '../../../core/media/remote_image.dart';

/// One of the club's videos, as `GET /videos` and `GET /videos/:id` describe it.
class Video {
  const Video({
    required this.id,
    required this.title,
    required this.sourceUrl,
    required this.duration,
    required this.publishedAt,
    required this.locale,
    required this.isFallbackLocale,
    this.description,
    this.thumbnail,
    this.isFeatured = false,
  });

  final String id;
  final String title;
  final String? description;

  /// HTTPS: an MP4 file or an HLS playlist, which the platform's own player plays, or a
  /// YouTube video ([youTubeId]), as every highlight read from the club website is, which
  /// plays in the app in YouTube's embedded player.
  final String sourceUrl;

  /// The picture and its alternative text, together. Null is normal: the club often has
  /// no picture for a clip, and the app draws the horse instead.
  final RemoteImage? thumbnail;

  /// The length the club recorded. Shown on the card before anything has loaded; the
  /// player shows the stream's own once it knows it.
  ///
  /// Null when none was recorded, which is common for the website's highlights: the card
  /// then shows no length rather than a made-up one.
  final Duration? duration;

  final DateTime publishedAt;
  final bool isFeatured;

  /// The locale actually served. When it differs from what was asked for, the player
  /// says so, as the news does.
  final String locale;
  final bool isFallbackLocale;

  /// The YouTube video this is, or null when it is a stream the platform's player plays.
  String? get youTubeId => youTubeVideoId(sourceUrl);

  /// Whether the link is to YouTube at all, with a video the app can read in it or not.
  ///
  /// One with no video in it ([youTubeId] null) is no stream either: the platform's player
  /// would fail at a web page and blame the connection.
  bool get isOnYouTube => isYouTubeLink(sourceUrl);

  static Video fromJson(Map<String, dynamic> json) {
    final seconds = (json['durationSeconds'] as num?)?.toInt();
    return Video(
      id: json['id'] as String,
      title: json['title'] as String,
      description: json['description'] as String?,
      sourceUrl: json['sourceUrl'] as String,
      thumbnail: RemoteImage.fromJson(
        json['thumbnail'] as Map<String, dynamic>?,
      ),
      // Zero is no length too: the API stores only a positive one, and a card reading
      // "0:00" would say the video is empty.
      duration: seconds != null && seconds > 0
          ? Duration(seconds: seconds)
          : null,
      publishedAt: DateTime.parse(json['publishedAt'] as String),
      isFeatured: json['isFeatured'] as bool? ?? false,
      locale: json['locale'] as String,
      isFallbackLocale: json['isFallbackLocale'] as bool? ?? false,
    );
  }
}

/// The video's id in a YouTube link, or null for any other address.
///
/// Every shape the website's editors and the club's admins paste: `youtube.com/watch?v=`
/// (with or without a slash after `watch`), `youtu.be/`, and the `/shorts/`, `/embed/`,
/// `/live/`, `/v/` and `/e/` paths, on the www., m., music. and nocookie hosts.
///
/// The API's rule (club-site.mapping.ts, `youtubeVideoId`) decides which of the website's
/// highlights are imported, and stores each as a plain `watch?v=` link, which both rules
/// read. This one also reads the music. host, `/watch/` and `/e/`, which a link typed into
/// the admin form may use.
String? youTubeVideoId(String url) {
  final uri = Uri.tryParse(url);
  if (uri == null || !(uri.scheme == 'https' || uri.scheme == 'http')) {
    return null;
  }
  final host = uri.host.toLowerCase().replaceFirst(
    RegExp(r'^(www|m|music)\.'),
    '',
  );
  // Without the empty segments a trailing slash leaves, `/watch/` reads as `/watch`.
  final path = [
    for (final segment in uri.pathSegments)
      if (segment.isNotEmpty) segment,
  ];
  final id = switch ((host, path)) {
    ('youtu.be', [final id, ...]) => id,
    ('youtube.com' || 'youtube-nocookie.com', ['watch']) => _query(uri, 'v'),
    (
      'youtube.com' || 'youtube-nocookie.com',
      ['embed' || 'shorts' || 'live' || 'v' || 'e', final id, ...],
    ) =>
      id,
    _ => null,
  };
  return id != null && RegExp(r'^[A-Za-z0-9_-]{11}$').hasMatch(id) ? id : null;
}

/// Whether a link is to YouTube — youtube.com and its subdomains, youtu.be, or YouTube's
/// no-cookie host — whether or not [youTubeVideoId] can read a video in it.
bool isYouTubeLink(String url) {
  final uri = Uri.tryParse(url);
  if (uri == null || !(uri.scheme == 'https' || uri.scheme == 'http')) {
    return false;
  }
  final host = uri.host.toLowerCase();
  return const [
    'youtube.com',
    'youtu.be',
    'youtube-nocookie.com',
  ].any((domain) => host == domain || host.endsWith('.$domain'));
}

/// A parameter of the link's query, or null. Null too when it is not readable text: Dart
/// throws on a malformed one (`?v=%FF`), and a pasted link must not break the screen.
String? _query(Uri uri, String name) {
  try {
    return uri.queryParameters[name];
  } on FormatException {
    return null;
  }
}
