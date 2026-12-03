// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../core/media/remote_image.dart';
import 'brand.dart';

/// A circular photo of a person, with a fallback that is never a broken image.
///
/// Three states, and the middle one is the one that matters: a photo, a photo that failed
/// to load, and no photo at all. All three render the same size, so a list of players does
/// not reflow as images arrive — on a scrolling squad that would move whatever the
/// supporter was about to tap.
///
/// Without a photo the disc is the club's quiet red, never a grey placeholder: the person's
/// initial on it, or — with no name either — the club's horse, as the club asked for
/// wherever something is empty.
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

/// The fill of a disc with no photograph in it: the theme's primary as a 12% wash.
///
/// A wash rather than a solid colour, so it separates from whatever it sits on — the white
/// card by day (a `surfaceRaised` fill was invisible there, and the initial floated with no
/// container, which reads as a layout bug), stand black at night, the tinted row of the
/// leaderboard's own entry. And the primary rather than the muted grey it used to be: the
/// club asked for its own colours wherever an image is missing, never a grey box. On a lit
/// field the theme's primary is the field's white, so there it is a lighter red.
Color _wash(ThemeData theme) =>
    theme.colorScheme.primary.withValues(alpha: 0.12);

class _Initial extends StatelessWidget {
  const _Initial({required this.name, required this.size});

  final String name;
  final double size;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final trimmed = name.trim();

    return Container(
      alignment: Alignment.center,
      decoration: BoxDecoration(color: _wash(theme), shape: BoxShape.circle),
      child: trimmed.isEmpty
          // Nobody to draw an initial for: the horse, in the primary, which on a field is
          // the field's white. Excluded from semantics by the watermark itself.
          ? HorseWatermark(
              opacity: 1,
              size: size * 0.62,
              alignment: Alignment.center,
              tint: theme.colorScheme.primary.withValues(alpha: 0.6),
            )
          : Text(
              // characters, not [0]: an Arabic or Hebrew letter can be more than one code
              // unit, and slicing by index would render half a glyph.
              trimmed.characters.first,
              // The page's ink, not the red: it reads on the wash over white, over stand
              // black and, as the field's white, over a field — where the red would not.
              style: theme.textTheme.titleMedium?.copyWith(
                color: theme.colorScheme.onSurface,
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
    final theme = Theme.of(context);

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
                color: _wash(theme),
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
