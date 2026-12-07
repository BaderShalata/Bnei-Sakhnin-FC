// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../design_system/state_views.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/auth_controller.dart';
import '../data/admin_access.dart';
import '../data/admin_models.dart';
import '../data/admin_repository.dart';
import 'admin_common.dart';
import 'admin_image_field.dart';

/// The longest post the API takes.
const _maxPostLength = 2000;

/// A post on the Fan Page in the club's name: some words, a photo if there is one, and
/// whether it stays pinned above everything else.
///
/// One text in whatever language the club writes it in — a post is a message, not an
/// article with a translation per language — so the field follows the direction of what
/// is typed into it. There is no draft: Post puts it on the page, with the Club badge.
class FanPostEditorScreen extends ConsumerStatefulWidget {
  const FanPostEditorScreen({super.key, this.postId});

  /// Null for a new post.
  final String? postId;

  @override
  ConsumerState<FanPostEditorScreen> createState() =>
      _FanPostEditorScreenState();
}

class _FanPostEditorScreenState extends ConsumerState<FanPostEditorScreen> {
  final _body = TextEditingController();

  AdminFanPost? _post;
  AdminImage? _image;
  bool _pinned = false;

  Object? _loadError;
  bool _loading = false;
  bool _busy = false;
  bool _uploading = false;
  bool _dirty = false;
  bool _filling = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _body.addListener(() {
      if (_filling) return;
      setState(() => _dirty = true);
    });
    if (widget.postId != null) _load();
  }

  @override
  void dispose() {
    _body.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _loadError = null;
    });
    try {
      final post = await ref
          .read(adminRepositoryProvider)
          .fanPost(widget.postId!);
      if (!mounted) return;
      _filling = true;
      _post = post;
      _body.text = post.body;
      _image = post.image;
      _pinned = post.pinned;
      _filling = false;
      setState(() => _loading = false);
    } catch (e) {
      if (mounted) {
        setState(() {
          _loading = false;
          _loadError = e;
        });
      }
    }
  }

  /// The post's own words describe its photo for screen readers, unless staff wrote a
  /// description of their own.
  (String, String)? _textForPhoto() {
    final text = _body.text.trim();
    if (text.isEmpty) return null;
    final line = text.split('\n').first.trim();
    return (
      line.length > 200 ? '${line.substring(0, 200)}…' : line,
      localeOfText(text),
    );
  }

  Future<void> _save() async {
    final l10n = AppLocalizations.of(context)!;
    final text = _body.text.trim();
    if (text.isEmpty) {
      setState(() => _error = l10n.adminPostNeedsText);
      return;
    }
    final draft = FanPostDraft(
      body: text,
      imageId: _image?.id,
      pinned: _pinned,
    );
    final existing = _post;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final repo = ref.read(adminRepositoryProvider);
      if (existing == null) {
        await repo.createFanPost(draft);
      } else {
        await repo.updateFanPost(existing.id, draft);
      }
      if (!mounted) return;
      // Back to the list, where the post now stands: there is nothing more to do with it.
      setState(() => _dirty = false);
      showAdminMessage(
        context,
        existing == null ? l10n.adminPosted : l10n.adminSaved,
      );
      Navigator.of(context).pop();
    } catch (e) {
      if (mounted) {
        setState(() {
          _busy = false;
          _error = adminErrorText(context, e);
        });
      }
    }
  }

  Future<void> _delete() async {
    final post = _post;
    if (post == null) return;
    final l10n = AppLocalizations.of(context)!;
    final sure = await confirmDelete(
      context,
      title: l10n.adminDeletePostTitle,
      body: l10n.adminDeletePostBody,
      name: _body.text.trim().split('\n').first,
    );
    if (!sure || !mounted) return;
    setState(() => _busy = true);
    try {
      await ref.read(adminRepositoryProvider).deleteFanPost(post.id);
      if (!mounted) return;
      setState(() => _dirty = false);
      Navigator.of(context).pop();
    } catch (e) {
      if (mounted) {
        setState(() {
          _busy = false;
          _error = adminErrorText(context, e);
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final state = ref.watch(authControllerProvider);
    final access = AdminAccess.of(state is AuthSignedIn ? state.user : null);
    final post = _post;
    final locked = _busy || _uploading;
    final title = widget.postId == null
        ? l10n.adminNewPost
        : l10n.adminEditPost;

    if (_loading || _loadError != null) {
      return Scaffold(
        appBar: AppBar(title: Text(title)),
        body: Padding(
          padding: const EdgeInsets.all(SakhninTokens.space4),
          child: _loading
              ? const LoadingView(height: 160)
              : ErrorView(
                  onRetry: _load,
                  message: adminErrorText(context, _loadError!),
                ),
        ),
      );
    }

    return EditorScaffold(
      title: title,
      dirty: _dirty,
      actions: [
        if (post != null)
          IconButton(
            tooltip: l10n.adminDelete,
            onPressed: locked ? null : _delete,
            icon: const Icon(Icons.delete_outline),
          ),
      ],
      body: ListView(
        padding: const EdgeInsets.all(SakhninTokens.space4),
        children: [
          if (post != null) ...[
            Row(children: [StatusPill(status: post.status)]),
            if (post.status == 'hidden') ...[
              const SizedBox(height: SakhninTokens.space2),
              Text(l10n.adminPostHiddenNote),
            ],
            const SizedBox(height: SakhninTokens.space4),
          ],
          TextField(
            controller: _body,
            // Whichever way the club is writing: Arabic and Hebrew from the right,
            // English from the left.
            textDirection: directionFor(localeOfText(_body.text)),
            maxLength: _maxPostLength,
            minLines: 4,
            maxLines: 12,
            keyboardType: TextInputType.multiline,
            decoration: InputDecoration(
              labelText: l10n.adminFieldPostText,
              alignLabelWithHint: true,
            ),
          ),
          fieldGap,
          if (access.uploadPhotos) ...[
            AdminImageField(
              label: l10n.adminPhoto,
              image: _image,
              aspectRatio: 4 / 3,
              fallbackDescription: _textForPhoto,
              onBusyChanged: (busy) => setState(() => _uploading = busy),
              onChanged: (image) => setState(() {
                _image = image;
                _dirty = true;
              }),
            ),
            const SizedBox(height: SakhninTokens.space4),
          ],
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            title: Text(l10n.adminPinPost),
            subtitle: Text(l10n.adminPinPostHint),
            value: _pinned,
            onChanged: locked
                ? null
                : (v) => setState(() {
                    _pinned = v;
                    _dirty = true;
                  }),
          ),
        ],
      ),
      bottomBar: EditorActionBar(
        error: _error,
        busy: _busy,
        actions: [
          FilledButton(
            onPressed: locked || (post != null && !_dirty) ? null : _save,
            child: Text(post == null ? l10n.postActionPost : l10n.adminSave),
          ),
        ],
      ),
    );
  }
}
