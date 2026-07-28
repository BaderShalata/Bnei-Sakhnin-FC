import '../../../core/api/api_client.dart';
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
    // Null is a legitimate answer between seasons, not an error.
    if (data == null) return null;
    return MatchView.fromJson(data as Map<String, dynamic>);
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
