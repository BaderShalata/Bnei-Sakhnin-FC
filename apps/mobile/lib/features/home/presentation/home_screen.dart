import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../design_system/showcase_screen.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/auth_controller.dart';

/// Signed-in home.
///
/// Intentionally sparse: the feature screens belong to Phase 2. What it does prove is
/// that the whole chain works — a real session, fetched from the real API, rendered
/// through the design system.
class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final state = ref.watch(authControllerProvider);
    final user = state is AuthSignedIn ? state.user : null;

    return Scaffold(
      appBar: AppBar(
        title: Text(l10n.appTitle),
        actions: [
          IconButton(
            tooltip: l10n.actionSignOut,
            icon: const Icon(Icons.logout),
            onPressed: () => ref.read(authControllerProvider.notifier).signOut(),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(SakhninTokens.space4),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(SakhninTokens.space4),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(l10n.homeSignedInTitle, style: theme.textTheme.titleLarge),
                  const SizedBox(height: SakhninTokens.space2),
                  Text(
                    l10n.homeSignedInBody,
                    style: theme.textTheme.bodyMedium,
                  ),
                  if (user != null) ...[
                    const SizedBox(height: SakhninTokens.space3),
                    Text(
                      '${l10n.homeAccountId}: ${user.id}',
                      style: theme.textTheme.bodySmall,
                    ),
                  ],
                ],
              ),
            ),
          ),
          const SizedBox(height: SakhninTokens.space4),
          OutlinedButton.icon(
            icon: const Icon(Icons.palette_outlined),
            label: Text(l10n.designSystemTitle),
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute<void>(builder: (_) => const ShowcaseScreen()),
            ),
          ),
        ],
      ),
    );
  }
}
