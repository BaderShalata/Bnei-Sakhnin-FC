import 'package:flutter/foundation.dart' show kIsWeb;
// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart' show SemanticsRole;
import 'package:flutter/services.dart' show HapticFeedback;
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../design_system/app_theme.dart';
import '../../../design_system/floodlight.dart';
import '../../../design_system/motion.dart';

/// One seat on the [StandRail]: a top-level section of the app, or, with [opensMenu], the
/// button that opens the More sheet.
@immutable
class StandRailDestination {
  const StandRailDestination({
    required this.icon,
    required this.selectedIcon,
    required this.label,
    this.key,
    this.opensMenu = false,
  });

  /// The outlined icon, for a seat that is not lit.
  final IconData icon;

  /// The filled icon, for the lit seat. Filled against outlined, the label's weight and the
  /// marker above it are how the lit seat is told apart, as well as its brighter white: the
  /// state is never carried by colour alone.
  final IconData selectedIcon;

  final String label;

  /// Placed on the seat's touch target, so a test or a screenshot sweep can find a seat
  /// without depending on the language or on which seat is lit.
  final Key? key;

  /// A seat that opens a menu instead of showing a section: never lit, announced as a
  /// button rather than as a tab.
  final bool opensMenu;
}

/// The shell's navigation: the club's red bar along the bottom of the screen, the header's
/// twin, its seats in white.
///
/// The bar the club's first app had — full width, the club red, the chosen seat in white
/// and the others a softer, pinker white — painted with exactly the header's own surface
/// (`LitField(depth: 0)`: the same red under the same floodlight sheen), so the top and
/// the bottom of every screen are one red. It sits on the bottom edge and runs under the
/// system's own bottom inset, which it pads its seats above. Give it to a Scaffold as its
/// `bottomNavigationBar` *without* `extendBody`: the body then ends at the bar's top edge,
/// so no section's last row can hide behind it whatever padding the section's own list
/// uses, and snackbars and a section's floating button float above it.
///
/// The lit seat's icon fills, its label turns bold and its white brightens, all in
/// [Motion.fast]; a short white marker just inside the bar's top edge glides to it in
/// [Motion.seatGlide] and settles as it lands. Under Reduce Motion (Android's Remove
/// animations) all of it happens at once, as the platforms' own tab bars do.
///
/// Every label is always shown. The lit seat's is the field's white; the others are that
/// white at [quietOpacity], which still clears 4.5:1 on the red where the labels sit. A
/// label that a larger text setting would push past its seat is scaled down to fit rather
/// than wrapped or cut off.
///
/// Each section seat is a tab to a screen reader — role, selected state, "tab 2 of 5" —
/// inside a tab bar. The order mirrors in right-to-left: the first section sits at the
/// reading start.
class StandRail extends StatefulWidget {
  const StandRail({
    super.key,
    required this.destinations,
    required this.selectedIndex,
    required this.onSelected,
  }) : assert(destinations.length > 1),
       assert(selectedIndex >= 0 && selectedIndex < destinations.length);

  final List<StandRailDestination> destinations;
  final int selectedIndex;

  /// Called with the seat just chosen. Not called for the seat that is already lit.
  final ValueChanged<int> onSelected;

  /// The widest the seats spread. On a tablet the bar still runs edge to edge, but five
  /// seats stretched across it stop reading as one row; past the widest phone layout they
  /// stay this wide and centre themselves.
  static const double maxWidth = SakhninTokens.breakpointMd;

  /// Labels follow the supporter's text size up to this factor — the bound Material's own
  /// navigation bar uses — which is as far as the bar's fixed height has room for.
  static const double maxLabelScale = 1.3;

  /// The white of the seats that are not lit, as a share of the field's white: pinked by
  /// the red beneath it, as the first app's quiet tabs were, and still 4.5:1 on it.
  static const double quietOpacity = 0.9;

  /// The marker over the lit seat: its length, its thickness, and how far inside the bar's
  /// top edge it sits — inside the red, so it never reads as a notch in the page above.
  static const double markerWidth = 20;
  static const double markerHeight = 3;
  static const double markerInset = 6;

  /// The marker itself, for tests.
  static const litSeatKey = ValueKey<String>('stand-rail.lit-seat');

  @override
  State<StandRail> createState() => _StandRailState();
}

