// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sakhnin_tokens/sakhnin_tokens.dart';

import '../../../core/api/api_exception.dart';
import '../../../design_system/app_theme.dart';
import '../../../design_system/state_views.dart';
import '../../../l10n/app_localizations.dart';
import 'admin_common.dart';

/// The body of an admin list, in all four states the app's screens ship: loading, empty,
/// failed (or offline), and the rows — with pull to refresh on every one of them.
class AdminListBody<T> extends StatelessWidget {
  const AdminListBody({
    super.key,
    required this.items,
    required this.onRefresh,
    required this.emptyMessage,
    required this.itemBuilder,
    this.header,
  });

  final AsyncValue<List<T>> items;
  final Future<void> Function() onRefresh;
  final String emptyMessage;
  final Widget Function(BuildContext context, T item) itemBuilder;

  /// Above the rows, and above the empty message — a note about the whole list.
  final Widget? header;

  @override
  Widget build(BuildContext context) {
    final safe = MediaQuery.paddingOf(context);
    // Clear of the floating button at the end, so the last row can be tapped.
    final padding = EdgeInsets.fromLTRB(
      SakhninTokens.space4 + safe.left,
      SakhninTokens.space4,
      SakhninTokens.space4 + safe.right,
      SakhninTokens.space20 + safe.bottom,
    );

    Widget single(Widget child, {Widget? header}) => ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: padding,
      children: [
        if (header != null) ...[
          header,
          const SizedBox(height: SakhninTokens.space3),
        ],
        child,
      ],
    );

    return RefreshIndicator(
      onRefresh: onRefresh,
      child: items.when(
        skipLoadingOnRefresh: true,
        loading: () => single(const LoadingView(height: 160)),
        error: (error, _) => single(
          error is ApiException && error.code == ApiErrorCode.offline
              ? OfflineView(onRetry: onRefresh)
              : ErrorView(
                  onRetry: onRefresh,
                  message: adminErrorText(context, error),
                ),
        ),
        data: (rows) {
          final head = header;
          if (rows.isEmpty) {
            return single(EmptyView(message: emptyMessage), header: head);
          }
          final offset = head == null ? 0 : 1;
          return ListView.separated(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: padding,
            itemCount: rows.length + offset,
            separatorBuilder: (_, i) => SizedBox(
              height: i == 0 && head != null
                  ? SakhninTokens.space3
                  : SakhninTokens.space2,
            ),
            itemBuilder: (context, i) =>
                i < offset ? head! : itemBuilder(context, rows[i - offset]),
          );
        },
      ),
    );
  }
}

/// One row of an admin list: a picture or icon, a title, a line of detail, the status.
class AdminRow extends StatelessWidget {
  const AdminRow({
    super.key,
    required this.title,
    required this.status,
    required this.onTap,
    this.subtitle,
    this.imageUrl,
    this.icon = Icons.article_outlined,
    this.featured = false,
    this.onDelete,
  });

  final String title;
  final String? subtitle;
  final String status;
  final String? imageUrl;
  final IconData icon;
  final bool featured;
  final VoidCallback onTap;

  /// Shows a delete button on the row, for an account allowed to delete. The callback
  /// asks first ([deleteWithConfirmation]); the row only offers the way in.
  final VoidCallback? onDelete;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colours = SakhninColours.of(context);
    const side = 56.0;

    final leading = ClipRRect(
      borderRadius: BorderRadius.circular(SakhninTokens.radiusSm),
      child: SizedBox.square(
        dimension: side,
        child: ColoredBox(
          color: theme.colorScheme.surfaceContainerHighest,
          child: imageUrl == null
              ? Icon(icon, color: colours.onSurfaceMuted)
              : Image.network(
                  imageUrl!,
                  fit: BoxFit.cover,
                  // A decorative thumbnail: the title beside it says what it is.
                  excludeFromSemantics: true,
                  errorBuilder: (_, _, _) =>
                      Icon(icon, color: colours.onSurfaceMuted),
                ),
        ),
      ),
    );

    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(SakhninTokens.space3),
          child: Row(
            children: [
              leading,
              const SizedBox(width: SakhninTokens.space3),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: theme.textTheme.titleSmall,
                    ),
                    if (subtitle != null) ...[
                      const SizedBox(height: SakhninTokens.space1),
                      Text(
                        subtitle!,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: theme.textTheme.bodySmall?.copyWith(
                          color: colours.onSurfaceMuted,
                        ),
                      ),
                    ],
                    const SizedBox(height: SakhninTokens.space2),
                    Row(
                      children: [
                        StatusPill(status: status),
                        if (featured) ...[
                          const SizedBox(width: SakhninTokens.space2),
                          Icon(
                            Icons.star,
                            size: SakhninTokens.iconSm,
                            color: colours.warning,
                          ),
                        ],
                      ],
                    ),
                  ],
                ),
              ),
              if (onDelete != null)
                IconButton(
                  tooltip: AppLocalizations.of(context)!.adminDelete,
                  onPressed: onDelete,
                  icon: Icon(
                    Icons.delete_outline,
                    color: theme.colorScheme.error,
                  ),
                )
              else
                Icon(
                  Icons.chevron_right,
                  size: SakhninTokens.iconSm,
                  color: colours.onSurfaceMuted,
                ),
            ],
          ),
        ),
      ),
    );
  }
}
