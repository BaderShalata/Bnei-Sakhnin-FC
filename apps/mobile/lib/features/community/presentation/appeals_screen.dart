// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/floodlight.dart';
import '../../../design_system/motion.dart';
import '../../../design_system/state_views.dart';
import '../../../l10n/app_localizations.dart';
import '../data/community_models.dart';
import '../data/community_repository.dart';

final _appealsProvider = FutureProvider.autoDispose<List<AppealableDecision>>((
  ref,
) async {
  return ref.watch(communityRepositoryProvider).myAppeals();
});

/// Moderation decisions about the supporter, and the appeals they filed.
///
/// The honest counterpart to content quietly disappearing: a supporter whose post was
/// removed can see that it happened, why, and — once they appeal — what the answer was.
/// Reached from the account screen, behind the same community flag as the feed: when the
/// club has not switched the community on, the API answers 404 and this reads it as "not
/// launched yet" rather than an error, exactly as the feed does.
class AppealsScreen extends ConsumerWidget {
  const AppealsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context)!;
    final appeals = ref.watch(_appealsProvider);

    return Scaffold(
      appBar: AppBar(
        title: Text(l10n.appealsTitle),
        flexibleSpace: const LitField(depth: 0.4),
      ),
      body: appeals.when(
        loading: () => const SkeletonList(
          padding: EdgeInsetsDirectional.all(SakhninTokens.space3),
        ),
        error: (error, _) => _Unavailable(error: error),
        data: (decisions) {
          if (decisions.isEmpty) {
            return _Centred(child: EmptyView(message: l10n.appealsEmpty));
          }
          return RefreshIndicator(
            onRefresh: () async => ref.invalidate(_appealsProvider),
            child: ListView(
              padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
              children: [
                Padding(
                  padding: const EdgeInsetsDirectional.only(
                    bottom: SakhninTokens.space4,
                  ),
                  child: Text(
                    l10n.appealsIntro,
                    style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                      color: Theme.of(
                        context,
                      ).extension<SakhninColours>()!.onSurfaceMuted,
                    ),
                  ),
                ),
                for (final (i, decision) in decisions.indexed)
                  Entrance(
                    index: i,
                    child: _DecisionCard(
                      decision: decision,
                      onFiled: () => ref.invalidate(_appealsProvider),
                    ),
                  ),
              ],
            ),
          );
        },
      ),
    );
  }
}

class _DecisionCard extends ConsumerWidget {
  const _DecisionCard({required this.decision, required this.onFiled});

  final AppealableDecision decision;
  final VoidCallback onFiled;

  String _actionLabel(AppLocalizations l10n) => switch (decision.action) {
    'hide' => l10n.appealActionHide,
    'suspend' => l10n.appealActionSuspend,
    _ => l10n.appealActionRemove,
  };

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final l10n = AppLocalizations.of(context)!;
    final appeal = decision.appeal;

    return Card(
      margin: const EdgeInsetsDirectional.only(bottom: SakhninTokens.space3),
      child: Padding(
        padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(_actionLabel(l10n), style: theme.textTheme.titleMedium),
            const SizedBox(height: SakhninTokens.space1),
            Text(
              decision.reason,
              style: theme.textTheme.bodyMedium?.copyWith(
                color: colours.onSurfaceMuted,
              ),
            ),
            const SizedBox(height: SakhninTokens.space3),
            if (appeal == null)
              Align(
                alignment: AlignmentDirectional.centerEnd,
                child: FilledButton(
                  onPressed: () => _openAppealSheet(context, ref),
                  child: Text(l10n.appealFileButton),
                ),
              )
            else
              _AppealState(appeal: appeal),
          ],
        ),
      ),
    );
  }

  Future<void> _openAppealSheet(BuildContext context, WidgetRef ref) async {
    final filed = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      builder: (_) =>
          _AppealSheet(moderationEventId: decision.moderationEventId),
    );
    if (filed ?? false) onFiled();
  }
}

class _AppealState extends StatelessWidget {
  const _AppealState({required this.appeal});

  final MyAppeal appeal;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final l10n = AppLocalizations.of(context)!;

