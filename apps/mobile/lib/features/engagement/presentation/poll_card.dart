import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../design_system/action_feedback.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/brand.dart';
import '../../../l10n/app_localizations.dart';
import '../data/poll.dart';
import '../data/polls_repository.dart';

/// A poll, votable in place.
///
/// Two states in one card rather than two screens: before voting it is a list of choices,
/// after voting the same rows become result bars. Keeping the layout identical means the
/// option a supporter tapped stays exactly where it was, so they can see their own choice
/// against the rest without hunting for it.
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
      child: Column(
        // Stretch, not start. `BrandHero` has no width of its own, so under `start` it
        // shrank to the width of its own text and sat against one edge of the card —
        // which in Arabic put a ragged red block on the right of an otherwise full-width
        // card. The banner is meant to span the card it heads.
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // The question sits on the club's colours. A poll is the one thing on the screen
          // asking the supporter for something, and it should not look like a list item.
          BrandHero(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  _poll.type == 'motm' ? l10n.pollMotm : l10n.pollGeneric,
                  style: theme.textTheme.labelSmall?.copyWith(
                    color: Colors.white.withValues(alpha: 0.82),
                  ),
                ),
                const SizedBox(height: SakhninTokens.space2),
                Text(
                  _poll.question,
                  style: theme.textTheme.titleLarge?.copyWith(
                    color: Colors.white,
                  ),
                ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(SakhninTokens.space4),
            child: Column(
              children: [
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
                  const SizedBox(height: SakhninTokens.space3),
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton(
                      onPressed: _chosen.isEmpty || _sending ? null : _submit,
                      child: _sending
                          ? const SizedBox(
                              height: 18,
                              width: 18,
                              child: CircularProgressIndicator(strokeWidth: 2),
                            )
                          : Text(l10n.actionVote),
                    ),
                  ),
                ] else
                  Padding(
                    padding: const EdgeInsets.only(top: SakhninTokens.space2),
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
        ],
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

    return Padding(
      padding: const EdgeInsets.only(bottom: SakhninTokens.space2),
      child: Semantics(
        button: votable,
        selected: selected || option.votedByMe,
        // A percentage is the thing a screen reader user needs; the bar carries it visually
        // and would otherwise say nothing at all.
        value: count == null ? null : '${(share * 100).round()} per cent',
        child: InkWell(
          onTap: votable ? onTap : null,
          borderRadius: BorderRadius.circular(SakhninTokens.radiusMd),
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
                            ? colours.brandPrimary.withValues(alpha: 0.22)
                            : colours.onSurfaceMuted.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(
                          SakhninTokens.radiusMd,
                        ),
                      ),
                    ),
                  ),
                ),
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: SakhninTokens.space3,
                  vertical: SakhninTokens.space3,
                ),
                decoration: BoxDecoration(
                  border: Border.all(
                    color: selected ? colours.brandPrimary : colours.border,
                    width: selected ? 2 : 1,
                  ),
                  borderRadius: BorderRadius.circular(SakhninTokens.radiusMd),
                ),
                child: Row(
                  children: [
                    if (votable)
                      Icon(
                        selected
                            ? Icons.radio_button_checked
                            : Icons.radio_button_unchecked,
                        size: 20,
                        color: selected
                            ? colours.brandPrimary
                            : colours.onSurfaceMuted,
                      )
                    else if (option.votedByMe)
                      // A tick as well as the tinted bar: colour alone says nothing to a
                      // supporter with a colour vision deficiency, or in direct sun.
                      Icon(
                        Icons.check_circle,
                        size: 20,
                        color: colours.brandPrimary,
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
                      Text(
                        '${(share * 100).round()}%',
                        style: theme.textTheme.labelMedium?.copyWith(
                          color: colours.onSurfaceMuted,
                          fontFeatures: const [FontFeature.tabularFigures()],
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
