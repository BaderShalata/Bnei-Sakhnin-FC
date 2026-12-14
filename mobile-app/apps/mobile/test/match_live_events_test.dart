import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/core/api/api_client.dart';
import 'package:sakhnin_mobile/core/api/server_events.dart';
import 'package:sakhnin_mobile/features/matches/data/match_live_events.dart';

/// What the app makes of a match's live connection: when to fetch the match again, and
/// nothing else.

/// Answers the live connection from a script; nothing else is called.
class _Api implements ApiClient {
  _Api(this.script);

  final List<ServerEvent> script;
  final paths = <String>[];

  @override
  Stream<ServerEvent> events(
    String path, {
    Duration idleTimeout = ApiClient.eventStreamIdleTimeout,
  }) {
    paths.add(path);
    return Stream.fromIterable(script);
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  test('listens to the match it is given', () async {
    final api = _Api(const []);
    await MatchLiveEvents(api).watch('cm4abc').toList();
    expect(api.paths, ['/football/matches/cm4abc/live']);
  });

  test(
    'turns events into signals, and skips the ones it does not know',
    () async {
      final api = _Api(const [
        ServerEvent(ServerEvent.open, ''),
        ServerEvent('changed', '{"matchId":"m1"}', id: '1'),
        ServerEvent('ping', '', id: '2'),
        ServerEvent('message', 'something newer'),
        ServerEvent('end', '', id: '3'),
      ]);
      expect(await MatchLiveEvents(api).watch('m1').toList(), [
        MatchLiveSignal.alive,
        MatchLiveSignal.changed,
        MatchLiveSignal.alive,
        MatchLiveSignal.end,
      ]);
    },
  );
}