    final (label, tone) = switch (appeal.status) {
      AppealStatus.open => (l10n.appealStatusOpen, colours.onSurfaceMuted),
      AppealStatus.upheld => (l10n.appealStatusUpheld, colours.onSurfaceMuted),
      // The one outcome in the supporter's favour reads in the brand colour, not muted.
      AppealStatus.overturned => (
        l10n.appealStatusOverturned,
        colours.brandPrimary,
      ),
    };

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: theme.textTheme.labelLarge?.copyWith(
            color: tone,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: SakhninTokens.space2),
        Text(l10n.appealYourWords, style: theme.textTheme.labelSmall),
        Text(appeal.body, style: theme.textTheme.bodyMedium),
        if (appeal.decisionNote != null) ...[
          const SizedBox(height: SakhninTokens.space2),
          Text(l10n.appealModeratorReply, style: theme.textTheme.labelSmall),
          Text(appeal.decisionNote!, style: theme.textTheme.bodyMedium),
        ],
      ],
    );
  }
}

class _AppealSheet extends ConsumerStatefulWidget {
  const _AppealSheet({required this.moderationEventId});

  final String moderationEventId;

  @override
  ConsumerState<_AppealSheet> createState() => _AppealSheetState();
}

class _AppealSheetState extends ConsumerState<_AppealSheet> {
  final _controller = TextEditingController();
  bool _submitting = false;
  String? _error;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final l10n = AppLocalizations.of(context)!;
    final body = _controller.text.trim();
    // Matches the API's floor, so the common rejection is caught here without a round trip.
    if (body.length < 10) {
      setState(() => _error = l10n.appealTooShort);
      return;
    }
    setState(() {
      _submitting = true;
      _error = null;
    });
    try {
      await ref
          .read(communityRepositoryProvider)
          .fileAppeal(widget.moderationEventId, body);
      if (mounted) Navigator.of(context).pop(true);
    } on ApiException catch (e) {
      if (mounted) {
        setState(() {
          _submitting = false;
          _error = e.localizedMessage(context);
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final l10n = AppLocalizations.of(context)!;
    // Padded past the keyboard, so the send button is not hidden under it.
    final insets = MediaQuery.viewInsetsOf(context);

    return Padding(
      padding: EdgeInsets.only(bottom: insets.bottom),
      // Clear of the home indicator too. The keyboard already takes the device's bottom
      // padding away while it is up, so the two never stack.
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.all(SakhninTokens.space4),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(l10n.appealFileTitle, style: theme.textTheme.headlineSmall),
              const SizedBox(height: SakhninTokens.space2),
              Text(
                l10n.appealFileHint,
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: theme.extension<SakhninColours>()!.onSurfaceMuted,
                ),
              ),
              const SizedBox(height: SakhninTokens.space3),
              TextField(
                controller: _controller,
                maxLines: 4,
                maxLength: 1000,
                autofocus: true,
                textInputAction: TextInputAction.newline,
                // The theme's field, filled and ruled like every other in the app.
                decoration: InputDecoration(errorText: _error),
              ),
              const SizedBox(height: SakhninTokens.space2),
              SizedBox(
                width: double.infinity,
                child: FilledButton(
                  onPressed: _submitting ? null : _submit,
                  child: Text(l10n.appealSubmit),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// A 404 means the club has not switched the community on — not an error, the same way the
/// feed treats it. Anything else is a genuine failure with a retry.
class _Unavailable extends ConsumerWidget {
  const _Unavailable({required this.error});

  final Object error;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context)!;
    final code = error is ApiException ? (error as ApiException).code : null;

    if (code == ApiErrorCode.notFound) {
      return _Centred(child: EmptyView(message: l10n.appealsEmpty));
    }
    return _Centred(
      child: code == ApiErrorCode.offline
          ? OfflineView(onRetry: () => ref.invalidate(_appealsProvider))
          : ErrorView(
              onRetry: () => ref.invalidate(_appealsProvider),
              message: error is ApiException
                  ? (error as ApiException).localizedMessage(context)
                  : null,
            ),
    );
  }
}

class _Centred extends StatelessWidget {
  const _Centred({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => Center(
    child: SingleChildScrollView(
      padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
      child: child,
    ),
  );
}
