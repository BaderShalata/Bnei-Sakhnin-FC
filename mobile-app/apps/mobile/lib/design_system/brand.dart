// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import 'app_theme.dart';
import 'floodlight.dart';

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

  /// The club's own photography, carried over from the legacy app's bundle.
  ///
  /// Real Sakhnin supporters and the real Doha Stadium — not stock. The website's
  /// generated stadium backdrop was deliberately not adopted: it shows a crowd in another
  /// club's colours, and a supporter knows their own stand when they see it.
  static const fansTifo = 'assets/brand/fans_tifo.jpg';
  static const fansStand = 'assets/brand/fans_stand.jpg';
  static const fansCrowd = 'assets/brand/fans_crowd.jpg';
  static const stadium = 'assets/brand/stadium.jpg';

  /// The club website's About photograph — the stand under its flags and flares — byte for
  /// byte the website's own `public/assets/images/about/hero.jpg`, so the About page in the
  /// app opens on the same picture, with or without a connection.
  static const aboutHero = 'assets/brand/about_hero.jpg';
}

/// A bundled club photograph filling its parent, under a scrim.
///
/// The scrim is not decoration and not optional — the design system makes a gradient
/// mandatory behind text over imagery (DESIGN_SYSTEM §2.6), because a white headline over
/// an un-scrimmed crowd photo is unreadable exactly where a flag happens to be white. The
/// surface chooses the scrim pair, so a match-day surface can darken toward its own
/// near-black and a brand-red surface toward its own red.
///
/// Excluded from semantics: these photographs set atmosphere behind real content and
/// carry no information a screen-reader user needs announced.
class PhotoBackdrop extends StatelessWidget {
  const PhotoBackdrop({
    super.key,
    required this.asset,
    required this.scrimTop,
    required this.scrimBottom,
    this.alignment = Alignment.center,
    this.zoom = 1,
  });

  final String asset;
  final Color scrimTop;
  final Color scrimBottom;

  /// Which part of the photograph survives the crop. Non-directional on purpose: a
  /// photograph is like the crest, not like the watermark — mirroring or re-anchoring it
  /// per locale would show a different picture, not the same one mirrored.
  final AlignmentGeometry alignment;

  /// Enlarges the photo inside its box, anchored at [alignment]. `cover` alone shows the
  /// whole shorter axis, and some photographs carry things on their far edge — pitch-side
  /// advertising, a photographer's watermark — that a surface wants cropped away, not
  /// merely scrimmed.
  final double zoom;

  @override
  Widget build(BuildContext context) => Stack(
    fit: StackFit.expand,
    children: [
      ClipRect(
        child: Transform.scale(
          scale: zoom,
          alignment: alignment,
          child: Image.asset(
            asset,
            fit: BoxFit.cover,
            alignment: alignment,
            excludeFromSemantics: true,
          ),
        ),
      ),
      DecoratedBox(
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [scrimTop, scrimBottom],
          ),
        ),
      ),
    ],
  );
}

/// `gradient.brand` from the tokens — the club red `#C3291C → #821A14` at 135°.
///
/// Specified for "primary buttons, hero overlays" and used, until now, for neither. The
/// angle is not decoration: on a hero the darker stop lands bottom-right, which is where
/// the text sits, so the contrast is highest exactly where it is needed.
/// Directional, so the dark end lands under the text in every language. Pinned to
/// top-left it put the palest stop beneath an Arabic headline — which starts at the
/// opposite edge — on every screen that uses this: the points balance, the membership
/// card, the ticket hero and the poll banner.
///
/// A flat gradient is the old world's brand surface; a surface that should look lit is a
/// [LitField]. This stays for the call sites that paint it into their own decorations.
const brandGradient = LinearGradient(
  begin: AlignmentDirectional.topStart,
  end: AlignmentDirectional.bottomEnd,
  colors: [SakhninTokens.red500, SakhninTokens.red700],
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
      // Transparent background (the legacy export's white field is knocked out), so the
      // crest sits directly on the red app bar. The shield keeps its own white interior,
      // which is correct — it is a crest, not an icon, and recolouring it would be wrong.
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
///
/// Cut like a tifo card — a small rounded tile, not a pill — because it is held up on the
/// lit field the way a card is held up in the stand.
class FeaturedBadge extends StatelessWidget {
  const FeaturedBadge({super.key, required this.label});

  final String label;

  /// The pair the contrast test measures.
  static const background = SakhninTokens.white;
  static const foreground = SakhninTokens.red600;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsetsDirectional.symmetric(
      horizontal: SakhninTokens.space2,
      vertical: SakhninTokens.space1,
    ),
    decoration: BoxDecoration(
      color: background,
      borderRadius: BorderRadius.circular(SakhninTokens.radiusSm),
    ),
    child: Text(
      label,
      style: Theme.of(context).textTheme.labelSmall?.copyWith(
        color: foreground,
        fontWeight: FontWeight.w700,
      ),
    ),
  );
}

/// A surface carrying the club's colours, for the one thing on a screen that matters most.
///
/// Used for the next match and the lead article. Restraint is the whole point — a feed where
/// every card is a hero has no hero, and the lit field stops meaning "this one" the moment
/// it is applied to everything.
///
/// It is a [LitField] cut as a card: the lacquer, the floodlight sheen, and the field's own
/// theme for whatever sits on it, so a feature's text and buttons inside a hero are legible
/// without each call site choosing white.
class BrandHero extends StatelessWidget {
  const BrandHero({
    super.key,
    required this.child,
    this.height,
    this.onTap,
    this.image,
  });

  final Widget child;
  final double? height;
  final VoidCallback? onTap;

  /// A [BrandAsset] photograph behind the content. When set, the photo (scrimmed toward
  /// the field's reds) replaces the horse watermark — a real picture and a watermark
  /// stacked on one card compete rather than compose.
  final String? image;

  @override
  Widget build(BuildContext context) {
    final colours = Theme.of(context).extension<SakhninColours>()!;
    return SizedBox(
      height: height,
      child: LitField(
        borderRadius: BorderRadius.circular(SakhninTokens.radiusXl),
        // The sheen goes over the photograph rather than under it, below.
        sheen: image == null,
        child: Material(
          type: MaterialType.transparency,
          child: InkWell(
            onTap: onTap,
            child: Stack(
              children: [
                if (image != null) ...[
                  Positioned.fill(
                    child: PhotoBackdrop(
                      asset: image!,
                      // Toward the field's own reds, so the card stays unmistakably a
                      // brand surface with the photo showing through it — the deep end at
                      // the bottom, where the text sits.
                      scrimTop: colours.fieldTop.withValues(alpha: 0.72),
                      scrimBottom: colours.fieldBottom.withValues(alpha: 0.9),
                    ),
                  ),
                  const Positioned.fill(child: FloodlightSheen()),
                ] else
                  const Positioned.fill(
                    // White, and stronger than the default: it is the only texture on the
                    // lacquer, and it has to survive being 200 pixels wide behind a
                    // headline without competing with it.
                    child: HorseWatermark(
                      opacity: 0.14,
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
