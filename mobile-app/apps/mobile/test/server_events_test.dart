import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/core/api/server_events.dart';

/// The live connection's wire format (text/event-stream), read the way the HTML standard
/// says, so the app understands what the API sends and whatever a proxy adds on the way.

Future<List<ServerEvent>> _parse(List<String> lines) =>
    Stream.fromIterable(lines).transform(const ServerEventParser()).toList();

void main() {
  test('reads what the API sends: a change and a heartbeat', () async {
    final events = await _parse([
      'id: 1',
      'event: changed',
      'data: {"matchId":"m1"}',
      '',
      'id: 2',
      'event: ping',
      'data: ',
      '',
    ]);
    expect(events, const [
      ServerEvent('changed', '{"matchId":"m1"}', id: '1'),
      ServerEvent('ping', '', id: '2'),
    ]);
  });

  test('an event with a type and no data is still an event', () async {
    expect(await _parse(['event: end', '']), const [ServerEvent('end', '')]);
  });

  test(
    'data lines are joined with newlines, and no type means message',
    () async {
      expect(await _parse(['data: one', 'data: two', '']), const [
        ServerEvent('message', 'one\ntwo'),
      ]);
    },
  );

  test('comments, retry and unknown fields are ignored', () async {
    expect(
      await _parse([
        ': keep-alive',
        'retry: 1000',
        'colour: red',
        '',
        'event: ping',
        '',
      ]),
      const [ServerEvent('ping', '')],
    );
  });

  test('only the one space after the colon is dropped', () async {
    expect(await _parse(['data:  two spaces', '']), const [
      ServerEvent('message', ' two spaces'),
    ]);
    expect(await _parse(['data:none', '']), const [
      ServerEvent('message', 'none'),
    ]);
    // A field with no colon at all has an empty value.
    expect(await _parse(['data', '']), const [ServerEvent('message', '')]);
  });

  test('blank lines alone dispatch nothing, and an unfinished event is '
      'dropped', () async {
    expect(await _parse(['', '', 'event: changed', 'data: x']), isEmpty);
  });

  test('the last id carries over to later events', () async {
    expect(await _parse(['id: 7', 'event: a', '', 'event: b', '']), const [
      ServerEvent('a', '', id: '7'),
      ServerEvent('b', '', id: '7'),
    ]);
  });
}
