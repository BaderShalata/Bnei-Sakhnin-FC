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
import '../../../design_system/avatar.dart';
import '../../../design_system/floodlight.dart';
import '../../../design_system/state_views.dart';
import '../../../l10n/app_localizations.dart';
import '../data/player.dart';
import 'player_screen.dart';
import 'player_visuals.dart';
import 'squad_screen.dart';

/// The players a supporter follows.
///
/// Exists because the follow API had no surface: a supporter could follow a player from
/// his page but had no way to see who they follow, or to stop. A setting you cannot review
/// is one people stop trusting.
///
/// Set like the squad's own sheet — shirt numbers as scoreboard figures, rows divided by
/// seat-row hairlines on the page — so the same players look the same wherever they appear.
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
      appBar: AppBar(
        title: Text(l10n.followedPlayers),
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
          if (_players.isEmpty) {
            return Padding(
              padding: const EdgeInsets.all(SakhninTokens.space4),
              child: EmptyView(message: l10n.noFollowedPlayers),
            );
          }

          return ListView.separated(
            padding: const EdgeInsetsDirectional.symmetric(
              vertical: SakhninTokens.space2,
            ),
            itemCount: _players.length,
            // The breaks start under the names, past the number and the face, so the
            // numbers stand in a column of their own as they do on the squad's sheet.
            separatorBuilder: (_, _) => const SeatRowDivider(
              indent:
                  SakhninTokens.space4 +
                  ShirtNumber.width +
                  SakhninTokens.space2 +
                  SakhninTokens.space10 +
                  SakhninTokens.space3,
              endIndent: SakhninTokens.space4,
            ),
            itemBuilder: (context, index) {
              final player = _players[index];
              return ListTile(
                // Shirt number and face together: the number is how supporters refer to
                // a player, and the photo is how they recognise one.
                leading: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    ShirtNumber(number: player.squadNumber),
                    const SizedBox(width: SakhninTokens.space2),
                    PersonAvatar(
                      name: player.fullName,
                      photo: player.photo,
                      size: SakhninTokens.space10,
                    ),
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
