class NotificationPreferences {
  const NotificationPreferences({
    required this.news,
    required this.matches,
    required this.goals,
    required this.tickets,
    required this.store,
    required this.community,
    required this.favouritePlayers,
    required this.marketing,
    this.quietHoursStart,
    this.quietHoursEnd,
  });

  final bool news;
  final bool matches;
  final bool goals;
  final bool tickets;
  final bool store;
  final bool community;
  final bool favouritePlayers;

  /// Opt-in, separate from everything else. Service messages and marketing are different
  /// things, and bundling them is how a supporter ends up unable to turn off advertising
  /// without also losing their ticket confirmations.
  final bool marketing;

  final String? quietHoursStart;
  final String? quietHoursEnd;

  bool get hasQuietHours => quietHoursStart != null && quietHoursEnd != null;

  static NotificationPreferences fromJson(Map<String, dynamic> j) =>
      NotificationPreferences(
        news: j['news'] as bool,
        matches: j['matches'] as bool,
        goals: j['goals'] as bool,
        tickets: j['tickets'] as bool,
        store: j['store'] as bool,
        community: j['community'] as bool,
        favouritePlayers: j['favouritePlayers'] as bool,
        marketing: j['marketing'] as bool,
        quietHoursStart: j['quietHoursStart'] as String?,
        quietHoursEnd: j['quietHoursEnd'] as String?,
      );
}
