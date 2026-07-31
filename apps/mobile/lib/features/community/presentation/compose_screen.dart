import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/motion.dart';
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
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final length = _controller.text.characters.length;
    final tooLong = length > _maxLength;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Say something'),
        actions: [
          TextButton(
            onPressed: _posting || _controller.text.trim().isEmpty || tooLong
                ? null
                : _submit,
            child: Text(_posting ? 'Posting…' : 'Post'),
          ),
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
              decoration: const InputDecoration(
                hintText: 'What do you want to say?',
                border: OutlineInputBorder(),
              ),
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
                style: (theme.textTheme.bodySmall ?? const TextStyle()).copyWith(
                  color: tooLong ? theme.colorScheme.error : colours.onSurfaceMuted,
                ),
                child: Text('$length / $_maxLength'),
              ),
            ),
          ),
          if (_error != null) ...[
            const SizedBox(height: SakhninTokens.space3),
            Entrance(
              child: Text(_error!, style: TextStyle(color: theme.colorScheme.error)),
            ),
          ],
          const SizedBox(height: SakhninTokens.space5),
          Entrance(
            index: 2,
            child: Text(
              'Posts are moderated. Anything abusive is taken down and can cost you the right '
              'to post.',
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
