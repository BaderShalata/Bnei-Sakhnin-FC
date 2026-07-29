/// An image served by the API: a signed URL and the alternative text that travels with it.
///
/// The two always arrive together, because an image without its alt text is an image a
/// supporter using a screen reader cannot perceive at all. Keeping them in one type makes
/// it awkward to render the picture and forget the description.
class RemoteImage {
  const RemoteImage({required this.url, this.altText});

  final String url;
  final String? altText;

  static RemoteImage? fromJson(Map<String, dynamic>? json) {
    if (json == null) return null;
    return RemoteImage(
      url: json['url'] as String,
      altText: json['altText'] as String?,
    );
  }
}
