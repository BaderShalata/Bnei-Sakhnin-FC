// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../design_system/action_feedback.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/floodlight.dart';
import '../../../l10n/app_localizations.dart';
import '../data/poll.dart';
import '../data/polls_repository.dart';

/// A poll, votable in place.
///
/// Two states in one card rather than two screens: before voting it is a list of choices,
/// after voting the same rows become result bars. Keeping the layout identical means the
/// option a supporter tapped stays exactly where it was, so they can see their own choice
/// against the rest without hunting for it.
///
/// It used to open on a red banner. It lives on the Matches screen, under the next-match
/// scoreboard, and the scoreboard is that screen's lit field: a second field a thumb's
/// width below it cancels the first. The question is the card's heading instead, and the
/// lacquered vote button is what says this card is asking for something. The small label
/// that sat above the question ("Man of the match") went with the banner — the question
/// says what it asks.
class PollCard extends ConsumerStatefulWidget {
  const PollCard({super.key, required this.poll, required this.locale});

  final Poll poll;
  final String locale;

  @override
  ConsumerState<PollCard> createState() => _PollCardState();
}

class _PollCardState extends ConsumerState<PollCard> {
  late Poll _poll = widget.poll;
  final _chosen = <String>{};
  bool _sending = false;

  Future<void> _submit() async {
    if (_chosen.isEmpty || _sending) return;
    setState(() => _sending = true);
    try {
      final updated = await ref
          .read(pollsRepositoryProvider)
          .vote(_poll.id, _chosen.toList(), widget.locale);
      if (mounted) setState(() => _poll = updated);
    } on ApiException catch (e) {
      // Nothing optimistic to roll back — the card only changes once the server has
      // accepted the vote. Saying why still matters: a button that does nothing reads as a
      // tap that missed.
      if (mounted) showActionFailed(context, e);
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final l10n = AppLocalizations.of(context)!;
    final colours = theme.extension<SakhninColours>()!;
    final votable = _poll.open && !_poll.hasVoted;

    return Card(
      clipBehavior: Clip.antiAlias,
      child: Padding(
        padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(_poll.question, style: theme.textTheme.headlineSmall),
            const SizedBox(height: SakhninTokens.space4),
            for (final option in _poll.options)
              _OptionRow(
                option: option,
                total: _poll.totalVotes,
                selected: _chosen.contains(option.id),
                votable: votable,
                onTap: () => setState(() {
                  if (_poll.multiSelect) {
                    _chosen.contains(option.id)
                        ? _chosen.remove(option.id)
                        : _chosen.add(option.id);
                  } else {
                    // Single-select: tapping a second option replaces the first rather
                    // than adding to it, which is what the server would reject anyway.
                    _chosen
                      ..clear()
                      ..add(option.id);
                  }
                }),
              ),
            if (votable) ...[
              const SizedBox(height: SakhninTokens.space2),
              FilledButton(
                onPressed: _chosen.isEmpty || _sending ? null : _submit,
                child: _sending
                    ? const SizedBox(
                        height: SakhninTokens.iconSm,
                        width: SakhninTokens.iconSm,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : Text(l10n.actionVote),
              ),
            ] else
              Padding(
                padding: const EdgeInsetsDirectional.only(
                  top: SakhninTokens.space1,
                ),
                child: Text(
                  _poll.hasVoted ? l10n.pollThanks : l10n.pollClosed,
                  style: theme.textTheme.labelSmall?.copyWith(
                    color: colours.onSurfaceMuted,
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

/// One option: a choice before voting, a result bar afterwards.
class _OptionRow extends StatelessWidget {
  const _OptionRow({
    required this.option,
    required this.total,
    required this.selected,
    required this.votable,
    required this.onTap,
  });

  final PollOption option;
  final int? total;
  final bool selected;
  final bool votable;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final count = option.voteCount;
    // Guarded against a zero total: a closed poll nobody voted in would otherwise divide by
    // zero and render every bar full.
    final share = (count != null && total != null && total! > 0)
        ? count / total!
        : 0.0;
    final percent = '${(share * 100).round()}%';
    final radius = BorderRadius.circular(SakhninTokens.radiusMd);
    final board = Scoreboard.compact();

    return Padding(
      padding: const EdgeInsetsDirectional.only(bottom: SakhninTokens.space2),
      child: Semantics(
        button: votable,
        selected: selected || option.votedByMe,
        // A percentage is the thing a screen reader user needs; the bar carries it visually
        // and would otherwise say nothing at all. The sign rather than a word, so it is read
        // in the supporter's own language rather than in English.
        value: count == null ? null : percent,
        child: InkWell(
          onTap: votable ? onTap : null,
          borderRadius: radius,
          child: Stack(
            children: [
              // The bar is drawn behind the row rather than beside it, so the label stays
              // at a fixed position whether or not results are showing.
              if (count != null)
                Positioned.fill(
                  child: FractionallySizedBox(
                    alignment: AlignmentDirectional.centerStart,
                    widthFactor: share.clamp(0.0, 1.0),
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        color: option.votedByMe
                            ? theme.colorScheme.primary.withValues(alpha: 0.22)
                            : colours.onSurfaceMuted.withValues(alpha: 0.12),
                        borderRadius: radius,
                      ),
                    ),
                  ),
                ),
              Container(
                padding: const EdgeInsetsDirectional.all(SakhninTokens.space3),
                decoration: BoxDecoration(
                  border: Border.all(
                    // One width whether chosen or not, the colour alone changing: a rule
                    // that thickens on selection grows the row and shifts every option
                    // below it under the thumb that just tapped.
                    color: selected
                        ? theme.colorScheme.primary
                        : colours.border,
                  ),
                  borderRadius: radius,
                ),
                child: Row(
                  children: [
                    if (votable)
                      Icon(
                        selected
                            ? Icons.radio_button_checked
                            : Icons.radio_button_unchecked,
                        size: SakhninTokens.iconSm,
                        color: selected
                            ? theme.colorScheme.primary
                            : colours.onSurfaceMuted,
                      )
                    else if (option.votedByMe)
                      // A tick as well as the tinted bar: colour alone says nothing to a
                      // supporter with a colour vision deficiency, or in direct sun.
                      Icon(
                        Icons.check_circle,
                        size: SakhninTokens.iconSm,
                        color: theme.colorScheme.primary,
                      ),
                    if (votable || option.votedByMe)
                      const SizedBox(width: SakhninTokens.space2),
                    Expanded(
                      child: Text(
                        option.label,
                        style: theme.textTheme.bodyMedium?.copyWith(
                          fontWeight: option.votedByMe ? FontWeight.w700 : null,
                        ),
                      ),
                    ),
                    if (count != null)
                      // The result as a scoreboard figure: Inter at its heaviest, tabular,
                      // at the label's own size.
                      Text(
                        percent,
                        style: theme.textTheme.labelLarge?.copyWith(
                          fontFamily: board.fontFamily,
                          fontFamilyFallback: board.fontFamilyFallback,
                          fontWeight: board.fontWeight,
                          fontFeatures: board.fontFeatures,
                          letterSpacing: 0,
                          color: option.votedByMe
                              ? null
                              : colours.onSurfaceMuted,
                        ),
                      ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
