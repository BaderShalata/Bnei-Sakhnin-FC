import 'package:flutter/material.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../api.dart';
import '../session.dart';

/// Which match, which gate, and pull the manifest down.
///
/// Done before the doors open, on the club's wifi, deliberately. The manifest is what lets
/// this gate keep working when the stadium network gives out — and a gate that tries to
/// download it for the first time at kick-off is a gate that has not got one.
class MatchScreen extends StatefulWidget {
  const MatchScreen({super.key, required this.session});

  final ScannerSession session;

  @override
  State<MatchScreen> createState() => _MatchScreenState();
}

class _MatchScreenState extends State<MatchScreen> {
  final _gate = TextEditingController(text: 'North 3');

  late Future<List<({String id, String label})>> _matches = widget.session.matches();
  String? _selected;
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _gate.dispose();
    super.dispose();
  }

  Future<void> _prepare(List<({String id, String label})> matches) async {
    final id = _selected ?? matches.first.id;
    final label = matches.firstWhere((m) => m.id == id).label;

    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await widget.session.prepare(
        matchId: id,
        matchLabel: label,
        gate: _gate.text.trim(),
      );
    } on ScannerApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Prepare this gate')),
      body: FutureBuilder<List<({String id, String label})>>(
        future: _matches,
        builder: (context, snapshot) {
          if (snapshot.connectionState != ConnectionState.done) {
            return const Center(child: CircularProgressIndicator());
          }
          if (snapshot.hasError) {
            return _Retry(
              message: '${snapshot.error}',
              onRetry: () => setState(() => _matches = widget.session.matches()),
            );
          }

          final matches = snapshot.data ?? const [];
          if (matches.isEmpty) {
            return const _Retry(message: 'No upcoming fixtures to scan for.');
          }

          return ListView(
            padding: const EdgeInsets.all(SakhninTokens.space5),
            children: [
              const Text('Match'),
              const SizedBox(height: SakhninTokens.space2),
              DropdownButtonFormField<String>(
                initialValue: _selected ?? matches.first.id,
                items: [
                  for (final m in matches)
                    DropdownMenuItem(value: m.id, child: Text(m.label)),
                ],
                onChanged: (value) => setState(() => _selected = value),
              ),
              const SizedBox(height: SakhninTokens.space5),
              TextField(
                controller: _gate,
                decoration: const InputDecoration(
                  labelText: 'Gate',
                  helperText:
                      'Recorded against every scan. It is what a supervisor reads when '
                      'the same ticket turns up twice.',
                  helperMaxLines: 3,
                ),
              ),
              const SizedBox(height: SakhninTokens.space5),
              if (_error != null)
                Padding(
                  padding: const EdgeInsets.only(bottom: SakhninTokens.space4),
                  child: Text(
                    _error!,
                    style: TextStyle(color: Theme.of(context).colorScheme.error),
                  ),
                ),
              FilledButton(
                onPressed: _busy ? null : () => _prepare(matches),
                child: Text(_busy ? 'Downloading…' : 'Download list and start'),
              ),
            ],
          );
        },
      ),
    );
  }
}

class _Retry extends StatelessWidget {
  const _Retry({required this.message, this.onRetry});

  final String message;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) => Center(
    child: Padding(
      padding: const EdgeInsets.all(SakhninTokens.space6),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(message, textAlign: TextAlign.center),
          if (onRetry != null) ...[
            const SizedBox(height: SakhninTokens.space4),
            FilledButton(onPressed: onRetry, child: const Text('Try again')),
          ],
        ],
      ),
    ),
  );
}
