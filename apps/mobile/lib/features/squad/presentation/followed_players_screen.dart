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
import '../data/player.dart';
import 'player_screen.dart';
import 'squad_screen.dart';

/// The players a supporter follows.
///
/// Exists because the follow API had no surface: a supporter could follow a player from
/// his page but had no way to see who they follow, or to stop. A setting you cannot review
/// is one people stop trusting.
class FollowedPlayersScreen extends ConsumerStatefulWidget {
  const FollowedPlayersScreen({super.key});

  @override
  ConsumerState<FollowedPlayersScreen> createState() =>
      _FollowedPlayersScreenState();
}

class _FollowedPlayersScreenState extends ConsumerState<FollowedPlayersScreen> {
  List<Player> _players = [];
  bool _loading = true;
  ApiException? _error;
  final _removing = <String>{};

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
      final players = await ref.read(squadRepositoryProvider).following(locale);
      if (mounted) {
        setState(() {
          _players = players;
          _loading = false;
        });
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

  Future<void> _unfollow(Player player) async {
    setState(() => _removing.add(player.slug));
    final previous = List<Player>.from(_players);
    // Removed immediately: waiting for a round trip before the row disappears makes the
    // button feel broken.
    setState(
      () => _players = _players.where((p) => p.slug != player.slug).toList(),
    );

    try {
      await ref.read(squadRepositoryProvider).setFollowing(player.slug, false);
    } on ApiException catch (e) {
      // Put it back. A row that vanished while the server still holds the follow would
      // leave the supporter believing they had unfollowed someone they had not.
      //
      // The silent version of this was the worst of the three: a row disappears and then
      // reappears, which looks like the app undoing the supporter's own action for no
      // reason at all.
      if (mounted) {
        setState(() => _players = previous);
        showActionFailed(context, e);
      }
    } finally {
      if (mounted) setState(() => _removing.remove(player.slug));
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;

    return Scaffold(
      appBar: AppBar(title: Text(l10n.followedPlayers)),
      body: Builder(
        builder: (context) {
          if (_loading) {
            return const LoadingView(height: 240);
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
          if (_players.isEmpty) {
            return EmptyView(message: l10n.noFollowedPlayers);
          }

          return ListView.separated(
            padding: const EdgeInsets.all(SakhninTokens.space4),
            itemCount: _players.length,
            separatorBuilder: (_, __) => const Divider(height: 1),
            itemBuilder: (context, index) {
              final player = _players[index];
              return ListTile(
                contentPadding: EdgeInsets.zero,
                // Shirt number and face together: the number is how supporters refer to
                // a player, and the photo is how they recognise one.
                leading: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    SizedBox(
                      width: SakhninTokens.touchTargetMinimum,
                      child: Text(
                        player.squadNumber?.toString() ?? '—',
                        textAlign: TextAlign.center,
                        style: theme.textTheme.titleLarge?.copyWith(
                          color: theme.colorScheme.primary,
                          fontFeatures: const [FontFeature.tabularFigures()],
                        ),
                      ),
                    ),
                    const SizedBox(width: SakhninTokens.space2),
                    PersonAvatar(name: player.fullName, photo: player.photo),
                  ],
                ),
                title: Text(player.fullName),
                subtitle: Text(
                  l10n.playerStatLine(
                    player.appearances,
                    player.goals,
                    player.assists,
                  ),
                  style: theme.textTheme.bodySmall?.copyWith(
                    color: colours.onSurfaceMuted,
                  ),
                ),
                trailing: IconButton(
                  tooltip: l10n.following,
                  icon: const Icon(Icons.star),
                  color: theme.colorScheme.primary,
                  onPressed: _removing.contains(player.slug)
                      ? null
                      : () => _unfollow(player),
                ),
                onTap: () => Navigator.of(context).push(
                  MaterialPageRoute<void>(
                    builder: (_) => PlayerScreen(slug: player.slug),
                  ),
                ),
              );
            },
          );
        },
      ),
    );
  }
}
