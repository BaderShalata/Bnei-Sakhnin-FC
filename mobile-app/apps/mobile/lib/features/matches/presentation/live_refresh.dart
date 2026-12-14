import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../data/match.dart';
import '../data/match_live_events.dart';

/// Keeps a match on screen current while it is being played.
///
/// **Told, not polling.** While the match is on screen the app holds a live connection to the
/// club's API (MatchLiveEvents), which says when the match changed, and only then fetches it
/// again: a goal shows within a second or two of the backend having it, and a quiet spell
/// costs a heartbeat. Each fetch is a revalidation (ApiClient), so asking for a match that did
/// not change costs a few hundred bytes.
///
/// **Polling as the safety net.** Every two minutes anyway while the connection is up, in
/// case a change was missed, and every thirty seconds, as before the connection existed,
/// while there is none: a network that keeps dropping it, a proxy that holds event streams
/// back, an older backend. A dropped connection is opened again after a growing delay, and
/// the match fetched as soon as it is back, since what changed in between was not heard.
///
/// Either way it asks the club's own API, never the data provider, and only while the app is
/// in front of somebody: in the background the connection is closed, and the match is fetched
/// the moment the app is back. Never two requests at once, and everything stops as soon as
/// the match is over.
mixin LiveMatchRefresh<T extends ConsumerStatefulWidget> on ConsumerState<T> {
  /// How often to fetch while there is no live connection.
  static const interval = Duration(seconds: 30);

  /// How often to fetch anyway while the live connection is up.
  static const backupInterval = Duration(minutes: 2);

  /// Delays before opening a dropped live connection again; the last one repeats.
  static const reconnectDelays = [
    Duration(seconds: 2),
    Duration(seconds: 5),
    Duration(seconds: 15),
    Duration(seconds: 30),
  ];

  Future<void> Function()? _liveRefresh;
  String? _liveMatchId;
  Timer? _liveTimer;
  bool _liveInFlight = false;
  bool _liveAgain = false;

  StreamSubscription<MatchLiveSignal>? _liveEvents;
  Timer? _liveReconnect;
  bool _liveConnected = false;
  bool _liveMissed = false;
  bool _liveEnded = false;
  int _liveFailures = 0;
  AppLifecycleListener? _liveLifecycle;

  /// Start or stop keeping [match] current. Call after every load with what was loaded.
  void watchLive(MatchView? match, Future<void> Function() refresh) {
    final underway = match != null && match.isUnderway(DateTime.now());
    if (!underway) {
      _stopLive();
      return;
    }
    _liveRefresh = refresh;
    _liveLifecycle ??= AppLifecycleListener(onStateChange: _lifecycleChanged);
    if (_liveMatchId != match.id) {
      _closeLiveEvents();
      _liveMatchId = match.id;
      _liveFailures = 0;
      _liveMissed = false;
      _liveEnded = false;
      _openLiveEvents();
    }
    if (_liveTimer == null && !_liveInFlight) _scheduleLive();
  }

  /// Null is a test or a platform that never reported a state: in front of somebody.
  bool get _inFront {
    final state = WidgetsBinding.instance.lifecycleState;
    return state == null || state == AppLifecycleState.resumed;
  }

  /// The next timed fetch, counted from now.
  void _scheduleLive() {
    _liveTimer?.cancel();
    _liveTimer = Timer(_liveConnected ? backupInterval : interval, () {
      _liveTimer = null;
      // Not while the phone is in a pocket; looked at again a period later.
      _inFront ? _refreshLive() : _scheduleLive();
    });
  }

  /// Fetch now, or right after the fetch in flight.
  void _refreshLive() {
    final refresh = _liveRefresh;
    if (!mounted || refresh == null) return;
    if (_liveInFlight) {
      _liveAgain = true;
      return;
    }
    _liveInFlight = true;
    _liveTimer?.cancel();
    _liveTimer = null;
    refresh().then<void>((_) {}, onError: (Object _) {}).whenComplete(() {
      _liveInFlight = false;
      // Stopped meanwhile: the match was over, or the screen went.
      if (!mounted || _liveRefresh == null) return;
      if (_liveAgain) {
        _liveAgain = false;
        _refreshLive();
      } else {
        _scheduleLive();
      }
    });
  }

  void _openLiveEvents() {
    final id = _liveMatchId;
    if (id == null || _liveEnded || !_inFront) return;
    if (_liveEvents != null || _liveReconnect != null) return;
    _liveEvents = ref
        .read(matchLiveEventsProvider)
        .watch(id)
        .listen(
          _liveSignal,
          onError: (Object _) => _liveLost(),
          onDone: _liveLost,
          cancelOnError: true,
        );
  }

  void _liveSignal(MatchLiveSignal signal) {
    if (!mounted) return;
    switch (signal) {
      case MatchLiveSignal.alive:
        _liveFailures = 0;
        if (_liveConnected) return;
        _liveConnected = true;
        if (_liveMissed) {
          // Back after a drop: what changed in between was not heard.
          _liveMissed = false;
          _refreshLive();
        } else if (!_liveInFlight) {
          // The safety net slows down.
          _scheduleLive();
        }
      case MatchLiveSignal.changed:
        _refreshLive();
      case MatchLiveSignal.end:
        // Fetched once more for the final whistle; the server closes the connection.
        _liveEnded = true;
        _refreshLive();
    }
  }

  void _liveLost() {
    _liveEvents = null;
    final wasConnected = _liveConnected;
    _liveConnected = false;
    if (!mounted || _liveMatchId == null) return;
    // Polling takes over at the half-minute pace.
    if (wasConnected && !_liveInFlight) _scheduleLive();
    if (_liveEnded) return;
    _liveMissed = true;
    // In the background it is opened again when the app is back.
    if (!_inFront) return;
    final delay =
        reconnectDelays[math.min(_liveFailures, reconnectDelays.length - 1)];
    _liveFailures += 1;
    _liveReconnect = Timer(delay, () {
      _liveReconnect = null;
      _openLiveEvents();
    });
  }

  void _closeLiveEvents() {
    _liveReconnect?.cancel();
    _liveReconnect = null;
    _liveEvents?.cancel();
    _liveEvents = null;
    _liveConnected = false;
  }

  void _lifecycleChanged(AppLifecycleState state) {
    if (!mounted || _liveMatchId == null) return;
    switch (state) {
      case AppLifecycleState.resumed:
        // Back in front: catch up at once, and listen again.
        _liveMissed = false;
        _liveFailures = 0;
        _refreshLive();
        _openLiveEvents();
      case AppLifecycleState.hidden:
      case AppLifecycleState.paused:
        // No connection held open for nobody.
        _closeLiveEvents();
      case AppLifecycleState.inactive:
      case AppLifecycleState.detached:
        break;
    }
  }

  void _stopLive() {
    _liveRefresh = null;
    _liveMatchId = null;
    _liveTimer?.cancel();
    _liveTimer = null;
    _liveAgain = false;
    _closeLiveEvents();
    _liveMissed = false;
    _liveEnded = false;
    _liveFailures = 0;
    _liveLifecycle?.dispose();
    _liveLifecycle = null;
  }

  @override
  void dispose() {
    _stopLive();
    super.dispose();
  }
}
