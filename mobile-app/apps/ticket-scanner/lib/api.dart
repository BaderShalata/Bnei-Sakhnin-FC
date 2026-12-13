import 'dart:io';

import 'package:dio/dio.dart';

import 'manifest.dart';
import 'scan_queue.dart';

class ScannerApiException implements Exception {
  const ScannerApiException(this.message, {this.offline = false});
  final String message;
  final bool offline;

  @override
  String toString() => message;
}

/// What the server said about one reconciled scan.
class SyncResult {
  const SyncResult({required this.clientScanId, required this.result, this.conflictGate});

  final String clientScanId;
  final String result;

  /// Where the ticket was first used, when the server disagreed with this gate.
  final String? conflictGate;

  bool get conflicted => conflictGate != null || result == 'already_used';
}

/// The scanner's connection to the club.
///
/// Two credentials on every request, and they answer different questions. The bearer token
/// says who is operating the scanner; `X-Scanner-Device` says which scanner. Neither
/// substitutes for the other — turnstile staff share a small number of accounts, so revoking
/// an account to deal with one lost handset would close every gate at once.
class ScannerApi {
  ScannerApi({required String baseUrl, Dio? dio}) : _dio = dio ?? Dio() {
    _dio.options
      ..baseUrl = '$baseUrl/api/v1'
      // Short, and deliberately so. A gate does not wait: if the network is slow enough to
      // matter, the answer is to fall back to the manifest, not to hold up a queue.
      ..connectTimeout = const Duration(seconds: 4)
      ..receiveTimeout = const Duration(seconds: 6)
      ..headers['Content-Type'] = 'application/json'
      ..validateStatus = (_) => true;
  }

  final Dio _dio;

  String? _accessToken;
  String? _deviceToken;

  void useCredentials({required String accessToken, required String deviceToken}) {
    _accessToken = accessToken;
    _deviceToken = deviceToken;
  }

  Map<String, String> get _headers => {
    if (_accessToken != null) 'Authorization': 'Bearer $_accessToken',
    if (_deviceToken != null) 'X-Scanner-Device': _deviceToken!,
  };

  /// Sign in a member of turnstile staff. Returns the access token.
  Future<String> signIn(String email, String password) async {
    final response = await _send(
      () => _dio.post<dynamic>(
        '/auth/login',
        data: {'email': email, 'password': password},
      ),
    );
    final data = response.data;
    if (data is! Map || data['accessToken'] is! String) {
      throw const ScannerApiException('The server sent a sign-in response we cannot read.');
    }
    _accessToken = data['accessToken'] as String;
    return _accessToken!;
  }

  Future<List<({String id, String label})>> upcomingMatches() async {
    final response = await _send(
      () => _dio.get<dynamic>('/football/fixtures', queryParameters: {'locale': 'en', 'limit': 10}),
    );
    final data = response.data;
    if (data is! List) return const [];
    return data.map((raw) {
      final m = raw as Map<String, dynamic>;
      final home = (m['homeTeam'] as Map<String, dynamic>)['shortName'];
      final away = (m['awayTeam'] as Map<String, dynamic>)['shortName'];
      return (id: m['id'] as String, label: '$home v $away');
    }).toList();
  }

  Future<Manifest> downloadManifest(String matchId) async {
    final response = await _send(
      () => _dio.get<dynamic>('/scan/manifest/$matchId', options: Options(headers: _headers)),
    );
    final data = response.data;
    if (data is! Map<String, dynamic>) {
      throw const ScannerApiException('The manifest could not be read.');
    }
    return Manifest.fromJson(data);
  }

  /// Scan online. Returns the server's outcome verbatim.
  Future<({String result, String? gate, String? usedAt})> scan({
    required String token,
    required String matchId,
    String? gate,
  }) async {
    final response = await _send(
      () => _dio.post<dynamic>(
        '/scan',
        data: {'token': token, 'matchId': matchId, if (gate != null) 'gate': gate},
        options: Options(headers: _headers),
      ),
    );
    final data = response.data;
    if (data is! Map) throw const ScannerApiException('The gate response could not be read.');
    return (
      result: data['result'] as String,
      gate: data['gate'] as String?,
      usedAt: data['usedAt'] as String?,
    );
  }

  /// Let somebody in that the gate refused. Requires `ticket.override`, which the shared
  /// steward account deliberately does not hold.
  Future<void> override({
    required String matchId,
    required String reason,
    String? gate,
  }) async {
    await _send(
      () => _dio.post<dynamic>(
        '/scan/override',
        data: {'matchId': matchId, 'reason': reason, if (gate != null) 'gate': gate},
        options: Options(headers: _headers),
      ),
    );
  }

  /// Upload scans made with no network.
  ///
  /// Safe to call with the same batch twice: each scan carries the device's own id, and a
  /// scan already recorded comes back with what was decided the first time.
  Future<List<SyncResult>> sync(String matchId, List<QueuedScan> scans) async {
    if (scans.isEmpty) return const [];

    final response = await _send(
      () => _dio.post<dynamic>(
        '/scan/sync',
        data: {'matchId': matchId, 'scans': scans.map((s) => s.toWire()).toList()},
        options: Options(headers: _headers),
      ),
    );
    final data = response.data;
    if (data is! List) throw const ScannerApiException('The sync response could not be read.');

    return data.map((raw) {
      final m = raw as Map<String, dynamic>;
      final conflict = m['conflict'] as Map<String, dynamic>?;
      return SyncResult(
        clientScanId: m['clientScanId'] as String,
        result: m['result'] as String,
        conflictGate: conflict?['firstGate'] as String?,
      );
    }).toList();
  }

  /// One place where a transport failure becomes "offline" and a 4xx becomes a sentence.
  ///
  /// The distinction is the whole user interface at a gate: offline means fall back to the
  /// manifest and keep the queue moving, while a refusal means stop and fetch a supervisor.
  /// Collapsing them into one error would make a revoked device look like bad signal, and a
  /// steward would keep waving people through on a handset that should have stopped.
  Future<Response<dynamic>> _send(Future<Response<dynamic>> Function() request) async {
    Response<dynamic> response;
    try {
      response = await request();
    } on DioException catch (e) {
      if (_isTransportFailure(e)) {
        throw const ScannerApiException('No connection', offline: true);
      }
      throw const ScannerApiException('Something went wrong talking to the club.');
    }

    final status = response.statusCode ?? 500;
    if (status >= 400) {
      final data = response.data;
      final message = (data is Map && data['error'] is Map)
          ? (data['error'] as Map)['message'] as String?
          : null;
      // A 403 here is nearly always a revoked device or a scanner account without
      // `ticket.scan`, and both need a supervisor rather than another try.
      throw ScannerApiException(message ?? 'The club refused that request.');
    }
    return response;
  }

  static bool _isTransportFailure(DioException e) {
    switch (e.type) {
      case DioExceptionType.connectionError:
      case DioExceptionType.connectionTimeout:
      case DioExceptionType.sendTimeout:
      case DioExceptionType.receiveTimeout:
      case DioExceptionType.badCertificate:
        return true;
      default:
        final inner = e.error;
        // Stadium wifi with a captive portal intercepts TLS, which surfaces as a handshake
        // failure rather than as anything network-shaped.
        return inner is SocketException ||
            inner is TlsException ||
            inner is HttpException;
    }
  }
}
