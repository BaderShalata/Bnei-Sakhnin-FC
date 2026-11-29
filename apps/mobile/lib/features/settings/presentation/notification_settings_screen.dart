import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/motion.dart';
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
          if (_loading) {
            // Three panels the height of the groups that are coming, so the page does not
            // jump when the preferences land.
            return const SkeletonList(items: 3, itemHeight: 140);
          }
          if (_error != null) {
            return Padding(
              padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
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
            padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
            children: [
              _SaveError(message: _saveError),

              _Section(
                title: l10n.notifyAboutSection,
                children: [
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
                ],
              ),

              _Section(
                index: 1,
                title: l10n.marketingSection,
                description: l10n.marketingExplanation,
                children: [
                  _Toggle(
                    label: l10n.notifyMarketing,
                    value: p.marketing,
                    onChanged: (v) => _set('marketing', v),
                  ),
                ],
              ),

              _Section(
                index: 2,
                title: l10n.quietHoursSection,
                children: [
                  ListTile(
                    contentPadding: const EdgeInsetsDirectional.symmetric(
                      horizontal: SakhninTokens.space4,
                    ),
                    leading: Icon(
                      Icons.bedtime_outlined,
                      color: colours.onSurfaceMuted,
                    ),
                    title: Text(
                      p.hasQuietHours
                          ? l10n.quietHoursSet(
                              p.quietHoursStart!,
                              p.quietHoursEnd!,
                            )
                          : l10n.quietHoursNone,
                      style: theme.textTheme.bodyLarge,
                    ),
                  ),
                ],
              ),

              const SizedBox(height: SakhninTokens.space10),
            ],
          );
        },
      ),
    );
  }
}

/// A titled group of rows on one raised panel.
///
/// The rows used to run down the page as one undifferentiated column with headings floating
/// between them, so "Offers and promotions" sat visually inside the same block as the match
/// alerts. Grouping is the whole information design of a settings screen: which switches
/// belong together, and which one is the marketing consent.
class _Section extends StatelessWidget {
  const _Section({
    required this.title,
    required this.children,
    this.description,
    this.index = 0,
  });

  final String title;
  final String? description;
  final List<Widget> children;
  final int index;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final description = this.description;

    return Entrance(
      index: index,
      child: Padding(
        padding: const EdgeInsetsDirectional.only(bottom: SakhninTokens.space6),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              // Indented to the panel's own text, so the heading sits over its column.
              padding: const EdgeInsetsDirectional.only(
                start: SakhninTokens.space4,
                end: SakhninTokens.space4,
                bottom: SakhninTokens.space2,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: theme.textTheme.titleMedium),
                  if (description != null) ...[
                    const SizedBox(height: SakhninTokens.space1),
                    Text(
                      description,
                      style: theme.textTheme.bodySmall?.copyWith(
                        color: colours.onSurfaceMuted,
                      ),
                    ),
                  ],
                ],
              ),
            ),
            // A Material, not a decorated Container: a ListTile paints its tap splash on
            // the nearest Material ancestor, and an opaque Container in between leaves
            // the rows with working switches and no visible press at all. The shape
            // carries the border, and the clip keeps the first and last rows' splashes
            // inside the rounded corners rather than painting over them.
            Material(
              color: colours.surfaceRaised,
              shape: RoundedRectangleBorder(
                side: BorderSide(color: colours.border),
                borderRadius: BorderRadius.circular(SakhninTokens.radiusLg),
              ),
              clipBehavior: Clip.antiAlias,
              child: Column(
                children: [
                  for (final (i, row) in children.indexed) ...[
                    if (i > 0)
                      // Indented past the label so the rows read as one group rather than
                      // as separate boxes. `Divider` resolves its indents directionally.
                      const Divider(
                        height: 1,
                        indent: SakhninTokens.space4,
                        endIndent: SakhninTokens.space4,
                      ),
                    row,
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// The write-failure line, kept in a fixed slot so its arrival does not shift the sections
/// below it and replay their entrances.
class _SaveError extends StatelessWidget {
  const _SaveError({required this.message});

  final String? message;

  @override
  Widget build(BuildContext context) {
    final message = this.message;
    if (message == null) return const SizedBox.shrink();

    final theme = Theme.of(context);
    return Entrance(
      key: ValueKey(message),
      child: Padding(
        padding: const EdgeInsetsDirectional.only(bottom: SakhninTokens.space4),
        child: Semantics(
          liveRegion: true,
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(
                Icons.error_outline,
                color: theme.colorScheme.error,
                size: SakhninTokens.iconSm,
              ),
              const SizedBox(width: SakhninTokens.space2),
              Expanded(
                child: Text(
                  message,
                  style: theme.textTheme.bodySmall?.copyWith(
                    color: theme.colorScheme.error,
                  ),
                ),
              ),
            ],
          ),
        ),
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
      contentPadding: const EdgeInsetsDirectional.symmetric(
        horizontal: SakhninTokens.space4,
      ),
      // The whole row is the target, not just the switch.
      dense: false,
    );
  }
}
