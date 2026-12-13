import 'package:flutter/widgets.dart';

import '../../l10n/app_localizations.dart';
import 'api_exception.dart';

/// Turns an API error into something the supporter can read.
///
/// The API's messages are English. That is correct for an API — they are for developers
/// and logs — but showing one to a supporter puts an English sentence inside an Arabic or
/// Hebrew screen. An RTL sweep caught exactly that: "An unexpected error occurred" sitting
/// in the middle of a Hebrew page.
///
/// The code is the contract, so the code is what gets translated. The server's own message
/// is used only for validation errors, where it carries specific detail no generic string
/// could replace ("Squad number 9 is already worn by …"), and where it is shown to staff
/// in the admin far more often than to a supporter.
extension ApiExceptionL10n on ApiException {
  String localizedMessage(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    return switch (code) {
      ApiErrorCode.offline => l10n.errorOffline,
      ApiErrorCode.notFound => l10n.errorNotFound,
      ApiErrorCode.rateLimited => l10n.errorRateLimited,
      ApiErrorCode.forbidden => l10n.errorForbidden,
      ApiErrorCode.authenticationRequired => l10n.errorSessionEnded,
      ApiErrorCode.validation => message,
      ApiErrorCode.internal => l10n.errorGeneric,
      _ => l10n.errorGeneric,
    };
  }
}
