import 'dart:convert';

import 'manifest.dart';

/// One scan the gate made, waiting to be told to the server.
///
/// `clientScanId` is generated here, on the device, and is what makes uploading safe to
/// retry. The stadium network dropping halfway through an upload is the ordinary case, not
/// the exception — without a client id, every retry would either double-count admissions or
/// have to be abandoned.
class QueuedScan {
  const QueuedScan({
    required this.clientScanId,
    required this.token,
    required this.scannedAt,
    required this.gate,
    required this.localOutcome,
  });

  final String clientScanId;
  final String token;
  final DateTime scannedAt;
  final String? gate;

  /// What the device decided at the turnstile. Kept so a disagreement with the server is
  /// visible afterwards rather than silently replaced by the server's answer.
  final OfflineOutcome localOutcome;

  Map<String, dynamic> toJson() => {
    'clientScanId': clientScanId,
    'token': token,
    'scannedAt': scannedAt.toUtc().toIso8601String(),
    if (gate != null) 'gate': gate,
    'localOutcome': localOutcome.name,
  };

  /// What the sync endpoint accepts. `localOutcome` is deliberately not sent: the server
  /// decides, and letting a device assert an outcome would make a compromised handset able
  /// to write admissions.
  Map<String, dynamic> toWire() => {
    'clientScanId': clientScanId,
    'token': token,
    'scannedAt': scannedAt.toUtc().toIso8601String(),
    if (gate != null) 'gate': gate,
  };

  static QueuedScan? fromJson(Map<String, dynamic> json) {
    try {
      return QueuedScan(
        clientScanId: json['clientScanId'] as String,
        token: json['token'] as String,
        scannedAt: DateTime.parse(json['scannedAt'] as String),
        gate: json['gate'] as String?,
        localOutcome: OfflineOutcome.values.byName(json['localOutcome'] as String),
      );
    } on Object {
      return null;
    }
  }
}

/// The scans a gate is holding, in order.
///
/// Persisted as a whole rather than appended to, because the thing that must not happen is a
/// half-written entry after Android kills the app mid-write while the phone is in a pocket.
/// A few hundred entries of a few hundred bytes is nothing to re-encode; a corrupt queue is
/// a match's worth of admissions nobody can account for.
class ScanQueue {
  ScanQueue(this._scans);

  ScanQueue.empty() : _scans = [];

  final List<QueuedScan> _scans;

  List<QueuedScan> get pending => List.unmodifiable(_scans);
  int get length => _scans.length;
  bool get isEmpty => _scans.isEmpty;

  void add(QueuedScan scan) => _scans.add(scan);

  /// Drop the scans the server has now accepted, by id.
  ///
  /// By id rather than by count: a partial upload followed by more scanning at the gate
  /// would otherwise remove the wrong entries, and the ones lost would be the newest —
  /// the people still standing at the turnstile.
  void acknowledge(Iterable<String> clientScanIds) {
    final done = clientScanIds.toSet();
    _scans.removeWhere((s) => done.contains(s.clientScanId));
  }

  String encode() => json.encode(_scans.map((s) => s.toJson()).toList());

  static ScanQueue decode(String? raw) {
    if (raw == null || raw.isEmpty) return ScanQueue.empty();
    try {
      final list = json.decode(raw) as List<dynamic>;
      return ScanQueue(
        list
            .map((e) => QueuedScan.fromJson(e as Map<String, dynamic>))
            .whereType<QueuedScan>()
            .toList(),
      );
    } on Object {
      // A queue that cannot be read is not a queue to guess at. Empty and keep working: the
      // gate must keep opening, and the alternative is a scanner that refuses to start.
      return ScanQueue.empty();
    }
  }
}
