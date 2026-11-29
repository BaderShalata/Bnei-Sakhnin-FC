import 'dart:math';

import 'package:flutter/foundation.dart' show kDebugMode;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/motion.dart';
import '../../../design_system/state_views.dart';
import '../../../l10n/app_localizations.dart';
import '../data/ticket.dart';
import '../data/tickets_repository.dart';

/// The supporter's tickets.
///
/// Deliberately not cached. The token in each QR is minted per request and expires in two
/// hours, so a wallet that served yesterday's copy would show a code the gate refuses — and
/// it would do so at the front of a queue, which is the worst possible moment to discover it.
class WalletScreen extends ConsumerStatefulWidget {
  const WalletScreen({super.key});

  @override
  ConsumerState<WalletScreen> createState() => _WalletScreenState();
}

class _WalletScreenState extends ConsumerState<WalletScreen> {
  List<MyTicket> _tickets = [];
  ApiException? _error;
  bool _loading = true;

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
      final tickets = await ref.read(ticketsRepositoryProvider).myTickets();
      if (!mounted) return;
      setState(() {
        _tickets = tickets;
        _loading = false;
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e;
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    return Scaffold(
      appBar: AppBar(title: Text(l10n.ticketsMyTickets)),
      body: Builder(
        builder: (context) {
          if (_loading) return const _WalletSkeleton();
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
          if (_tickets.isEmpty) {
            return Padding(
              padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
              child: EmptyView(message: l10n.ticketsWalletEmpty),
            );
          }

          return RefreshIndicator(
            onRefresh: _load,
            child: ListView(
              padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
              children: [
                for (final (index, ticket) in _tickets.indexed)
                  Entrance(
                    index: index,
                    child: _TicketCard(ticket: ticket),
                  ),
                const SizedBox(height: SakhninTokens.space10),
              ],
            ),
          );
        },
      ),
    );
  }
}

/// The widest the code is allowed to get.
///
/// Wide enough to be scanned from a turnstile reader at arm's length, and capped so that a
/// large phone does not stretch it past the point where a hand can hold it flat and still
/// keep the whole code in the reader's view.
const double _qrMaxSize = 280;

/// The panel's 1px edge, counted in the sums below rather than forgotten in them.
const double _qrPanelBorder = 1;

/// The code's side length inside a panel of [panelWidth], shared with the skeleton so the
/// placeholder reserves exactly the space the code will take.
///
/// The border is part of the arithmetic: the panel's inner box is the width less its
/// padding *and* its two edges. Leaving the edges out overstated the space by two pixels,
/// so on a narrow phone the painter drew a square smaller than the box it was given and
/// left a white strip under the code — a lopsided QR on exactly the low-end handsets most
/// likely to be held up at a gate.
double _qrSize(double panelWidth) =>
    min(panelWidth - SakhninTokens.space4 * 2 - _qrPanelBorder * 2, _qrMaxSize);

/// One ticket, in the order a gate needs it: when, where you stand, then the code.
///
/// The date and the stand are set large because they are what a steward reads off a phone
/// held out at arm's length while a queue waits behind it.
class _TicketCard extends ConsumerStatefulWidget {
  const _TicketCard({required this.ticket});

  final MyTicket ticket;

  @override
  ConsumerState<_TicketCard> createState() => _TicketCardState();
}

class _TicketCardState extends ConsumerState<_TicketCard> {
  bool _requestingPass = false;

