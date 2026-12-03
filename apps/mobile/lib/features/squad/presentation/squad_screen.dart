// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/avatar.dart';
import '../../../design_system/floodlight.dart';
import '../../../design_system/motion.dart';
import '../../../design_system/section_heading.dart';
import '../../../design_system/state_views.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/auth_controller.dart';
import '../data/player.dart';
import '../data/squad_repository.dart';
import 'player_screen.dart';
import 'player_visuals.dart';

final squadRepositoryProvider = Provider<SquadRepository>(
  (ref) => SquadRepository(ref.watch(apiClientProvider)),
);

/// Where a row's words start: past the shirt number, the avatar and the gaps between them.
/// The seat-row breaks begin here, so they underline names rather than numbers and the
/// numbers read as a column of their own, the way a team sheet sets them.
const _rowTextInset =
    SakhninTokens.space4 +
    ShirtNumber.width +
    SakhninTokens.space3 +
    _avatarSize +
    SakhninTokens.space3;

const _avatarSize = 44.0;

/// The squad, as a team sheet in the stand.
///
/// Rows on the page itself, divided by seat-row hairlines, rather than a stack of white
/// cards: the white-card sports feed is exactly what this world refuses, and a squad is a
/// list of names, not a list of things to open one by one. Each position opens with the
/// shared section heading; the shirt numbers stand in a column of scoreboard figures.
class SquadScreen extends ConsumerStatefulWidget {
  const SquadScreen({super.key});

  @override
  ConsumerState<SquadScreen> createState() => _SquadScreenState();
}

class _SquadScreenState extends ConsumerState<SquadScreen> {
  List<PositionGroup> _groups = [];
  List<StaffMember> _staff = [];
  bool _loading = true;
  ApiException? _error;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final locale = Localizations.localeOf(context).languageCode;
      final repository = ref.read(squadRepositoryProvider);
      final groups = await repository.squad(locale);

      // The staff list is secondary, and it is fetched after rather than alongside so a
      // failure here cannot take the squad down with it. A supporter who opened this tab
      // came for the players; showing them an error card because the coaching list was
      // briefly unavailable would be a worse answer than showing the squad without it.
      List<StaffMember> staff = [];
      try {
        staff = await repository.staff(locale);
      } on ApiException {
        staff = [];
      }

      if (mounted) {
        setState(() {
          _groups = groups;
          _staff = staff;
          _loading = false;
        });
      }
    } on ApiException catch (e) {
      if (mounted) {
        setState(() {
          _error = e;
          _loading = false;
        });
      }
    }
  }

  String _positionLabel(BuildContext context, String position) {
    final l10n = AppLocalizations.of(context)!;
    return switch (position) {
      'goalkeeper' => l10n.positionGoalkeepers,
      'defender' => l10n.positionDefenders,
      'midfielder' => l10n.positionMidfielders,
      _ => l10n.positionForwards,
    };
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;

    if (_loading) return const _SquadSkeleton();
    if (_error != null) {
      return Padding(
        padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
        child: _error!.code == ApiErrorCode.offline
            ? OfflineView(onRetry: _load)
            : ErrorView(
                onRetry: _load,
                message: _error!.localizedMessage(context),
              ),
      );
    }
    if (_groups.isEmpty) {
      return Padding(
        padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
        child: EmptyView(message: l10n.squadEmpty),
      );
    }

    // One running index across headings and rows, so the whole page cascades in reading
    // order rather than each section restarting its own stagger.
    final children = <Widget>[];
    var index = 0;
    for (final (g, group) in _groups.indexed) {
      children.add(
        Entrance(
          index: index++,
          child: _GroupHeading(
            label: _positionLabel(context, group.position),
            first: g == 0,
          ),
        ),
      );
      for (final (i, player) in group.players.indexed) {
        children.add(
          Entrance(
            index: index++,
            child: _SeatRow(
              divided: i > 0,
              child: _PlayerRow(player: player),
            ),
          ),
        );
      }
    }
    if (_staff.isNotEmpty) {
      children.add(
        Entrance(
          index: index++,
          child: _GroupHeading(label: l10n.coachingStaff, first: false),
        ),
      );
      for (final (i, member) in _staff.indexed) {
        children.add(
          Entrance(
            index: index++,
            child: _SeatRow(
              divided: i > 0,
              child: _StaffRow(member: member),
            ),
          ),
        );
      }
    }

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        // Rows run edge to edge so a press lights the whole seat, and carry their own
        // gutter. The end clears whatever the shell floats over the page: its navigation
        // rail reports itself as bottom padding, and a list with explicit padding does not
        // pick that up on its own.
        padding: EdgeInsetsDirectional.only(
          top: SakhninTokens.space2,
          bottom: SakhninTokens.space10 + MediaQuery.paddingOf(context).bottom,
        ),
        children: children,
      ),
    );
  }
}

