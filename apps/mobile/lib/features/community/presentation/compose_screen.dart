// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/floodlight.dart';
import '../../../design_system/form_error.dart';
import '../../../design_system/motion.dart';
import '../../../l10n/app_localizations.dart';
import '../data/community_repository.dart';

const _maxLength = 2000;

/// Writing a post.
///
/// The server can refuse this for several different reasons — posting too fast, the same words
/// twice, the blocked-word list, a suspension — and each one sends a supporter somewhere
/// different. Every one of them is shown as the sentence the API sent rather than collapsed
/// into "could not post", because "wait 20 seconds" and "you cannot post in the community" are
/// not the same news.
class ComposeScreen extends ConsumerStatefulWidget {
  const ComposeScreen({super.key});

  @override
  ConsumerState<ComposeScreen> createState() => _ComposeScreenState();
}

class _ComposeScreenState extends ConsumerState<ComposeScreen> {
  final _controller = TextEditingController();
  bool _posting = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _controller.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final body = _controller.text.trim();
    if (body.isEmpty) return;

    setState(() {
      _posting = true;
      _error = null;
    });
    try {
      await ref.read(communityRepositoryProvider).createPost(body);
      if (mounted) Navigator.of(context).pop(true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _posting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final length = _controller.text.characters.length;
    final tooLong = length > _maxLength;

    return Scaffold(
      appBar: AppBar(
        title: Text(l10n.postComposeTitle),
        flexibleSpace: const LitField(depth: 0.4),
        actions: [
          // Built in the field's theme: the bar is the club's red in both themes, and the
          // page's text button is drawn in that same red, which put the one action on this
          // screen out of sight on the bar. On the field it is the field's white, and its
          // disabled state the field's own quiet tone.
          Theme(
            data: LitField.themeOf(theme),
            child: TextButton(
              onPressed: _posting || _controller.text.trim().isEmpty || tooLong
                  ? null
                  : _submit,
              child: Text(_posting ? l10n.postPosting : l10n.postActionPost),
            ),
          ),
          const SizedBox(width: SakhninTokens.space2),
        ],
      ),
      body: ListView(
        padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
        children: [
          Entrance(
            child: TextField(
              controller: _controller,
              autofocus: true,
              maxLines: null,
              minLines: 5,
              // No maxLength on the field: a hard cut-off deletes what somebody has already
              // typed. The counter tells them, and the button is what stops them.
              // The theme's field, filled and ruled like every other in the app.
              decoration: InputDecoration(hintText: l10n.postComposeHint),
            ),
          ),
          const SizedBox(height: SakhninTokens.space2),
          Entrance(
            index: 1,
            child: Align(
              alignment: AlignmentDirectional.centerEnd,
              child: AnimatedDefaultTextStyle(
                duration: MediaQuery.disableAnimationsOf(context)
                    ? Duration.zero
                    : Motion.fast,
                curve: Motion.standard,
                style: (theme.textTheme.bodySmall ?? const TextStyle())
                    .copyWith(
                      color: tooLong
                          ? theme.colorScheme.error
                          : colours.onSurfaceMuted,
                    ),
                child: Text('$length / $_maxLength'),
              ),
            ),
          ),
          // The same fixed-slot error line the auth screens use, rather than a second
          // hand-rolled one. Flutter's bottom-up child matching turns out to handle the
          // conditional-spread shape better than feared, so this is consistency rather
          // than a bug fix — but one error widget beats two, and a fixed slot cannot
          // develop the problem later.
          const SizedBox(height: SakhninTokens.space3),
          FormErrorText(message: _error),
          const SizedBox(height: SakhninTokens.space5),
          Entrance(
            index: 2,
            child: Text(
              l10n.postModerationNotice,
              style: theme.textTheme.bodySmall?.copyWith(
                color: colours.onSurfaceMuted,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
