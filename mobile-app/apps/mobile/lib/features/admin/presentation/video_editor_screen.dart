import 'dart:async';

// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';
import 'package:video_player/video_player.dart';

import '../../../design_system/state_views.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/auth_controller.dart';
import '../../videos/data/video.dart' show youTubeVideoId;
import '../data/admin_access.dart';
import '../data/admin_models.dart';
import '../data/admin_repository.dart';
import 'admin_common.dart';
import 'admin_image_field.dart';

/// Reads a video's length by opening it in the platform's own player. Null when the link
/// does not open, or opens to something with no length (a live stream).
typedef DurationProbe = Future<Duration?> Function(String url);

final videoDurationProbeProvider = Provider<DurationProbe>(
  (ref) => (url) async {
    final controller = VideoPlayerController.networkUrl(Uri.parse(url));
    try {
      await controller.initialize().timeout(const Duration(seconds: 20));
      final length = controller.value.duration;
      return length > Duration.zero ? length : null;
    } catch (_) {
      return null;
    } finally {
      await controller.dispose();
    }
  },
);

/// Add or edit a video: its link, its titles, a thumbnail, and whether it is featured.
///
/// The link is an https address of an MP4 file or an HLS stream, which the app plays
/// natively, or of a YouTube video, which it plays in YouTube's embedded player, as it
/// does the club website's highlights. The length is shown on the card before anything
/// loads, so it is stored. Left empty, it is read from a file or a stream on save; a
/// YouTube video has no file to read it from, so it is saved without one, and its card
/// shows none.
class VideoEditorScreen extends ConsumerStatefulWidget {
  const VideoEditorScreen({super.key, this.videoId});

  /// Null for a new video.
  final String? videoId;

  @override
  ConsumerState<VideoEditorScreen> createState() => _VideoEditorScreenState();
}

class _VideoEditorScreenState extends ConsumerState<VideoEditorScreen> {
  final _url = TextEditingController();
  final _duration = TextEditingController();
  final _titles = {for (final l in adminLocales) l: TextEditingController()};
  final _descriptions = {
    for (final l in adminLocales) l: TextEditingController(),
  };

  AdminVideo? _video;
  bool _featured = false;
  AdminImage? _thumbnail;
  String _language = 'ar';

  Object? _loadError;
  bool _loading = true;
  bool _busy = false;
  bool _probing = false;
  bool _uploading = false;
  bool _dirty = false;
  bool _filling = false;
  String? _error;

  Iterable<TextEditingController> get _controllers => [
    _url,
    _duration,
    ..._titles.values,
    ..._descriptions.values,
  ];

  @override
  void initState() {
    super.initState();
    for (final c in _controllers) {
      c.addListener(_changed);
    }
    _load();
  }

  @override
  void dispose() {
    for (final c in _controllers) {
      c.dispose();
    }
    super.dispose();
  }

  void _changed() {
    if (_filling) return;
    setState(() => _dirty = true);
  }

  Future<void> _load() async {
    final id = _video?.id ?? widget.videoId;
    if (id == null) {
      setState(() => _loading = false);
      return;
    }
    setState(() {
      _loading = true;
      _loadError = null;
    });
    try {
      final video = await ref.read(adminRepositoryProvider).video(id);
      if (!mounted) return;
      setState(() {
        _show(video);
        _loading = false;
      });
    } catch (e) {
      if (mounted) {
        setState(() {
          _loading = false;
          _loadError = e;
        });
      }
    }
  }

  void _show(AdminVideo v) {
    _filling = true;
    _video = v;
    _featured = v.isFeatured;
    _thumbnail = v.thumbnail;
    _url.text = v.sourceUrl;
    // Empty for a YouTube video without a length, which saving keeps without one.
    _duration.text = switch (v.duration) {
      final length? => durationText(length),
      null => '',
    };
    for (final l in adminLocales) {
      final t = v.translation(l);
      _titles[l]!.text = t?.title ?? '';
      _descriptions[l]!.text = t?.description ?? '';
    }
    _filling = false;
    _dirty = false;
  }

