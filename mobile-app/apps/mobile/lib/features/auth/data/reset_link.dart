/// Pulls the reset token out of whatever somebody pasted.
///
/// The email contains a link, not a bare code. On a phone that link usually opens the app
/// directly — but only once universal links and app links are configured against the club's
/// real domain, which needs DNS and a signed association file. Until then, and on any device
/// where the deep link does not fire, the way through is to copy something out of the email
/// and paste it here.
///
/// What gets pasted is unpredictable: the whole URL, the URL with a trailing full stop from
/// the end of a sentence, the token alone, the token with a stray space, or the link wrapped
/// in angle brackets by an email client. All of those are the same intent, and a field that
/// accepted only one of them would send somebody back to the inbox to try again.
///
/// Returns null when there is nothing token-shaped, so the caller can leave the button
/// disabled rather than sending the server something it will certainly refuse.
String? extractResetToken(String pasted) {
  final trimmed = pasted.trim();
  if (trimmed.isEmpty) return null;

  // A URL — the ordinary case. `Uri.tryParse` is lenient, so the query is read only when the
  // input genuinely looks like one, rather than treating any string with a "?" as a link.
  if (trimmed.contains('token=')) {
    final cleaned = trimmed.replaceAll(RegExp(r'^[<\s]+|[>\s.,;]+$'), '');
    final uri = Uri.tryParse(cleaned);
    final fromQuery = uri?.queryParameters['token'];
    if (fromQuery != null && fromQuery.isNotEmpty) return fromQuery;

    // A link the parser would not take — a mangled scheme, a line break the mail client
    // inserted. The token is still in there and is still the thing somebody meant to send.
    final match = RegExp(r'token=([A-Za-z0-9_\-]+)').firstMatch(cleaned);
    if (match != null) return match.group(1);
  }

  // A bare token. The API issues 32 random bytes as base64url, so anything shorter than this
  // is a fragment of one — usually half a line that got selected by accident.
  final bare = trimmed.replaceAll(RegExp(r'\s'), '');
  if (RegExp(r'^[A-Za-z0-9_\-]{20,}$').hasMatch(bare)) return bare;

  return null;
}
