// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../design_system/app_theme.dart';
import '../../../design_system/floodlight.dart';
import '../../../design_system/motion.dart';
import '../../../design_system/section_heading.dart';
import '../../../l10n/app_localizations.dart';
import '../../../main.dart' show supportedLocales;
import '../../auth/data/auth_controller.dart';
import '../data/app_preferences.dart';
import 'notification_settings_screen.dart';

/// The app's settings: its language, light or dark, and the way to notification
/// preferences. Reached from the More sheet.
///
/// The club's first app kept a plain list here, one white group per question with the
/// current answer ticked, and so does this. Both choices take effect the moment they are
/// made and are kept for the next launch: there is no Save button, for the reason the
/// notification settings give — a screen with one is a screen people leave without
/// pressing it.
class SettingsScreen extends ConsumerWidget {
  const SettingsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context)!;
    final chosen = ref.watch(localeProvider);
    final mode = ref.watch(themeModeProvider);
    final signedIn = ref.watch(authControllerProvider) is AuthSignedIn;
    final safe = MediaQuery.paddingOf(context);
    final device = _deviceLanguage();

    void chooseLanguage(Locale? locale) =>
        ref.read(localeProvider.notifier).state = locale;
    void chooseMode(ThemeMode value) =>
        ref.read(themeModeProvider.notifier).state = value;

    return Scaffold(
      appBar: AppBar(
        title: Text(l10n.settingsTitle),
        flexibleSpace: const LitField(depth: 0.4),
      ),
      body: ListView(
        // A pushed screen has no rail under it, so the end of the list clears the home
        // indicator itself, and the sides a landscape notch.
        padding: EdgeInsets.fromLTRB(
          SakhninTokens.space4 + safe.left,
          SakhninTokens.space4,
          SakhninTokens.space4 + safe.right,
          SakhninTokens.space4 + safe.bottom,
        ),
        children: [
          _Group(
            title: l10n.languageLabel,
            children: [
              _Choice(
                label: l10n.settingsLanguageDevice,
                // Which language that is today, so "the device's" is not a guess.
                detail: _nameOf(device),
                detailLanguage: device,
                selected: chosen == null,
                onTap: () => chooseLanguage(null),
              ),
              for (final locale in supportedLocales)
                _Choice(
                  label: _nameOf(locale),
                  language: locale,
                  selected: chosen?.languageCode == locale.languageCode,
                  onTap: () => chooseLanguage(locale),
                ),
            ],
          ),
          _Group(
            index: 1,
            title: l10n.settingsAppearance,
            children: [
              for (final (value, label) in [
                (ThemeMode.system, l10n.settingsThemeSystem),
                (ThemeMode.light, l10n.themeLight),
                (ThemeMode.dark, l10n.themeDark),
              ])
                _Choice(
                  label: label,
                  selected: mode == value,
                  onTap: () => chooseMode(value),
                ),
            ],
          ),
          // One row, so no heading: the row says what it is.
          _Group(index: 2, children: [_NotificationsRow(signedIn: signedIn)]),
        ],
      ),
    );
  }
}

/// Each language in its own words, so a supporter who cannot read the language the app is
/// in can still find theirs.
String _nameOf(Locale locale) => switch (locale.languageCode) {
  'ar' => 'العربية',
  'he' => 'עברית',
  'en' => 'English',
  final code => code,
};

/// The language the app takes when it follows the device: the first of the device's
/// languages the app speaks, or Arabic — the order main.dart resolves them in.
Locale _deviceLanguage() {
  for (final device in WidgetsBinding.instance.platformDispatcher.locales) {
    for (final supported in supportedLocales) {
      if (supported.languageCode == device.languageCode) return supported;
    }
  }
  return supportedLocales.first;
}

/// A titled group of rows on one white card, divided as seat rows — the same grouped
/// surface as the notification settings it leads to.
class _Group extends StatelessWidget {
  const _Group({required this.children, this.title, this.index = 0});

  final String? title;
  final List<Widget> children;
  final int index;

  @override
  Widget build(BuildContext context) {
    final title = this.title;
    return Entrance(
      index: index,
      child: Padding(
        padding: const EdgeInsetsDirectional.only(bottom: SakhninTokens.space6),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (title != null) ...[
              SectionHeading(title),
              const SizedBox(height: SakhninTokens.space3),
            ],
            // A Card is a Material, so each row's press splash has somewhere to paint,
            // and the clip keeps the first and last rows' splashes inside its corners.
            Card(
              clipBehavior: Clip.antiAlias,
              child: SeatRows(
                indent: SakhninTokens.space4,
                endIndent: SakhninTokens.space4,
                children: children,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// One answer to a question: its words, and a tick in the club's red when it is the
/// current one.
///
/// Announced as one of a set that is or is not chosen — a radio button, to a screen
/// reader — rather than as a button that does something.
class _Choice extends StatelessWidget {
  const _Choice({
    required this.label,
    required this.selected,
    required this.onTap,
    this.language,
    this.detail,
    this.detailLanguage,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  /// The language [label] is written in, when it is a language's own name.
  final Locale? language;

  final String? detail;
  final Locale? detailLanguage;

  /// [text] in its own language: spoken in that language's voice by a screen reader, and
  /// set in that script's face whatever language the app is in.
  static Widget _inLanguage(String text, Locale? language) => language == null
      ? Text(text)
      : Text.rich(
          TextSpan(text: text, locale: language),
          style: TextStyle(
            fontFamily: AppTheme.fontFamilyFor(language),
            fontFamilyFallback: AppTheme.fontFallbackFor(language),
          ),
        );

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final detail = this.detail;

    return MergeSemantics(
      child: Semantics(
        inMutuallyExclusiveGroup: true,
        checked: selected,
        child: ListTile(
          onTap: onTap,
          title: _inLanguage(label, language),
          subtitle: detail == null ? null : _inLanguage(detail, detailLanguage),
          trailing: selected
              ? Icon(Icons.check, color: theme.colorScheme.primary)
              : null,
        ),
      ),
    );
  }
}

/// The way to notification preferences — or, for a guest, why there is none.
///
/// Notification choices are kept on the account, so a guest has nothing to change; this
/// says so where they are looking, rather than opening a screen that can only fail.
class _NotificationsRow extends StatelessWidget {
  const _NotificationsRow({required this.signedIn});

  final bool signedIn;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);

    return ListTile(
      leading: Icon(
        Icons.notifications_outlined,
        color: signedIn ? theme.colorScheme.primary : colours.onSurfaceMuted,
      ),
      title: Text(l10n.notificationSettings),
      subtitle: signedIn ? null : Text(l10n.settingsNotificationsSignIn),
      // `chevron_right` carries `matchTextDirection`, so it points the way the row leads
      // in Arabic and Hebrew too.
      trailing: signedIn
          ? Icon(
              Icons.chevron_right,
              size: SakhninTokens.iconSm,
              color: colours.onSurfaceMuted,
            )
          : null,
      onTap: signedIn
          ? () => Navigator.of(context).push(
              MaterialPageRoute<void>(
                builder: (_) => const NotificationSettingsScreen(),
              ),
            )
          : null,
    );
  }
}
