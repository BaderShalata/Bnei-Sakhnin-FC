import 'dart:typed_data';

import 'package:dio/dio.dart';

import '../../../core/api/api_client.dart';
import 'admin_models.dart';

/// The API's ceiling, checked here too so an oversized photo fails at once rather than
/// after it has crossed the network.
const maxUploadBytes = 8 * 1024 * 1024;

enum UploadFailure {
  /// Not JPEG, PNG, WebP or AVIF — HEIC straight off an iPhone, say.
  unsupportedType,
  tooLarge,

  /// Storage refused the bytes, or the connection dropped while sending them.
  transferFailed,
}

class UploadException implements Exception {
  const UploadException(this.failure);

  final UploadFailure failure;

  @override
  String toString() => 'UploadException($failure)';
}

/// The real type of an image, read from its first bytes rather than from a file name.
///
/// The API sniffs again on confirmation and refuses a mismatch, so declaring the wrong type
/// here would only turn into a rejected upload after the transfer. Null for anything the
/// API does not accept.
String? sniffImageType(Uint8List bytes) {
  bool startsWith(List<int> magic, [int offset = 0]) {
    if (bytes.length < offset + magic.length) return false;
    for (var i = 0; i < magic.length; i++) {
      if (bytes[offset + i] != magic[i]) return false;
    }
    return true;
  }

  if (startsWith([0xFF, 0xD8, 0xFF])) return 'image/jpeg';
  if (startsWith([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])) {
    return 'image/png';
  }
  // RIFF....WEBP
  if (startsWith([0x52, 0x49, 0x46, 0x46]) &&
      startsWith([0x57, 0x45, 0x42, 0x50], 8)) {
    return 'image/webp';
  }
  // ....ftypavif / ftypavis
  if (startsWith([0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69], 4)) {
    return 'image/avif';
  }
  return null;
}

/// Puts a photo in the club's storage, in the API's three steps.
///
/// Each step fails differently, which is why they stay visible: the API hands out a
/// short-lived upload link, the bytes go straight to storage (never through the API), and
/// the API then checks what actually arrived. Only that last step makes the picture usable.
/// A failure anywhere means nothing is attached, and the editor says so.
class MediaUploader {
  MediaUploader(this._api, {Dio? storage}) : _storage = storage ?? Dio();

  final ApiClient _api;

  /// A bare client for the storage link. Never the API's: that one would attach the
  /// signed-in staff member's token to a request bound for a bucket.
  final Dio _storage;

  /// [altText] is required by the API before a picture may be used, in at least one
  /// language; [altLocale] says which.
  Future<AdminImage> upload(
    Uint8List bytes, {
    required String altText,
    required String altLocale,
  }) async {
    final type = sniffImageType(bytes);
    if (type == null) {
      throw const UploadException(UploadFailure.unsupportedType);
    }
    if (bytes.length > maxUploadBytes) {
      throw const UploadException(UploadFailure.tooLarge);
    }

    final ticket = await _api.post<Map<String, dynamic>>(
      '/admin/media/upload-url',
      body: {'mimeType': type, 'sizeBytes': bytes.length},
    );
    final assetId = ticket['assetId'] as String;

    try {
      final put = await _storage.put<dynamic>(
        ticket['uploadUrl'] as String,
        data: Stream<List<int>>.value(bytes),
        options: Options(
          // The link is signed for exactly this type; anything else is refused.
          headers: {
            Headers.contentTypeHeader: type,
            Headers.contentLengthHeader: bytes.length,
          },
          validateStatus: (_) => true,
          sendTimeout: const Duration(minutes: 2),
        ),
      );
      final status = put.statusCode ?? 500;
      if (status < 200 || status >= 300) {
        throw const UploadException(UploadFailure.transferFailed);
      }
    } on DioException {
      throw const UploadException(UploadFailure.transferFailed);
    }

    final field = switch (altLocale) {
      'he' => 'altTextHe',
      'en' => 'altTextEn',
      _ => 'altTextAr',
    };
    final confirmed = await _api.post<Map<String, dynamic>>(
      '/admin/media/$assetId/confirm',
      body: {field: altText.trim()},
    );
    return AdminImage(
      id: confirmed['id'] as String,
      url: confirmed['url'] as String?,
      altText: altText.trim(),
    );
  }
}