  /// The form as the API wants it, reading the length from a file or a stream when it was
  /// left empty. Null, with the reason shown, when something is missing.
  Future<VideoDraft?> _draft() async {
    final l10n = AppLocalizations.of(context)!;
    final url = _url.text.trim();
    final parsed = Uri.tryParse(url);
    if (!url.startsWith('https://') || parsed == null || parsed.host.isEmpty) {
      setState(() => _error = l10n.adminInvalidVideoUrl);
      return null;
    }

    final translations = <VideoTranslation>[];
    for (final l in adminLocales) {
      final title = _titles[l]!.text.trim();
      final description = _descriptions[l]!.text.trim();
      if (title.isEmpty && description.isNotEmpty) {
        setState(() {
          _language = l;
          _error = l10n.adminLanguageNeedsTitle(languageName(l10n, l));
        });
        return null;
      }
      if (title.isNotEmpty) {
        translations.add(
          VideoTranslation(locale: l, title: title, description: description),
        );
      }
    }
    if (translations.isEmpty) {
      setState(() => _error = l10n.adminNeedVideoTitle);
      return null;
    }

    Duration? duration;
    if (_duration.text.trim().isNotEmpty) {
      duration = parseDuration(_duration.text);
      if (duration == null) {
        setState(() => _error = l10n.adminInvalidDuration);
        return null;
      }
    } else if (youTubeVideoId(url) == null) {
      setState(() {
        _probing = true;
        _error = null;
      });
      duration = await ref.read(videoDurationProbeProvider)(url);
      if (!mounted) return null;
      setState(() => _probing = false);
      if (duration == null) {
        setState(() => _error = l10n.adminDurationUndetected);
        return null;
      }
      _filling = true;
      _duration.text = durationText(duration);
      _filling = false;
    }
    // Otherwise a YouTube video, with no length typed. It is a web page, with no file in
    // it for the platform's player to open, so reading its length could only fail and
    // block the save. It is kept without one, as the website's highlights are.

    return VideoDraft(
      sourceUrl: url,
      duration: duration,
      translations: translations,
      isFeatured: _featured,
      thumbnailImageId: _thumbnail?.id,
    );
  }

