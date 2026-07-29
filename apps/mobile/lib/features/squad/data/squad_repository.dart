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
        .map(
          (e) => PositionGroup(
            position: (e as Map<String, dynamic>)['position'] as String,
            players: (e['players'] as List<dynamic>)
                .map((p) => Player.fromJson(p as Map<String, dynamic>))
                .toList(),
          ),
        )
        .toList();
  }

  Future<List<StaffMember>> staff(String locale) async {
    final data = await _api.get<List<dynamic>>(
      '/football/staff?locale=$locale',
      authenticated: false,
    );
    return data
        .map((e) => StaffMember.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<Player> player(String slug, String locale) async {
    final data = await _api.get<Map<String, dynamic>>(
      '/football/players/$slug?locale=$locale',
      authenticated: false,
    );
    return Player.fromJson(data);
  }

  Future<bool> isFollowing(String slug) async {
    final data = await _api.get<Map<String, dynamic>>(
      '/me/following/players/$slug',
    );
    return data['following'] as bool;
  }

  Future<bool> setFollowing(String slug, bool follow) async {
    final data = follow
        ? await _api.post<Map<String, dynamic>>('/me/following/players/$slug')
        : await _api.delete<Map<String, dynamic>>(
            '/me/following/players/$slug',
          );
    return data['following'] as bool;
  }

  Future<List<Player>> following(String locale) async {
    final data = await _api.get<List<dynamic>>(
      '/me/following/players?locale=$locale',
    );
    return data
        .map(
          (e) => Player.fromJson({
            ...e as Map<String, dynamic>,
            // The follow list is a projection, not a full player record; fill the fields
            // the shared model requires but the endpoint does not carry.
            'id': (e)['slug'] as String,
            'appearances': (e)['appearances'] ?? 0,
            'assists': (e)['assists'] ?? 0,
          }),
        )
        .toList();
  }
}
