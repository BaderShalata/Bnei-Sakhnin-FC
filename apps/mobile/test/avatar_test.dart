// The framework's bundled Material library is deprecated in favour of package:material_ui.
// The app moves to it in one change, not a file at a time, so this test uses what the app
// uses.
// ignore_for_file: deprecated_member_use

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/core/media/remote_image.dart';
import 'package:sakhnin_mobile/design_system/app_theme.dart';
import 'package:sakhnin_mobile/design_system/avatar.dart';
import 'package:sakhnin_mobile/design_system/brand.dart';

/// What an avatar does when there is no photo, which is most of the time.
///
/// Squad photos arrive gradually and some players never get one. The interesting cases are
/// therefore the absent one and the failed one, not the happy path — a broken-image glyph
/// beside a player's name looks like the app is broken rather than like a missing photo.
Widget _wrap(Widget child, {Locale locale = const Locale('ar')}) => MaterialApp(
  locale: locale,
  theme: AppTheme.light(locale),
  home: Scaffold(body: Center(child: child)),
);

void main() {
  group('PersonAvatar', () {
    testWidgets('the fallback is a filled shape, not a floating letter', (
      tester,
    ) async {
      // Asserted structurally rather than as a contrast number. The first attempt filled
      // the circle with `surfaceRaised`, which is pure white in the light theme — the same
      // colour as the card behind it — so the initial floated with no container and read
      // as a layout bug. A threshold picked to make that pass would have been a number
      // invented to agree with the code, which is not a check.
      await tester.pumpWidget(
        _wrap(const PersonAvatar(name: 'Demo Coach', photo: null)),
      );

      final decorated = tester.widget<Container>(
        find
            .descendant(
              of: find.byType(PersonAvatar),
              matching: find.byType(Container),
            )
            .first,
      );
      final decoration = decorated.decoration! as BoxDecoration;

      expect(decoration.shape, BoxShape.circle);
      expect(decoration.color, isNotNull);
      // The fill must not be the surface it sits on, in either theme.
      for (final brightness in Brightness.values) {
        final theme = brightness == Brightness.light
            ? AppTheme.light(const Locale('ar'))
            : AppTheme.dark(const Locale('ar'));
        expect(decoration.color, isNot(theme.colorScheme.surface));
        expect(
          decoration.color,
          isNot(theme.extension<SakhninColours>()!.surfaceRaised),
        );
      }
    });

    testWidgets('falls back to the first letter of the name', (tester) async {
      await tester.pumpWidget(
        _wrap(const PersonAvatar(name: 'Demo Coach', photo: null)),
      );
      expect(find.text('D'), findsOneWidget);
    });

    testWidgets('takes a whole Arabic grapheme, not half of one', (
      tester,
    ) async {
      // `name[0]` slices by code unit. For most Arabic letters that happens to be safe,
      // but not for every name the club will enter, and the failure renders as a broken
      // glyph next to someone's name. `characters.first` is correct for all of them.
      await tester.pumpWidget(
        _wrap(const PersonAvatar(name: 'مدرب تجريبي', photo: null)),
      );
      expect(find.text('م'), findsOneWidget);
    });

    testWidgets('shows the club\'s horse rather than nothing for an empty name', (
      tester,
    ) async {
      // It used to be a grey silhouette. The club asked for its horse wherever something
      // is empty, and a disc with nobody's initial in it is exactly that.
      await tester.pumpWidget(
        _wrap(const PersonAvatar(name: '   ', photo: null)),
      );
      expect(find.byType(HorseWatermark), findsOneWidget);
      expect(find.byIcon(Icons.person_outline), findsNothing);
      expect(find.byType(Text), findsNothing);
    });

    testWidgets('the fallback is the club\'s colour, not a grey', (
      tester,
    ) async {
      for (final brightness in Brightness.values) {
        final theme = brightness == Brightness.light
            ? AppTheme.light(const Locale('ar'))
            : AppTheme.dark(const Locale('ar'));
        await tester.pumpWidget(
          MaterialApp(
            theme: theme,
            // Straight to the theme under test, not a crossfade from the last one.
            themeAnimationDuration: Duration.zero,
            home: const Scaffold(
              body: Center(child: PersonAvatar(name: 'Demo', photo: null)),
            ),
          ),
        );
        final disc =
            tester
                    .widget<Container>(
                      find
                          .descendant(
                            of: find.byType(PersonAvatar),
                            matching: find.byType(Container),
                          )
                          .first,
                    )
                    .decoration!
                as BoxDecoration;
        expect(
          disc.color,
          theme.colorScheme.primary.withValues(alpha: 0.12),
          reason: '$brightness',
        );
        // The initial in the page's ink, which reads on the wash in both themes.
        final initial = tester.widget<Text>(find.text('D'));
        expect(initial.style?.color, theme.colorScheme.onSurface);
      }
    });

    testWidgets('keeps its size whether or not a photo is present', (
      tester,
    ) async {
      // A list of players must not reflow as photos arrive: on a scrolling squad that
      // moves whatever the supporter was about to tap.
      await tester.pumpWidget(
        _wrap(const PersonAvatar(name: 'A', photo: null, size: 44)),
      );
      final without = tester.getSize(find.byType(PersonAvatar));

      await tester.pumpWidget(
        _wrap(
          const PersonAvatar(
            name: 'A',
            photo: RemoteImage(
              url: 'http://127.0.0.1/nothing.png',
              altText: 'x',
            ),
            size: 44,
          ),
        ),
      );
      final with_ = tester.getSize(find.byType(PersonAvatar));

      expect(with_, equals(without));
      expect(without, equals(const Size(44, 44)));
    });

    testWidgets('a photo is requested from the URL the API gave, and described', (
      tester,
    ) async {
      // Structural, deliberately. Whether Flutter can decode a PNG is not what this
      // change touched; what it touched is which URL is asked for and whether the
      // description travels with it. The endpoint half was verified separately against
      // the running API.
      //
      // The handle is taken before pumping: the semantics tree is only built while one is
      // held, and taking it afterwards reports every label as empty.
      final handle = tester.ensureSemantics();
      await tester.pumpWidget(
        _wrap(
          const PersonAvatar(
            name: 'Demo Coach',
            photo: RemoteImage(
              url: 'https://media.example/coach.png',
              altText: 'The head coach on the touchline',
            ),
          ),
        ),
      );

      final image = tester.widget<Image>(find.byType(Image));
      expect(
        (image.image as NetworkImage).url,
        'https://media.example/coach.png',
      );

      // Asserted by finding the label, not by reading one off a node chosen by hand.
      // `getSemantics(find.byType(Image))` returns the Image's own node, which carries the
      // image flag and no label — the label sits on the Semantics container above it. An
      // earlier version of this test read that node and compared it to '', which passed
      // while proving nothing.
      expect(
        find.bySemanticsLabel('The head coach on the touchline'),
        findsOneWidget,
      );
      handle.dispose();
    });

    testWidgets('a photo without alt text is not announced as an image', (
      tester,
    ) async {
      // Announcing "image" and nothing else wastes a screen-reader user's time. The name
      // is already beside the avatar, so an undescribed photo is decoration.
      final handle = tester.ensureSemantics();
      await tester.pumpWidget(
        _wrap(
          const PersonAvatar(
            name: 'Demo',
            photo: RemoteImage(url: 'http://127.0.0.1/nothing.png'),
          ),
        ),
      );

      // The discriminating property is the image flag, not the label: with no alt text
      // the label is null either way, so asserting it is empty would pass whether or not
      // `excludeSemantics` were there. Removing that line makes this fail.
      final tree = tester.binding.rootElement!.renderObject!.debugSemantics!
          .toStringDeep();
      expect(tree, isNot(contains('isImage')));
      handle.dispose();
    });
  });
}
