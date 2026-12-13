import 'dart:convert';
import 'dart:io';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:path_provider/path_provider.dart';

/// The phone's one store of API answers, shared by every repository that keeps them.
final responseStoreProvider = Provider<ResponseStore>((ref) => ResponseStore());

/// An API answer kept on the phone, with the moment it stops being trustworthy.
class CachedResponse {
  const CachedResponse({
    required this.body,
    required this.fetchedAt,
    required this.validUntil,
  });

  /// The decoded JSON exactly as the API sent it.
  final Object? body;
  final DateTime fetchedAt;
  final DateTime validUntil;

  /// Whether it can stand in for the API at [now].
  ///
  /// A clock set back to before the answer was fetched makes it stale too: the times it
  /// was judged by can no longer be trusted.
  bool isFreshAt(DateTime now) =>
      now.isBefore(validUntil) &&
      !now.isBefore(fetchedAt.subtract(const Duration(minutes: 5)));
}

/// Answers from the API kept on the phone, so a screen opened again shows what it showed
/// last time without asking the server. The club's API then hears from each supporter
/// once per change — a new fixture, a final whistle — rather than once per visit.
///
/// One JSON file per key in the app's cache folder. The system may empty that folder when
/// the phone runs short of space, so a missing or unreadable entry is simply not cached;
/// nothing here is the only copy of anything.
class ResponseStore {
  ResponseStore({Future<Directory> Function()? directory})
    : _directory = directory ?? _defaultDirectory;

  final Future<Directory> Function() _directory;
  Directory? _dir;

  static Future<Directory> _defaultDirectory() async =>
      Directory('${(await getApplicationCacheDirectory()).path}/responses');

  Future<File> _file(String key) async {
    final dir = _dir ??= await _directory();
    if (!await dir.exists()) await dir.create(recursive: true);
    final safe = key.replaceAll(RegExp(r'[^a-zA-Z0-9._-]'), '_');
    return File('${dir.path}${Platform.pathSeparator}$safe.json');
  }

  Future<CachedResponse?> read(String key) async {
    try {
      final file = await _file(key);
      if (!await file.exists()) return null;
      final json =
          jsonDecode(await file.readAsString()) as Map<String, dynamic>;
      return CachedResponse(
        body: json['body'],
        fetchedAt: DateTime.parse(json['fetchedAt'] as String),
        validUntil: DateTime.parse(json['validUntil'] as String),
      );
    } catch (_) {
      // A file from an older build, or one cut short by a crash: a miss, not an error.
      return null;
    }
  }

  Future<void> write(
    String key,
    Object? body, {
    required DateTime fetchedAt,
    required DateTime validUntil,
  }) async {
    try {
      final file = await _file(key);
      // Written beside the entry and then moved over it, so a reader never meets half a
      // file.
      final partial = File('${file.path}.partial');
      await partial.writeAsString(
        jsonEncode({
          'body': body,
          'fetchedAt': fetchedAt.toUtc().toIso8601String(),
          'validUntil': validUntil.toUtc().toIso8601String(),
        }),
        flush: true,
      );
      await partial.rename(file.path);
    } catch (_) {
      // A cache that cannot be written costs one request next time, nothing more.
    }
  }

  /// Forgets every entry whose key starts with [prefix].
  Future<void> clear(String prefix) async {
    try {
      final dir = _dir ??= await _directory();
      if (!await dir.exists()) return;
      final safe = prefix.replaceAll(RegExp(r'[^a-zA-Z0-9._-]'), '_');
      await for (final entity in dir.list()) {
        final name = entity.uri.pathSegments.last;
        if (entity is File && name.startsWith(safe)) await entity.delete();
      }
    } catch (_) {}
  }
}
