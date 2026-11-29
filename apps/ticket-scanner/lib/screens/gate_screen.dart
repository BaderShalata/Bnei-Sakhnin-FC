import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../manifest.dart';
import '../session.dart';

/// The gate.
///
/// One camera, one answer, filling the screen. A steward reads this at arm's length while
/// holding the phone in one hand with a queue in front of them, so the outcome is a colour
/// and one word before it is anything else — the detail underneath is for the ten per cent
/// of scans where somebody needs to say something to the person in front of them.
class GateScreen extends StatefulWidget {
  const GateScreen({super.key, required this.session});

  final ScannerSession session;

  @override
  State<GateScreen> createState() => _GateScreenState();
}

class _GateScreenState extends State<GateScreen> {
  final _controller = MobileScannerController(
    detectionSpeed: DetectionSpeed.noDuplicates,
    formats: const [BarcodeFormat.qrCode],
  );

  GateDecision? _decision;
  bool _working = false;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> _onDetect(BarcodeCapture capture) async {
    // One at a time. A camera fires several frames a second, and without this a ticket held
    // steady for a moment would be scanned five times — five queue entries, and five chances
    // for the second one to read "already used" about the first.
    if (_working) return;
    final raw = capture.barcodes.firstOrNull?.rawValue;
    if (raw == null || raw.isEmpty) return;

    setState(() => _working = true);
    final decision = await widget.session.handleScan(raw);
    if (!mounted) return;
    setState(() {
      _decision = decision;
      _working = false;
    });
  }

  /// Let somebody in that the gate refused.
  ///
  /// Behind a long-press rather than a button, deliberately. It is not a thing to be reached
  /// for by accident with a queue behind you, and every use is recorded against the steward
  /// who did it.
  Future<void> _override() async {
    final reason = await showDialog<String>(
      context: context,
      builder: (context) {
        final controller = TextEditingController();
        return AlertDialog(
          title: const Text('Let them in anyway?'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text(
                'This is recorded against you and reviewed afterwards. Say why.',
              ),
              const SizedBox(height: SakhninTokens.space3),
              TextField(
                controller: controller,
                autofocus: true,
                decoration: const InputDecoration(hintText: 'Reason'),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(context).pop(),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: () => Navigator.of(context).pop(controller.text.trim()),
              child: const Text('Let in'),
            ),
          ],
        );
      },
    );
    if (reason == null || reason.length < 3) return;

    final decision = await widget.session.override(reason);
    if (!mounted) return;
    setState(() => _decision = decision);
  }

  Future<void> _sync() async {
    final result = await widget.session.syncNow();
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          result.uploaded == 0
              ? 'Nothing uploaded — still no connection'
              : result.conflicts == 0
              ? 'Uploaded ${result.uploaded}'
              // Surfaced rather than swallowed: a conflict means this gate admitted somebody
              // another gate had already admitted, and that is the thing the offline path
              // exists to find out about.
              : 'Uploaded ${result.uploaded} — ${result.conflicts} already used elsewhere',
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final session = widget.session;
    final decision = _decision;

    return Scaffold(
      appBar: AppBar(
        title: Text(session.matchLabel ?? 'Gate ${session.gate ?? ''}'),
        actions: [
          if (session.queued > 0)
            Padding(
              padding: const EdgeInsets.only(right: SakhninTokens.space2),
              child: ActionChip(
                avatar: const Icon(Icons.cloud_upload_outlined, size: 18),
                label: Text('${session.queued}'),
                onPressed: _sync,
              ),
            ),
          IconButton(
            onPressed: () => _controller.toggleTorch(),
            icon: const Icon(Icons.flashlight_on_outlined),
            tooltip: 'Torch',
          ),
          IconButton(
            // Long-press only: an override is not a thing to reach for by accident with a
            // queue behind you.
            onPressed: () => ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(
                content: Text('Hold this button to let somebody in manually'),
              ),
            ),
            onLongPress: _override,
            icon: const Icon(Icons.lock_open_outlined),
            tooltip: 'Manual override (hold)',
          ),
        ],
      ),
      body: Column(
        children: [
          Expanded(
            child: Stack(
              fit: StackFit.expand,
              children: [
                MobileScanner(controller: _controller, onDetect: _onDetect),
                if (session.lastAttemptOnline == false)
                  const Positioned(
                    top: SakhninTokens.space3,
                    left: 0,
                    right: 0,
                    child: _OfflineBadge(),
                  ),
              ],
            ),
          ),
          _ResultPanel(
            decision: decision,
            working: _working,
            gate: session.gate,
            manifestSize: session.manifestSize,
            onClear: () => setState(() => _decision = null),
          ),
        ],
      ),
    );
  }
}

