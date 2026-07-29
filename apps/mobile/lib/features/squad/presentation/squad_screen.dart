import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/avatar.dart';
import '../../../design_system/state_views.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/auth_controller.dart';
import '../data/player.dart';
import '../data/squad_repository.dart';
import 'player_screen.dart';

final squadRepositoryProvider = Provider<SquadRepository>(
  (ref) => SquadRepository(ref.watch(apiClientProvider)),
);

class SquadScreen extends ConsumerStatefulWidget {
  const SquadScreen({super.key});

  @override
  ConsumerState<SquadScreen> createState() => _SquadScreenState();
}

class _SquadScreenState extends ConsumerState<SquadScreen> {
  List<PositionGroup> _groups = [];
  List<StaffMember> _staff = [];
  bool _loading = true;
  ApiException? _error;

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
      final repository = ref.read(squadRepositoryProvider);
      final groups = await repository.squad(locale);

      // The staff list is secondary, and it is fetched after rather than alongside so a
      // failure here cannot take the squad down with it. A supporter who opened this tab
      // came for the players; showing them an error card because the coaching list was
      // briefly unavailable would be a worse answer than showing the squad without it.
      List<StaffMember> staff = [];
      try {
        staff = await repository.staff(locale);
      } on ApiException {
        staff = [];
      }

      if (mounted) {
        setState(() {
          _groups = groups;
          _staff = staff;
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

  String _positionLabel(BuildContext context, String position) {
    final l10n = AppLocalizations.of(context)!;
    return switch (position) {
      'goalkeeper' => l10n.positionGoalkeepers,
      'defender' => l10n.positionDefenders,
      'midfielder' => l10n.positionMidfielders,
      _ => l10n.positionForwards,
    };
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;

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
    if (_groups.isEmpty) return EmptyView(message: l10n.squadEmpty);

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(SakhninTokens.space4),
        children: [
          for (final group in _groups) ...[
            Padding(
              padding: const EdgeInsets.only(
                top: SakhninTokens.space4,
                bottom: SakhninTokens.space2,
              ),
              child: Text(
                _positionLabel(context, group.position),
                style: Theme.of(context).textTheme.titleLarge,
              ),
            ),
            for (final player in group.players) _PlayerRow(player: player),
          ],
          if (_staff.isNotEmpty) ...[
            Padding(
              padding: const EdgeInsets.only(
                top: SakhninTokens.space5,
                bottom: SakhninTokens.space2,
              ),
              child: Text(
                l10n.coachingStaff,
                style: Theme.of(context).textTheme.titleLarge,
              ),
            ),
            for (final member in _staff) _StaffRow(member: member),
          ],
          const SizedBox(height: SakhninTokens.space10),
        ],
      ),
    );
  }
}

class _PlayerRow extends StatelessWidget {
  const _PlayerRow({required this.player});

  final Player player;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final l10n = AppLocalizations.of(context)!;

    return Card(
      margin: const EdgeInsets.only(bottom: SakhninTokens.space2),
      child: InkWell(
        borderRadius: BorderRadius.circular(SakhninTokens.radiusLg),
        onTap: () => Navigator.of(context).push(
          MaterialPageRoute<void>(
            builder: (_) => PlayerScreen(slug: player.slug),
          ),
        ),
        child: Padding(
          padding: const EdgeInsets.all(SakhninTokens.space3),
          child: Row(
            children: [
              // The shirt number is the identifier supporters actually use.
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
              const SizedBox(width: SakhninTokens.space3),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(player.fullName, style: theme.textTheme.titleMedium),
                    Text(
                      l10n.playerStatLine(
                        player.appearances,
                        player.goals,
                        player.assists,
                      ),
                      style: theme.textTheme.bodySmall?.copyWith(
                        color: colours.onSurfaceMuted,
                      ),
                    ),
                    if (player.isFallbackLocale)
                      Row(
                        children: [
                          Icon(
                            Icons.translate,
                            size: SakhninTokens.iconXs,
                            color: colours.onSurfaceMuted,
                          ),
                          const SizedBox(width: SakhninTokens.space1),
                          Text(
                            l10n.notAvailableInYourLanguage,
                            style: theme.textTheme.labelSmall?.copyWith(
                              color: colours.onSurfaceMuted,
                            ),
                          ),
                        ],
                      ),
                  ],
                ),
              ),
              Icon(Icons.chevron_right, color: colours.onSurfaceMuted),
            ],
          ),
        ),
      ),
    );
  }
}

/// A staff member.
///
/// Flat rather than a [Card] with an [InkWell], and with no chevron, because there is no
/// staff detail screen to open. A row that looks tappable and does nothing is a worse
/// answer than a row that plainly is not.
class _StaffRow extends StatelessWidget {
  const _StaffRow({required this.member});

  final StaffMember member;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;

    return Padding(
      padding: const EdgeInsets.symmetric(
        vertical: SakhninTokens.space3,
        horizontal: SakhninTokens.space3,
      ),
      child: Row(
        children: [
          PersonAvatar(name: member.fullName, photo: member.photo),
          const SizedBox(width: SakhninTokens.space3),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(member.fullName, style: theme.textTheme.titleMedium),
                Text(
                  // The translated job title, not the role enum — "المدرب الرئيسي", not
                  // "head_coach".
                  member.roleName,
                  style: theme.textTheme.bodySmall?.copyWith(
                    color: colours.onSurfaceMuted,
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
