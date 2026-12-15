import 'dart:convert';

import '../../../core/api/api_client.dart';
import '../../../core/api/api_exception.dart';
import '../../../core/cache/response_store.dart';
import 'match.dart';
import 'match_detail.dart';
import 'standing.dart';

/// The Fixtures section's three lists, read and cached together: they change for the same
/// reasons — a fixture moved, a final whistle.
class Matchday {
  const Matchday({
    required this.next,
    required this.fixtures,
    required this.results,
    required this.validUntil,
  });

  final MatchView? next;

  /// Upcoming matches, soonest first.
  final List<MatchView> fixtures;

  /// Finished matches, most recent first.
  final List<MatchView> results;

  /// When the section should ask the API again. Until then, opening it asks nothing: the
  /// countdown runs on the phone from the kick-off time it already has.
  final DateTime validUntil;
}

/// How long a next match, and the lists that go with it, can be shown without asking.
///
/// Until a quarter of an hour before kick-off, when the match is about to need live data
/// — but never longer than six hours, or one hour on the day itself, so a kick-off the
/// league moves still reaches the phone the same day. A match under way is never cached:
/// its score is the point of looking.
DateTime matchdayValidUntil({required DateTime fetchedAt, MatchView? next}) {
  if (next == null) return fetchedAt.add(const Duration(hours: 6));
  if (next.isUnderway(fetchedAt)) return fetchedAt;
  final beforeKickoff = next.kickoffAt.subtract(const Duration(minutes: 15));
  final untilKickoff = next.kickoffAt.difference(fetchedAt);
  final cap = fetchedAt.add(
    untilKickoff <= const Duration(hours: 24)
        ? const Duration(hours: 1)
        : const Duration(hours: 6),
  );
  return beforeKickoff.isBefore(cap) ? beforeKickoff : cap;
}

/// How long the league table can be shown without asking.
///
/// The table only moves when a match is played, so it waits for the club's next one to
/// finish — checking every quarter of an hour while it is on, since other matches of the
/// round finish around it — and never more than twelve hours.
DateTime standingsValidUntil({
  required DateTime fetchedAt,
  DateTime? nextKickoff,
}) {
  if (nextKickoff == null) return fetchedAt.add(const Duration(hours: 6));
  final dayStarts = nextKickoff.subtract(const Duration(minutes: 15));
  final dayEnds = nextKickoff.add(const Duration(hours: 3));
  if (!fetchedAt.isBefore(dayStarts) && fetchedAt.isBefore(dayEnds)) {
    return fetchedAt.add(const Duration(minutes: 15));
  }
  if (!fetchedAt.isBefore(dayEnds)) {
    return fetchedAt.add(const Duration(hours: 1));
  }
  final cap = fetchedAt.add(const Duration(hours: 12));
  final afterFinalWhistle = nextKickoff.add(
    const Duration(hours: 2, minutes: 15),
  );
  return afterFinalWhistle.isBefore(cap) ? afterFinalWhistle : cap;
}

/// How long a match's own page can be shown without asking: only once it is over, and
/// briefly for the first days, when the provider may still correct a late event. After
/// that a week, not longer: a player's photo or country can still arrive after the match,
/// and a supporter looking back at it should see them.
DateTime? matchDetailValidUntil({
  required DateTime fetchedAt,
  required MatchView match,
}) {
  if (match.status != MatchStatus.finished) return null;
  final recent =
      fetchedAt.difference(match.kickoffAt) < const Duration(days: 3);
  return fetchedAt.add(
    recent ? const Duration(hours: 3) : const Duration(days: 7),
  );
}

class MatchesRepository {
  MatchesRepository(this._api, {this._store, DateTime Function()? now})
    : _now = now ?? DateTime.now;

  final ApiClient _api;

  /// Null in tests that are about the network: then every read goes to the API.
  final ResponseStore? _store;
  final DateTime Function() _now;

  static String _nextKey(String locale) => 'next.$locale';

  /// Versioned with what the cards show: a copy saved before each match named its
  /// competition's key would draw the trophy for the league's badge for as long as it is
  /// kept.
  static String _matchdayKey(String locale) => 'matchday.v2.$locale';

  /// Versioned with what the table's header shows, as the cards' copy is.
  static String _standingsKey(String locale) => 'standings.v2.$locale';

  /// Versioned with what a match page shows: a copy saved before the lineup had places,
  /// photos, countries and each player's match, or before the match named its
  /// competition's key for the badge over the score, would hide them for as long as it is
  /// kept.
  static String _detailKey(String id, String locale) => 'match.v5.$id.$locale';

  /// The next match — from the phone while it is still the next match, from the API once
  /// it may have changed.
  Future<MatchView?> nextMatch(String locale, {bool force = false}) async {
    final now = _now();
    final store = _store;
    final cached = store == null ? null : await store.read(_nextKey(locale));
    if (!force && cached != null && cached.isFreshAt(now)) {
      final match = _parseNext(cached.body);
      if (match != null || cached.body == null) return match;
    }
    final data = await _api.get<dynamic>(
      '/football/next-match?locale=$locale',
      authenticated: false,
    );
    final json = nextMatchJson(data);
    final match = json == null ? null : MatchView.fromJson(json);
    if (store != null) {
      await store.write(
        _nextKey(locale),
        json,
        fetchedAt: now,
        validUntil: matchdayValidUntil(fetchedAt: now, next: match),
      );
      // A different next match means a fixture moved or one was played: the lists that
      // were cached alongside the old one are out of date.
      final before = cached == null ? null : _parseNext(cached.body);
      if (before?.id != match?.id || before?.kickoffAt != match?.kickoffAt) {
        await store.clear(_matchdayKey(locale));
      }
    }
    return match;
  }

