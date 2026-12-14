// ignore_for_file: prefer_initializing_formals

import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:dio/dio.dart';

import '../storage/token_storage.dart';
import 'api_exception.dart';
import 'revalidation_store.dart';
import 'server_events.dart';

/// Did this transport failure mean the supporter has no usable connection?
///
/// A top-level function rather than a branch inside `_send`, so it can be tested without a
/// socket. Getting it wrong is invisible in use: the app still shows *an* error state, just
/// the wrong one, with the wrong advice.
///
/// It used to be a refused connection or a connect timeout, and nothing else. That misses
/// the case this app exists for. **A congested stadium network does not refuse connections
/// — it opens one and then crawls**, which arrives twenty seconds later as a receive
/// timeout. Thirty thousand people on one cell at kick-off means the dominant failure was
/// the one being reported as "something went wrong", which explains nothing and suggests
/// nothing, when "no connection" was both true and actionable.
///
/// A captive portal — stadium wifi, a café, a hotel — is the same story from the other end.
/// It intercepts TLS, so it surfaces as a handshake or certificate failure rather than
/// anything network-shaped, and the supporter needs to be told to check their connection
/// rather than that the club's app is broken.
bool isTransportOffline(DioException e) {
  switch (e.type) {
    case DioExceptionType.connectionError:
    case DioExceptionType.connectionTimeout:
    case DioExceptionType.sendTimeout:
    case DioExceptionType.receiveTimeout:
    case DioExceptionType.badCertificate:
      return true;
    default:
      // `unknown` carries whatever the platform threw. TlsException covers both handshake
      // and certificate failures, which is the captive-portal case.
      final inner = e.error;
      return inner is SocketException ||
          inner is TlsException ||
          inner is HttpException;
  }
}

/// HTTP client for the Sakhnin API.
///
/// Two behaviours matter here:
///
/// 1. **Transparent refresh.** A 401 triggers one refresh attempt and one replay of the
///    original request. Only one refresh runs at a time — without that lock, five
///    parallel requests hitting a stale token would fire five refreshes, and since the
///    API rotates refresh tokens and revokes the family on reuse, four of them would look
///    like token theft and log the user out.
///
/// 2. **Offline is a first-class outcome**, not an unhandled exception. A connection
///    failure becomes ApiErrorCode.offline so the UI can show the offline state rather
///    than an error dialog that blames the user.
///
/// 3. **An unchanged answer costs no body.** A GET the API answered with an ETag is asked
///    for again with If-None-Match, and a 304 Not Modified returns the answer already held
///    (RevalidationStore).
class ApiClient {
  ApiClient({required String baseUrl, required TokenStorage storage, Dio? dio})
    : _storage = storage,
      _dio = dio ?? Dio() {
    _dio.options
      ..baseUrl = '$baseUrl/api/v1'
      ..connectTimeout = const Duration(seconds: 10)
      ..receiveTimeout = const Duration(seconds: 20)
      ..headers['Content-Type'] = 'application/json'
      // Do not throw on non-2xx; errors are converted deliberately below.
      ..validateStatus = (_) => true;
  }

  final Dio _dio;
  final TokenStorage _storage;
  final RevalidationStore _revalidation = RevalidationStore();

  /// How long a live connection may stay silent before it is taken for dead. The API sends
  /// a heartbeat every 25 seconds.
  static const eventStreamIdleTimeout = Duration(seconds: 70);

  /// Guards concurrent refreshes. See the note above on family revocation.
  Future<bool>? _refreshInFlight;

  /// Called when refresh fails — the session is unrecoverable and the app must sign out.
  void Function()? onSessionExpired;

  /// `headers` exists for the two things that genuinely need it, and both are cases where
  /// dropping the header quietly changes what the request means:
  ///
  /// - **Idempotency-Key** on checkout. A replay has to reach the server carrying the same
  ///   one, or it becomes a second order.
  /// - **X-Basket-Token** on the shop. Without it a signed-out supporter's basket is not
  ///   theirs, it is nobody's.
  ///
  /// Available on every verb rather than only POST, because the basket is *read* far more
  /// often than it is written.
  Future<T> get<T>(
    String path, {
    bool authenticated = true,
    Map<String, String>? headers,
  }) => _send<T>('GET', path, authenticated: authenticated, headers: headers);

  Future<T> delete<T>(
    String path, {
    bool authenticated = true,
    Map<String, String>? headers,
  }) =>
      _send<T>('DELETE', path, authenticated: authenticated, headers: headers);

  Future<T> patch<T>(
    String path, {
    Object? body,
    bool authenticated = true,
    Map<String, String>? headers,
  }) => _send<T>(
    'PATCH',
    path,
    body: body,
    authenticated: authenticated,
    headers: headers,
  );

  Future<T> post<T>(
    String path, {
    Object? body,
    bool authenticated = true,
    Map<String, String>? headers,
  }) => _send<T>(
    'POST',
    path,
    body: body,
    authenticated: authenticated,
    headers: headers,
  );

  /// A whole-record replace. Only the club admin's editors use it: the API's article,
  /// product and video edits are PUTs, and an omitted field there means "cleared".
  Future<T> put<T>(
    String path, {
    Object? body,
    bool authenticated = true,
    Map<String, String>? headers,
  }) => _send<T>(
    'PUT',
    path,
    body: body,
    authenticated: authenticated,
    headers: headers,
  );

