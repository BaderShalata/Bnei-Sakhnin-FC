import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../auth/data/auth_controller.dart';
import 'loyalty.dart';
import 'poll.dart';

class PollsRepository {
  const PollsRepository(this._api);

  final ApiClient _api;

  Future<List<Poll>> list(String locale) async {
    // `authenticated: true` even though the route is public: the header is omitted when
    // there is no token, and sending it when there is one is what makes `votedByMe` and the
    // results visibility reflect *this* supporter rather than an anonymous view.
    final data = await _api.get<List<dynamic>>('/polls?locale=$locale');
    return data.map((p) => Poll.fromJson(p as Map<String, dynamic>)).toList();
  }

  /// Returns the poll as it now stands, with results visible to this voter.
  ///
  /// Every chosen option goes in one request: a multi-select poll is one decision, and
  /// sending them separately would leave half a vote cast if the second call failed.
  Future<Poll> vote(
    String pollId,
    List<String> optionIds,
    String locale,
  ) async {
    final data = await _api.post<Map<String, dynamic>>(
      '/polls/$pollId/vote?locale=$locale',
      body: {'optionIds': optionIds},
    );
    return Poll.fromJson(data);
  }
}

final pollsRepositoryProvider = Provider<PollsRepository>(
  (ref) => PollsRepository(ref.watch(apiClientProvider)),
);

class LoyaltyRepository {
  const LoyaltyRepository(this._api);

  final ApiClient _api;

  Future<LoyaltyBalance> me() async {
    final data = await _api.get<Map<String, dynamic>>('/loyalty/me');
    return LoyaltyBalance.fromJson(data);
  }

  Future<Leaderboard> leaderboard({int limit = 20}) async {
    final data = await _api.get<Map<String, dynamic>>(
      '/loyalty/leaderboard?limit=$limit',
    );
    return Leaderboard.fromJson(data);
  }
}

final loyaltyRepositoryProvider = Provider<LoyaltyRepository>(
  (ref) => LoyaltyRepository(ref.watch(apiClientProvider)),
);
