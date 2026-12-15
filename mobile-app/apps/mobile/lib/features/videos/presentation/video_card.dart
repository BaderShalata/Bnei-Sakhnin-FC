// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/media/remote_image.dart';
import '../../../design_system/brand.dart';
import '../../../design_system/motion.dart';
import '../../../l10n/app_localizations.dart';
import '../data/video.dart';
import 'video_time.dart';

/// The overlays on a thumbnail sit on a dark wash of their own, so they read over any
/// picture, the horse plate included, in both themes.
final _overlayWash = SakhninTokens.ink900.withValues(alpha: 0.78);

/// A video in the grid: the picture (or the club's horse), with a play badge and its
/// length, on a white card, and the title beneath.
///
/// One node for a screen reader, saying the title, the length in words and "featured"
/// where it applies, rather than the bare "10:35" a chip would read out.
///
/// A video with no recorded length, as many of the club website's highlights are, shows
/// none rather than a made-up one.
class VideoCard extends StatelessWidget {
  const VideoCard({super.key, required this.video, required this.onTap});

  final Video video;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final duration = video.duration;
    final label = [
      video.title,
      if (duration != null) spokenVideoDuration(l10n, duration),
      if (video.isFeatured) l10n.featured,
    ].join('\n');

    return Semantics(
      button: true,
      label: label,
      onTap: onTap,
      excludeSemantics: true,
      child: Pressable(
        child: Card(
          clipBehavior: Clip.antiAlias,
          child: Stack(
            children: [
              Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  AspectRatio(
                    aspectRatio: 16 / 9,
                    child: Stack(
                      fit: StackFit.expand,
                      children: [
                        VideoThumbnail(image: video.thumbnail),
                        if (video.isFeatured)
                          PositionedDirectional(
                            top: SakhninTokens.space2,
                            start: SakhninTokens.space2,
                            child: FeaturedBadge(label: l10n.featured),
                          ),
                        const PositionedDirectional(
                          bottom: SakhninTokens.space2,
                          start: SakhninTokens.space2,
                          child: _PlayBadge(),
                        ),
                        if (duration != null)
                          PositionedDirectional(
                            bottom: SakhninTokens.space2,
                            end: SakhninTokens.space2,
                            child: _DurationChip(duration),
                          ),
                      ],
                    ),
                  ),
                  Padding(
                    padding: VideoTitleLines.padding,
                    child: VideoTitleLines(title: video.title),
                  ),
                ],
              ),
              // Over the picture as well as the title, so the ripple shows where the
              // supporter actually pressed rather than only on the strip of white.
              Positioned.fill(
                child: Material(
                  type: MaterialType.transparency,
                  child: InkWell(onTap: onTap),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// A video's picture, or the club's horse when there is none.
///
/// The horse is not a fallback for a fault: most of the club's clips will arrive without a
/// picture, and the club asked to keep the horse wherever one is missing. It sits on a
/// quiet tint of the red rather than a lit field, because a grid where every card is lit
/// has no lit card. A picture that is still loading, or fails, leaves the horse showing.
class VideoThumbnail extends StatelessWidget {
  const VideoThumbnail({super.key, this.image});

  final RemoteImage? image;

  @override
  Widget build(BuildContext context) {
    final image = this.image;
    if (image == null) return const _HorsePlate();
    return Stack(
      fit: StackFit.expand,
      children: [
        const _HorsePlate(),
        Image.network(
          image.url,
          fit: BoxFit.cover,
          // The card is announced as one node; the picture's words belong to the player.
          excludeFromSemantics: true,
          frameBuilder: (context, child, frame, wasSynchronouslyLoaded) =>
              wasSynchronouslyLoaded
              ? child
              : AnimatedOpacity(
                  opacity: frame == null ? 0 : 1,
                  duration: Motion.adapt(context, Motion.base),
                  curve: Motion.standard,
                  child: child,
                ),
          errorBuilder: (_, _, _) => const SizedBox.shrink(),
        ),
      ],
    );
  }
}

class _HorsePlate extends StatelessWidget {
  const _HorsePlate();

  @override
  Widget build(BuildContext context) {
    final night = Theme.of(context).brightness == Brightness.dark;
    return ColoredBox(
      color: night ? SakhninTokens.red900 : SakhninTokens.red50,
      child: LayoutBuilder(
        // Whole and centred, a mark rather than a texture: this is the picture. The asset
        // is wider than it is tall, so a square box of this size shows it at about half the
        // plate's height, clear of the badge and the chip in the corners.
        builder: (context, constraints) => HorseWatermark(
          opacity: night ? 0.22 : 0.3,
          size: constraints.maxHeight * 0.8,
          alignment: Alignment.center,
          // The red horse disappears into the night tint; there it is drawn in white.
          tint: night ? SakhninTokens.white : null,
        ),
      ),
    );
  }
}

/// A video's title in exactly two lines' room, whether it needs one or two.
///
/// Every card in the grid is then the same height at any text size, so the rows line up
/// without measuring anything, and the skeleton is the same height as what replaces it.
/// The strut is forced so a line of Latin inside an Arabic title cannot make its card a
/// pixel taller than its neighbour.
class VideoTitleLines extends StatelessWidget {
  const VideoTitleLines({super.key, this.title});

  /// Null draws the room alone, for a skeleton to fill.
  final String? title;

  static const padding = EdgeInsetsDirectional.fromSTEB(
    SakhninTokens.space3,
    SakhninTokens.space2,
    SakhninTokens.space3,
    SakhninTokens.space3,
  );

  static TextStyle styleOf(BuildContext context) =>
      Theme.of(context).textTheme.titleSmall!;

  @override
  Widget build(BuildContext context) {
    final style = styleOf(context);
    final strut = StrutStyle.fromTextStyle(style, forceStrutHeight: true);
    return Stack(
      children: [
        // Two empty lines, never seen or announced: the room itself.
        Visibility(
          visible: false,
          maintainSize: true,
          maintainAnimation: true,
          maintainState: true,
          child: Text('\n', style: style, strutStyle: strut, maxLines: 2),
        ),
        if (title != null)
          Text(
            title!,
            style: style,
            strutStyle: strut,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
          ),
      ],
    );
  }
}

/// "This is a video", in the corner opposite the length. A corner rather than the middle,
/// so it never covers the horse.
class _PlayBadge extends StatelessWidget {
  const _PlayBadge();

  static const double size = 28;

  @override
  Widget build(BuildContext context) => Container(
    width: size,
    height: size,
    decoration: BoxDecoration(color: _overlayWash, shape: BoxShape.circle),
    // Playback controls never mirror, so neither does their mark.
    child: const Icon(
      Icons.play_arrow_rounded,
      size: SakhninTokens.iconSm,
      color: SakhninTokens.white,
    ),
  );
}

/// The length, as the world sets numerals: Inter, tabular, left to right in every language.
class _DurationChip extends StatelessWidget {
  const _DurationChip(this.duration);

  final Duration duration;

  @override
  Widget build(BuildContext context) {
    final label = Theme.of(context).textTheme.labelSmall!;
    return DecoratedBox(
      decoration: BoxDecoration(
        color: _overlayWash,
        borderRadius: BorderRadius.circular(SakhninTokens.radiusSm),
      ),
      child: Padding(
        padding: const EdgeInsetsDirectional.symmetric(
          horizontal: SakhninTokens.space1 + 2,
          vertical: 2,
        ),
        child: Text(
          videoClock(duration),
          textDirection: TextDirection.ltr,
          maxLines: 1,
          softWrap: false,
          // Grows with the supporter's text size, to a point: past it the chip would cover
          // the picture it labels, and the card already says the length in words.
          textScaler: MediaQuery.textScalerOf(
            context,
          ).clamp(maxScaleFactor: 1.6),
          style: TextStyle(
            fontFamily: SakhninTokens.fontFamilyLatin.first,
            fontFamilyFallback: SakhninTokens.fontFamilyLatin.skip(1).toList(),
            fontSize: SakhninTokens.fontSizeLabelMd,
            height: label.height,
            fontWeight: FontWeight.w600,
            color: SakhninTokens.white,
            fontFeatures: const [FontFeature.tabularFigures()],
          ),
        ),
      ),
    );
  }
}

/// A card's silhouette while the first page is in flight: the picture and the two title
/// lines, cut into tifo cards by the shimmer, at exactly the height of a real card.
class VideoCardSkeleton extends StatelessWidget {
  const VideoCardSkeleton({super.key});

  @override
  Widget build(BuildContext context) {
    final blank = Shimmer.baseColorOf(context);
    return Card(
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          AspectRatio(
            aspectRatio: 16 / 9,
            child: Shimmer(child: ColoredBox(color: blank)),
          ),
          Padding(
            padding: VideoTitleLines.padding,
            child: Stack(
              children: [
                const VideoTitleLines(),
                Positioned.fill(
                  child: LayoutBuilder(
                    builder: (context, constraints) => Align(
                      alignment: AlignmentDirectional.centerStart,
                      child: Shimmer(
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            for (final (i, share) in const [
                              0.9,
                              0.55,
                            ].indexed) ...[
                              if (i > 0)
                                const SizedBox(
                                  height: SakhninTokens.tifoGutter * 3,
                                ),
                              SizedBox(
                                width: _wholeCards(
                                  constraints.maxWidth * share,
                                ),
                                height: SakhninTokens.tifoTile,
                                child: ColoredBox(color: blank),
                              ),
                            ],
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  /// The widest run of whole tifo cards that fits [width], so a bar ends on a card's edge.
  static double _wholeCards(double width) {
    const pitch = SakhninTokens.tifoTile + SakhninTokens.tifoGutter;
    final cards = ((width + SakhninTokens.tifoGutter) / pitch).floor();
    return (cards < 1 ? 1 : cards) * pitch - SakhninTokens.tifoGutter;
  }
}
