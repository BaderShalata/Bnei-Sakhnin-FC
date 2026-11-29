import 'package:flutter/material.dart';

import '../core/media/remote_image.dart';
import 'app_theme.dart';

/// A circular photo of a person, with a fallback that is never a broken image.
///
/// Three states, and the middle one is the one that matters: a photo, a photo that failed
/// to load, and no photo at all. All three render the same size, so a list of players does
/// not reflow as images arrive — on a scrolling squad that would move whatever the
/// supporter was about to tap.
class PersonAvatar extends StatelessWidget {
  const PersonAvatar({
    super.key,
    required this.name,
    this.photo,
    this.size = 44,
  });

  /// Used for the initial shown when there is no photo, and never read aloud on its own —
  /// the name is already beside the avatar, and repeating it wastes a screen-reader user's
  /// time.
  final String name;
  final RemoteImage? photo;
  final double size;

  @override
  Widget build(BuildContext context) {
    final image = photo;

    return SizedBox(
      width: size,
      height: size,
      child: ClipOval(
        child: image == null
            ? _Initial(name: name, size: size)
            : _Photo(image: image, name: name, size: size),
      ),
    );
  }
}

class _Initial extends StatelessWidget {
  const _Initial({required this.name, required this.size});

  final String name;
  final double size;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final trimmed = name.trim();

    return Container(
      alignment: Alignment.center,
      decoration: BoxDecoration(
        // A wash of the muted foreground rather than `surfaceRaised`. In the light theme
        // `surfaceRaised` is pure white and so is the card behind it, so a circle filled
        // with it is invisible and the initial appears to float with no container —
        // which reads as a layout bug rather than as a missing photo. Caught by looking
        // at the first screenshot of this.
        //
        // Muted grey at 12% always moves the surface toward mid-grey, so it separates
        // from white and from near-black alike. `border` alone would not: it is a
        // hairline divider tone, 1.18:1 on the light surface.
        color: colours.onSurfaceMuted.withValues(alpha: 0.12),
        shape: BoxShape.circle,
      ),
      child: trimmed.isEmpty
          ? Icon(
              Icons.person_outline,
              size: size * 0.5,
              color: colours.onSurfaceMuted,
            )
          : Text(
              // characters, not [0]: an Arabic or Hebrew letter can be more than one code
              // unit, and slicing by index would render half a glyph.
              trimmed.characters.first,
              style: theme.textTheme.titleMedium?.copyWith(
                color: colours.onSurfaceMuted,
              ),
            ),
    );
  }
}

/// The photo itself, and what happens when it is not there yet or never arrives.
class _Photo extends StatelessWidget {
  const _Photo({required this.image, required this.name, required this.size});

  final RemoteImage image;
  final String name;
  final double size;

  @override
  Widget build(BuildContext context) {
    final colours = Theme.of(context).extension<SakhninColours>()!;

    final picture = Image.network(
      image.url,
      fit: BoxFit.cover,
      width: size,
      height: size,
      // The same wash as the fallback, for the same reason: `surfaceRaised` is pure white
      // in the light theme, so a white placeholder is a hole in the row rather than a
      // picture that has not arrived.
      loadingBuilder: (context, child, progress) => progress == null
          ? child
          : DecoratedBox(
              decoration: BoxDecoration(
                color: colours.onSurfaceMuted.withValues(alpha: 0.12),
                shape: BoxShape.circle,
              ),
              child: SizedBox(width: size, height: size),
            ),
      // A photo that fails must not leave a broken-image glyph next to a player's name.
      // It falls back to the initial, which looks deliberate.
      errorBuilder: (context, error, stack) => _Initial(name: name, size: size),
    );

    // With alt text the avatar is its own accessibility element and says what it shows.
    // Without it there is nothing worth saying, so it is excluded entirely rather than
    // announced as "image" — an announcement that costs a screen-reader user a stop and
    // tells them nothing. `Semantics(image: true)` sets that flag on its own node no
    // matter what `excludeSemantics` says, so the wrapper has to go, not be configured
    // away.
    return image.altText == null
        ? ExcludeSemantics(child: picture)
        : Semantics(
            label: image.altText,
            image: true,
            container: true,
            child: picture,
          );
  }
}
