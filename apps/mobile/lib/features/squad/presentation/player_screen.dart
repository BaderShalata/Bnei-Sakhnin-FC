import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/state_views.dart';
import '../../../l10n/app_localizations.dart';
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

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final locale = Localizations.localeOf(context).languageCode;
      final player = await ref.read(squadRepositoryProvider).player(widget.slug, locale);
      if (mounted) setState(() { _player = player; _loading = false; });
    } on ApiException catch (e) {
      if (mounted) setState(() { _error = e; _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final l10n = AppLocalizations.of(context)!;
    final player = _player;

    return Scaffold(
      appBar: AppBar(title: Text(player?.shortName ?? '')),
      body: Builder(builder: (context) {
        if (_loading) return const LoadingView(height: 240);
        if (_error != null) {
          return Padding(
            padding: const EdgeInsets.all(SakhninTokens.space4),
            child: _error!.code == ApiErrorCode.offline
                ? OfflineView(onRetry: _load)
                : ErrorView(onRetry: _load, message: _error!.message),
          );
        }
        if (player == null) return EmptyView(message: l10n.stateEmpty);

        return ListView(
          padding: const EdgeInsets.all(SakhninTokens.space4),
          children: [
            Center(
              child: Column(
                children: [
                  Text(
                    player.squadNumber?.toString() ?? '',
                    style: theme.textTheme.displayLarge?.copyWith(
                      color: theme.colorScheme.primary,
                      fontFeatures: const [FontFeature.tabularFigures()],
                    ),
                  ),
                  Text(player.fullName, style: theme.textTheme.headlineMedium),
                ],
              ),
            ),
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
      }),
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
          Text(label,
              style: theme.textTheme.labelSmall?.copyWith(color: colours.onSurfaceMuted)),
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
          Text(label,
              style: theme.textTheme.bodyMedium?.copyWith(color: colours.onSurfaceMuted)),
          Text(value, style: theme.textTheme.bodyMedium),
        ],
      ),
    );
  }
}
