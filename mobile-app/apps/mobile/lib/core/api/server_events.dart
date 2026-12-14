import 'dart:async';

/// One event from a server-sent event stream (text/event-stream).
class ServerEvent {
  const ServerEvent(this.type, this.data, {this.id});

  /// The `event:` field; `message` when the server sent none, as the standard says.
  final String type;

  /// The `data:` lines, joined with newlines. Empty when the event had none.
  final String data;

  final String? id;

  /// Not sent by the server: ApiClient.events adds it once the stream is open, so a listener
  /// knows the connection is up before the first real event.
  static const open = 'open';

  @override
  bool operator ==(Object other) =>
      other is ServerEvent &&
      other.type == type &&
      other.data == data &&
      other.id == id;

  @override
  int get hashCode => Object.hash(type, data, id);

  @override
  String toString() =>
      'ServerEvent($type, $data${id == null ? '' : ', id: $id'})';
}

/// Turns the lines of an event stream into events, per the HTML standard's rules: fields
/// accumulate until a blank line dispatches them, a line starting with a colon is a comment,
/// and one space after a field's colon is not part of its value.
///
/// Unlike a browser's EventSource it also dispatches an event that has a type and no data,
/// which is what the API's `ping` is.
///
/// A plain transformer rather than an async* loop on purpose: a generator waiting in
/// `await for` only notices a cancellation at its next event, so a screen that stopped
/// listening would hold its connection open until the server's next heartbeat.
class ServerEventParser extends StreamTransformerBase<String, ServerEvent> {
  const ServerEventParser();

  @override
  Stream<ServerEvent> bind(Stream<String> lines) =>
      Stream<ServerEvent>.eventTransformed(lines, _ServerEventSink.new);
}

class _ServerEventSink implements EventSink<String> {
  _ServerEventSink(this._out);

  final EventSink<ServerEvent> _out;
  String? _type;
  String? _id;
  final _data = StringBuffer();
  var _hasData = false;

  @override
  void add(String line) {
    if (line.isEmpty) {
      if (_type != null || _hasData) {
        _out.add(ServerEvent(_type ?? 'message', _data.toString(), id: _id));
      }
      _type = null;
      _data.clear();
      _hasData = false;
      return;
    }
    if (line.startsWith(':')) return;

    final colon = line.indexOf(':');
    final field = colon < 0 ? line : line.substring(0, colon);
    var value = colon < 0 ? '' : line.substring(colon + 1);
    if (value.startsWith(' ')) value = value.substring(1);

    switch (field) {
      case 'event':
        _type = value;
      case 'data':
        if (_hasData) _data.write('\n');
        _data.write(value);
        _hasData = true;
      case 'id':
        _id = value;
      default:
        // `retry` and anything unknown: the app keeps its own reconnection schedule.
        break;
    }
  }

  @override
  void addError(Object error, [StackTrace? stackTrace]) =>
      _out.addError(error, stackTrace);

  /// An event the server never finished with a blank line is dropped, as the standard says.
  @override
  void close() => _out.close();
}
