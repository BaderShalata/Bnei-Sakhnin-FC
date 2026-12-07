import 'dart:typed_data';

// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../design_system/app_theme.dart';
import '../../../design_system/form_error.dart';
import '../../../l10n/app_localizations.dart';
import '../data/admin_models.dart';
import '../data/admin_repository.dart';
import 'admin_common.dart';

enum PhotoSource { library, camera }

/// Picks a photo and returns its bytes, or null when the picker was dismissed.
///
/// A provider so tests can hand the field a photo without the platform picker. Sized and
/// re-encoded on the device: a 48-megapixel original is far past the API's 8 MB and far
/// past anything a phone screen shows.
typedef PhotoPicker = Future<Uint8List?> Function(PhotoSource source);

final photoPickerProvider = Provider<PhotoPicker>((ref) {
  final picker = ImagePicker();
  return (source) async {
    final file = await picker.pickImage(
      source: source == PhotoSource.camera
          ? ImageSource.camera
          : ImageSource.gallery,
      maxWidth: 2400,
      maxHeight: 2400,
      imageQuality: 85,
    );
    return file?.readAsBytes();
  };
});

/// Whether this device has a camera to offer. The simulator has none.
final cameraAvailableProvider = Provider<bool>(
  (ref) => ImagePicker().supportsImageSource(ImageSource.camera),
);

/// A photo for an article, a product or a video: pick, upload, preview, remove.
///
/// The API will not let a picture be used without a description for screen readers. Typing
/// one is offered; when it is left empty the item's own title stands in, which is a fair
/// description of a cover photo and far better than the "image" people type when forced.
class AdminImageField extends ConsumerStatefulWidget {
  const AdminImageField({
    super.key,
    required this.label,
    required this.image,
    required this.onChanged,
    required this.fallbackDescription,
    this.onBusyChanged,
    this.aspectRatio = 16 / 9,
  });

  final String label;
  final AdminImage? image;
  final ValueChanged<AdminImage?> onChanged;

  /// The item's title and its language, used as the description when none is typed.
  final (String, String)? Function() fallbackDescription;
  final ValueChanged<bool>? onBusyChanged;
  final double aspectRatio;

  @override
  ConsumerState<AdminImageField> createState() => _AdminImageFieldState();
}

class _AdminImageFieldState extends ConsumerState<AdminImageField> {
  final _description = TextEditingController();
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _description.dispose();
    super.dispose();
  }

  void _setBusy(bool busy) {
    setState(() => _busy = busy);
    widget.onBusyChanged?.call(busy);
  }

  Future<void> _pick(PhotoSource source) async {
    final l10n = AppLocalizations.of(context)!;
    final appLocale = Localizations.localeOf(context).languageCode;

    final typed = _description.text.trim();
    final (String, String)? alt = typed.isNotEmpty
        ? (typed, appLocale)
        : widget.fallbackDescription();
    if (alt == null || alt.$1.trim().isEmpty) {
      setState(() => _error = l10n.adminPhotoNeedsDescription);
      return;
    }

    setState(() => _error = null);
    final Uint8List? bytes;
    try {
      bytes = await ref.read(photoPickerProvider)(source);
    } catch (_) {
      // Permission refused, or no camera. Nothing was attached, and saying so is enough.
      if (mounted) setState(() => _error = l10n.adminPhotoUploadFailed);
      return;
    }
    if (bytes == null || !mounted) return;

    _setBusy(true);
    try {
      final image = await ref
          .read(adminRepositoryProvider)
          .uploadImage(bytes, altText: alt.$1, altLocale: alt.$2);
      if (!mounted) return;
      widget.onChanged(image);
    } catch (e) {
      if (mounted) setState(() => _error = adminErrorText(context, e));
    } finally {
      if (mounted) _setBusy(false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final image = widget.image;
    final camera = ref.watch(cameraAvailableProvider);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(widget.label, style: theme.textTheme.titleMedium),
        const SizedBox(height: SakhninTokens.space2),
        ClipRRect(
          borderRadius: BorderRadius.circular(SakhninTokens.radiusMd),
          child: AspectRatio(
            aspectRatio: widget.aspectRatio,
            child: DecoratedBox(
              decoration: BoxDecoration(
                color: theme.colorScheme.surfaceContainerHighest,
              ),
              child: Stack(
                fit: StackFit.expand,
                children: [
                  if (image?.url != null)
                    Image.network(
                      image!.url!,
                      fit: BoxFit.cover,
                      semanticLabel: image.altText,
                      errorBuilder: (_, _, _) => const _Placeholder(),
                    )
                  else
                    const _Placeholder(),
                  if (_busy)
                    ColoredBox(
                      color: Colors.black.withValues(alpha: 0.45),
                      child: Center(
                        child: Semantics(
                          liveRegion: true,
                          label: l10n.adminPhotoUploading,
                          child: const CircularProgressIndicator(),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ),
        ),
        const SizedBox(height: SakhninTokens.space3),
        if (image == null)
          TextField(
            controller: _description,
            enabled: !_busy,
            maxLength: 300,
            decoration: InputDecoration(
              labelText: l10n.adminPhotoDescription,
              helperText: l10n.adminPhotoDescriptionHint,
              counterText: '',
            ),
          ),
        const SizedBox(height: SakhninTokens.space2),
        Wrap(
          spacing: SakhninTokens.space2,
          runSpacing: SakhninTokens.space2,
          children: [
            OutlinedButton.icon(
              onPressed: _busy ? null : () => _pick(PhotoSource.library),
              icon: const Icon(Icons.photo_library_outlined),
              label: Text(l10n.adminChoosePhoto),
            ),
            if (camera)
              OutlinedButton.icon(
                onPressed: _busy ? null : () => _pick(PhotoSource.camera),
                icon: const Icon(Icons.photo_camera_outlined),
                label: Text(l10n.adminTakePhoto),
              ),
            if (image != null)
              TextButton.icon(
                onPressed: _busy ? null : () => widget.onChanged(null),
                icon: const Icon(Icons.delete_outline),
                label: Text(l10n.adminRemovePhoto),
              ),
          ],
        ),
        FormErrorText(message: _error),
      ],
    );
  }
}

class _Placeholder extends StatelessWidget {
  const _Placeholder();

  @override
  Widget build(BuildContext context) {
    final colours = SakhninColours.of(context);
    return Center(
      child: Icon(
        Icons.add_photo_alternate_outlined,
        size: SakhninTokens.iconXl,
        color: colours.onSurfaceMuted,
      ),
    );
  }
}
