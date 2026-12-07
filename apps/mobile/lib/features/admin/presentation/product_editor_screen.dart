// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../design_system/app_theme.dart';
import '../../../design_system/form_error.dart';
import '../../../design_system/state_views.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/auth_controller.dart';
import '../../tickets/data/ticket.dart' show formatPrice;
import '../data/admin_access.dart';
import '../data/admin_models.dart';
import '../data/admin_repository.dart';
import 'admin_common.dart';
import 'admin_image_field.dart';

/// Add or edit a product: its name and description in each language, its photo, its
/// shop-window price, and — once it exists — its sizes, their prices and their stock.
///
/// A new product is a draft, invisible in the shop. It goes on sale through "Put on sale",
/// which the API refuses until there is at least one size to buy.
class ProductEditorScreen extends ConsumerStatefulWidget {
  const ProductEditorScreen({super.key, this.productId});

  /// Null for a new product.
  final String? productId;

  @override
  ConsumerState<ProductEditorScreen> createState() =>
      _ProductEditorScreenState();
}

class _ProductEditorScreenState extends ConsumerState<ProductEditorScreen> {
  final _names = {for (final l in adminLocales) l: TextEditingController()};
  final _descriptions = {
    for (final l in adminLocales) l: TextEditingController(),
  };
  final _price = TextEditingController();

  AdminProduct? _product;
  List<ShopCategory> _categories = const [];
  String? _categorySlug;
  AdminImage? _image;
  String _language = 'ar';

