import 'dart:math';

// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/form_error.dart';
import '../../../l10n/app_localizations.dart';
import '../data/admin_models.dart' show adminLocales;
import '../data/media_uploader.dart';

/// What went wrong, in words a member of staff can act on.
///
/// Validation and conflict errors show the API's own sentence: it names the field or the
/// clash ("SKU SHIRT-M is already in use", "changed by someone else while you were
/// editing"), which no generic line could. Those sentences are English — the API speaks
/// English to staff tools — and that is the trade the web admin makes too. Everything else
/// is the supporter-facing translation of the error code.
String adminErrorText(BuildContext context, Object error) {
  final l10n = AppLocalizations.of(context)!;
  return switch (error) {
    UploadException(failure: UploadFailure.unsupportedType) =>
      l10n.adminPhotoUnsupported,
    UploadException(failure: UploadFailure.tooLarge) => l10n.adminPhotoTooLarge,
    UploadException() => l10n.adminPhotoUploadFailed,
    ApiException(code: ApiErrorCode.validation || ApiErrorCode.conflict) =>
      error.message,
    final ApiException e => e.localizedMessage(context),
    _ => l10n.errorGeneric,
  };
}

void showAdminMessage(BuildContext context, String message) {
  ScaffoldMessenger.maybeOf(context)
    ?..hideCurrentSnackBar()
    ..showSnackBar(
      SnackBar(content: Text(message), behavior: SnackBarBehavior.floating),
    );
}

String languageName(AppLocalizations l10n, String locale) => switch (locale) {
  'ar' => l10n.adminLanguageArabic,
  'he' => l10n.adminLanguageHebrew,
  _ => l10n.adminLanguageEnglish,
};

/// The reading direction of what is typed in a language's field, whatever the app's own.
TextDirection directionFor(String locale) =>
    locale == 'en' ? TextDirection.ltr : TextDirection.rtl;

String statusName(AppLocalizations l10n, String status) => switch (status) {
  'published' => l10n.adminStatusPublished,
  'scheduled' => l10n.adminStatusScheduled,
  'archived' => l10n.adminStatusArchived,
  'active' => l10n.adminStatusOnSale,
  'visible' => l10n.adminStatusLive,
  'hidden' => l10n.adminStatusHidden,
  _ => l10n.adminStatusDraft,
};

/// The language a piece of free text is written in, from its first letter: Hebrew, Arabic,
/// or English for anything in the Latin alphabet. Arabic when there is no letter at all —
/// the club's language. For a Fan Page post, which is one text in whatever language the
/// club wrote it in rather than a translation per language.
String localeOfText(String text) {
  for (final rune in text.runes) {
    if (rune >= 0x0590 && rune <= 0x05FF) return 'he';
    if ((rune >= 0x0600 && rune <= 0x06FF) ||
        (rune >= 0x0750 && rune <= 0x077F) ||
        (rune >= 0x08A0 && rune <= 0x08FF) ||
        (rune >= 0xFB50 && rune <= 0xFDFF) ||
        (rune >= 0xFE70 && rune <= 0xFEFF)) {
      return 'ar';
    }
    if ((rune >= 0x41 && rune <= 0x5A) || (rune >= 0x61 && rune <= 0x7A)) {
      return 'en';
    }
  }
  return 'ar';
}

/// A status as a small coloured label: what supporters can see in the success colour,
/// scheduled in the warning colour, drafts and archived things muted. The word is always
/// there, so the colour is never the only signal.
class StatusPill extends StatelessWidget {
  const StatusPill({super.key, required this.status});

