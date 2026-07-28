/// The error taxonomy from the API, mirrored on the client.
///
/// The client switches on `code`, never on `message` — messages are translated and will
/// change; codes are contract.
enum ApiErrorCode {
  validation,
  authenticationRequired,
  forbidden,
  notFound,
  conflict,
  rateLimited,
  offline,
  internal;

  static ApiErrorCode fromWire(String? code) => switch (code) {
        'VALIDATION_ERROR' => ApiErrorCode.validation,
        'AUTHENTICATION_REQUIRED' => ApiErrorCode.authenticationRequired,
        'FORBIDDEN' => ApiErrorCode.forbidden,
        'NOT_FOUND' => ApiErrorCode.notFound,
        'CONFLICT' => ApiErrorCode.conflict,
        'RATE_LIMITED' => ApiErrorCode.rateLimited,
        _ => ApiErrorCode.internal,
      };
}

class ApiException implements Exception {
  const ApiException(this.code, this.message);

  final ApiErrorCode code;
  final String message;

  /// True when retrying might plausibly succeed. Drives whether the UI offers a retry
  /// button — offering one for a validation error is noise.
  bool get isRetryable =>
      code == ApiErrorCode.offline ||
      code == ApiErrorCode.internal ||
      code == ApiErrorCode.rateLimited;

  @override
  String toString() => 'ApiException($code): $message';
}
