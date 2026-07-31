import 'package:flutter/material.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

/// The club's own imagery.
///
/// The design system is unambiguous about this — the crest is the "primary source" for the
/// brand and the horse is "the strongest piece of visual equity available" — and none of it
/// had ever been bundled. Every screen was text on white, which is a reasonable description
/// of a form and a poor description of a football club.
///
/// Both are declared as assets rather than fetched, for the same reason the fonts are: a
/// supporter at a stadium may have no usable connection, and a crest that arrives late
/// causes a visible reflow in the app bar.
abstract final class BrandAsset {
  static const crest = 'assets/brand/crest.png';
  static const horse = 'assets/brand/horse.png';
}

/// `gradient.brand` from the tokens — `#D80000 → #8F0000` at 135°.
///
/// Specified for "primary buttons, hero overlays" and used, until now, for neither. The
/// angle is not decoration: on a hero the darker stop lands bottom-right, which is where
/// the text sits, so the contrast is highest exactly where it is needed.
/// Directional, so the dark end lands under the text in every language. Pinned to
/// top-left it put the palest stop beneath an Arabic headline — which starts at the
/// opposite edge — on every screen that uses this: the points balance, the membership
/// card, the ticket hero and the poll banner.
const brandGradient = LinearGradient(
  begin: AlignmentDirectional.topStart,
  end: AlignmentDirectional.bottomEnd,
  colors: [Color(0xFFD80000), Color(0xFF8F0000)],
);

/// The crest, sized for a title bar.
///
/// Wrapped in [Semantics] with a label rather than left as a decorative image: it is the
/// only thing identifying the screen once the wordmark beside it is gone, so a screen
/// reader user needs it announced.
class Crest extends StatelessWidget {
  const Crest({super.key, this.size = 32});

  final double size;

  @override
  Widget build(BuildContext context) => Semantics(
    label: 'Bnei Sakhnin',
    child: Image.asset(
      BrandAsset.crest,
      width: size,
      height: size,
      // The crest is drawn on white. On a dark surface it keeps its own white shield, which
      // is correct — it is a crest, not an icon, and recolouring it would be wrong.
      filterQuality: FilterQuality.medium,
    ),
  );
}

/// The horse, watermarked into a surface.
///
/// Deliberately low-opacity and deliberately clipped by its container. It is texture, not
/// an illustration: at full strength behind a headline it competes with the words, and the
/// point is to make a card feel like the club's rather than to show anyone a horse.
class HorseWatermark extends StatelessWidget {
  const HorseWatermark({
    super.key,
    this.opacity = 0.10,
    this.size = 180,
    this.alignment = AlignmentDirectional.centerEnd,
    this.tint,
  });

  final double opacity;
  final double size;

  /// Directional by default, and that matters: the mark sits behind a headline, and Arabic
  /// headlines flow from the other side. Pinned to the right in every language it landed
  /// underneath the Arabic text it was meant to sit beside. `centerEnd` mirrors with the
  /// text; pass `Alignment.center` where the mark is the subject rather than the backdrop.
  final AlignmentGeometry alignment;

  /// Recolours the silhouette. The asset is the crest's **red** horse, which at watermark
  /// opacity is invisible on a red surface — the hero looked like faint smudges until this
  /// existed. On the brand gradient it wants white; on a light surface it can stay red.
  final Color? tint;

  @override
  Widget build(BuildContext context) => Align(
    alignment: alignment,
    child: IgnorePointer(
      child: Opacity(
        opacity: opacity,
        // FittedBox so the mark honours a tighter constraint instead of overflowing it:
        // `size` is the size it would like, not a size it insists on.
        child: FittedBox(
          fit: BoxFit.scaleDown,
          child: Image.asset(
            BrandAsset.horse,
            width: size,
            height: size,
            color: tint,
            // Excluded from semantics: announcing "horse" to a screen reader user in the
            // middle of a headline is noise, and it carries no information they need.
            excludeFromSemantics: true,
            fit: BoxFit.contain,
          ),
        ),
      ),
    ),
  );
}

/// The "featured" pill, worn by the lead article.
///
/// A word, not just a colour: the red treatment says "this one" to anyone who can see it,
/// and the word says it to everyone else — a supporter with a colour vision deficiency, or
/// holding a phone in direct sun at the Doha Stadium.
///
/// It lives here rather than inside the news card because a test asserts its contrast, and
/// the version that test measured drifted apart from the version actually shipping: the card
/// was rebuilt to paint white-on-translucent-white over the gradient, about 4.35:1, while the
/// test went on measuring a private copy that still passed. One widget, so that cannot happen
/// twice. Solid white with the brand red on top clears AA comfortably against the gradient.
class FeaturedBadge extends StatelessWidget {
  const FeaturedBadge({super.key, required this.label});

  final String label;

  /// The pair the contrast test measures.
  static const background = SakhninTokens.white;
  static const foreground = Color(0xFFB00000);

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsetsDirectional.symmetric(
      horizontal: SakhninTokens.space2,
      vertical: SakhninTokens.space1,
    ),
    decoration: BoxDecoration(
      color: background,
      borderRadius: BorderRadius.circular(SakhninTokens.radiusFull),
    ),
    child: Text(
      label,
      style: Theme.of(
        context,
      ).textTheme.labelSmall?.copyWith(color: foreground),
    ),
  );
}

/// A surface carrying the club's colours, for the one thing on a screen that matters most.
///
/// Used for the next match and the lead article. Restraint is the whole point — a feed where
/// every card is a hero has no hero, and the brand gradient stops meaning "this one" the
/// moment it is applied to everything.
class BrandHero extends StatelessWidget {
  const BrandHero({super.key, required this.child, this.height, this.onTap});

  final Widget child;
  final double? height;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(SakhninTokens.radiusLg),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onTap,
          child: Ink(
            height: height,
            decoration: const BoxDecoration(gradient: brandGradient),
            child: Stack(
              children: [
                const Positioned.fill(
                  // White, and stronger than the default: it is the only texture on an
                  // otherwise flat gradient, and it has to survive being 200 pixels wide
                  // behind a headline without competing with it.
                  child: HorseWatermark(
                    opacity: 0.16,
                    size: 240,
                    tint: Colors.white,
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.all(SakhninTokens.space5),
                  child: child,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