  final String status;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final colours = SakhninColours.of(context);
    final theme = Theme.of(context);
    final live =
        status == 'published' || status == 'active' || status == 'visible';
    final colour = switch (status) {
      'published' || 'active' || 'visible' => colours.success,
      'scheduled' => colours.warning,
      _ => colours.onSurfaceMuted,
    };
    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: SakhninTokens.space2,
        vertical: SakhninTokens.space1 / 2,
      ),
      decoration: BoxDecoration(
        color: colour.withValues(alpha: live ? 0.14 : 0.10),
        borderRadius: BorderRadius.circular(SakhninTokens.radiusFull),
        border: Border.all(color: colour.withValues(alpha: 0.5)),
      ),
      child: Text(
        statusName(l10n, status),
        style: theme.textTheme.labelSmall?.copyWith(
          color: colour,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}

/// Shekels as typed — "249", "249.9", "249.90" — to agorot. Null for anything else.
///
/// Parsed as text, never through a double: 19.99 as a double is 1998.9999…, and a shop
/// that charges a supporter one agora less than the label is a shop whose books do not add
/// up.
int? parseShekels(String input) {
  final match = RegExp(
    r'^\s*(\d{1,7})(?:[.,](\d{1,2}))?\s*$',
  ).firstMatch(input);
  if (match == null) return null;
  final whole = int.parse(match.group(1)!);
  final fraction = (match.group(2) ?? '').padRight(2, '0');
  return whole * 100 + int.parse(fraction);
}

/// Agorot back to what an editor would type: "249" or "249.90".
String shekelsText(int minor) {
  final whole = minor ~/ 100;
  final rest = minor % 100;
  return rest == 0 ? '$whole' : '$whole.${rest.toString().padLeft(2, '0')}';
}

/// "4:35", "1:02:10" or a bare "95" (seconds). Null when it is none of those, or zero.
Duration? parseDuration(String input) {
  final parts = input.trim().split(':');
  if (parts.isEmpty || parts.length > 3) return null;
  final numbers = <int>[];
  for (final p in parts) {
    final n = int.tryParse(p.trim());
    if (n == null || n < 0) return null;
    numbers.add(n);
  }
  // Every part after the first is a clock part: "4:75" is a typo, not 5:15.
  for (final n in numbers.skip(1)) {
    if (n > 59) return null;
  }
  var seconds = 0;
  for (final n in numbers) {
    seconds = seconds * 60 + n;
  }
  return seconds == 0 ? null : Duration(seconds: seconds);
}

String durationText(Duration d) {
  final h = d.inHours;
  final m = d.inMinutes.remainder(60);
  final s = d.inSeconds.remainder(60).toString().padLeft(2, '0');
  return h > 0 ? '$h:${m.toString().padLeft(2, '0')}:$s' : '$m:$s';
}

final _random = Random();

/// A URL name for something new: from its English title when there is one, otherwise from
/// [prefix] and today's date, with a short random tail so two items with the same title on
/// the same day do not collide. Arabic and Hebrew titles are not transliterated: a guessed
/// romanisation is worse than an honest date.
String slugFor({required String prefix, String? english, DateTime? now}) {
  final words = (english ?? '')
      .toLowerCase()
      .replaceAll(RegExp('[^a-z0-9]+'), '-')
      .replaceAll(RegExp('^-+|-+\$'), '');
  final base = words.isNotEmpty
      ? (words.length > 80
            ? words.substring(0, 80).replaceAll(RegExp(r'-+$'), '')
            : words)
      : () {
          final d = now ?? DateTime.now();
          String two(int n) => n.toString().padLeft(2, '0');
          return '$prefix-${d.year}${two(d.month)}${two(d.day)}';
        }();
  final tail = List.generate(
    4,
    (_) => 'abcdefghijkmnpqrstuvwxyz23456789'[_random.nextInt(32)],
  ).join();
  return '$base-$tail';
}

/// Asks before throwing away unsaved work. True when it is fine to leave.
/// Asks before deleting, naming what is about to go, with Delete in the error colour.
/// True only for an explicit Delete: a tap outside the dialog keeps the item.
Future<bool> confirmDelete(
  BuildContext context, {
  required String title,
  required String body,
  String? name,
}) async {
  final l10n = AppLocalizations.of(context)!;
  final theme = Theme.of(context);
  final sure = await showDialog<bool>(
    context: context,
    builder: (context) => AlertDialog(
      title: Text(title),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (name != null && name.trim().isNotEmpty) ...[
            Text(
              name.trim(),
              maxLines: 3,
              overflow: TextOverflow.ellipsis,
              style: theme.textTheme.titleSmall,
            ),
            const SizedBox(height: SakhninTokens.space2),
          ],
          Text(body),
        ],
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(false),
          child: Text(l10n.adminCancel),
        ),
        TextButton(
          style: TextButton.styleFrom(foregroundColor: theme.colorScheme.error),
          onPressed: () => Navigator.of(context).pop(true),
          child: Text(l10n.adminDelete),
        ),
      ],
    ),
  );
  return sure == true;
}

/// Deleting from a list: asks, deletes, says "Deleted" — or why it could not — and
/// lets the list reload. True when the item is gone.
Future<bool> deleteWithConfirmation(
  BuildContext context, {
  required String title,
  required String body,
  required Future<void> Function() delete,
  String? name,
}) async {
  if (!await confirmDelete(context, title: title, body: body, name: name)) {
    return false;
  }
  if (!context.mounted) return false;
  final l10n = AppLocalizations.of(context)!;
  try {
    await delete();
    if (context.mounted) showAdminMessage(context, l10n.adminDeleted);
    return true;
  } catch (e) {
    if (context.mounted) showAdminMessage(context, adminErrorText(context, e));
    return false;
  }
}

Future<bool> confirmDiscard(BuildContext context) async {
  final l10n = AppLocalizations.of(context)!;
  final leave = await showDialog<bool>(
    context: context,
    builder: (context) => AlertDialog(
      title: Text(l10n.adminDiscardTitle),
      content: Text(l10n.adminDiscardBody),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(false),
          child: Text(l10n.adminKeepEditing),
        ),
        TextButton(
          onPressed: () => Navigator.of(context).pop(true),
          child: Text(l10n.adminDiscard),
        ),
      ],
    ),
  );
  return leave ?? false;
}

