// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../design_system/motion.dart';
import '../data/community_models.dart';

/// The photo on a post, under its words.
///
/// Four by three, cut to fill — the shape a phone photo is taken in — so the post's height
/// is known before the picture arrives and the feed does not jump under a thumb as photos
/// land. It fades in over a quiet placeholder; one that fails leaves the placeholder rather
/// than a broken-image icon.
class PostPhoto extends StatelessWidget {
  const PostPhoto({super.key, required this.image});

  final PostImage image;

  @override
  Widget build(BuildContext context) {
    final alt = image.altText?.trim() ?? '';
    return ClipRRect(
      borderRadius: BorderRadius.circular(SakhninTokens.radiusMd),
      child: AspectRatio(
        aspectRatio: 4 / 3,
        child: ColoredBox(
          color: Shimmer.baseColorOf(context),
          child: Image.network(
            image.url,
            fit: BoxFit.cover,
            semanticLabel: alt.isEmpty ? null : alt,
            excludeFromSemantics: alt.isEmpty,
            frameBuilder: (context, child, frame, synchronous) => synchronous
                ? child
                : AnimatedOpacity(
                    opacity: frame == null ? 0 : 1,
                    duration: Motion.adapt(context, Motion.slow),
                    curve: Motion.enter,
                    child: child,
                  ),
            errorBuilder: (_, _, _) => const SizedBox.shrink(),
          ),
        ),
      ),
    );
  }
}
