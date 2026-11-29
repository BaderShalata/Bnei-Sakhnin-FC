import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../design_system/action_feedback.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/avatar.dart';
import '../../../design_system/state_views.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/auth_controller.dart';
import '../data/player.dart';
import 'squad_screen.dart';

class PlayerScreen extends ConsumerStatefulWidget {
  const PlayerScreen({super.key, required this.slug});

  final String slug;

  @override
  ConsumerState<PlayerScreen> createState() => _PlayerScreenState();
}

class _PlayerScreenState extends ConsumerState<PlayerScreen> {
  Player? _player;
  bool _loading = true;
  ApiException? _error;
  bool? _following;
  bool _togglingFollow = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final locale = Localizations.localeOf(context).languageCode;
      final player = await ref
          .read(squadRepositoryProvider)
          .player(widget.slug, locale);
      if (mounted) {
        setState(() {
          _player = player;
          _loading = false;
        });
      }
      // Follow state is fetched separately and only when signed in. A signed-out supporter
      // can read every player page; they simply cannot follow, and asking the server about
      // a follow they cannot have would fail for no reason.
      if (ref.read(authControllerProvider) is AuthSignedIn) {
        final following = await ref
            .read(squadRepositoryProvider)
            .isFollowing(widget.slug);
        if (mounted) setState(() => _following = following);
      }
    } on ApiException catch (e) {
      if (mounted) {
        setState(() {
          _error = e;
          _loading = false;
        });
      }
    }
  }

  Future<void> _toggleFollow() async {
    final current = _following ?? false;
    // Optimistic, because a follow button that waits for a round trip feels broken.
    setState(() {
      _following = !current;
      _togglingFollow = true;
    });
    try {
      final result = await ref
          .read(squadRepositoryProvider)
          .setFollowing(widget.slug, !current);
      if (mounted) setState(() => _following = result);
    } on ApiException catch (e) {
      // Put it back. Leaving it where the supporter tapped while the server disagrees is
      // worse than not moving — they would believe they were following someone they are not.
      //
      // And say why. A button that un-presses itself in silence reads as a tap that did not
      // register, so the supporter taps again.
      if (mounted) {
        setState(() => _following = current);
        showActionFailed(context, e);
      }
    } finally {
      if (mounted) setState(() => _togglingFollow = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final l10n = AppLocalizations.of(context)!;
    final player = _player;

    return Scaffold(
      appBar: AppBar(title: Text(player?.shortName ?? '')),
      body: Builder(
        builder: (context) {
          if (_loading) return const LoadingView(height: 240);
          if (_error != null) {
            return Padding(
              padding: const EdgeInsets.all(SakhninTokens.space4),
              child: _error!.code == ApiErrorCode.offline
                  ? OfflineView(onRetry: _load)
                  : ErrorView(
                      onRetry: _load,
                      message: _error!.localizedMessage(context),
                    ),
            );
          }
          if (player == null) return EmptyView(message: l10n.stateEmpty);

          return ListView(
            padding: const EdgeInsets.all(SakhninTokens.space4),
            children: [
              Center(
                child: Column(
                  children: [
                    // Large here, because this is the one screen that is about this
                    // person rather than about the squad.
                    PersonAvatar(
                      name: player.fullName,
                      photo: player.photo,
                      size: 112,
                    ),
                    const SizedBox(height: SakhninTokens.space3),
                    Text(
                      player.squadNumber?.toString() ?? '',
                      style: theme.textTheme.displayLarge?.copyWith(
                        color: theme.colorScheme.primary,
                        fontFeatures: const [FontFeature.tabularFigures()],
                      ),
                    ),
                    Text(
                      player.fullName,
                      style: theme.textTheme.headlineMedium,
                    ),
                  ],
                ),
              ),
              if (_following != null) ...[
                const SizedBox(height: SakhninTokens.space4),
                Center(
                  child: _following!
                      ? OutlinedButton.icon(
                          onPressed: _togglingFollow ? null : _toggleFollow,
                          icon: const Icon(Icons.star),
                          label: Text(l10n.following),
                        )
                      : FilledButton.icon(
                          onPressed: _togglingFollow ? null : _toggleFollow,
                          icon: const Icon(Icons.star_border),
                          label: Text(l10n.follow),
                        ),
                ),
                const SizedBox(height: SakhninTokens.space2),
                Center(
                  child: Text(
                    l10n.followExplanation,
                    textAlign: TextAlign.center,
                    style: theme.textTheme.labelSmall?.copyWith(
                      color: theme.extension<SakhninColours>()!.onSurfaceMuted,
                    ),
                  ),
                ),
              ],
              const SizedBox(height: SakhninTokens.space6),
              Row(
                children: [
                  _Stat(label: l10n.statAppearances, value: player.appearances),
                  _Stat(label: l10n.statGoals, value: player.goals),
                  _Stat(label: l10n.statAssists, value: player.assists),
                ],
              ),
              const SizedBox(height: SakhninTokens.space6),
              if (player.age != null)
                _Fact(label: l10n.factAge, value: '${player.age}'),
              if (player.heightCm != null)
                _Fact(label: l10n.factHeight, value: '${player.heightCm} cm'),
              if (player.nationality != null)
                _Fact(label: l10n.factNationality, value: player.nationality!),
              if (player.biography != null && player.biography!.isNotEmpty) ...[
                const SizedBox(height: SakhninTokens.space4),
                Text(player.biography!, style: theme.textTheme.bodyLarge),
              ],
              const SizedBox(height: SakhninTokens.space10),
            ],
          );
        },
      ),
    );
  }
}

class _Stat extends StatelessWidget {
  const _Stat({required this.label, required this.value});

  final String label;
  final int value;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    return Expanded(
      child: Column(
        children: [
          Text(
            '$value',
            style: theme.textTheme.displayMedium?.copyWith(
              fontFeatures: const [FontFeature.tabularFigures()],
            ),
          ),
          Text(
            label,
            style: theme.textTheme.labelSmall?.copyWith(
              color: colours.onSurfaceMuted,
            ),
          ),
        ],
      ),
    );
  }
}

class _Fact extends StatelessWidget {
  const _Fact({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: SakhninTokens.space2),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            label,
            style: theme.textTheme.bodyMedium?.copyWith(
              color: colours.onSurfaceMuted,
            ),
          ),
          Text(value, style: theme.textTheme.bodyMedium),
        ],
      ),
    );
  }
}