/// An editor's page: a form that leaves only after asking, if anything is unsaved.
class EditorScaffold extends StatelessWidget {
  const EditorScaffold({
    super.key,
    required this.title,
    required this.dirty,
    required this.body,
    this.actions = const [],
    this.bottomBar,
  });

  final String title;
  final bool dirty;
  final Widget body;
  final List<Widget> actions;

  /// The editor's [EditorActionBar], pinned below the form.
  final Widget? bottomBar;

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: !dirty,
      onPopInvokedWithResult: (didPop, _) async {
        if (didPop) return;
        final navigator = Navigator.of(context);
        if (await confirmDiscard(context)) navigator.pop();
      },
      child: Scaffold(
        appBar: AppBar(title: Text(title), actions: actions),
        body: SafeArea(top: false, bottom: bottomBar == null, child: body),
        // Riding on the keyboard rather than behind it: on an iPhone a multi-line field
        // has no key that closes the keyboard, so a bar under it would leave Save and
        // Publish out of reach while writing an article.
        bottomNavigationBar: bottomBar == null
            ? null
            : Padding(
                padding: EdgeInsets.only(
                  bottom: MediaQuery.viewInsetsOf(context).bottom,
                ),
                child: bottomBar,
              ),
      ),
    );
  }
}

/// Save and publish, pinned under the form, with the reason a save failed above them.
///
/// Pinned rather than at the end of the form for two reasons. The buttons are reachable
/// from anywhere in a long article without scrolling to the bottom. And the "Saved"
/// message: a floating SnackBar lands on the bottom of the page, which is exactly where the
/// buttons sat, so the one tap that usually follows a save — Publish — hit the message
/// instead. A Scaffold lifts its SnackBars above a bottom bar.
class EditorActionBar extends StatelessWidget {
  const EditorActionBar({
    super.key,
    required this.actions,
    this.error,
    this.busy = false,
    this.status,
  });

  final List<Widget> actions;
  final String? error;
  final bool busy;

  /// A line about what is happening, such as reading a video's length.
  final String? status;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    return Material(
      color: theme.colorScheme.surface,
      elevation: 8,
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(
            SakhninTokens.space4,
            0,
            SakhninTokens.space4,
            SakhninTokens.space3,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Always the same height, so the bar does not jump as work starts and ends.
              SizedBox(
                height: 3,
                child: busy ? const LinearProgressIndicator() : null,
              ),
              FormErrorText(message: error),
              if (status != null) ...[
                const SizedBox(height: SakhninTokens.space2),
                Text(
                  status!,
                  style: theme.textTheme.bodySmall?.copyWith(
                    color: colours.onSurfaceMuted,
                  ),
                ),
              ],
              const SizedBox(height: SakhninTokens.space3),
              Row(
                children: [
                  for (var i = 0; i < actions.length; i++) ...[
                    if (i > 0) const SizedBox(width: SakhninTokens.space3),
                    Expanded(child: actions[i]),
                  ],
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// A heading inside an editor, with an optional line of guidance under it.
class EditorSection extends StatelessWidget {
  const EditorSection({
    super.key,
    required this.title,
    required this.children,
    this.hint,
  });

  final String title;
  final String? hint;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    return Padding(
      padding: const EdgeInsets.only(bottom: SakhninTokens.space6),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(title, style: theme.textTheme.titleMedium),
          if (hint != null) ...[
            const SizedBox(height: SakhninTokens.space1),
            Text(
              hint!,
              style: theme.textTheme.bodySmall?.copyWith(
                color: colours.onSurfaceMuted,
              ),
            ),
          ],
          const SizedBox(height: SakhninTokens.space3),
          ...children,
        ],
      ),
    );
  }
}

/// The spacing between fields in a form.
const fieldGap = SizedBox(height: SakhninTokens.space3);

/// Arabic, Hebrew, English: which language's fields are showing. A tick marks the
/// languages that already have something in them, so a missing translation is visible
/// without opening each tab.
class LanguageSwitcher extends StatelessWidget {
  const LanguageSwitcher({
    super.key,
    required this.selected,
    required this.onSelected,
    required this.isFilled,
  });

  final String selected;
  final ValueChanged<String> onSelected;
  final bool Function(String locale) isFilled;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    return SegmentedButton<String>(
      showSelectedIcon: false,
      segments: [
        for (final locale in adminLocales)
          ButtonSegment(
            value: locale,
            label: Text(languageName(l10n, locale)),
            icon: isFilled(locale)
                ? const Icon(Icons.check_circle, size: SakhninTokens.iconSm)
                : null,
          ),
      ],
      selected: {selected},
      onSelectionChanged: (s) => onSelected(s.first),
    );
  }
}
