import 'dart:convert';

import 'package:crypto/crypto.dart' as crypto;

import 'ticket_token.dart';

/// The truncated SHA-256 a manifest holds instead of a nonce.
///
/// Must match the server's `manifestHash` exactly — 32 hex characters, 128 bits. If the two
/// ever disagree the scanner refuses every ticket in the ground, so the length is asserted
/// on both sides by a test rather than trusted.
String manifestHash(String nonce) =>
    crypto.sha256.convert(utf8.encode(nonce)).toString().substring(0, 32);

/// What a gate decided, with no network.
enum OfflineOutcome {
  /// Let them in.
  admitted,

  /// This device already admitted this ticket. Caught locally, before any upload.
  alreadyUsed,

  /// Signed by us, for this match, and not in the manifest — either issued after the
  /// manifest was cut, or already used elsewhere when it was cut.
  notInManifest,

  /// Right ticket, wrong night.
  wrongMatch,

  /// The token had expired by the time it was presented.
  expired,

  /// Not ours. A forgery, or a QR code from something else entirely.
  invalid,

  /// The order was refunded. Only ever decided by the server: a manifest cut before the
  /// refund still contains the ticket, which is the documented residual risk of scanning
  /// offline at all — see docs/SCANNER.md.
  refunded,

  /// A steward let somebody in that the gate refused.
  manualOverride,
}

/// A match's manifest, as it sits on the device.
///
/// Hashes rather than nonces, deliberately: this file lives on the handset most likely to be
/// lost at a stadium, and a hash answers the only question the gate has while being worth
/// nothing to whoever picks the phone up.
class Manifest {
  Manifest({
    required this.matchId,
    required this.issuedAt,
    required this.publicKeyPem,
    required Set<String> hashes,
    // The parameter is named for the caller and the field for the class: `hashes` is what a
    // manifest has, `_hashes` is private state nothing outside may add to.
  }) : _hashes = hashes; // ignore: prefer_initializing_formals

  final String matchId;
  final DateTime issuedAt;
  final String publicKeyPem;
  final Set<String> _hashes;

  int get ticketCount => _hashes.length;

  bool contains(String nonce) => _hashes.contains(manifestHash(nonce));

  factory Manifest.fromJson(Map<String, dynamic> json) => Manifest(
    matchId: json['matchId'] as String,
    issuedAt: DateTime.parse(json['issuedAt'] as String),
    publicKeyPem: json['publicKey'] as String,
    hashes: (json['hashes'] as List<dynamic>).cast<String>().toSet(),
  );

  Map<String, dynamic> toJson() => {
    'matchId': matchId,
    'issuedAt': issuedAt.toIso8601String(),
    'publicKey': publicKeyPem,
    'hashes': _hashes.toList(),
  };

  String encode() => json.encode(toJson());

  static Manifest? decode(String raw) {
    try {
      return Manifest.fromJson(json.decode(raw) as Map<String, dynamic>);
    } on Object {
      // A corrupt manifest is a manifest the gate must not half-trust. Returning null makes
      // the app say "download the manifest again" rather than admitting on a partial set.
      return null;
    }
  }
}

/// The offline decision, given verified claims.
///
/// Split out from the camera and from the network so it can be tested exhaustively without
/// either. Every branch here is a thing that happens at a turnstile with a queue behind it,
/// and the cost of getting one wrong is either a supporter turned away who paid, or somebody
/// walking in on a screenshot.
OfflineOutcome decideOffline({
  required TicketClaims? claims,
  required Manifest manifest,
  required Set<String> alreadyAdmittedNonces,
  required DateTime scannedAt,
}) {
  if (claims == null) return OfflineOutcome.invalid;
  if (claims.matchId != manifest.matchId) return OfflineOutcome.wrongMatch;

  // Checked against the moment at the turnstile, which is the only clock a gate with no
  // network has, and the correct one regardless: the ticket was either valid when it was
  // presented or it was not.
  if (!claims.expiresAt.isAfter(scannedAt)) return OfflineOutcome.expired;

  // Before the manifest check, so a second scan on this device reads as "already used" —
  // which is true and useful — rather than as "not in manifest", which sounds like a forgery
  // and starts an argument with somebody who is telling the truth.
  if (alreadyAdmittedNonces.contains(claims.nonce)) return OfflineOutcome.alreadyUsed;

  if (!manifest.contains(claims.nonce)) return OfflineOutcome.notInManifest;

  return OfflineOutcome.admitted;
}
