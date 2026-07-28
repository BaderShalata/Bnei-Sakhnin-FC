import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../design_system/app_theme.dart';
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
      final groups = await ref.read(squadRepositoryProvider).squad(locale);
      if (mounted) {
        setState(() {
          _groups = groups;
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