class _GroupHeading extends StatelessWidget {
  const _GroupHeading({required this.label, required this.first});

  final String label;

  /// The first heading sits closer to the top: the space above every other heading is
  /// what separates one group from the last, and there is nothing above the first.
  final bool first;

  @override
  Widget build(BuildContext context) => Padding(
    padding: EdgeInsetsDirectional.fromSTEB(
      SakhninTokens.space4,
      first ? SakhninTokens.space2 : SakhninTokens.space8,
      SakhninTokens.space4,
      SakhninTokens.space1,
    ),
    child: SectionHeading(label),
  );
}

/// One row of the sheet, with the seat-row break above it when it is not the first.
///
/// The break travels with its row, so the two arrive together in the cascade instead of
/// the lines appearing first and the names filling in under them.
class _SeatRow extends StatelessWidget {
  const _SeatRow({required this.divided, required this.child});

  final bool divided;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    if (!divided) return child;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const SeatRowDivider(
          indent: _rowTextInset,
          endIndent: SakhninTokens.space4,
        ),
        child,
      ],
    );
  }
}

class _PlayerRow extends StatelessWidget {
  const _PlayerRow({required this.player});

  final Player player;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final l10n = AppLocalizations.of(context)!;

    return Pressable(
      child: InkWell(
        onTap: () => Navigator.of(context).push(
          MaterialPageRoute<void>(
            builder: (_) => PlayerScreen(slug: player.slug),
          ),
        ),
        child: Padding(
          padding: const EdgeInsetsDirectional.symmetric(
            horizontal: SakhninTokens.space4,
            vertical: SakhninTokens.space3,
          ),
          child: Row(
            children: [
              ShirtNumber(number: player.squadNumber),
              const SizedBox(width: SakhninTokens.space3),
              PlayerAvatarHero(player: player, size: _avatarSize),
              const SizedBox(width: SakhninTokens.space3),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(player.fullName, style: theme.textTheme.titleMedium),
                    Text(
                      l10n.playerStatLine(
                        player.appearances,
                        player.goals,
                        player.assists,
                      ),
                      style: theme.textTheme.bodySmall?.copyWith(
                        color: colours.onSurfaceMuted,
                      ),
                    ),
                    if (player.isFallbackLocale)
                      Row(
                        children: [
                          Icon(
                            Icons.translate,
                            size: SakhninTokens.iconXs,
                            color: colours.onSurfaceMuted,
                          ),
                          const SizedBox(width: SakhninTokens.space1),
                          Flexible(
                            child: Text(
                              l10n.notAvailableInYourLanguage,
                              style: theme.textTheme.labelSmall?.copyWith(
                                color: colours.onSurfaceMuted,
                              ),
                            ),
                          ),
                        ],
                      ),
                  ],
                ),
              ),
              // Mirrors under RTL: the glyph carries matchTextDirection.
              Icon(Icons.chevron_right, color: colours.onSurfaceMuted),
            ],
          ),
        ),
      ),
    );
  }
}

