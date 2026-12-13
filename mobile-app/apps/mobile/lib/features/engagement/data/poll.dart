/// A poll and its options, as the API serves them.
///
/// `voteCount` and `totalVotes` are deliberately nullable rather than defaulted to zero.
/// The API withholds the tally until voting closes or this supporter has voted, and zero is
/// a number a client draws as an empty result bar — which says "nobody voted for this",
/// which is not what is being said.
class Poll {
  const Poll({
    required this.id,
    required this.type,
    required this.question,
    required this.multiSelect,
    required this.maxSelections,
    required this.closesAt,
    required this.open,
    required this.hasVoted,
    required this.options,
    this.description,
    this.totalVotes,
  });

  final String id;
  final String type;
  final String question;
  final String? description;
  final bool multiSelect;
  final int maxSelections;
  final DateTime closesAt;
  final bool open;
  final bool hasVoted;
  final int? totalVotes;
  final List<PollOption> options;

  bool get showsResults => totalVotes != null;

  factory Poll.fromJson(Map<String, dynamic> json) => Poll(
    id: json['id'] as String,
    type: json['type'] as String,
    question: json['question'] as String,
    description: json['description'] as String?,
    multiSelect: json['multiSelect'] as bool? ?? false,
    maxSelections: json['maxSelections'] as int? ?? 1,
    closesAt: DateTime.parse(json['closesAt'] as String),
    open: json['open'] as bool? ?? false,
    hasVoted: json['hasVoted'] as bool? ?? false,
    totalVotes: json['totalVotes'] as int?,
    options: (json['options'] as List<dynamic>)
        .map((o) => PollOption.fromJson(o as Map<String, dynamic>))
        .toList(),
  );
}

class PollOption {
  const PollOption({
    required this.id,
    required this.label,
    required this.votedByMe,
    this.playerId,
    this.voteCount,
  });

  final String id;
  final String label;
  final String? playerId;
  final int? voteCount;
  final bool votedByMe;

  factory PollOption.fromJson(Map<String, dynamic> json) => PollOption(
    id: json['id'] as String,
    label: json['label'] as String,
    playerId: json['playerId'] as String?,
    voteCount: json['voteCount'] as int?,
    votedByMe: json['votedByMe'] as bool? ?? false,
  );
}
