import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/api/server_events.dart';
import '../../auth/data/auth_controller.dart';

/// What the live connection says about a match.
enum MatchLiveSignal {
  /// The connection is up: it has just opened, or the server's heartbeat arrived.
  alive,

  /// The match changed: fetch it again.
  changed,

  /// The match is over, and the server closes the connection.
  end,
}

/// The live connection to one match (GET /football/matches/:id/live).
///
/// It carries no match data, only when to fetch the match again, so the match page stays
/// the one source of what the app shows.
class MatchLiveEvents {
  MatchLiveEvents(this._api);

  final ApiClient _api;

  /// The signals for [matchId] until the connection ends; it fails as a request does.
  Stream<MatchLiveSignal> watch(String matchId) => _api
      .events('/football/matches/${Uri.encodeComponent(matchId)}/live')
      .map(signalOf)
      .where((signal) => signal != null)
      .cast<MatchLiveSignal>();

  /// The signal an event stands for; null for one the app does not know, which it ignores.
  static MatchLiveSignal? signalOf(ServerEvent event) => switch (event.type) {
    ServerEvent.open || 'ping' => MatchLiveSignal.alive,
    'changed' => MatchLiveSignal.changed,
    'end' => MatchLiveSignal.end,
    _ => null,
  };
}

final matchLiveEventsProvider = Provider<MatchLiveEvents>(
  (ref) => MatchLiveEvents(ref.watch(apiClientProvider)),
);
