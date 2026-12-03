import 'dart:convert';

import '../../../core/api/api_client.dart';
import '../../../core/api/api_exception.dart';
import 'match.dart';
import 'match_detail.dart';
import 'standing.dart';

class MatchesRepository {
  const MatchesRepository(this._api);

  final ApiClient _api;

  Future<MatchView?> nextMatch(String locale) async {
    final data = await _api.get<dynamic>(
      '/football/next-match?locale=$locale',
      authenticated: false,
    );
    return nextMatchFrom(data);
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
    if (body is Map<String, dynamic>) return MatchView.fromJson(body);
    throw const ApiException(
      ApiErrorCode.internal,
      'The next-match answer was not a match.',
    );
  }

  Future<List<MatchView>> fixtures(String locale) async {
    final data = await _api.get<List<dynamic>>(
      '/football/fixtures?locale=$locale&limit=20',
      authenticated: false,
    );
    return data
        .map((e) => MatchView.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<List<MatchView>> results(String locale) async {
    final data = await _api.get<List<dynamic>>(
      '/football/results?locale=$locale&limit=20',
      authenticated: false,
    );
    return data
        .map((e) => MatchView.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<StandingsTable> standings(String locale) async {
    final data = await _api.get<Map<String, dynamic>>(
      '/football/standings?locale=$locale',
      authenticated: false,
    );
    return StandingsTable.fromJson(data);
  }

  Future<MatchDetail> detail(String id, String locale) async {
    final data = await _api.get<Map<String, dynamic>>(
      '/football/matches/$id?locale=$locale',
      authenticated: false,
    );
    return MatchDetail.fromJson(data);
  }
}
