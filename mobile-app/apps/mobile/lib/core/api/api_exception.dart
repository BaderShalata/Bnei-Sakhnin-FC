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
  /// A feature that exists but is not configured yet — wallet passes before the club's
  /// signing certificates arrive. Distinct from `internal` because it is not a fault and
  /// retrying will not help: the honest message is "not available yet", not "try again".
  unavailable,
  offline,
  internal;

  static ApiErrorCode fromWire(String? code) => switch (code) {
    'VALIDATION_ERROR' => ApiErrorCode.validation,
    'AUTHENTICATION_REQUIRED' => ApiErrorCode.authenticationRequired,
    'FORBIDDEN' => ApiErrorCode.forbidden,
    'NOT_FOUND' => ApiErrorCode.notFound,
    'CONFLICT' => ApiErrorCode.conflict,
    'RATE_LIMITED' => ApiErrorCode.rateLimited,
    'SERVICE_UNAVAILABLE' => ApiErrorCode.unavailable,
    // Google and Apple sign-in on a server with no Firebase project. Not a fault and not
    // worth retrying, which is exactly what `unavailable` means; folding it into `internal`
    // would offer a retry button for something only a deployment can change.
    'SOCIAL_SIGN_IN_UNAVAILABLE' => ApiErrorCode.unavailable,
    // Anything else — including codes added to the API after this was written — becomes
    // `internal`, which is retryable and says "something went wrong". That is the right
    // default for an unknown server-side failure, so a new code is safe by construction
    // rather than by remembering to come here.
    _ => ApiErrorCode.internal,
  };
}

class ApiException implements Exception {
  const ApiException(this.code, this.message, {this.wireCode});

  final ApiErrorCode code;
  final String message;

  /// The code exactly as the API sent it, or null when the request never got an answer.
  ///
  /// [code] folds every code this client has no member for into `internal`, which is the
  /// right default for anything shown generically. A feature that owns codes of its own —
  /// social sign-in's INVALID_SOCIAL_TOKEN and SOCIAL_EMAIL_REQUIRED, say — reads them here,
  /// rather than adding a member to the shared taxonomy for every endpoint's special case.
  final String? wireCode;

  /// True when retrying might plausibly succeed. Drives whether the UI offers a retry
  /// button — offering one for a validation error is noise.
  bool get isRetryable =>
      code == ApiErrorCode.offline ||
      code == ApiErrorCode.internal ||
      code == ApiErrorCode.rateLimited;

  @override
  String toString() => 'ApiException($code): $message';
}
