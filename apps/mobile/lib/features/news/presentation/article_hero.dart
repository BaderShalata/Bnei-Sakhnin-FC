import 'dart:math' as math;

// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../../../design_system/motion.dart';
import '../data/article.dart';
import 'generated_cover.dart';

/// The two things that travel when a story is opened: its picture and its headline.
///
/// Both live here rather than in either screen because a hero only works if the two ends
/// are the same widget — a picture that changes shape or a headline that changes wrapping
/// mid-flight is worse than no flight at all.
///
/// Tags are keyed by article **id**: a tag has to be unique within a route and identical
/// on both ends, and the id is the only field the article screen knows before its own
/// request comes back. It also survives the fallback-locale case, where the two routes can
/// disagree about which translation they are showing.
String articleImageHeroTag(String id) => 'article-image-$id';

String articleTitleHeroTag(String id) => 'article-title-$id';

/// The cover, in the feed card and at the top of the article.
///
/// A 16:9 box is reserved before the bytes arrive so nothing jumps once they land, which
/// on a scrolling feed moves whatever the reader was about to tap. The image is decorative
/// only when there is no alt text to give it; otherwise the text is announced.
///
/// [image] is nullable because most stories have no photograph, and that is the ordinary
/// case rather than a failure. Handled here rather than at each call site so both ends of a
/// hero flight cannot disagree about what they are flying.
class ArticleCover extends StatelessWidget {
  const ArticleCover({
    super.key,
    required this.id,
    required this.image,
    this.dimmed = false,
    this.compact = false,
  });

  final String id;
  final ArticleImage? image;

  /// Passed through to the generated cover on the article screen, where text sits over it.
  final bool dimmed;

  /// The feed-row thumbnail: fills the square the row gives it instead of claiming a
  /// full-width band. Same hero tag either way — the flight morphs the thumbnail into the
  /// article's wide cover, which is exactly the story a hero is for.
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final image = this.image;
    if (image == null) {
      return Hero(
        tag: articleImageHeroTag(id),
        // Excluded from semantics entirely: it carries no information, and announcing
        // "image" for a generated panel would be a screen reader describing decoration.
        child: ExcludeSemantics(
          child: GeneratedCover(seed: id, dimmed: dimmed, fill: compact),
        ),
      );
    }

    // While the picture is on its way, and if it never comes, the story's own generated
    // cover holds its place: the club's reds and the horse, never a grey box or a
    // broken-image glyph. The club asked for the horse wherever a picture is missing.
    final stand = GeneratedCover(seed: id, dimmed: dimmed, fill: true);

    final picture = Semantics(
      label: image.altText,
      image: true,
      excludeSemantics: image.altText == null,
      child: Image.network(
        image.url,
        fit: BoxFit.cover,
        // Faded in over the cover as it arrives; a picture already in the cache is
        // simply there.
        frameBuilder: (context, child, frame, synchronous) => synchronous
            ? child
            : Stack(
                fit: StackFit.expand,
                children: [
                  stand,
                  AnimatedOpacity(
                    opacity: frame == null ? 0 : 1,
                    duration: Motion.adapt(context, Motion.base),
                    curve: Motion.enter,
                    child: child,
                  ),
                ],
              ),
        // A broken image must not take the article down with it. The card still
        // renders with its headline and remains tappable.
        errorBuilder: (context, error, stack) => stand,
      ),
    );

    return Hero(
      tag: articleImageHeroTag(id),
      child: compact
          ? picture
          : AspectRatio(aspectRatio: 16 / 9, child: picture),
    );
  }
}

/// A headline that flies from a feed card into the article screen.
///
/// The two ends are deliberately different sizes, and the default shuttle carries the
/// *destination's* style across a box that starts card-sized — a three-line Arabic headline
/// spends most of that flight overflowing it. Interpolating the style along with the box
/// keeps the words proportional to the space they are in the whole way across.
class ArticleTitleHero extends StatelessWidget {
  const ArticleTitleHero({
    super.key,
    required this.id,
    required this.title,
    required this.style,
    this.maxLines,
  });

  final String id;
  final String title;
  final TextStyle style;
  final int? maxLines;

  @override
  Widget build(BuildContext context) => Hero(
    tag: articleTitleHeroTag(id),
    flightShuttleBuilder: _shuttle,
    child: _HeroTitleText(title: title, style: style, maxLines: maxLines),
  );

  static Widget _shuttle(
    BuildContext flightContext,
    Animation<double> animation,
    HeroFlightDirection direction,
    BuildContext fromContext,
    BuildContext toContext,
  ) {
    final from = (fromContext.widget as Hero).child as _HeroTitleText;
    final to = (toContext.widget as Hero).child as _HeroTitleText;

    return AnimatedBuilder(
      // The flight's own animation, not the shuttle's parent: the overlay builds the
      // shuttle once and reuses that widget for every frame, so anything that must change
      // during the flight has to listen for itself.
      animation: animation,
      builder: (context, _) {
        // The animation is the route's — 0 → 1 arriving, 1 → 0 leaving — while
        // `fromContext` is always the end being left behind. Progress from one end to the
        // other is therefore the value itself only on the way in.
        final t = direction == HeroFlightDirection.push
            ? animation.value
            : 1 - animation.value;
        return _HeroTitleText(
          title: to.title,
          style: TextStyle.lerp(from.style, to.style, t)!,
          // The tighter of the two limits, so a long headline cannot spill out of the
          // small end of the flight.
          maxLines: _tighter(from.maxLines, to.maxLines),
        );
      },
    );
  }

  /// Null means "no limit", which is looser than any number.
  static int? _tighter(int? a, int? b) =>
      a == null ? b : (b == null ? a : math.min(a, b));
}

class _HeroTitleText extends StatelessWidget {
  const _HeroTitleText({
    required this.title,
    required this.style,
    this.maxLines,
  });

  final String title;
  final TextStyle style;
  final int? maxLines;

  @override
  Widget build(BuildContext context) => Text(
    title,
    style: style,
    maxLines: maxLines,
    overflow: maxLines == null ? TextOverflow.clip : TextOverflow.ellipsis,
  );
}
