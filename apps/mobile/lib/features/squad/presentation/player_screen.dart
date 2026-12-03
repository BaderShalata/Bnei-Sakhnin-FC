// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../design_system/action_feedback.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/floodlight.dart';
import '../../../design_system/motion.dart';
import '../../../design_system/state_views.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/auth_controller.dart';
import '../data/player.dart';
import 'player_visuals.dart';
import 'squad_screen.dart';

/// The avatar on the player's own page: large, because this is the one screen about this
/// person rather than about the squad.
const _boardAvatarSize = 96.0;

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
    final colours = theme.extension<SakhninColours>()!;
    final l10n = AppLocalizations.of(context)!;
    final player = _player;

    return Scaffold(
      appBar: AppBar(
        title: Text(player?.shortName ?? ''),
        flexibleSpace: const LitField(depth: 0.4),
      ),
      body: Builder(
        builder: (context) {
          if (_loading) {
            return const Padding(
              padding: EdgeInsets.all(SakhninTokens.space4),
              child: LoadingView(height: 240),
            );
          }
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

          final facts = <Widget>[
            if (player.age != null)
              _Fact(label: l10n.factAge, value: '${player.age}'),
            if (player.heightCm != null)
              _Fact(
                label: l10n.factHeight,
                value: l10n.playerHeightCm(player.heightCm!),
              ),
            if (player.nationality != null)
              _Fact(label: l10n.factNationality, value: player.nationality!),
          ];

          return ListView(
            padding: const EdgeInsets.all(SakhninTokens.space4),
            children: [
              Entrance(child: _PlayerBoard(player: player)),
              if (_following != null) ...[
                const SizedBox(height: SakhninTokens.space4),
                Entrance(
                  index: 1,
                  child: SizedBox(
                    width: double.infinity,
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
                ),
                const SizedBox(height: SakhninTokens.space2),
                Text(
                  l10n.followExplanation,
                  textAlign: TextAlign.center,
                  style: theme.textTheme.labelSmall?.copyWith(
                    color: colours.onSurfaceMuted,
                  ),
                ),
              ],
              if (facts.isNotEmpty) ...[
                const SizedBox(height: SakhninTokens.space6),
                Entrance(index: 2, child: SeatRows(children: facts)),
              ],
              if (player.biography != null && player.biography!.isNotEmpty) ...[
                const SizedBox(height: SakhninTokens.space6),
                Entrance(
                  index: 3,
                  child: Text(
                    player.biography!,
                    style: theme.textTheme.bodyLarge,
                  ),
                ),
              ],
              const SizedBox(height: SakhninTokens.space10),
            ],
          );
        },
      ),
    );
  }
}

/// The player under the lights: his face, his number and his name, with the season's
/// figures across the foot of the field.
///
/// The one lit surface on the page, because the page is about one person. The number and
/// the season are scoreboard figures, so they land on the deep end of the lacquer where
/// white reads at its strongest. Everything inside is built in the field's own theme, so
/// the name and the labels are the field's white and its tinted muted tone without this
/// widget choosing either.
class _PlayerBoard extends StatelessWidget {
  const _PlayerBoard({required this.player});

  final Player player;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;

    return LitField(
      borderRadius: BorderRadius.circular(SakhninTokens.radiusXl),
      seatRows: true,
      padding: const EdgeInsetsDirectional.all(SakhninTokens.space5),
      child: Builder(
        builder: (context) {
          final theme = Theme.of(context);
          final number = player.squadNumber;
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  PlayerAvatarHero(player: player, size: _boardAvatarSize),
                  const SizedBox(width: SakhninTokens.space4),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        if (number != null)
                          FittedBox(
                            // Shrinks rather than clipping at the largest text sizes:
                            // half a shirt number is a different number.
                            fit: BoxFit.scaleDown,
                            alignment: AlignmentDirectional.centerStart,
                            child: ScoreboardFigure('$number'),
                          ),
                        Text(
                          player.fullName,
                          style: theme.textTheme.headlineMedium,
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: SakhninTokens.space6),
              Row(
                children: [
                  _Stat(label: l10n.statAppearances, value: player.appearances),
                  _Stat(label: l10n.statGoals, value: player.goals),
                  _Stat(label: l10n.statAssists, value: player.assists),
                ],
              ),
            ],
          );
        },
      ),
    );
  }
}

/// One season figure and its unit, the way the scoreboard sets a countdown: the figure on
/// top, the word under it.
class _Stat extends StatelessWidget {
  const _Stat({required this.label, required this.value});

  final String label;
  final int value;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    return Expanded(
      // Read as one phrase ("12 Apps"), not as a bare number followed by a stray word.
      child: MergeSemantics(
        child: Column(
          children: [
            FittedBox(
              fit: BoxFit.scaleDown,
              child: ScoreboardFigure('$value', compact: true),
            ),
            Text(
              label,
              textAlign: TextAlign.center,
              style: theme.textTheme.labelMedium?.copyWith(
                color: colours.onSurfaceMuted,
              ),
            ),
          ],
        ),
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
      padding: const EdgeInsets.symmetric(vertical: SakhninTokens.space3),
      child: Row(
        children: [
          Expanded(
            child: Text(
              label,
              style: theme.textTheme.bodyMedium?.copyWith(
                color: colours.onSurfaceMuted,
              ),
            ),
          ),
          const SizedBox(width: SakhninTokens.space3),
          Text(value, style: theme.textTheme.titleSmall),
        ],
      ),
    );
  }
}