  /// The next match, the upcoming fixtures and the results, for the Fixtures section.
  ///
  /// [force] is a supporter's pull to refresh: it always asks the API.
  Future<Matchday> matchday(String locale, {bool force = false}) async {
    final now = _now();
    final store = _store;
    if (!force && store != null) {
      final cached = await store.read(_matchdayKey(locale));
      if (cached != null && cached.isFreshAt(now)) {
        final day = _parseMatchday(cached.body, cached.validUntil);
        if (day != null) return day;
      }
    }
    final raw = await Future.wait([
      _api.get<dynamic>(
        '/football/next-match?locale=$locale',
        authenticated: false,
      ),
      _api.get<List<dynamic>>(
        '/football/fixtures?locale=$locale&limit=50',
        authenticated: false,
      ),
      _api.get<List<dynamic>>(
        '/football/results?locale=$locale&limit=50',
        authenticated: false,
      ),
    ]);
    final nextJson = nextMatchJson(raw[0]);
    final next = nextJson == null ? null : MatchView.fromJson(nextJson);
    final validUntil = matchdayValidUntil(fetchedAt: now, next: next);
    final body = {'next': nextJson, 'fixtures': raw[1], 'results': raw[2]};
    if (store != null) {
      await store.write(
        _matchdayKey(locale),
        body,
        fetchedAt: now,
        validUntil: validUntil,
      );
      await store.write(
        _nextKey(locale),
        nextJson,
        fetchedAt: now,
        validUntil: validUntil,
      );
    }
    return _parseMatchday(body, validUntil)!;
  }

  Future<StandingsTable> standings(String locale, {bool force = false}) async {
    final now = _now();
    final store = _store;
    if (!force && store != null) {
      final cached = await store.read(_standingsKey(locale));
      if (cached != null && cached.isFreshAt(now)) {
        try {
          return StandingsTable.fromJson(cached.body! as Map<String, dynamic>);
        } catch (_) {
          // An entry this build cannot read is a miss.
        }
      }
    }
    final data = await _api.get<Map<String, dynamic>>(
      '/football/standings?locale=$locale',
      authenticated: false,
    );
    final table = StandingsTable.fromJson(data);
    if (store != null) {
      final next = await store.read(_nextKey(locale));
      await store.write(
        _standingsKey(locale),
        data,
        fetchedAt: now,
        validUntil: standingsValidUntil(
          fetchedAt: now,
          nextKickoff: next == null ? null : _parseNext(next.body)?.kickoffAt,
        ),
      );
    }
    return table;
  }

  Future<MatchDetail> detail(
    String id,
    String locale, {
    bool force = false,
  }) async {
    final now = _now();
    final store = _store;
    if (!force && store != null) {
      final cached = await store.read(_detailKey(id, locale));
      if (cached != null && cached.isFreshAt(now)) {
        try {
          return MatchDetail.fromJson(cached.body! as Map<String, dynamic>);
        } catch (_) {}
      }
    }
    final data = await _api.get<Map<String, dynamic>>(
      '/football/matches/$id?locale=$locale',
      authenticated: false,
    );
    final detail = MatchDetail.fromJson(data);
    final validUntil = matchDetailValidUntil(
      fetchedAt: now,
      match: detail.match,
    );
    if (store != null && validUntil != null) {
      await store.write(
        _detailKey(id, locale),
        data,
        fetchedAt: now,
        validUntil: validUntil,
      );
    }
    return detail;
  }

  static MatchView? _parseNext(Object? body) {
    try {
      return body is Map<String, dynamic> ? MatchView.fromJson(body) : null;
    } catch (_) {
      return null;
    }
  }

  static Matchday? _parseMatchday(Object? body, DateTime validUntil) {
    try {
      final map = body! as Map<String, dynamic>;
      List<MatchView> list(Object? items) => (items! as List<dynamic>)
          .map((e) => MatchView.fromJson(e as Map<String, dynamic>))
          .toList();
      final next = map['next'];
      return Matchday(
        next: next == null
            ? null
            : MatchView.fromJson(next as Map<String, dynamic>),
        fixtures: list(map['fixtures']),
        results: list(map['results']),
        validUntil: validUntil,
      );
    } catch (_) {
      return null;
    }
  }

  /// Reads the next-match answer, whose "no match" arrives as an empty body.
  ///
  /// Between seasons the API returns null, and NestJS sends a null as a 200 with no body at
  /// all — and no content type, so Dio does not treat it as JSON and hands over an empty
  /// string. Checking only for null let that string reach the `Map` cast, which threw; the
  /// Matches tab caught only API errors, so it sat on its skeleton forever and the
  /// countdown never appeared anywhere. An empty body is the documented "between seasons"
  /// answer, so it reads as null here.
  ///
  /// A body the transport left undecoded — JSON sent without a JSON content type — is
  /// decoded here rather than refused. Anything else is not a next match, and becomes an
  /// API error so the screen shows its error state instead of crashing.
  static MatchView? nextMatchFrom(Object? data) {
    final json = nextMatchJson(data);
    return json == null ? null : MatchView.fromJson(json);
  }

  /// [nextMatchFrom]'s reading, stopping at the decoded JSON — the form that is cached.
  static Map<String, dynamic>? nextMatchJson(Object? data) {
    var body = data;
    if (body is String) {
      final text = body.trim();
      if (text.isEmpty) return null;
      try {
        body = jsonDecode(text);
      } on FormatException {
        throw const ApiException(
          ApiErrorCode.internal,
          'The next-match answer was not JSON.',
        );
      }
    }
    if (body == null) return null;
    if (body is Map<String, dynamic>) return body;
    throw const ApiException(
      ApiErrorCode.internal,
      'The next-match answer was not a match.',
    );
  }
}
