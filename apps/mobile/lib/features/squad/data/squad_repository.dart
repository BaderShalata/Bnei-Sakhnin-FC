import '../../../core/api/api_client.dart';
import 'player.dart';

class SquadRepository {
  const SquadRepository(this._api);

  final ApiClient _api;

  Future<List<PositionGroup>> squad(String locale) async {
    final data = await _api.get<Map<String, dynamic>>(
      '/football/squad?locale=$locale',
      authenticated: false,
    );
    return (data['positions'] as List<dynamic>)
        .map((e) => PositionGroup(
              position: (e as Map<String, dynamic>)['position'] as String,
              players: (e['players'] as List<dynamic>)
                  .map((p) => Player.fromJson(p as Map<String, dynamic>))
                  .toList(),
            ))
        .toList();
  }

  Future<Player> player(String slug, String locale) async {
    final data = await _api.get<Map<String, dynamic>>(
      '/football/players/$slug?locale=$locale',
      authenticated: false,
    );
    return Player.fromJson(data);
  }
}
