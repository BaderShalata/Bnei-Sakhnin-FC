import 'package:flutter/material.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import 'screens/gate_screen.dart';
import 'screens/match_screen.dart';
import 'screens/setup_screen.dart';
import 'session.dart';

void main() {
  runApp(const ScannerApp());
}

/// The stadium entry scanner.
///
/// Staff only, and deliberately nothing like the supporter app. Everything on screen is
/// sized for a decision made in under a second, at arm's length, in daylight, by somebody
/// holding a phone in one hand with a queue in front of them.
class ScannerApp extends StatefulWidget {
  const ScannerApp({super.key});

  @override
  State<ScannerApp> createState() => _ScannerAppState();
}

class _ScannerAppState extends State<ScannerApp> {
  final _session = ScannerSession();
  late final Future<void> _restored = _session.restore();

  @override
  void dispose() {
    _session.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Sakhnin Scanner',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        useMaterial3: true,
        colorScheme: ColorScheme.fromSeed(
          seedColor: SakhninTokens.red700,
          brightness: Brightness.dark,
        ),
        // Dark by default, not as a preference. This app is used at night under floodlights
        // and pointed at other people's phone screens; a white interface is a torch in the
        // face of whoever is next in the queue.
        scaffoldBackgroundColor: const Color(0xFF101012),
      ),
      home: FutureBuilder<void>(
        future: _restored,
        builder: (context, snapshot) {
          if (snapshot.connectionState != ConnectionState.done) {
            return const Scaffold(body: Center(child: CircularProgressIndicator()));
          }
          return AnimatedBuilder(
            animation: _session,
            builder: (context, _) {
              if (_session.baseUrl == null) return SetupScreen(session: _session);
              if (!_session.ready) return MatchScreen(session: _session);
              return GateScreen(session: _session);
            },
          );
        },
      ),
    );
  }
}
