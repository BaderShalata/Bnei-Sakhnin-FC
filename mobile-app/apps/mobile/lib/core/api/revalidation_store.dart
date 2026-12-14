/// The last answer to each GET that came with an ETag, so the next request for it can ask
/// "has this changed?" (If-None-Match) and a "no" (304 Not Modified) costs no body.
///
/// That is most of the app's requests while a match is on: the live connection says when the
/// match changed, the app asks again, and every other request in between — a screen opened
/// twice, the half-minute check without a live connection — comes back as a 304 of a few
/// hundred bytes instead of the whole match page.
///
/// In memory only, and small: the ResponseStore keeps what must survive a restart. A 304 is
/// only ever answered for the bytes the server would have sent, so a stored answer is never
/// shown to anyone it would not have been sent to.
class RevalidationStore {
  RevalidationStore({this.capacity = 100});

  final int capacity;

  /// Least recently used first (a map literal keeps insertion order).
  final Map<String, ({String etag, Object? data})> _entries = {};

  ({String etag, Object? data})? lookup(String key) {
    final hit = _entries.remove(key);
    if (hit != null) _entries[key] = hit;
    return hit;
  }

  /// Remembers [data] under [etag], or forgets the key when the answer came without one.
  void remember(String key, String? etag, Object? data) {
    _entries.remove(key);
    if (etag == null || etag.isEmpty) return;
    _entries[key] = (etag: etag, data: data);
    while (_entries.length > capacity) {
      _entries.remove(_entries.keys.first);
    }
  }

  void clear() => _entries.clear();

  int get length => _entries.length;
}