  /// The server-sent events at [path], as they arrive.
  ///
  /// First a [ServerEvent.open] once the stream is open, then each event the server sends.
  /// The stream ends when the server closes it, and fails as any request does, with an
  /// [ApiException]: offline, too, after [idleTimeout] without a byte, which is how a dead
  /// connection looks from the phone. Cancelling the subscription closes the connection.
  Stream<ServerEvent> events(
    String path, {
    Duration idleTimeout = eventStreamIdleTimeout,
  }) async* {
    final cancel = CancelToken();
    try {
      final Response<ResponseBody> response;
      try {
        response = await _dio.get<ResponseBody>(
          path,
          options: Options(
            responseType: ResponseType.stream,
            headers: {'Accept': 'text/event-stream'},
            // Dio applies this to the wait for the headers and then to every gap between
            // two chunks, which on an event stream is the silence between heartbeats: the
            // usual twenty seconds would drop a healthy connection in every quiet spell.
            receiveTimeout: idleTimeout,
          ),
          cancelToken: cancel,
        );
      } on DioException catch (e) {
        throw _transportFailure(e);
      }

      final status = response.statusCode ?? 500;
      final stream = response.data?.stream;
      if (status >= 400 || stream == null) {
        throw ApiException(
          status == 404 ? ApiErrorCode.notFound : ApiErrorCode.internal,
          'The live connection was refused.',
        );
      }

      yield const ServerEvent(ServerEvent.open, '');
      yield* stream
          .cast<List<int>>()
          .transform(utf8.decoder)
          .transform(const LineSplitter())
          .transform(const ServerEventParser())
          .handleError(
            (Object e) => throw _transportFailure(e as DioException),
            test: (e) => e is DioException,
          );
    } finally {
      cancel.cancel();
    }
  }

  /// A request that never got an answer, as the app's own failure: offline when the
  /// connection was the problem (see [isTransportOffline]).
  static ApiException _transportFailure(DioException e) => isTransportOffline(e)
      ? const ApiException(
          ApiErrorCode.offline,
          'No connection. Check your network and try again.',
        )
      : const ApiException(ApiErrorCode.internal, 'Something went wrong.');

  Future<T> _send<T>(
    String method,
    String path, {
    Object? body,
    bool authenticated = true,
    bool isRetry = false,
    Map<String, String>? headers,
  }) async {
    Response<dynamic> response;
    // A GET answered before with an ETag asks whether it changed.
    final known = method == 'GET' ? _revalidation.lookup(path) : null;

    try {
      response = await _dio.request<dynamic>(
        path,
        data: body,
        options: Options(
          method: method,
          headers: {
            if (authenticated) ...await _authHeader(),
            if (known != null) 'If-None-Match': known.etag,
            ...?headers,
          },
        ),
      );
    } on DioException catch (e) {
      throw _transportFailure(e);
    }

    final status = response.statusCode ?? 500;

    // Not modified: the answer already held is still the answer.
    if (status == 304 && known != null) return known.data as T;

    if (status == 401 && authenticated && !isRetry) {
      final refreshed = await _refreshOnce();
      if (refreshed) {
        return _send<T>(
          method,
          path,
          body: body,
          authenticated: true,
          isRetry: true,
          // Carried through the refresh replay. Dropping it here would turn one checkout
          // into two orders the moment an access token happened to expire mid-purchase.
          headers: headers,
        );
      }
      onSessionExpired?.call();
      throw const ApiException(
        ApiErrorCode.authenticationRequired,
        'Your session has ended. Please sign in again.',
      );
    }

    if (status >= 400) {
      final error = (response.data is Map)
          ? (response.data as Map)['error'] as Map<String, dynamic>?
          : null;
      final wireCode = error?['code'] as String?;
      throw ApiException(
        ApiErrorCode.fromWire(wireCode),
        (error?['message'] as String?) ?? 'Something went wrong.',
        wireCode: wireCode,
      );
    }

    if (method == 'GET') {
      _revalidation.remember(
        path,
        response.headers.value('etag'),
        response.data,
      );
    }
    return response.data as T;
  }

  Future<Map<String, String>> _authHeader() async {
    final token = await _storage.readAccessToken();
    return token == null ? {} : {'Authorization': 'Bearer $token'};
  }

  Future<bool> _refreshOnce() {
    // Share the in-flight refresh rather than starting a second one.
    return _refreshInFlight ??= _doRefresh().whenComplete(
      () => _refreshInFlight = null,
    );
  }

  Future<bool> _doRefresh() async {
    final refreshToken = await _storage.readRefreshToken();
    if (refreshToken == null) return false;

    try {
      final response = await _dio.post<dynamic>(
        '/auth/refresh',
        data: {'refreshToken': refreshToken},
      );
      if ((response.statusCode ?? 500) >= 400) return false;

      final data = response.data as Map<String, dynamic>;
      await _storage.save(
        accessToken: data['accessToken'] as String,
        refreshToken: data['refreshToken'] as String,
      );
      return true;
    } catch (_) {
      return false;
    }
  }
}
