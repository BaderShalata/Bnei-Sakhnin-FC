import React, {SVGProps} from "react";

export type MinimalUser = {
    id: string;
    name?: string | null;
    email?: string | null;
    imageUrl?: string | null;
};

export type IconType = React.ComponentType<SVGProps<SVGSVGElement>>;

export type AdminNavItem = {
    key: string;                 // i18n key (e.g., "dashboard")
    labelKey?: string;           // optional, defaults to key
    href?: string;               // if omitted => acts as a group header
    icon?: IconType;
    badgeKey?: string;           // key into the badges map
    exact?: boolean;             // exact path match
    match?: string[];            // additional paths to consider active
    permissions?: string[];
    children?: AdminNavItem[];
};

export type BadgeChangeEvent = { key: string; count?: number };

export interface ServerToClientEvents {
    "admin-navigation-menu-badge-changes": (data: BadgeChangeEvent) => void;
}

export type ClientToServerEvents = object;
