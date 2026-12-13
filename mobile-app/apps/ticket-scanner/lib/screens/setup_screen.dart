import 'package:flutter/material.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../api.dart';
import '../session.dart';

/// Enrolment. Done once, by a supervisor, before a handset goes to a gate.
///
/// Four fields, and one of them is a token pasted from the admin dashboard. It is pasted
/// rather than typed for a reason: the token is shown exactly once at enrolment and the
/// server keeps only a hash of it, so a mistyped character means enrolling a new device
/// rather than retrying.
class SetupScreen extends StatefulWidget {
  const SetupScreen({super.key, required this.session});

  final ScannerSession session;

  @override
  State<SetupScreen> createState() => _SetupScreenState();
}

class _SetupScreenState extends State<SetupScreen> {
  final _baseUrl = TextEditingController(text: 'http://10.0.2.2:3000');
  final _deviceToken = TextEditingController();
  final _email = TextEditingController();
  final _password = TextEditingController();

  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _baseUrl.dispose();
    _deviceToken.dispose();
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await widget.session.configure(
        baseUrl: _baseUrl.text.trim(),
        deviceToken: _deviceToken.text.trim(),
        email: _email.text.trim(),
        password: _password.text,
      );
    } on ScannerApiException catch (e) {
      // Said plainly. "This scanner is not enrolled" and "wrong password" are different
      // problems with different people to go and find, and a supervisor at a gate needs to
      // know which one they have.
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Set up this scanner')),
      body: ListView(
        padding: const EdgeInsets.all(SakhninTokens.space5),
        children: [
          TextField(
            controller: _baseUrl,
            decoration: const InputDecoration(labelText: 'Club address'),
            keyboardType: TextInputType.url,
            autocorrect: false,
          ),
          const SizedBox(height: SakhninTokens.space4),
          TextField(
            controller: _deviceToken,
            decoration: const InputDecoration(
              labelText: 'Device token',
              helperText: 'Pasted from Tickets → Scanners in the dashboard',
              helperMaxLines: 2,
            ),
            autocorrect: false,
            enableSuggestions: false,
          ),
          const SizedBox(height: SakhninTokens.space4),
          TextField(
            controller: _email,
            decoration: const InputDecoration(labelText: 'Staff email'),
            keyboardType: TextInputType.emailAddress,
            autocorrect: false,
          ),
          const SizedBox(height: SakhninTokens.space4),
          TextField(
            controller: _password,
            decoration: const InputDecoration(labelText: 'Password'),
            obscureText: true,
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
            onPressed: _busy ? null : _submit,
            child: Text(_busy ? 'Checking…' : 'Set up'),
          ),
          const SizedBox(height: SakhninTokens.space6),
          Text(
            'This scanner can check tickets. It can never issue one — it holds a public '
            'verification key and nothing that could sign a ticket.',
            style: Theme.of(context).textTheme.bodySmall,
          ),
        ],
      ),
    );
  }
}
