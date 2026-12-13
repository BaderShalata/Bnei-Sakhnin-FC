import 'dart:async';

import 'package:flutter/widgets.dart';

import '../data/match.dart';

/// Keeps a match on screen current while it is being played.
///
/// It asks the club's own API again, never the data provider. The backend fetches the
/// provider once and stores the result; every phone reads that copy. A stadium full of
/// supporters following the match costs the provider's quota exactly what one would, and
/// the provider's key never leaves the server.
///
/// Thirty seconds, because that is roughly how often the backend has something new during
/// a match, and a phone asking faster than its source changes only spends battery. It
/// only asks while the app is in front of somebody, never two requests at once, and stops
/// as soon as the match is over.
mixin LiveMatchRefresh<T extends StatefulWidget> on State<T> {
  static const interval = Duration(seconds: 30);

  Timer? _liveTimer;
  bool _liveInFlight = false;

  /// Start or stop refreshing for [match]. Call after every load with what was loaded.
  void watchLive(MatchView? match, Future<void> Function() refresh) {
    final underway = match != null && match.isUnderway(DateTime.now());
    if (!underway) {
      _liveTimer?.cancel();
      _liveTimer = null;
      return;
    }
    _liveTimer ??= Timer.periodic(interval, (_) {
      if (!mounted || _liveInFlight) return;
      // Not while the phone is in a pocket. Null is a test or a platform that never
      // reported a state, which is treated as in front of somebody.
      final state = WidgetsBinding.instance.lifecycleState;
      if (state != null && state != AppLifecycleState.resumed) return;
      _liveInFlight = true;
      refresh().whenComplete(() => _liveInFlight = false);
    });
  }

  @override
  void dispose() {
    _liveTimer?.cancel();
    super.dispose();
  }
}
