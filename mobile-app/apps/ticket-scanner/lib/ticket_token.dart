import 'dart:convert';
import 'dart:typed_data';

import 'package:cryptography/cryptography.dart';

/// What a QR code carries, as this app sees it.
///
/// The scanner never learns who a ticket belongs to. It learns an opaque nonce, which match
/// the nonce is for, and when the token stops being valid — which is everything a gate needs
/// and nothing a lost handset could sell.
class TicketClaims {
  const TicketClaims({
    required this.nonce,
    required this.matchId,
    required this.expiresAt,
    required this.keyId,
  });

  final String nonce;
  final String matchId;
  final DateTime expiresAt;
  final String keyId;
}

/// Ed25519 public keys arrive from the API as SPKI PEM. The signature check wants the raw
/// 32 bytes.
///
/// An Ed25519 SPKI body is always 44 bytes: a fixed 12-byte algorithm header followed by the
/// key. Rather than pull in a DER parser for one shape that never varies, this asserts the
/// length and takes the tail — and returns null rather than throwing, because a malformed
/// key must make the scanner refuse everything loudly at setup, not crash at a turnstile.
Uint8List? publicKeyFromPem(String pem) {
  final body = pem
      .replaceAll(RegExp(r'-----[A-Z ]+-----'), '')
      .replaceAll(RegExp(r'\s'), '');
  if (body.isEmpty) return null;

  final Uint8List der;
  try {
    der = base64.decode(body);
  } on FormatException {
    return null;
  }

  if (der.length != 44) return null;
  return Uint8List.sublistView(der, 12);
}

/// Verifies a ticket token against the club's public key.
///
/// **Verification only.** This app holds no signing key and cannot be made to hold one: a
/// scanner lost at a stadium can check tickets and never mint them. That asymmetry is the
/// entire reason the tokens are Ed25519 rather than an HMAC — a shared secret on a turnstile
/// handset would mean whoever picks it up can issue tickets for the season.
class TicketVerifier {
  TicketVerifier(this.publicKey);

  final Uint8List publicKey;

  static final _algorithm = Ed25519();

  /// Returns the claims only if the signature holds. Expiry is **not** checked here — the
  /// caller decides what "now" means, and for a scan uploaded after a two-hour outage the
  /// answer is the moment at the turnstile rather than the moment of the upload.
  Future<TicketClaims?> verify(String token) async {
    final parts = token.split('.');
    if (parts.length != 2) return null;
    final payload = parts[0];
    final signature = parts[1];
    if (payload.isEmpty || signature.isEmpty) return null;

    final Uint8List signatureBytes;
    final Uint8List payloadBytes;
    try {
      signatureBytes = base64Url.decode(base64.normalize(signature));
      payloadBytes = Uint8List.fromList(utf8.encode(payload));
    } on FormatException {
      return null;
    }

    final ok = await _algorithm.verify(
      payloadBytes,
      signature: Signature(
        signatureBytes,
        publicKey: SimplePublicKey(publicKey, type: KeyPairType.ed25519),
      ),
    );
    if (!ok) return null;

    // Parsed only after the signature holds. Anything else means running a JSON decoder over
    // bytes an attacker chose.
    try {
      final decoded = json.decode(
        utf8.decode(base64Url.decode(base64.normalize(payload))),
      );
      if (decoded is! Map) return null;
      final nonce = decoded['n'];
      final matchId = decoded['m'];
      final expiry = decoded['e'];
      final keyId = decoded['k'];
      if (nonce is! String || matchId is! String || expiry is! int || keyId is! String) {
        return null;
      }
      return TicketClaims(
        nonce: nonce,
        matchId: matchId,
        expiresAt: DateTime.fromMillisecondsSinceEpoch(expiry * 1000, isUtc: true),
        keyId: keyId,
      );
    } on FormatException {
      return null;
    }
  }
}
