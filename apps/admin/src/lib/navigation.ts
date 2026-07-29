/**
 * Admin navigation, filtered by permission.
 *
 * Hiding a link is a convenience for the operator, not a security control
 * (docs/ARCHITECTURE.md §5). Every route behind these links independently verifies the
 * same permission, and so does the API endpoint behind that. Someone who types the URL
 * directly gets a refusal, not a page.
 */
export interface NavItem {
  href: string;
  labelKey: string;
  /** Undefined means every authenticated staff member may see it. */
  permission?: string;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { href: '/', labelKey: 'Overview' },
  { href: '/content', labelKey: 'Content', permission: 'article.read' },
  { href: '/matches', labelKey: 'Matches', permission: 'match.read' },
  { href: '/squad', labelKey: 'Squad', permission: 'player.manage' },
  // Same permission as the squad: whoever maintains the players maintains the
  // coaching staff, and the API guards both routes with player.manage.
  { href: '/staff', labelKey: 'Staff', permission: 'player.manage' },
  { href: '/tickets', labelKey: 'Tickets', permission: 'ticket.read' },
  { href: '/store', labelKey: 'Store', permission: 'order.read' },
  { href: '/community', labelKey: 'Community', permission: 'community.moderate' },
  { href: '/users', labelKey: 'Users', permission: 'user.read' },
  { href: '/audit', labelKey: 'Audit log', permission: 'audit.read' },
  { href: '/flags', labelKey: 'Feature flags', permission: 'feature_flag.manage' },
];

export function visibleNavItems(permissions: readonly string[]): NavItem[] {
  return NAV_ITEMS.filter((item) => !item.permission || permissions.includes(item.permission));
}