  Object? _loadError;
  bool _loading = true;
  bool _busy = false;
  bool _uploading = false;
  bool _dirty = false;
  bool _filling = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    for (final c in [..._names.values, ..._descriptions.values, _price]) {
      c.addListener(_changed);
    }
    // After the first frame: the categories are asked for in the app's language, and the
    // language is not readable from initState.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _load();
    });
  }

  @override
  void dispose() {
    for (final c in [..._names.values, ..._descriptions.values, _price]) {
      c.dispose();
    }
    super.dispose();
  }

  void _changed() {
    if (_filling) return;
    setState(() => _dirty = true);
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _loadError = null;
    });
    final repo = ref.read(adminRepositoryProvider);
    final locale = Localizations.localeOf(context).languageCode;
    try {
      final id = _product?.id ?? widget.productId;
      final results = await Future.wait<Object?>([
        repo.shopCategories(locale),
        if (id != null) repo.product(id),
      ]);
      if (!mounted) return;
      _categories = results[0]! as List<ShopCategory>;
      if (id != null) {
        final product = results[1] as AdminProduct?;
        if (product == null) throw StateError('product $id not found');
        _show(product);
      }
      setState(() => _loading = false);
    } catch (e) {
      if (mounted) {
        setState(() {
          _loading = false;
          _loadError = e;
        });
      }
    }
  }

  /// Re-reads the product after a size, stock or status change.
  Future<void> _reload() async {
    final id = _product?.id;
    if (id == null) return;
    final product = await ref.read(adminRepositoryProvider).product(id);
    if (product != null && mounted) setState(() => _show(product));
  }

  void _show(AdminProduct p) {
    _filling = true;
    _product = p;
    _categorySlug = p.categorySlug;
    _image = p.image;
    for (final l in adminLocales) {
      _names[l]!.text = p.name(l) ?? '';
      _descriptions[l]!.text = p.description(l) ?? '';
    }
    _price.text = shekelsText(p.fromPriceMinor);
    _filling = false;
    _dirty = false;
  }

  ProductDraft? _draft() {
    final l10n = AppLocalizations.of(context)!;
    final nameAr = _names['ar']!.text.trim();
    if (nameAr.length < 2) {
      setState(() {
        _language = 'ar';
        _error = l10n.adminNeedArabicName;
      });
      return null;
    }
    // The API keeps a description only beside a name in the same language.
    for (final l in ['he', 'en']) {
      if (_descriptions[l]!.text.trim().isNotEmpty &&
          _names[l]!.text.trim().isEmpty) {
        setState(() {
          _language = l;
          _error = l10n.adminLanguageNeedsName(languageName(l10n, l));
        });
        return null;
      }
    }
    final price = parseShekels(_price.text);
    if (price == null) {
      setState(() => _error = l10n.adminInvalidPrice);
      return null;
    }
    return ProductDraft(
      nameAr: nameAr,
      nameHe: _names['he']!.text,
      nameEn: _names['en']!.text,
      descriptionAr: _descriptions['ar']!.text,
      descriptionHe: _descriptions['he']!.text,
      descriptionEn: _descriptions['en']!.text,
      categorySlug: _categorySlug,
      fromPriceMinor: price,
      imageAssetId: _image?.id,
    );
  }

  Future<void> _save() async {
    final draft = _draft();
    if (draft == null) return;
    final l10n = AppLocalizations.of(context)!;
    setState(() {
      _busy = true;
      _error = null;
    });
    final repo = ref.read(adminRepositoryProvider);
    try {
      final current = _product;
      final String id;
      if (current == null) {
        id = await repo.createProduct(
          slugFor(prefix: 'product', english: _names['en']!.text),
          draft,
        );
      } else {
        await repo.updateProduct(current.id, draft);
        id = current.id;
      }
      final saved = await repo.product(id);
      if (!mounted) return;
      if (saved != null) setState(() => _show(saved));
      showAdminMessage(context, l10n.adminSaved);
    } catch (e) {
      if (mounted) setState(() => _error = adminErrorText(context, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  /// Asks, deletes, and closes the editor: there is nothing left to edit.
  Future<void> _delete({
    required String title,
    required String body,
    required String name,
    required Future<void> Function() delete,
  }) async {
    if (!await confirmDelete(context, title: title, body: body, name: name)) {
      return;
    }
    if (!mounted) return;
    final l10n = AppLocalizations.of(context)!;
    setState(() => _busy = true);
    try {
      await delete();
      if (!mounted) return;
      // Not "unsaved" any more: gone.
      setState(() => _dirty = false);
      showAdminMessage(context, l10n.adminDeleted);
      Navigator.of(context).pop();
    } catch (e) {
      if (mounted) {
        setState(() {
          _busy = false;
          _error = adminErrorText(context, e);
        });
      }
    }
  }

  Future<void> _setStatus(ProductStatus status) async {
    final product = _product;
    if (product == null) return;
    final l10n = AppLocalizations.of(context)!;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref
          .read(adminRepositoryProvider)
          .setProductStatus(product.id, status);
      await _reload();
      if (mounted) {
        showAdminMessage(
          context,
          l10n.adminStatusLabel(statusName(l10n, status)),
        );
      }
    } catch (e) {
      if (mounted) setState(() => _error = adminErrorText(context, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _openSheet(Widget sheet) async {
    final changed = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => sheet,
    );
    if (changed == true) await _reload();
  }

  (String, String)? _nameForPhoto() {
    for (final l in [_language, ...adminLocales]) {
      final name = _names[l]!.text.trim();
      if (name.isNotEmpty) return (name, l);
    }
    return null;
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final state = ref.watch(authControllerProvider);
    final access = AdminAccess.of(state is AuthSignedIn ? state.user : null);
    final product = _product;
    final locked = _busy || _uploading;
    final title = product == null
        ? l10n.adminNewProduct
        : l10n.adminEditProduct;

    if (_loading || _loadError != null) {
      return Scaffold(
        appBar: AppBar(title: Text(title)),
        body: Padding(
          padding: const EdgeInsets.all(SakhninTokens.space4),
          child: _loading
              ? const LoadingView(height: 160)
              : ErrorView(
                  onRetry: _load,
                  message: adminErrorText(context, _loadError!),
                ),
        ),
      );
    }

    final direction = directionFor(_language);
    final status = product?.status ?? 'draft';

    return EditorScaffold(
      title: title,
      dirty: _dirty,
      actions: [
        if (product != null)
          IconButton(
            tooltip: l10n.adminDelete,
            onPressed: locked
                ? null
                : () => _delete(
                    title: l10n.adminDeleteProductTitle,
                    body: l10n.adminDeleteProductBody,
                    name: _names['ar']!.text.trim(),
                    delete: () => ref
                        .read(adminRepositoryProvider)
                        .deleteProduct(product.id),
                  ),
            icon: const Icon(Icons.delete_outline),
          ),
        if (product != null && status != 'archived')
          PopupMenuButton<String>(
            enabled: !locked,
            onSelected: _setStatus,
            itemBuilder: (_) => [
              PopupMenuItem(value: 'archived', child: Text(l10n.adminArchive)),
            ],
          ),
      ],
      body: ListView(
        padding: const EdgeInsets.all(SakhninTokens.space4),
        children: [
          Row(children: [StatusPill(status: status)]),
          const SizedBox(height: SakhninTokens.space4),
          if (access.uploadPhotos) ...[
            AdminImageField(
              label: l10n.adminPhoto,
              image: _image,
              aspectRatio: 1,
              fallbackDescription: _nameForPhoto,
              onBusyChanged: (busy) => setState(() => _uploading = busy),
              onChanged: (image) => setState(() {
                _image = image;
                _dirty = true;
              }),
            ),
            const SizedBox(height: SakhninTokens.space6),
          ],
          EditorSection(
            title: l10n.adminTitlesSection,
            hint: l10n.adminNeedArabicName,
            children: [
              LanguageSwitcher(
                selected: _language,
                onSelected: (l) => setState(() => _language = l),
                isFilled: (l) => _names[l]!.text.trim().isNotEmpty,
              ),
              fieldGap,
              TextField(
                key: ValueKey('name-$_language'),
                controller: _names[_language],
                textDirection: direction,
                maxLength: 120,
                decoration: InputDecoration(
                  labelText: l10n.adminFieldName,
                  counterText: '',
                ),
              ),
              fieldGap,
              TextField(
                key: ValueKey('description-$_language'),
                controller: _descriptions[_language],
                textDirection: direction,
                maxLength: 2000,
                minLines: 3,
                maxLines: 8,
                decoration: InputDecoration(
                  labelText: l10n.adminFieldDescription,
                  alignLabelWithHint: true,
                  counterText: '',
                ),
              ),
            ],
          ),
          TextField(
            controller: _price,
            keyboardType: const TextInputType.numberWithOptions(decimal: true),
            decoration: InputDecoration(labelText: l10n.adminFieldPrice),
          ),
          fieldGap,
          DropdownButtonFormField<String?>(
            initialValue: _categories.any((c) => c.slug == _categorySlug)
                ? _categorySlug
                : null,
            decoration: InputDecoration(labelText: l10n.adminFieldCategory),
            items: [
              DropdownMenuItem(value: null, child: Text(l10n.adminNoCategory)),
              for (final c in _categories)
                DropdownMenuItem(value: c.slug, child: Text(c.name)),
            ],
            onChanged: locked
                ? null
                : (slug) => setState(() {
                    _categorySlug = slug;
                    _dirty = true;
                  }),
          ),
          const SizedBox(height: SakhninTokens.space8),
          EditorSection(
            title: l10n.adminSizes,
            hint: product == null
                ? l10n.adminSaveProductFirst
                : product.variants.isEmpty
                ? l10n.adminNoSizes
                : null,
            children: [
              if (product != null) ...[
                for (final v in product.variants)
                  _VariantTile(
                    variant: v,
                    currency: product.currency,
                    enabled: !locked,
                    onEdit: () => _openSheet(_EditSizeSheet(variant: v)),
                    onStock: () => _openSheet(_StockSheet(variant: v)),
                  ),
                const SizedBox(height: SakhninTokens.space2),
                OutlinedButton.icon(
                  onPressed: locked
                      ? null
                      : () => _openSheet(_AddSizeSheet(product: product)),
                  icon: const Icon(Icons.add),
                  label: Text(l10n.adminAddSize),
                ),
              ],
            ],
          ),
        ],
      ),
      bottomBar: EditorActionBar(
        error: _error,
        busy: _busy,
        actions: [
          // The only action until the product exists, so it carries the weight then.
          if (product == null)
            FilledButton(
              onPressed: locked ? null : _save,
              child: Text(l10n.adminSave),
            )
          else
            OutlinedButton(
              onPressed: locked || !_dirty ? null : _save,
              child: Text(l10n.adminSave),
            ),
          if (product != null)
            switch (status) {
              'active' || 'archived' => FilledButton.tonal(
                onPressed: locked ? null : () => _setStatus('draft'),
                child: Text(l10n.adminMoveToDraft),
              ),
              // Unsaved edits first: putting a product on sale with its old name while the
              // new one sits in the form would be a surprise in the shop.
              _ => FilledButton(
                onPressed: locked || _dirty ? null : () => _setStatus('active'),
                child: Text(l10n.adminPutOnSale),
              ),
            },
        ],
      ),
    );
  }
}

class _VariantTile extends StatelessWidget {
  const _VariantTile({
    required this.variant,
    required this.currency,
    required this.enabled,
    required this.onEdit,
    required this.onStock,
  });

  final AdminVariant variant;
  final String currency;
  final bool enabled;
  final VoidCallback onEdit;
  final VoidCallback onStock;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final colours = SakhninColours.of(context);
    final v = variant;
    final label = v.size ?? v.colour ?? l10n.adminOneSize;
    return Card(
      child: ListTile(
        enabled: enabled,
        title: Text(
          label,
          style: v.isActive
              ? null
              : TextStyle(
                  color: colours.onSurfaceMuted,
                  decoration: TextDecoration.lineThrough,
                ),
        ),
        subtitle: Text(
          '${l10n.adminVariantLine(formatPrice(v.priceMinor, currency), v.available, v.reserved)}\n${v.sku}',
        ),
        isThreeLine: true,
        trailing: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            IconButton(
              tooltip: l10n.adminMoveStock,
              onPressed: enabled ? onStock : null,
              icon: const Icon(Icons.inventory_2_outlined),
            ),
            IconButton(
              tooltip: l10n.adminEditSize,
              onPressed: enabled ? onEdit : null,
              icon: const Icon(Icons.edit_outlined),
            ),
          ],
        ),
      ),
    );
  }
}

/// The frame every size sheet shares: a title, the fields, the failure line, and a button
/// that sends the change and closes the sheet with `true` once the API has taken it.
class _SheetFrame extends StatefulWidget {
  const _SheetFrame({
    required this.title,
    required this.fields,
    required this.submitLabel,
    required this.onSubmit,
  });

  final String title;
  final List<Widget> fields;
  final String submitLabel;

  /// Returns a reason to show instead of closing, or null when it worked.
  final Future<String?> Function() onSubmit;

  @override
  State<_SheetFrame> createState() => _SheetFrameState();
}

class _SheetFrameState extends State<_SheetFrame> {
  bool _busy = false;
  String? _error;

  Future<void> _submit() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    final error = await widget.onSubmit();
    if (!mounted) return;
    if (error == null) {
      Navigator.of(context).pop(true);
    } else {
      setState(() {
        _busy = false;
        _error = error;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final insets = MediaQuery.viewInsetsOf(context);
    return Padding(
      padding: EdgeInsets.fromLTRB(
        SakhninTokens.space4,
        0,
        SakhninTokens.space4,
        SakhninTokens.space4 + insets.bottom,
      ),
      child: SafeArea(
        top: false,
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(widget.title, style: Theme.of(context).textTheme.titleLarge),
              const SizedBox(height: SakhninTokens.space4),
              ...widget.fields,
              FormErrorText(message: _error),
              const SizedBox(height: SakhninTokens.space4),
              FilledButton(
                onPressed: _busy ? null : _submit,
                child: _busy
                    ? const SizedBox.square(
                        dimension: SakhninTokens.iconSm,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : Text(widget.submitLabel),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _AddSizeSheet extends ConsumerStatefulWidget {
  const _AddSizeSheet({required this.product});

  final AdminProduct product;

  @override
  ConsumerState<_AddSizeSheet> createState() => _AddSizeSheetState();
}

class _AddSizeSheetState extends ConsumerState<_AddSizeSheet> {
  final _size = TextEditingController();
  final _sku = TextEditingController();
  late final _price = TextEditingController(
    text: shekelsText(widget.product.fromPriceMinor),
  );
  final _stock = TextEditingController(text: '0');

  /// Until the stock code is typed over, it follows the size: PRODUCT-M, PRODUCT-L.
  bool _skuTouched = false;

  @override
  void initState() {
    super.initState();
    _sku.text = _suggestedSku();
    _size.addListener(() {
      if (!_skuTouched) _sku.text = _suggestedSku();
    });
  }

  String _suggestedSku() {
    final base = widget.product.slug.toUpperCase();
    final size = _size.text.trim().toUpperCase().replaceAll(
      RegExp('[^A-Z0-9]+'),
      '',
    );
    final trimmed = base.length > 30 ? base.substring(0, 30) : base;
    return size.isEmpty ? trimmed : '$trimmed-$size';
  }

  @override
  void dispose() {
    for (final c in [_size, _sku, _price, _stock]) {
      c.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    return _SheetFrame(
      title: l10n.adminAddSize,
      submitLabel: l10n.adminSave,
      fields: [
        TextField(
          controller: _size,
          maxLength: 20,
          decoration: InputDecoration(
            labelText: l10n.adminFieldSize,
            counterText: '',
          ),
        ),
        fieldGap,
        TextField(
          controller: _sku,
          maxLength: 40,
          onChanged: (_) => _skuTouched = true,
          decoration: InputDecoration(
            labelText: l10n.adminFieldSku,
            counterText: '',
          ),
        ),
        fieldGap,
        TextField(
          controller: _price,
          keyboardType: const TextInputType.numberWithOptions(decimal: true),
          decoration: InputDecoration(labelText: l10n.adminFieldPrice),
        ),
        fieldGap,
        TextField(
          controller: _stock,
          keyboardType: TextInputType.number,
          decoration: InputDecoration(labelText: l10n.adminFieldOpeningStock),
        ),
      ],
      onSubmit: () async {
        final price = parseShekels(_price.text);
        if (price == null) return l10n.adminInvalidPrice;
        final stock = int.tryParse(_stock.text.trim());
        if (stock == null || stock < 0) return l10n.adminInvalidQuantity;
        final sku = _sku.text.trim();
        if (sku.length < 2) return l10n.adminNeedSku;
        try {
          await ref
              .read(adminRepositoryProvider)
              .addVariant(
                widget.product.id,
                sku: sku,
                size: _size.text.trim(),
                priceMinor: price,
                openingStock: stock,
              );
          return null;
        } catch (e) {
          return mounted ? adminErrorText(this.context, e) : null;
        }
      },
    );
  }
}

class _EditSizeSheet extends ConsumerStatefulWidget {
  const _EditSizeSheet({required this.variant});

  final AdminVariant variant;

  @override
  ConsumerState<_EditSizeSheet> createState() => _EditSizeSheetState();
}

class _EditSizeSheetState extends ConsumerState<_EditSizeSheet> {
  late final _size = TextEditingController(text: widget.variant.size ?? '');
  late final _price = TextEditingController(
    text: shekelsText(widget.variant.priceMinor),
  );
  late bool _active = widget.variant.isActive;

  @override
  void dispose() {
    _size.dispose();
    _price.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    return _SheetFrame(
      title: '${l10n.adminEditSize} · ${widget.variant.sku}',
      submitLabel: l10n.adminSave,
      fields: [
        TextField(
          controller: _size,
          maxLength: 20,
          decoration: InputDecoration(
            labelText: l10n.adminFieldSize,
            counterText: '',
          ),
        ),
        fieldGap,
        TextField(
          controller: _price,
          keyboardType: const TextInputType.numberWithOptions(decimal: true),
          decoration: InputDecoration(labelText: l10n.adminFieldPrice),
        ),
        fieldGap,
        SwitchListTile(
          contentPadding: EdgeInsets.zero,
          title: Text(l10n.adminSizeOnSale),
          value: _active,
          onChanged: (v) => setState(() => _active = v),
        ),
      ],
      onSubmit: () async {
        final price = parseShekels(_price.text);
        if (price == null) return l10n.adminInvalidPrice;
        try {
          await ref
              .read(adminRepositoryProvider)
              .updateVariant(
                widget.variant.id,
                priceMinor: price,
                size: _size.text.trim(),
                isActive: _active,
              );
          return null;
        } catch (e) {
          return mounted ? adminErrorText(this.context, e) : null;
        }
      },
    );
  }
}

class _StockSheet extends ConsumerStatefulWidget {
  const _StockSheet({required this.variant});

  final AdminVariant variant;

  @override
  ConsumerState<_StockSheet> createState() => _StockSheetState();
}

class _StockSheetState extends ConsumerState<_StockSheet> {
  final _change = TextEditingController();
  final _note = TextEditingController();
  String _reason = 'received';

  @override
  void dispose() {
    _change.dispose();
    _note.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final v = widget.variant;
    return _SheetFrame(
      title:
          '${l10n.adminMoveStock} · ${v.size ?? v.colour ?? l10n.adminOneSize}',
      submitLabel: l10n.adminSave,
      fields: [
        Text(l10n.adminOnHand(v.onHand)),
        fieldGap,
        DropdownButtonFormField<String>(
          initialValue: _reason,
          decoration: InputDecoration(labelText: l10n.adminStockReason),
          items: [
            DropdownMenuItem(
              value: 'received',
              child: Text(l10n.adminStockReceived),
            ),
            DropdownMenuItem(
              value: 'adjustment',
              child: Text(l10n.adminStockAdjustment),
            ),
            DropdownMenuItem(
              value: 'returned',
              child: Text(l10n.adminStockReturned),
            ),
          ],
          onChanged: (r) => setState(() => _reason = r ?? _reason),
        ),
        fieldGap,
        TextField(
          controller: _change,
          keyboardType: const TextInputType.numberWithOptions(signed: true),
          decoration: InputDecoration(labelText: l10n.adminStockChange),
        ),
        fieldGap,
        TextField(
          controller: _note,
          maxLength: 200,
          decoration: InputDecoration(
            labelText: l10n.adminStockNote,
            counterText: '',
          ),
        ),
      ],
      onSubmit: () async {
        final delta = int.tryParse(
          _change.text.trim().replaceFirst(RegExp(r'^\+'), ''),
        );
        if (delta == null || delta == 0) return l10n.adminInvalidQuantity;
        try {
          await ref
              .read(adminRepositoryProvider)
              .moveStock(v.id, delta: delta, reason: _reason, note: _note.text);
          return null;
        } catch (e) {
          return mounted ? adminErrorText(this.context, e) : null;
        }
      },
    );
  }
}
