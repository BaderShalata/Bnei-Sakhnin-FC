import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:uuid/uuid.dart';

import 'api.dart';
import 'manifest.dart';
import 'scan_queue.dart';
import 'ticket_token.dart';

/// What the steward is shown, in one object.
class GateDecision {
  const GateDecision({
    required this.outcome,
    required this.detail,
    required this.offline,
  });

  final OfflineOutcome outcome;

  /// The second line: where and when it was first used, or why it was refused.
  final String detail;

  /// True when this device decided it alone. Shown, because a steward should know when the
  /// gate is running on its own judgement rather than on the club's.
  final bool offline;

  bool get admits => outcome == OfflineOutcome.admitted;
}

const _kDeviceToken = 'scanner.deviceToken';
const _kAccessToken = 'scanner.accessToken';
const _kBaseUrl = 'scanner.baseUrl';
const _kGate = 'scanner.gate';
const _kManifest = 'scanner.manifest';
const _kQueue = 'scanner.queue';
const _kAdmitted = 'scanner.admittedNonces';

/// Everything the gate knows.
///
/// Deliberately one object rather than a set of providers. There is exactly one scanner, one
/// match, one gate and one queue on a device, and the failure this app cannot afford is two
/// pieces of state disagreeing about which match is being worked.
class ScannerSession extends ChangeNotifier {
  ScannerSession({FlutterSecureStorage? secure, ScannerApi Function(String)? apiFactory})
    : _secure = secure ?? const FlutterSecureStorage(),
      _apiFactory = apiFactory ?? ((base) => ScannerApi(baseUrl: base));

  final FlutterSecureStorage _secure;
  final ScannerApi Function(String) _apiFactory;
  static const _uuid = Uuid();

  ScannerApi? _api;
  Manifest? _manifest;
  TicketVerifier? _verifier;
  ScanQueue _queue = ScanQueue.empty();
  Set<String> _admitted = {};

  String? baseUrl;
  String? gate;
  String? matchLabel;
  bool ready = false;

  /// Null until a scan has told us. Not assumed at startup: a gate that claims to be online
  /// before it has tried is a gate that shows the wrong advice to the first supporter.
  bool? lastAttemptOnline;

  Manifest? get manifest => _manifest;
  int get queued => _queue.length;
  int get manifestSize => _manifest?.ticketCount ?? 0;
  String? get matchId => _manifest?.matchId;

  /// Restore what the device already had. Called once at startup.
  ///
  /// A scanner is restarted mid-match — the battery goes, Android kills it in a pocket — and
  /// coming back needing a supervisor to sign in again is how a queue builds up outside a
  /// turnstile.
  Future<void> restore() async {
    final prefs = await SharedPreferences.getInstance();
    baseUrl = prefs.getString(_kBaseUrl);
    gate = prefs.getString(_kGate);
    _queue = ScanQueue.decode(prefs.getString(_kQueue));
    _admitted = (prefs.getStringList(_kAdmitted) ?? const []).toSet();

    final rawManifest = prefs.getString(_kManifest);
    if (rawManifest != null) {
      _manifest = Manifest.decode(rawManifest);
      _installVerifier();
    }

    final deviceToken = await _secure.read(key: _kDeviceToken);
    final accessToken = await _secure.read(key: _kAccessToken);
    if (baseUrl != null && deviceToken != null && accessToken != null) {
      _api = _apiFactory(baseUrl!)
        ..useCredentials(accessToken: accessToken, deviceToken: deviceToken);
      ready = _manifest != null;
    }

    notifyListeners();
  }

  /// Enrol this handset: the club's address, the device token, and a staff sign-in.
  Future<void> configure({
    required String baseUrl,
    required String deviceToken,
    required String email,
    required String password,
  }) async {
    final api = _apiFactory(baseUrl);
    final accessToken = await api.signIn(email, password);
    api.useCredentials(accessToken: accessToken, deviceToken: deviceToken);

    await _secure.write(key: _kDeviceToken, value: deviceToken);
    await _secure.write(key: _kAccessToken, value: accessToken);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_kBaseUrl, baseUrl);