class _StandRailState extends State<StandRail>
    with SingleTickerProviderStateMixin {
  /// Where the marker is, in seats from the reading start. Unbounded, so a second tap while
  /// it is still gliding turns it around from wherever it has got to.
  late final AnimationController _seat = AnimationController.unbounded(
    vsync: this,
    value: widget.selectedIndex.toDouble(),
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // Reduce Motion can be switched on while the marker is still on its way; it lands at
    // once rather than finishing a glide the supporter has just asked not to see.
    if (MediaQuery.disableAnimationsOf(context) && _seat.isAnimating) {
      _seat.value = widget.selectedIndex.toDouble();
    }
  }

  @override
  void didUpdateWidget(StandRail oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.selectedIndex == widget.selectedIndex) return;
    final target = widget.selectedIndex.toDouble();
    if (MediaQuery.disableAnimationsOf(context)) {
      _seat.value = target;
    } else {
      _seat.animateTo(target, duration: Motion.seatGlide, curve: Motion.enter);
    }
  }

  @override
  void dispose() {
    _seat.dispose();
    super.dispose();
  }

  void _select(int index) {
    if (index == widget.selectedIndex) return;
    // The click a platform tab bar gives as the selection changes: the finger feels the
    // seat taken, which matters in a crowd, where the eye is elsewhere.
    HapticFeedback.selectionClick();
    widget.onSelected(index);
  }

  @override
  Widget build(BuildContext context) {
    final inset = MediaQuery.viewPaddingOf(context);
    final dark = Theme.of(context).brightness == Brightness.dark;
    return RepaintBoundary(
      child: DecoratedBox(
        decoration: BoxDecoration(
          // A soft shadow up onto the page by day, so the page ends under the bar rather
          // than against it; at night a shadow on black reads as nothing.
          boxShadow: dark
              ? null
              : const [
                  BoxShadow(
                    color: Color(0x1F000000),
                    blurRadius: 12,
                    offset: Offset(0, -1),
                  ),
                ],
        ),
        child: Stack(
          children: [
            // The header's own surface, so the two reds are one.
            const Positioned.fill(child: LitField(depth: 0)),
            Padding(
              // The view padding rather than the padding, so the bar does not move when a
              // keyboard opens and the bottom padding is consumed by it.
              padding: EdgeInsets.fromLTRB(
                inset.left + SakhninTokens.space2,
                0,
                inset.right + SakhninTokens.space2,
                inset.bottom,
              ),
              child: Center(
                heightFactor: 1,
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: StandRail.maxWidth),
                  child: SizedBox(
                    height: SakhninTokens.railHeight,
                    // The ink for the seats' presses, painted on the bar's own surface.
                    child: Material(
                      type: MaterialType.transparency,
                      child: MediaQuery.withClampedTextScaling(
                        maxScaleFactor: StandRail.maxLabelScale,
                        child: LayoutBuilder(
                          builder: (context, constraints) =>
                              _seats(context, constraints.biggest),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _seats(BuildContext context, Size size) {
    final count = widget.destinations.length;
    final tabs = _tabs;
    final rtl = Directionality.of(context) == TextDirection.rtl;
    final cell = size.width / count;
    final onField = SakhninColours.of(context).onField;
    final instant = MediaQuery.disableAnimationsOf(context);

    return Stack(
      fit: StackFit.expand,
      children: [
        Row(
          children: [
            for (final (index, destination) in widget.destinations.indexed)
              Expanded(
                child: _Face(
                  destination: destination,
                  lit: index == widget.selectedIndex && !destination.opensMenu,
                  instant: instant,
                ),
              ),
          ],
        ),
        // The marker along the top edge, over the seat [_seat] seats from the reading
        // start — the right-hand end in Arabic and Hebrew, where the Row puts the first.
        AnimatedBuilder(
          animation: _seat,
          builder: (context, _) {
            final fromStart = _seat.value * cell + cell / 2;
            final centre = rtl ? size.width - fromStart : fromStart;
            return Positioned(
              left: centre - StandRail.markerWidth / 2,
              top: StandRail.markerInset,
              width: StandRail.markerWidth,
              height: StandRail.markerHeight,
              child: DecoratedBox(
                key: StandRail.litSeatKey,
                decoration: BoxDecoration(
                  color: onField,
                  borderRadius: BorderRadius.circular(StandRail.markerHeight),
                ),
              ),
            );
          },
        ),
        // The sections are a tab bar to a screen reader; More, beside it, is a button. A
        // tab bar may hold nothing but tabs, so the two are separate groups that share the
        // row's width seat for seat.
        Row(
          children: [
            Expanded(
              flex: tabs,
              child: Semantics(
                role: SemanticsRole.tabBar,
                container: true,
                explicitChildNodes: true,
                child: Row(
                  children: [
                    for (var index = 0; index < tabs; index++)
                      Expanded(child: _target(index, tabs)),
                  ],
                ),
              ),
            ),
            for (var index = tabs; index < count; index++)
              Expanded(child: _target(index, tabs)),
          ],
        ),
      ],
    );
  }

  /// How many seats are sections. The seats that open a menu come after them.
  int get _tabs {
    final tabs = widget.destinations.indexWhere((d) => d.opensMenu);
    assert(
      tabs < 0 || widget.destinations.skip(tabs).every((d) => d.opensMenu),
      'Seats that open a menu go after the sections.',
    );
    return tabs < 0 ? widget.destinations.length : tabs;
  }

  Widget _target(int index, int tabs) {
    final destination = widget.destinations[index];
    return _SeatTarget(
      key: destination.key,
      label: destination.label,
      index: index,
      count: tabs,
      opensMenu: destination.opensMenu,
      selected: index == widget.selectedIndex,
      onTap: () => _select(index),
    );
  }
}

/// One seat's icon and label, lit or quiet, turning from one to the other in [Motion.fast].
///
/// Drawing only: the touch targets and what a screen reader hears are [_SeatTarget]s.
class _Face extends StatelessWidget {
  const _Face({
    required this.destination,
    required this.lit,
    required this.instant,
  });

  final StandRailDestination destination;
  final bool lit;

  /// Reduce Motion: the change happens at once.
  final bool instant;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final white = SakhninColours.of(context).onField;
    final quiet = white.withValues(alpha: StandRail.quietOpacity);
    return ExcludeSemantics(
      child: IgnorePointer(
        child: TweenAnimationBuilder<double>(
          tween: Tween(end: lit ? 1 : 0),
          duration: instant ? Duration.zero : Motion.fast,
          curve: Motion.standard,
          builder: (context, t, _) {
            final colour = Color.lerp(quiet, white, t)!;
            final style = theme.textTheme.labelSmall?.copyWith(
              color: colour,
              fontWeight: t >= 0.5 ? FontWeight.w800 : FontWeight.w500,
            );
            return Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                // A little larger lit, as the first app's chosen tab stood out.
                Transform.scale(
                  scale: 1 + 0.08 * t,
                  child: Icon(
                    t >= 0.5 ? destination.selectedIcon : destination.icon,
                    size: SakhninTokens.iconMd,
                    color: colour,
                  ),
                ),
                const SizedBox(height: 3),
                Flexible(
                  child: Padding(
                    padding: const EdgeInsetsDirectional.symmetric(
                      horizontal: SakhninTokens.space1,
                    ),
                    // Scaled down, never wrapped or cut off, if a text size the supporter
                    // chose makes a label wider than its seat. At the default size every
                    // label fits as it is, and a test holds them to that.
                    child: FittedBox(
                      fit: BoxFit.scaleDown,
                      child: Text(
                        destination.label,
                        maxLines: 1,
                        softWrap: false,
                        textAlign: TextAlign.center,
                        style: style,
                      ),
                    ),
                  ),
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}

/// One seat's touch target, the full height and width of its share of the bar, and what a
/// screen reader announces for it.
class _SeatTarget extends StatefulWidget {
  const _SeatTarget({
    super.key,
    required this.label,
    required this.index,
    required this.count,
    required this.opensMenu,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final int index;
  final int count;
  final bool opensMenu;
  final bool selected;
  final VoidCallback onTap;

  @override
  State<_SeatTarget> createState() => _SeatTargetState();
}

class _SeatTargetState extends State<_SeatTarget> {
  bool _focused = false;

  @override
  Widget build(BuildContext context) {
    final onField = SakhninColours.of(context).onField;
    final localizations = MaterialLocalizations.of(context);

    return MergeSemantics(
      child: Semantics(
        role: widget.opensMenu ? null : SemanticsRole.tab,
        selected: widget.opensMenu ? null : widget.selected,
        button: true,
        child: Tooltip(
          // A long press names the seat, as the platform's tab bars do — the label at a
          // size anyone can read, for a supporter whose text setting shrank it to fit.
          message: widget.label,
          excludeFromSemantics: true,
          child: InkWell(
            onTap: widget.onTap,
            onFocusChange: (focused) => setState(() => _focused = focused),
            // A press lightens the seat under the finger, as the first app's tab bar did,
            // rather than throwing a ripple across the red.
            borderRadius: StandRailStyle.seatRadius,
            splashFactory: NoSplash.splashFactory,
            highlightColor: onField.withValues(alpha: 0.1),
            hoverColor: onField.withValues(alpha: 0.06),
            focusColor: Colors.transparent,
            child: Stack(
              fit: StackFit.expand,
              children: [
                Semantics(label: widget.label),
                if (!kIsWeb && !widget.opensMenu)
                  Semantics(
                    label: localizations.tabLabel(
                      tabIndex: widget.index + 1,
                      tabCount: widget.count,
                    ),
                  ),
                if (_focused)
                  IgnorePointer(
                    child: Padding(
                      padding: const EdgeInsets.all(SakhninTokens.space1),
                      child: DecoratedBox(
                        decoration: BoxDecoration(
                          border: Border.all(color: onField, width: 2),
                          borderRadius: StandRailStyle.seatRadius,
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
