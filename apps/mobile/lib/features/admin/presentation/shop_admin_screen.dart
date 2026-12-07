// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../l10n/app_localizations.dart';
import '../../tickets/data/ticket.dart' show formatPrice;
import '../data/admin_models.dart';
import '../data/admin_repository.dart';
import 'admin_common.dart';
import 'admin_list.dart';
import 'product_editor_screen.dart';

final adminProductsProvider = FutureProvider.autoDispose<List<AdminProduct>>(
  (ref) => ref.watch(adminRepositoryProvider).products(),
);

/// Every product in the club shop, on sale or not.
class ShopAdminScreen extends ConsumerWidget {
  const ShopAdminScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context)!;
    final locale = Localizations.localeOf(context).languageCode;

    Future<void> open(String? id) async {
      await Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => ProductEditorScreen(productId: id),
        ),
      );
      ref.invalidate(adminProductsProvider);
    }

    return Scaffold(
      appBar: AppBar(title: Text(l10n.adminShop)),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => open(null),
        icon: const Icon(Icons.add),
        label: Text(l10n.adminNewProduct),
      ),
      body: AdminListBody<AdminProduct>(
        items: ref.watch(adminProductsProvider),
        onRefresh: () => ref.refresh(adminProductsProvider.future),
        emptyMessage: l10n.adminEmptyShop,
        itemBuilder: (context, p) {
          final stock = p.variants.isEmpty
              ? l10n.adminNoSizes
              : [
                  l10n.adminProductLine(
                    formatPrice(p.fromPriceMinor, p.currency),
                    p.totalAvailable,
                  ),
                  if (p.status == 'active' && p.totalAvailable == 0)
                    l10n.adminSoldOut
                  else if (p.lowStock)
                    l10n.adminLowStock,
                ].join(' · ');
          return AdminRow(
            title: p.displayName(locale),
            subtitle: stock,
            status: p.status,
            imageUrl: p.image?.url,
            icon: Icons.checkroom_outlined,
            onTap: () => open(p.id),
            onDelete: () async {
              final gone = await deleteWithConfirmation(
                context,
                title: l10n.adminDeleteProductTitle,
                body: l10n.adminDeleteProductBody,
                name: p.displayName(locale),
                delete: () =>
                    ref.read(adminRepositoryProvider).deleteProduct(p.id),
              );
              if (gone) ref.invalidate(adminProductsProvider);
            },
          );
        },
      ),
    );
  }
}