    this.baseUrl = baseUrl;
    _api = api;
    notifyListeners();
  }

  Future<List<({String id, String label})>> matches() async {
    final api = _api;
    if (api == null) throw const ScannerApiException('This scanner is not set up yet.');
    return api.upcomingMatches();
  }

  /// Download the manifest and settle on a match and a gate.
  ///
  /// Downloading a *new* manifest clears the locally-admitted set, because that set belongs
  /// to a match rather than to a device. Carrying it across would refuse tickets at the next
  /// fixture on the strength of the last one.
  Future<void> prepare({
    required String matchId,
    required String matchLabel,
    required String gate,
  }) async {
    final api = _api;
    if (api == null) throw const ScannerApiException('This scanner is not set up yet.');

    final manifest = await api.downloadManifest(matchId);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_kManifest, manifest.encode());
    await prefs.setString(_kGate, gate);

    if (_manifest?.matchId != manifest.matchId) {
      _admitted = {};
      await prefs.setStringList(_kAdmitted, const []);
    }

    _manifest = manifest;
    this.matchLabel = matchLabel;
    this.gate = gate;
    _installVerifier();
    ready = true;
    notifyListeners();
  }

  void _installVerifier() {
    final pem = _manifest?.publicKeyPem;
    final key = pem == null ? null : publicKeyFromPem(pem);
    _verifier = key == null ? null : TicketVerifier(key);
  }

  /// One scan.
  ///
  /// Online first, because the server is the only thing that can see every gate at once. On a
  /// transport failure — which at a stadium is the expected case rather than the exception —
  /// it falls back to the manifest and queues the scan. A refusal from the server is *not* a
  /// fallback: a revoked device or a missing permission must stop the gate, not quietly
  /// downgrade it to deciding for itself.
  Future<GateDecision> handleScan(String rawToken, {DateTime? at}) async {
    final now = at ?? DateTime.now();
    final api = _api;
    final manifest = _manifest;
    if (api == null || manifest == null) {
      return const GateDecision(
        outcome: OfflineOutcome.invalid,
        detail: 'This scanner is not set up for a match.',
        offline: false,
      );
    }

    try {
      final response = await api.scan(
        token: rawToken,
        matchId: manifest.matchId,
        gate: gate,
      );
      lastAttemptOnline = true;
      await _flushQueue(api, manifest.matchId);
      return _fromServer(response);
    } on ScannerApiException catch (e) {
      if (!e.offline) {
        lastAttemptOnline = true;
        return GateDecision(
          outcome: OfflineOutcome.invalid,
          detail: e.message,
          offline: false,
        );
      }
    }

    lastAttemptOnline = false;
    return _decideLocally(rawToken, manifest, now);
  }

  GateDecision _fromServer(({String result, String? gate, String? usedAt}) response) {
    switch (response.result) {
      case 'admitted':
        return const GateDecision(
          outcome: OfflineOutcome.admitted,
          detail: '',
          offline: false,
        );
      case 'already_used':
        final where = response.gate == null ? '' : ' at ${response.gate}';
        final when = response.usedAt == null
            ? ''
            : ' at ${DateTime.parse(response.usedAt!).toLocal().toString().substring(11, 16)}';
        // Where and when, because "already used" on its own leaves a steward arguing with
        // somebody who may be telling the truth.
        return GateDecision(
          outcome: OfflineOutcome.alreadyUsed,
          detail: 'Already used$where$when',
          offline: false,
        );
      case 'wrong_match':
        return const GateDecision(
          outcome: OfflineOutcome.wrongMatch,
          detail: 'This ticket is for another fixture',
          offline: false,
        );
      case 'refunded':
        // Its own answer, not "already used". "Already used" starts an argument with somebody
        // who has never been through a turnstile; this sends them to the ticket office, which
        // is where the answer actually is.
        return const GateDecision(
          outcome: OfflineOutcome.refunded,
          detail: 'Refunded — send them to the ticket office',
          offline: false,
        );
      case 'manual_override':
        return const GateDecision(
          outcome: OfflineOutcome.manualOverride,
          detail: 'Let in by override',
          offline: false,
        );
      default:
        return const GateDecision(
          outcome: OfflineOutcome.invalid,
          detail: 'Not a valid ticket',
          offline: false,
        );
    }
  }

  Future<GateDecision> _decideLocally(
    String rawToken,
    Manifest manifest,
    DateTime now,
  ) async {
    final verifier = _verifier;
    if (verifier == null) {
      return const GateDecision(
        outcome: OfflineOutcome.invalid,
        detail: 'This scanner has no verification key. Download the manifest again.',
        offline: true,
      );
    }

    final claims = await verifier.verify(rawToken);
    final outcome = decideOffline(
      claims: claims,
      manifest: manifest,
      alreadyAdmittedNonces: _admitted,
      scannedAt: now,
    );

    // Queued whatever the outcome. A refusal at a gate with no network is exactly the record
    // a club wants afterwards — dropping it means the only scans anybody can review are the
    // ones that went well.
    _queue.add(
      QueuedScan(
        clientScanId: _uuid.v4(),
        token: rawToken,
        scannedAt: now,
        gate: gate,
        localOutcome: outcome,
      ),
    );
    if (outcome == OfflineOutcome.admitted && claims != null) {
      _admitted.add(claims.nonce);
    }
    await _persistQueue();
    notifyListeners();

    return GateDecision(
      outcome: outcome,
      detail: switch (outcome) {
        OfflineOutcome.admitted => 'Admitted offline — will be confirmed',
        OfflineOutcome.alreadyUsed => 'Already used at this gate',
        OfflineOutcome.notInManifest => 'Not on this gate’s list — send to the ticket office',
        OfflineOutcome.wrongMatch => 'This ticket is for another fixture',
        OfflineOutcome.expired => 'This ticket has expired',
        OfflineOutcome.invalid => 'Not a valid ticket',
        // Neither of these can be decided without the server. A manifest cut before a refund
        // still contains the ticket — the documented residual risk of scanning offline.
        OfflineOutcome.refunded => 'Refunded — send them to the ticket office',
        OfflineOutcome.manualOverride => 'Let in by override',
      },
      offline: true,
    );
  }

  /// Upload what the gate decided while it had no network.
  ///
  /// Runs opportunistically after any successful online scan rather than on a timer: the
  /// moment the network is known to work is the moment to use it, and a timer would be
  /// firing into the same dead air that caused the queue.
  Future<int> _flushQueue(ScannerApi api, String matchId) async {
    if (_queue.isEmpty) return 0;

    // A bounded slice. A gate that has been offline for an hour may be holding hundreds, and
    // one enormous request over the connection that has only just come back is the request
    // most likely to fail.
    final batch = _queue.pending.take(50).toList();
    try {
      final results = await api.sync(matchId, batch);
      _queue.acknowledge(results.map((r) => r.clientScanId));
      await _persistQueue();
      notifyListeners();
      return results.where((r) => r.conflicted).length;
    } on ScannerApiException {
      // Left in the queue. The people are already inside; the record can wait for signal.
      return 0;
    }
  }

  /// Let somebody in that the gate refused.
  ///
  /// Online only, deliberately. An override is the one decision a steward makes *against* the
  /// system, and it needs to be recorded where a supervisor can see it — queueing it would
  /// mean the record arrives after the person has already gone in and possibly after the
  /// match. If there is no network, the club's manual entry procedure is the fallback, which
  /// is a paper trail rather than none.
  Future<GateDecision> override(String reason) async {
    final api = _api;
    final manifest = _manifest;
    if (api == null || manifest == null) {
      return const GateDecision(
        outcome: OfflineOutcome.invalid,
        detail: 'This scanner is not set up for a match.',
        offline: false,
      );
    }

    try {
      await api.override(matchId: manifest.matchId, reason: reason, gate: gate);
      lastAttemptOnline = true;
      return GateDecision(
        outcome: OfflineOutcome.manualOverride,
        detail: 'Let in by override — $reason',
        offline: false,
      );
    } on ScannerApiException catch (e) {
      return GateDecision(
        outcome: OfflineOutcome.invalid,
        detail: e.offline
            ? 'No connection. An override has to be recorded — use the manual entry procedure.'
            : e.message,
        offline: e.offline,
      );
    }
  }

  /// Upload now, from the button on the gate screen.
  Future<({int uploaded, int conflicts})> syncNow() async {
    final api = _api;
    final manifest = _manifest;
    if (api == null || manifest == null) return (uploaded: 0, conflicts: 0);

    final before = _queue.length;
    final conflicts = await _flushQueue(api, manifest.matchId);
    return (uploaded: before - _queue.length, conflicts: conflicts);
  }

  Future<void> _persistQueue() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_kQueue, _queue.encode());
    await prefs.setStringList(_kAdmitted, _admitted.toList());
  }
}
