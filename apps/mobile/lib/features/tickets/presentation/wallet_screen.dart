import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/api/api_exception_l10n.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/state_views.dart';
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
    final theme = Theme.of(context);
    final colours = theme.extension<SakhninColours>()!;

    return Scaffold(
      appBar: AppBar(title: const Text('My tickets')),
      body: Builder(
        builder: (context) {
          if (_loading) return const LoadingView(height: 240);
          if (_error != null) {
            return Padding(
              padding: const EdgeInsets.all(SakhninTokens.space4),
              child: _error!.code == ApiErrorCode.offline
                  ? OfflineView(onRetry: _load)
                  : ErrorView(onRetry: _load, message: _error!.localizedMessage(context)),
            );
          }
          if (_tickets.isEmpty) {
            return const EmptyView(message: 'You have no tickets yet.');
          }

          return RefreshIndicator(
            onRefresh: _load,
            child: ListView(
              padding: const EdgeInsets.all(SakhninTokens.space4),
              children: [
                for (final ticket in _tickets)
                  Card(
                    margin: const EdgeInsets.only(bottom: SakhninTokens.space4),
                    child: Padding(
                      padding: const EdgeInsets.all(SakhninTokens.space4),
                      child: Column(
                        children: [
                          Text(ticket.typeName, style: theme.textTheme.titleMedium),
                          const SizedBox(height: SakhninTokens.space3),
                          // White background regardless of theme. A QR inverted for dark
                          // mode is a QR that half the scanners at a gate will not read.
                          Container(
                            padding: const EdgeInsets.all(SakhninTokens.space3),
                            decoration: BoxDecoration(
                              color: Colors.white,
                              borderRadius: BorderRadius.circular(SakhninTokens.radiusMd),
                            ),
                            child: QrImageView(
                              data: ticket.token,
                              version: QrVersions.auto,
                              size: 220,
                              // High correction, because this is read off a phone screen
                              // held at arm's length in daylight, usually with a fingerprint
                              // across it.
                              errorCorrectionLevel: QrErrorCorrectLevel.H,
                              backgroundColor: Colors.white,
                            ),
                          ),
                          const SizedBox(height: SakhninTokens.space3),
                          Text(
                            'Show this at the gate',
                            style: theme.textTheme.bodySmall?.copyWith(
                              color: colours.onSurfaceMuted,
                            ),
                          ),
                          Text(
                            // Said plainly, because a supporter who screenshots this and
                            // closes the app will be turned away otherwise.
                            'This code refreshes — open the app at the ground.',
                            textAlign: TextAlign.center,
                            style: theme.textTheme.labelSmall?.copyWith(
                              color: colours.onSurfaceMuted,
                            ),
                          ),
                        ],
                      ),
                    ),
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
