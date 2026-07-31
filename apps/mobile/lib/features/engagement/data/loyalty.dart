class LoyaltyBalance {
  const LoyaltyBalance({required this.balance, required this.history});

  final int balance;
  final List<LoyaltyMovement> history;

  factory LoyaltyBalance.fromJson(Map<String, dynamic> json) => LoyaltyBalance(
    balance: json['balance'] as int? ?? 0,
    history: (json['history'] as List<dynamic>? ?? [])
        .map((m) => LoyaltyMovement.fromJson(m as Map<String, dynamic>))
        .toList(),
  );
}

class LoyaltyMovement {
  const LoyaltyMovement({
    required this.points,
    required this.balanceAfter,
    required this.reason,
    required this.createdAt,
  });

  final int points;
  final int balanceAfter;
  final String reason;
  final DateTime createdAt;

  factory LoyaltyMovement.fromJson(Map<String, dynamic> json) =>
      LoyaltyMovement(
        points: json['points'] as int,
        balanceAfter: json['balanceAfter'] as int,
        reason: json['reason'] as String,
        createdAt: DateTime.parse(json['createdAt'] as String),
      );
}

class LeaderboardEntry {
  const LeaderboardEntry({
    required this.rank,
    required this.name,
    required this.balance,
    required this.isMe,
  });

  final int rank;
  final String name;
  final int balance;
  final bool isMe;

  factory LeaderboardEntry.fromJson(Map<String, dynamic> json) =>
      LeaderboardEntry(
        rank: json['rank'] as int,
        name: json['name'] as String,
        balance: json['balance'] as int,
        isMe: json['isMe'] as bool? ?? false,
      );
}

class Leaderboard {
  const Leaderboard({
    required this.entries,
    required this.total,
    this.myRank,
    this.myBalance,
  });

  final List<LeaderboardEntry> entries;
  final int total;

  /// Null when the supporter has no points yet, or is not signed in. Kept separate from
  /// [entries] because someone in 4,000th place is not on the page and still needs telling
  /// where they stand.
  final int? myRank;
  final int? myBalance;

  factory Leaderboard.fromJson(Map<String, dynamic> json) {
    final me = json['me'] as Map<String, dynamic>?;
    return Leaderboard(
      total: json['total'] as int? ?? 0,
      entries: (json['entries'] as List<dynamic>? ?? [])
          .map((e) => LeaderboardEntry.fromJson(e as Map<String, dynamic>))
          .toList(),
      myRank: me?['rank'] as int?,
      myBalance: me?['balance'] as int?,
    );
  }
}
