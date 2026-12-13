/**
 * The permission catalogue.
 *
 * Guards check permissions, never role names (docs/ARCHITECTURE.md §8.2). This means
 * roles can be reorganised — split, merged, renamed — without touching a single guard.
 *
 * Naming is `domain.action`. The domain prefix is what the admin UI groups by, so it must
 * match the module that owns the capability.
 *
 * Adding a permission here is not enough to make it usable: it must also be granted to a
 * role in ROLE_PERMISSIONS below and seeded. That is deliberate — a new permission
 * defaults to nobody having it.
 */
export const PERMISSIONS = {
  // Identity and access
  USER_READ: 'user.read',
  USER_UPDATE: 'user.update',
  USER_SUSPEND: 'user.suspend',
  ROLE_READ: 'role.read',
  ROLE_GRANT: 'role.grant',
  ROLE_MANAGE: 'role.manage',
  AUDIT_READ: 'audit.read',

  // Content
  ARTICLE_READ: 'article.read',
  ARTICLE_CREATE: 'article.create',
  ARTICLE_UPDATE: 'article.update',
  ARTICLE_PUBLISH: 'article.publish',
  ARTICLE_DELETE: 'article.delete',
  MEDIA_UPLOAD: 'media.upload',
  MEDIA_DELETE: 'media.delete',

  // Football
  MATCH_READ: 'match.read',
  MATCH_MANAGE: 'match.manage',
  MATCH_OPERATE: 'match.operate', // live match centre: events, lineups
  PLAYER_MANAGE: 'player.manage',
  STANDINGS_MANAGE: 'standings.manage',

  // Ticketing
  TICKET_READ: 'ticket.read',
  TICKET_MANAGE: 'ticket.manage',
  TICKET_SCAN: 'ticket.scan',
  /// Letting somebody in that the system refused. Separate from TICKET_SCAN on purpose: it is
  /// the one action at a turnstile that admits a person the system said no to, and the shared
  /// handset every steward uses should not carry it by default.
  TICKET_OVERRIDE: 'ticket.override',
  TICKET_REFUND: 'ticket.refund',
  INVENTORY_MANAGE: 'inventory.manage',

  // Commerce
  PRODUCT_MANAGE: 'product.manage',
  ORDER_READ: 'order.read',
  ORDER_FULFIL: 'order.fulfil',
  ORDER_REFUND: 'order.refund',

  // Community
  COMMUNITY_MODERATE: 'community.moderate',
  COMMUNITY_BAN: 'community.ban',

  // Operations
  NOTIFICATION_SEND: 'notification.send',
  FEATURE_FLAG_MANAGE: 'feature_flag.manage',
  CONFIG_MANAGE: 'config.manage',
  ANALYTICS_READ: 'analytics.read',
  FINANCE_READ: 'finance.read',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ALL_PERMISSIONS = Object.values(PERMISSIONS) as Permission[];

/** Which admin UI section a permission belongs to. */
export function permissionDomain(permission: Permission): string {
  const [domain] = permission.split('.');
  return domain ?? 'other';
}

export interface RoleDefinition {
  key: string;
  name: string;
  description: string;
  isSystem: boolean;
  permissions: readonly Permission[];
}

const P = PERMISSIONS;

/**
 * Reference data, not test data — these roles are seeded into every environment
 * (docs/DATABASE_ERD.md §14).
 *
 * `fan` holds no permissions at all. Ordinary supporter capabilities — reading articles,
 * buying a ticket, posting to the community — are governed by authentication and
 * ownership checks, not by grantable permissions. Giving `fan` a permission bundle would
 * blur that line and eventually let a supporter be granted staff access by accident.
 */
export const ROLE_DEFINITIONS: readonly RoleDefinition[] = [
  {
    key: 'super_admin',
    name: 'Super Administrator',
    description:
      'Unrestricted access, including role management. Should be held by very few people.',
    isSystem: true,
    permissions: ALL_PERMISSIONS,
  },
  {
    key: 'club_admin',
    name: 'Club Administrator',
    description:
      'Day-to-day administration across all domains, but cannot manage roles or permissions.',
    isSystem: true,
    permissions: ALL_PERMISSIONS.filter((p) => p !== P.ROLE_MANAGE && p !== P.ROLE_GRANT),
  },
  {
    key: 'content_editor',
    name: 'Content Editor',
    description: 'Writes and publishes articles and manages media.',
    isSystem: true,
    permissions: [
      P.ARTICLE_READ,
      P.ARTICLE_CREATE,
      P.ARTICLE_UPDATE,
      P.ARTICLE_PUBLISH,
      P.MEDIA_UPLOAD,
      P.MEDIA_DELETE,
      P.MATCH_READ,
    ],
  },
  {
    key: 'match_operator',
    name: 'Match Operator',
    description: 'Runs the live match centre on match day: events, lineups, and statistics.',
    isSystem: true,
    permissions: [P.MATCH_READ, P.MATCH_OPERATE, P.MATCH_MANAGE, P.ARTICLE_READ],
  },
  {
    key: 'ticket_manager',
    name: 'Ticket Manager',
    description: 'Manages ticket inventory, pricing, and refunds.',
    isSystem: true,
    permissions: [
      P.TICKET_READ,
      P.TICKET_MANAGE,
      P.TICKET_REFUND,
      P.TICKET_SCAN,
      // A ticket manager can override a gate; the shared steward handset cannot. Somebody
      // has to be able to do it on the night, and it should be somebody identifiable.
      P.TICKET_OVERRIDE,
      P.INVENTORY_MANAGE,
      P.MATCH_READ,
      P.FINANCE_READ,
    ],
  },
  {
    key: 'ticket_scanner',
    name: 'Ticket Scanner',
    description:
      'Stadium entry staff. Scanning only — deliberately the narrowest role, because ' +
      'these credentials live on shared devices at a turnstile.',
    isSystem: true,
    permissions: [P.TICKET_SCAN],
  },
  {
    key: 'store_manager',
    name: 'Store Manager',
    description: 'Manages products, orders, and fulfilment.',
    isSystem: true,
    permissions: [
      P.PRODUCT_MANAGE,
      P.ORDER_READ,
      P.ORDER_FULFIL,
      P.ORDER_REFUND,
      P.FINANCE_READ,
    ],
  },
  {
    key: 'community_moderator',
    name: 'Community Moderator',
    description: 'Reviews reports, hides posts, and bans users from the community.',
    isSystem: true,
    permissions: [P.COMMUNITY_MODERATE, P.COMMUNITY_BAN, P.USER_READ],
  },
  {
    key: 'support_agent',
    name: 'Support Agent',
    description:
      'Reads user, order, and ticket records to answer enquiries. Read-only by design.',
    isSystem: true,
    permissions: [P.USER_READ, P.ORDER_READ, P.TICKET_READ, P.MATCH_READ],
  },
  {
    key: 'finance_viewer',
    name: 'Finance Viewer',
    description: 'Reads financial and analytics reporting. No write access anywhere.',
    isSystem: true,
    permissions: [P.FINANCE_READ, P.ANALYTICS_READ, P.ORDER_READ],
  },
  {
    key: 'fan',
    name: 'Supporter',
    description:
      'The default role for every registered supporter. Holds no admin permissions.',
    isSystem: true,
    permissions: [],
  },
] as const;

export const DEFAULT_USER_ROLE = 'fan';
