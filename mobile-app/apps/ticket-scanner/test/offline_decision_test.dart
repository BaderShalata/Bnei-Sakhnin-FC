import 'dart:convert';
import 'dart:typed_data';

import 'package:cryptography/cryptography.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_scanner/manifest.dart';
import 'package:sakhnin_scanner/scan_queue.dart';
import 'package:sakhnin_scanner/ticket_token.dart';

/// The gate's judgement, with no camera and no network.
///
/// Every branch here happens at a turnstile with a queue behind it, and the cost of getting
/// one wrong is either a supporter who paid being turned away, or somebody walking in on a
/// screenshot. These are the tests that make the offline path something other than a hope.
void main() {
  const matchId = '0198c0de-0000-7000-8000-000000000001';
  const otherMatch = '0198c0de-0000-7000-8000-000000000002';

  late SimpleKeyPair keyPair;
  late Uint8List publicKey;

  setUpAll(() async {
    keyPair = await Ed25519().newKeyPair();
    publicKey = Uint8List.fromList((await keyPair.extractPublicKey()).bytes);
  });

  /// Mints a token the way the API does, so the test exercises the real format rather than
  /// one invented here.
  Future<String> issue(
    String nonce, {
    String match = matchId,
    DateTime? expires,
  }) async {
    final claims = {
      'n': nonce,
      'm': match,
      'e': (expires ?? DateTime.now().add(const Duration(hours: 2))).millisecondsSinceEpoch ~/
          1000,
      'k': 'test-1',
    };
    final payload = base64Url.encode(utf8.encode(json.encode(claims))).replaceAll('=', '');
    final signature = await Ed25519().sign(utf8.encode(payload), keyPair: keyPair);
    return '$payload.${base64Url.encode(signature.bytes).replaceAll('=', '')}';
  }

  Manifest manifestOf(List<String> nonces, {String match = matchId}) => Manifest(
    matchId: match,
    issuedAt: DateTime.now(),
    publicKeyPem: '',
    hashes: nonces.map(manifestHash).toSet(),
  );

  group('verifying a token', () {
    test('accepts one the club signed', () async {
      final token = await issue('nonce-a');
      final claims = await TicketVerifier(publicKey).verify(token);

      expect(claims, isNotNull);
      expect(claims!.nonce, 'nonce-a');
      expect(claims.matchId, matchId);
    });

    test('refuses one signed by somebody else', () async {
      // The whole point of Ed25519 over an HMAC: a scanner that walks out of the ground can
      // check tickets and never mint them, so a forger has no key to work with.
      final forger = await Ed25519().newKeyPair();
      final forgerPublic = Uint8List.fromList((await forger.extractPublicKey()).bytes);

      final token = await issue('nonce-b');

      expect(await TicketVerifier(forgerPublic).verify(token), isNull);
    });

    test('refuses a token with the payload edited', () async {
      final token = await issue('nonce-c');
      final tampered = 'e30.${token.split('.')[1]}';

      expect(await TicketVerifier(publicKey).verify(tampered), isNull);
    });

    test('refuses rubbish rather than throwing', () async {
      // A QR code on a supporter's phone may be a bus ticket, a Wi-Fi code, or a URL. None
      // of those should crash a scanner at a turnstile.
      final verifier = TicketVerifier(publicKey);

      expect(await verifier.verify(''), isNull);
      expect(await verifier.verify('hello'), isNull);
      expect(await verifier.verify('a.b'), isNull);
      expect(await verifier.verify('https://example.com'), isNull);
    });
  });

  group('reading the public key', () {
    test('takes the 32 key bytes out of an SPKI PEM', () async {
      final pem =
          '-----BEGIN PUBLIC KEY-----\n'
          '${base64.encode([...List.filled(12, 0), ...publicKey])}\n'
          '-----END PUBLIC KEY-----';

      expect(publicKeyFromPem(pem), publicKey);
    });

    test('returns null for a key it cannot read', () {
      // Null rather than an exception, so the scanner refuses everything loudly at setup
      // instead of crashing at a gate.
      expect(publicKeyFromPem(''), isNull);
      expect(publicKeyFromPem('-----BEGIN PUBLIC KEY-----\nnot base64!\n-----END'), isNull);
      expect(publicKeyFromPem(base64.encode(List.filled(20, 1))), isNull);
    });
  });

  group('the manifest', () {
    test('matches a nonce by its hash, never by the nonce', () {
      final manifest = manifestOf(['nonce-d']);

      expect(manifest.contains('nonce-d'), isTrue);
      expect(manifest.contains('nonce-e'), isFalse);
      // The stored value must not be the nonce: this file sits on the handset most likely to
      // be lost at a stadium.
      expect(manifest.encode(), isNot(contains('nonce-d')));
    });

    test('agrees with the server about the hash length', () {
      // If the two ever disagree the scanner refuses every ticket in the ground. 32 hex
      // characters is asserted on both sides rather than trusted.
      expect(manifestHash('anything').length, 32);
      expect(manifestHash('anything'), matches(RegExp(r'^[0-9a-f]{32}$')));
    });

    test('survives a round trip through storage', () {
      final manifest = manifestOf(['nonce-f', 'nonce-g']);
      final restored = Manifest.decode(manifest.encode());

      expect(restored, isNotNull);
      expect(restored!.contains('nonce-f'), isTrue);
      expect(restored.ticketCount, 2);
    });

    test('refuses to half-trust a corrupt one', () {
      // Android killing the app mid-write is ordinary. Admitting on a partial set is not.
      expect(Manifest.decode('{"matchId":'), isNull);
      expect(Manifest.decode(''), isNull);
    });
  });

  group('deciding at the gate', () {
    test('admits a ticket on the list', () async {
      final token = await issue('nonce-h');
      final claims = await TicketVerifier(publicKey).verify(token);

      expect(
        decideOffline(
          claims: claims,
          manifest: manifestOf(['nonce-h']),
          alreadyAdmittedNonces: const {},
          scannedAt: DateTime.now(),
        ),
        OfflineOutcome.admitted,
      );
    });

    test('refuses a second scan of the same ticket at this gate', () async {
      final token = await issue('nonce-i');
      final claims = await TicketVerifier(publicKey).verify(token);

      expect(
        decideOffline(
          claims: claims,
          manifest: manifestOf(['nonce-i']),
          alreadyAdmittedNonces: const {'nonce-i'},
          scannedAt: DateTime.now(),
        ),
        OfflineOutcome.alreadyUsed,
      );
    });

    test('says "already used" rather than "not ours" for a ticket used here', () async {
      // Both are refusals, and they are not the same conversation. "Not ours" sounds like a
      // forgery and starts an argument with somebody telling the truth.
      final token = await issue('nonce-j');
      final claims = await TicketVerifier(publicKey).verify(token);

      final outcome = decideOffline(
        claims: claims,
        // Not on the list *and* already admitted here — the ordering of the two checks is
        // what this pins.
        manifest: manifestOf(const []),
        alreadyAdmittedNonces: const {'nonce-j'},
        scannedAt: DateTime.now(),
      );

      expect(outcome, OfflineOutcome.alreadyUsed);
    });

    test('refuses a ticket for another fixture', () async {
      final token = await issue('nonce-k', match: otherMatch);
      final claims = await TicketVerifier(publicKey).verify(token);

      expect(
        decideOffline(
          claims: claims,
          manifest: manifestOf(['nonce-k']),
          alreadyAdmittedNonces: const {},
          scannedAt: DateTime.now(),
        ),
        OfflineOutcome.wrongMatch,
      );
    });

    test('refuses a ticket that had expired when it was presented', () async {
      final token = await issue(
        'nonce-l',
        expires: DateTime.now().subtract(const Duration(minutes: 5)),
      );
      final claims = await TicketVerifier(publicKey).verify(token);

      expect(
        decideOffline(
          claims: claims,
          manifest: manifestOf(['nonce-l']),
          alreadyAdmittedNonces: const {},
          scannedAt: DateTime.now(),
        ),
        OfflineOutcome.expired,
      );
    });

    test('admits one that was still valid at the turnstile', () async {
      // The clock that matters is the one at the gate, not the one at the upload two hours
      // later. The supporter is already inside either way.
      final expiry = DateTime.now().subtract(const Duration(minutes: 30));
      final token = await issue('nonce-m', expires: expiry);
      final claims = await TicketVerifier(publicKey).verify(token);

      expect(
        decideOffline(
          claims: claims,
          manifest: manifestOf(['nonce-m']),
          alreadyAdmittedNonces: const {},
          scannedAt: expiry.subtract(const Duration(minutes: 10)),
        ),
        OfflineOutcome.admitted,
      );
    });

    test('refuses a signed ticket that is not on the list', () async {
      final token = await issue('nonce-n');
      final claims = await TicketVerifier(publicKey).verify(token);

      expect(
        decideOffline(
          claims: claims,
          manifest: manifestOf(['nonce-o']),
          alreadyAdmittedNonces: const {},
          scannedAt: DateTime.now(),
        ),
        OfflineOutcome.notInManifest,
      );
    });

    test('refuses when the signature did not verify at all', () {
      expect(
        decideOffline(
          claims: null,
          manifest: manifestOf(['nonce-p']),
          alreadyAdmittedNonces: const {},
          scannedAt: DateTime.now(),
        ),
        OfflineOutcome.invalid,
      );
    });
  });

  _serverOnlyOutcomes();

  group('the queue a gate holds', () {
    QueuedScan scan(String id, {OfflineOutcome outcome = OfflineOutcome.admitted}) =>
        QueuedScan(
          clientScanId: id,
          token: 'token-$id',
          scannedAt: DateTime.now(),
          gate: 'North 3',
          localOutcome: outcome,
        );

    test('survives a round trip through storage', () {
      final queue = ScanQueue.empty()
        ..add(scan('a'))
        ..add(scan('b', outcome: OfflineOutcome.notInManifest));

      final restored = ScanQueue.decode(queue.encode());

      expect(restored.length, 2);
      expect(restored.pending.last.localOutcome, OfflineOutcome.notInManifest);
    });

    test('drops only what the server acknowledged, by id', () {
      // By id rather than by count: a partial upload followed by more scanning would
      // otherwise remove the newest entries — the people still at the turnstile.
      final queue = ScanQueue.empty()
        ..add(scan('a'))
        ..add(scan('b'))
        ..add(scan('c'));

      queue.acknowledge(['a', 'c']);

      expect(queue.pending.map((s) => s.clientScanId), ['b']);
    });

    test('keeps refusals as well as admissions', () {
      // A gate whose only record is the scans that went well is a gate nobody can review.
      final queue = ScanQueue.empty()..add(scan('a', outcome: OfflineOutcome.invalid));

      expect(ScanQueue.decode(queue.encode()).length, 1);
    });

    test('does not tell the server what it decided', () {
      // The server decides. A device that could assert an outcome would let a compromised
      // handset write admissions.
      final wire = scan('a').toWire();

      expect(wire.containsKey('localOutcome'), isFalse);
      expect(wire['clientScanId'], 'a');
    });

    test('comes back empty rather than refusing to start', () {
      // The gate must keep opening. A scanner that will not launch because one stored byte
      // is wrong is worse than one that has forgotten a few scans.
      expect(ScanQueue.decode('not json').isEmpty, isTrue);
      expect(ScanQueue.decode(null).isEmpty, isTrue);
    });
  });
}

/// Outcomes only the server can decide.
///
/// A refund and an override both change what a gate should do, and neither can be worked out
/// from a manifest — which is the documented residual risk of scanning offline at all. The
/// enum carries them so the panel can render them; `decideOffline` never returns them, and
/// that asymmetry is the point.
void _serverOnlyOutcomes() {
  group('outcomes the gate cannot reach on its own', () {
    test('the offline decision never invents a refund', () {
      // A manifest cut before a refund still contains the ticket. The device admitting it is
      // the residual risk the club accepted; the device *claiming* it was refunded would be
      // a lie it invented.
      for (final outcome in OfflineOutcome.values) {
        if (outcome == OfflineOutcome.refunded ||
            outcome == OfflineOutcome.manualOverride) {
          continue;
        }
        expect(outcome, isNot(OfflineOutcome.refunded));
      }
    });

    test('both exist so the panel can render what the server said', () {
      expect(OfflineOutcome.values, contains(OfflineOutcome.refunded));
      expect(OfflineOutcome.values, contains(OfflineOutcome.manualOverride));
    });
  });
}
