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

  /// HTTPS, an MP4 file or an HLS playlist. The API refuses anything else.
  final String sourceUrl;

  /// The picture and its alternative text, together. Null is normal: the club often has
  /// no picture for a clip, and the app draws the horse instead.
  final RemoteImage? thumbnail;

  /// The length the club recorded. Shown on the card before anything has loaded; the
  /// player shows the stream's own once it knows it.
  final Duration duration;

  final DateTime publishedAt;
  final bool isFeatured;

  /// The locale actually served. When it differs from what was asked for, the player
  /// says so, as the news does.
  final String locale;
  final bool isFallbackLocale;

  static Video fromJson(Map<String, dynamic> json) => Video(
    id: json['id'] as String,
    title: json['title'] as String,
    description: json['description'] as String?,
    sourceUrl: json['sourceUrl'] as String,
    thumbnail: RemoteImage.fromJson(json['thumbnail'] as Map<String, dynamic>?),
    duration: Duration(seconds: (json['durationSeconds'] as num).toInt()),
    publishedAt: DateTime.parse(json['publishedAt'] as String),
    isFeatured: json['isFeatured'] as bool? ?? false,
    locale: json['locale'] as String,
    isFallbackLocale: json['isFallbackLocale'] as bool? ?? false,
  );
}