  /// Saves, and returns the saved video — or null, with the reason on screen.
  Future<AdminVideo?> _save({bool quiet = false}) async {
    final l10n = AppLocalizations.of(context)!;
    setState(() => _error = null);
    final draft = await _draft();
    if (draft == null || !mounted) return null;
    setState(() => _busy = true);
    final repo = ref.read(adminRepositoryProvider);
    try {
      final current = _video;
      final String id;
      if (current == null) {
        id = await repo.createVideo(draft);
      } else {
        await repo.updateVideo(current.id, draft);
        id = current.id;
      }
      final saved = await repo.video(id);
      if (!mounted) return null;
      setState(() => _show(saved));
      if (!quiet) showAdminMessage(context, l10n.adminSaved);
      return saved;
    } catch (e) {
      if (mounted) setState(() => _error = adminErrorText(context, e));
      return null;
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _setStatus(VideoStatus status) async {
    final l10n = AppLocalizations.of(context)!;
    var video = _video;
    // What goes live is what is on the screen: unsaved edits are saved first.
    if (video == null || _dirty) {
      video = await _save(quiet: true);
      if (video == null) return;
    }
    if (!mounted) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    final repo = ref.read(adminRepositoryProvider);
    try {
      await repo.setVideoStatus(video.id, status);
      final updated = await repo.video(video.id);
      if (!mounted) return;
      setState(() => _show(updated));
      showAdminMessage(
        context,
        status == 'published'
            ? l10n.adminPublishedNow
            : l10n.adminStatusLabel(statusName(l10n, status)),
      );
    } catch (e) {
      if (mounted) setState(() => _error = adminErrorText(context, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _delete() async {
    final video = _video;
    if (video == null) return;
    final l10n = AppLocalizations.of(context)!;
    final sure = await confirmDelete(
      context,
      title: l10n.adminDeleteVideoTitle,
      body: l10n.adminDeleteVideoBody,
      name: adminLocales
          .map((l) => _titles[l]!.text.trim())
          .firstWhere((t) => t.isNotEmpty, orElse: () => ''),
    );
    if (!sure || !mounted) return;
    setState(() => _busy = true);
    try {
      await ref.read(adminRepositoryProvider).deleteVideo(video.id);
      if (!mounted) return;
      // Nothing left to edit: the form is not "unsaved", it is gone.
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

  (String, String)? _titleForPhoto() {
    for (final l in [_language, ...adminLocales]) {
      final title = _titles[l]!.text.trim();
      if (title.isNotEmpty) return (title, l);
    }
    return null;
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final state = ref.watch(authControllerProvider);
    final access = AdminAccess.of(state is AuthSignedIn ? state.user : null);
    final video = _video;
    final status = video?.status ?? 'draft';
    final locked = _busy || _probing || _uploading;
    final title = video == null && widget.videoId == null
        ? l10n.adminNewVideo
        : l10n.adminEditVideo;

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

    final direction = directionFor(_language);

    return EditorScaffold(
      title: title,
      dirty: _dirty,
      actions: [
        if (video != null && access.deleteVideos)
          IconButton(
            tooltip: l10n.adminDelete,
            onPressed: locked ? null : _delete,
            icon: const Icon(Icons.delete_outline),
          ),
      ],
      body: ListView(
        padding: const EdgeInsets.all(SakhninTokens.space4),
        children: [
          Row(children: [StatusPill(status: status)]),
          const SizedBox(height: SakhninTokens.space4),
          TextField(
            controller: _url,
            keyboardType: TextInputType.url,
            autocorrect: false,
            textDirection: TextDirection.ltr,
            decoration: InputDecoration(
              labelText: l10n.adminFieldVideoUrl,
              helperText: l10n.adminVideoUrlHint,
              helperMaxLines: 2,
            ),
          ),
          fieldGap,
          TextField(
            controller: _duration,
            keyboardType: TextInputType.datetime,
            textDirection: TextDirection.ltr,
            decoration: InputDecoration(
              labelText: l10n.adminFieldDuration,
              helperText: l10n.adminDurationHint,
            ),
          ),
          const SizedBox(height: SakhninTokens.space6),
          EditorSection(
            title: l10n.adminTitlesSection,
            hint: l10n.adminTitlesHint,
            children: [
              LanguageSwitcher(
                selected: _language,
                onSelected: (l) => setState(() => _language = l),
                isFilled: (l) => _titles[l]!.text.trim().isNotEmpty,
              ),
              fieldGap,
              TextField(
                key: ValueKey('video-title-$_language'),
                controller: _titles[_language],
                textDirection: direction,
                maxLength: 200,
                decoration: InputDecoration(
                  labelText: l10n.adminFieldTitle,
                  counterText: '',
                ),
              ),
              fieldGap,
              TextField(
                key: ValueKey('video-description-$_language'),
                controller: _descriptions[_language],
                textDirection: direction,
                maxLength: 1000,
                minLines: 2,
                maxLines: 6,
                decoration: InputDecoration(
                  labelText: l10n.adminFieldDescription,
                  alignLabelWithHint: true,
                  counterText: '',
                ),
              ),
            ],
          ),
          if (access.uploadPhotos) ...[
            AdminImageField(
              label: l10n.adminThumbnail,
              image: _thumbnail,
              fallbackDescription: _titleForPhoto,
              onBusyChanged: (busy) => setState(() => _uploading = busy),
              onChanged: (image) => setState(() {
                _thumbnail = image;
                _dirty = true;
              }),
            ),
            const SizedBox(height: SakhninTokens.space4),
          ],
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            title: Text(l10n.adminFieldFeatured),
            subtitle: Text(l10n.adminFeaturedVideoHint),
            value: _featured,
            onChanged: locked
                ? null
                : (v) => setState(() {
                    _featured = v;
                    _dirty = true;
                  }),
          ),
        ],
      ),
      bottomBar: EditorActionBar(
        error: _error,
        busy: _busy || _probing,
        status: _probing ? l10n.adminCheckingVideo : null,
        actions: [
          OutlinedButton(
            onPressed: locked || (video != null && !_dirty) ? null : _save,
            child: Text(l10n.adminSave),
          ),
          if (access.publishNews)
            status == 'published'
                ? FilledButton.tonal(
                    onPressed: locked ? null : () => _setStatus('draft'),
                    child: Text(l10n.adminUnpublish),
                  )
                : FilledButton(
                    onPressed: locked ? null : () => _setStatus('published'),
                    child: Text(l10n.adminPublish),
                  ),
        ],
      ),
    );
  }
}
