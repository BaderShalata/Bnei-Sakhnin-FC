import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/state_views.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/auth_controller.dart';
import '../data/notification_preferences.dart';
import '../data/settings_repository.dart';

final settingsRepositoryProvider = Provider<SettingsRepository>(
  (ref) => SettingsRepository(ref.watch(apiClientProvider)),
);

/// Notification settings.
///
/// Every toggle writes immediately rather than waiting for a Save button. A settings
/// screen with a Save button is a screen people leave without pressing it, and then
/// wonder why the alerts kept coming.
class NotificationSettingsScreen extends ConsumerStatefulWidget {
  const NotificationSettingsScreen({super.key});

  @override
  ConsumerState<NotificationSettingsScreen> createState() =>
      _NotificationSettingsScreenState();
}

class _NotificationSettingsScreenState
    extends ConsumerState<NotificationSettingsScreen> {
  NotificationPreferences? _prefs;
  bool _loading = true;
  ApiException? _error;
  String? _saveError;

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
      final prefs = await ref.read(settingsRepositoryProvider).preferences();
      if (mounted) {
        setState(() {
          _prefs = prefs;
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

  Future<void> _set(String key, bool value) async {
    final previous = _prefs;
    setState(() {
      _saveError = null;
      _prefs = _withOverride(previous!, key, value);
    });

    try {
      final updated = await ref.read(settingsRepositoryProvider).update({
        key: value,
      });
      if (mounted) setState(() => _prefs = updated);
    } on ApiException catch (e) {
      // Roll the switch back. Leaving it in the position the supporter chose while the
      // server holds the opposite is worse than not moving at all — they would believe
      // they had turned something off.
      if (mounted) {
        setState(() {
          _prefs = previous;
          // `localizedMessage`, not `message`. The client synthesises its own text for
          // transport failures and that text is hardcoded English, so the raw message put
          // "No connection. Check your network" in front of an Arabic-speaking supporter —
          // in an app whose whole point is being Arabic-first.
          _saveError = e.localizedMessage(context);
        });
      }
    }
  }

  NotificationPreferences _withOverride(
    NotificationPreferences p,
    String key,
    bool value,
  ) => NotificationPreferences(
    news: key == 'news' ? value : p.news,
    matches: key == 'matches' ? value : p.matches,
    goals: key == 'goals' ? value : p.goals,
    tickets: key == 'tickets' ? value : p.tickets,
    store: key == 'store' ? value : p.store,
    community: key == 'community' ? value : p.community,
    favouritePlayers: key == 'favouritePlayers' ? value : p.favouritePlayers,
    marketing: key == 'marketing' ? value : p.marketing,
    quietHoursStart: p.quietHoursStart,
    quietHoursEnd: p.quietHoursEnd,
  );

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;

    return Scaffold(
      appBar: AppBar(title: Text(l10n.notificationSettings)),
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
          final p = _prefs;
          if (p == null) return EmptyView(message: l10n.stateEmpty);

          return ListView(
            padding: const EdgeInsets.all(SakhninTokens.space4),
            children: [
              if (_saveError != null)
                Padding(
                  padding: const EdgeInsets.only(bottom: SakhninTokens.space3),
                  child: Semantics(
                    liveRegion: true,
                    child: Text(
                      _saveError!,
                      style: theme.textTheme.bodySmall?.copyWith(
                        color: theme.colorScheme.error,
                      ),
                    ),
                  ),
                ),

              Text(l10n.notifyAboutSection, style: theme.textTheme.titleLarge),
              const SizedBox(height: SakhninTokens.space2),
              _Toggle(
                label: l10n.notifyNews,
                value: p.news,
                onChanged: (v) => _set('news', v),
              ),
              _Toggle(
                label: l10n.notifyMatches,
                value: p.matches,
                onChanged: (v) => _set('matches', v),
              ),
              _Toggle(
                label: l10n.notifyGoals,
                value: p.goals,
                onChanged: (v) => _set('goals', v),
              ),
              _Toggle(
                label: l10n.notifyTickets,
                value: p.tickets,
                onChanged: (v) => _set('tickets', v),
              ),
              _Toggle(
                label: l10n.notifyStore,
                value: p.store,
                onChanged: (v) => _set('store', v),
              ),
              _Toggle(
                label: l10n.notifyCommunity,
                value: p.community,
                onChanged: (v) => _set('community', v),
              ),
              _Toggle(
                label: l10n.notifyFavouritePlayers,
                value: p.favouritePlayers,
                onChanged: (v) => _set('favouritePlayers', v),
              ),

              const SizedBox(height: SakhninTokens.space6),
              Text(l10n.marketingSection, style: theme.textTheme.titleLarge),
              const SizedBox(height: SakhninTokens.space1),
              Text(
                l10n.marketingExplanation,
                style: theme.textTheme.bodySmall?.copyWith(
                  color: colours.onSurfaceMuted,
                ),
              ),
              const SizedBox(height: SakhninTokens.space2),
              _Toggle(
                label: l10n.notifyMarketing,
                value: p.marketing,
                onChanged: (v) => _set('marketing', v),
              ),

              const SizedBox(height: SakhninTokens.space6),
              Text(l10n.quietHoursSection, style: theme.textTheme.titleLarge),
              const SizedBox(height: SakhninTokens.space1),
              Text(
                p.hasQuietHours
                    ? l10n.quietHoursSet(p.quietHoursStart!, p.quietHoursEnd!)
                    : l10n.quietHoursNone,
                style: theme.textTheme.bodyMedium,
              ),
              const SizedBox(height: SakhninTokens.space10),
            ],
          );
        },
      ),
    );
  }
}

class _Toggle extends StatelessWidget {
  const _Toggle({
    required this.label,
    required this.value,
    required this.onChanged,
  });

  final String label;
  final bool value;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    return SwitchListTile.adaptive(
      title: Text(label, style: Theme.of(context).textTheme.bodyLarge),
      value: value,
      onChanged: onChanged,
      contentPadding: EdgeInsets.zero,
      // The whole row is the target, not just the switch.
      dense: false,
    );
  }
}