/// A staff member.
///
/// No ink and no chevron, because there is no staff detail screen to open. A row that
/// looks tappable and does nothing is a worse answer than a row that plainly is not. The
/// avatar sits in the same column as the players' so the staff block reads as the same
/// sheet, with the number column left empty.
class _StaffRow extends StatelessWidget {
  const _StaffRow({required this.member});

  final StaffMember member;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;

    return Padding(
      padding: const EdgeInsetsDirectional.symmetric(
        horizontal: SakhninTokens.space4,
        vertical: SakhninTokens.space3,
      ),
      child: Row(
        children: [
          const SizedBox(width: ShirtNumber.width + SakhninTokens.space3),
          PersonAvatar(
            name: member.fullName,
            photo: member.photo,
            size: _avatarSize,
          ),
          const SizedBox(width: SakhninTokens.space3),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(member.fullName, style: theme.textTheme.titleMedium),
                Text(
                  // The translated job title, not the role enum — "المدرب الرئيسي", not
                  // "head_coach".
                  member.roleName,
                  style: theme.textTheme.bodySmall?.copyWith(
                    color: colours.onSurfaceMuted,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Lengths on the tifo grid, so every placeholder shape lands on whole cards.
///
/// The skeleton is cut into cards by [Shimmer]'s mask, which is anchored at the skeleton's
/// own reading-start corner. A shape that starts or ends between two cards shows a sliver
/// of one; shapes measured in these units never do.
abstract final class _Cards {
  static const double pitch = SakhninTokens.tifoTile + SakhninTokens.tifoGutter;

  /// [n] cards side by side, with no gutter after the last.
  static double span(int n) => n * pitch - SakhninTokens.tifoGutter;

  /// Where the [n]th card starts.
  static double at(int n) => n * pitch;
}

/// The team sheet before it arrives: a heading, then rows of a number, a face and two
/// lines, laid out on the tifo grid so the cards the mask cuts are whole.
///
/// It keeps the list's own silhouette — rows on the page, not cards — so the squad lands
/// where its placeholder stood instead of replacing a stack of boxes with a sheet.
class _SquadSkeleton extends StatelessWidget {
  const _SquadSkeleton();

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final blank = Shimmer.baseColorOf(context);

    Widget block(
      int start,
      int top,
      int width,
      int height, {
      bool disc = false,
    }) {
      Widget shape = ColoredBox(color: blank);
      if (disc) shape = ClipOval(child: shape);
      return PositionedDirectional(
        start: _Cards.at(start),
        top: _Cards.at(top),
        width: _Cards.span(width),
        height: _Cards.span(height),
        child: shape,
      );
    }

    Widget heading() => SizedBox(
      height: _Cards.at(4),
      child: Stack(children: [block(0, 0, 10, 2)]),
    );

    // The disc stands where the avatar will, the two bars where the name and the stat line
    // will, and the short block where the shirt number will.
    Widget row() => SizedBox(
      height: _Cards.at(6),
      child: Stack(
        children: [
          block(0, 2, 3, 2),
          block(4, 1, 4, 4, disc: true),
          block(9, 1, 13, 1),
          block(9, 3, 9, 1),
        ],
      ),
    );

    return Semantics(
      container: true,
      liveRegion: true,
      label: l10n.stateLoading,
      child: ExcludeSemantics(
        child: SingleChildScrollView(
          physics: const NeverScrollableScrollPhysics(),
          padding: const EdgeInsetsDirectional.fromSTEB(
            SakhninTokens.space4,
            SakhninTokens.space4,
            SakhninTokens.space4,
            0,
          ),
          child: Entrance(
            child: Shimmer(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  for (var group = 0; group < 2; group++) ...[
                    heading(),
                    for (var i = 0; i < 3; i++) row(),
                    if (group == 0) SizedBox(height: _Cards.at(2)),
                  ],
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