class _OfflineBadge extends StatelessWidget {
  const _OfflineBadge();

  @override
  Widget build(BuildContext context) => Center(
    child: Container(
      padding: const EdgeInsets.symmetric(
        horizontal: SakhninTokens.space4,
        vertical: SakhninTokens.space2,
      ),
      decoration: BoxDecoration(
        color: SakhninTokens.semanticWarningDark,
        borderRadius: BorderRadius.circular(SakhninTokens.radiusFull),
      ),
      // Said out loud, because a steward deciding from the manifest alone is working with
      // less than the server knows, and they should be told that rather than discovering it
      // from a conflict report the next morning.
      child: const Text(
        'No connection — checking against the downloaded list',
        style: TextStyle(color: Colors.black, fontWeight: FontWeight.w600),
      ),
    ),
  );
}

/// The answer. Colour first, one word second, detail third.
class _ResultPanel extends StatelessWidget {
  const _ResultPanel({
    required this.decision,
    required this.working,
    required this.gate,
    required this.manifestSize,
    required this.onClear,
  });

  final GateDecision? decision;
  final bool working;
  final String? gate;
  final int manifestSize;
  final VoidCallback onClear;

  @override
  Widget build(BuildContext context) {
    if (working) {
      return const _Panel(
        colour: Color(0xFF2A2A2E),
        headline: 'Checking…',
        detail: '',
        textColour: Colors.white,
      );
    }

    if (decision == null) {
      return _Panel(
        colour: const Color(0xFF1A1A1D),
        headline: 'Ready',
        detail: gate == null
            ? '$manifestSize tickets on the list'
            : '$gate · $manifestSize tickets on the list',
        textColour: Colors.white70,
      );
    }

    final admits = decision!.admits;
    // An override *is* an admission — the person walks in — so it reads GO. It is amber
    // rather than green because the steward should see, at a glance and afterwards on the
    // screen, that this one was their decision and not the system's.
    final overridden = decision!.outcome == OfflineOutcome.manualOverride;

    return GestureDetector(
      onTap: onClear,
      child: _Panel(
        // Green and red, and nothing between them for an ordinary scan: amber for "check
        // this" reads as a third decision when there are only two. The override is the one
        // case that genuinely is a third thing.
        colour: overridden
            ? SakhninTokens.semanticWarningDark
            : admits
            ? SakhninTokens.semanticSuccessDark
            : SakhninTokens.semanticDangerDark,
        headline: admits || overridden ? 'GO' : 'STOP',
        detail: _detailFor(decision!),
        textColour: overridden ? Colors.black : Colors.white,
      ),
    );
  }

  static String _detailFor(GateDecision decision) {
    final base = switch (decision.outcome) {
      OfflineOutcome.admitted => decision.detail.isEmpty ? 'Admitted' : decision.detail,
      _ => decision.detail,
    };
    return base;
  }
}

class _Panel extends StatelessWidget {
  const _Panel({
    required this.colour,
    required this.headline,
    required this.detail,
    required this.textColour,
  });

  final Color colour;
  final String headline;
  final String detail;
  final Color textColour;

  @override
  Widget build(BuildContext context) => Container(
    width: double.infinity,
    // A fixed slab rather than a snackbar. A message that disappears on its own is one a
    // steward can miss while looking at the person in front of them, and the next scan is
    // what clears it.
    constraints: const BoxConstraints(minHeight: 160),
    color: colour,
    padding: const EdgeInsets.all(SakhninTokens.space5),
    child: Column(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        Text(
          headline,
          style: TextStyle(
            color: textColour,
            fontSize: 56,
            height: 1.0,
            fontWeight: FontWeight.w800,
            letterSpacing: 2,
          ),
        ),
        if (detail.isNotEmpty) ...[
          const SizedBox(height: SakhninTokens.space2),
          Text(
            detail,
            textAlign: TextAlign.center,
            style: TextStyle(color: textColour, fontSize: SakhninTokens.fontSizeBodyLg),
          ),
        ],
      ],
    ),
  );
}