  /// Ask the API for a wallet pass. Debug-gated for now (see the button below): the
  /// mechanism is complete and this flow is exercised, but no supporter is shown a button
  /// that cannot yet succeed. The graceful path is the point — a 503 becomes a plain
  /// "not available yet", never a red error over a working ticket.
  Future<void> _addToWallet() async {
    final l10n = AppLocalizations.of(context)!;
    final messenger = ScaffoldMessenger.of(context);
    setState(() => _requestingPass = true);
    try {
      await ref
          .read(ticketsRepositoryProvider)
          .requestWalletPass(widget.ticket.id);
      // No signer exists yet, so success is not a path that runs today. When one lands,
      // this is where the returned pass is handed to the platform wallet.
    } on ApiException catch (e) {
      if (!mounted) return;
      messenger.showSnackBar(
        SnackBar(
          content: Text(
            e.code == ApiErrorCode.unavailable
                ? l10n.walletPassUnavailable
                : e.localizedMessage(context),
          ),
        ),
      );
    } finally {
      if (mounted) setState(() => _requestingPass = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;
    final materialL10n = MaterialLocalizations.of(context);
    final l10n = AppLocalizations.of(context)!;
    final ticket = widget.ticket;
    // Stored as UTC; a gate cares about the time on the clock above it.
    final kickoff = ticket.kickoffAt.toLocal();

    return Card(
      margin: const EdgeInsetsDirectional.only(bottom: SakhninTokens.space4),
      child: Padding(
        padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: Text(
                    // Formatted by MaterialLocalizations rather than assembled here: the
                    // order of day and month is not the same in every locale this app
                    // ships, and a ticket for the wrong day is not a cosmetic error.
                    materialL10n.formatMediumDate(kickoff),
                    style: theme.textTheme.titleLarge,
                  ),
                ),
                const SizedBox(width: SakhninTokens.space3),
                Text(
                  materialL10n.formatTimeOfDay(
                    TimeOfDay.fromDateTime(kickoff),
                    alwaysUse24HourFormat: MediaQuery.alwaysUse24HourFormatOf(
                      context,
                    ),
                  ),
                  style: theme.textTheme.titleLarge?.copyWith(
                    fontFeatures: const [FontFeature.tabularFigures()],
                  ),
                ),
              ],
            ),
            const SizedBox(height: SakhninTokens.space3),
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: Container(
                padding: const EdgeInsetsDirectional.symmetric(
                  horizontal: SakhninTokens.space3,
                  vertical: SakhninTokens.space1,
                ),
                decoration: BoxDecoration(
                  color: colours.brandPrimary,
                  borderRadius: BorderRadius.circular(SakhninTokens.radiusFull),
                ),
                child: Text(
                  ticket.typeName,
                  style: theme.textTheme.labelLarge?.copyWith(
                    color: colours.brandOnPrimary,
                  ),
                ),
              ),
            ),
            const SizedBox(height: SakhninTokens.space4),
            _QrPanel(token: ticket.token),
            const SizedBox(height: SakhninTokens.space3),
            Text(
              l10n.ticketShowAtGate,
              textAlign: TextAlign.center,
              style: theme.textTheme.bodyMedium?.copyWith(
                color: colours.onSurfaceMuted,
              ),
            ),
            const SizedBox(height: SakhninTokens.space1),
            Text(
              // Said plainly, because a supporter who screenshots this and closes the app
              // will be turned away otherwise.
              l10n.ticketCodeRefreshes,
              textAlign: TextAlign.center,
              style: theme.textTheme.labelSmall?.copyWith(
                color: colours.onSurfaceMuted,
              ),
            ),
            // Debug builds only, deliberately. The pass flow is built and reachable, but
            // it cannot succeed until the club's Apple certificate and Google issuer
            // account exist — and a supporter-facing button that only ever says "not
            // available yet" reads as broken software. It flips on for everyone by
            // deleting this guard, the same way the design-system row does.
            if (kDebugMode) ...[
              const SizedBox(height: SakhninTokens.space3),
              OutlinedButton.icon(
                onPressed: _requestingPass ? null : _addToWallet,
                icon: const Icon(Icons.account_balance_wallet_outlined),
                label: Text(l10n.walletAddToPhone),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// The code itself, on a white panel in both themes.
///
/// The panel is white and the modules are black whatever the app's theme is doing. An
/// inverted QR is not a styling preference — a large share of gate scanners will not read
/// one, and the place that is discovered is at the front of a queue at night.
class _QrPanel extends StatelessWidget {
  const _QrPanel({required this.token});

  final String token;

  @override
  Widget build(BuildContext context) {
    final colours = Theme.of(context).extension<SakhninColours>()!;

    return LayoutBuilder(
      builder: (context, constraints) {
        final size = _qrSize(constraints.maxWidth);
        return Container(
          padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
          decoration: BoxDecoration(
            color: SakhninTokens.white,
            // A border, because in the light theme this panel is white on a white card and
            // would otherwise have no edge at all.
            border: Border.all(color: colours.border),
            borderRadius: BorderRadius.circular(SakhninTokens.radiusMd),
          ),
          child: Center(
            child: QrImageView(
              data: token,
              version: QrVersions.auto,
              size: size,
              // High correction, because this is read off a phone screen held at arm's
              // length in daylight, usually with a fingerprint across it.
              errorCorrectionLevel: QrErrorCorrectLevel.H,
              backgroundColor: SakhninTokens.white,
              // Stated rather than inherited from the package's defaults: the one property
              // this widget exists to guarantee should not be a default someone else owns.
              eyeStyle: const QrEyeStyle(
                eyeShape: QrEyeShape.square,
                color: SakhninTokens.ink900,
              ),
              dataModuleStyle: const QrDataModuleStyle(
                dataModuleShape: QrDataModuleShape.square,
                color: SakhninTokens.ink900,
              ),
            ),
          ),
        );
      },
    );
  }
}

/// The wallet's silhouette while the tickets are in flight.
///
/// Hand-built rather than a [SkeletonCard], because the shape that matters here is the
/// square: a supporter opening this screen at a gate is looking for where the code will be,
/// and three text bars do not tell them.
class _WalletSkeleton extends StatelessWidget {
  const _WalletSkeleton();

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    return Semantics(
      container: true,
      liveRegion: true,
      label: l10n.stateLoading,
      child: ExcludeSemantics(
        child: ListView(
          padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
          physics: const NeverScrollableScrollPhysics(),
          children: const [Entrance(child: _TicketSkeleton())],
        ),
      ),
    );
  }
}

class _TicketSkeleton extends StatelessWidget {
  const _TicketSkeleton();

  @override
  Widget build(BuildContext context) {
    return Card(
      margin: const EdgeInsetsDirectional.only(bottom: SakhninTokens.space4),
      child: Padding(
        padding: const EdgeInsetsDirectional.all(SakhninTokens.space4),
        child: Shimmer(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _bar(context, widthFactor: 0.5, height: SakhninTokens.space6),
              const SizedBox(height: SakhninTokens.space3),
              _bar(context, widthFactor: 0.3, height: SakhninTokens.space5),
              const SizedBox(height: SakhninTokens.space4),
              LayoutBuilder(
                builder: (context, constraints) => Container(
                  height:
                      // Padding and border added back, so the placeholder reserves the
                      // panel's true outer height and the card does not jump when the
                      // real code lands.
                      _qrSize(constraints.maxWidth) +
                      SakhninTokens.space4 * 2 +
                      _qrPanelBorder * 2,
                  decoration: BoxDecoration(
                    color: Shimmer.baseColorOf(context),
                    borderRadius: BorderRadius.circular(SakhninTokens.radiusMd),
                  ),
                ),
              ),
              const SizedBox(height: SakhninTokens.space4),
              _bar(context, widthFactor: 0.45, height: SakhninTokens.space3),
            ],
          ),
        ),
      ),
    );
  }

  Widget _bar(
    BuildContext context, {
    required double widthFactor,
    required double height,
  }) {
    return FractionallySizedBox(
      alignment: AlignmentDirectional.centerStart,
      widthFactor: widthFactor,
      child: Container(
        height: height,
        decoration: BoxDecoration(
          color: Shimmer.baseColorOf(context),
          borderRadius: BorderRadius.circular(SakhninTokens.radiusSm),
        ),
      ),
    );
  }
}
