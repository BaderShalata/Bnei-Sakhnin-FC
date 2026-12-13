import {AdminNavItem} from "@/custom_utils/layout/menuUtils";

export const adminNav: AdminNavItem[] = [
    {
        key: "adminDashboard",
        href: "/admin-panel/dashboard",
        icon: "home",
        exact: true
    },
    {
        key: "users",
        href: "#",
        icon: "users",
        children: [
            {
                key: "allUsers",
                href: "/admin-panel/users/list"
            },
        ],
    },
    {
        key: "communications",
        href: "#",
        children: [
            {
                key: "contactSubmissions",
                href: "/admin-panel/contacts/list"
            },
            {
                key: "newsletterSubscriptions",
                href: "/admin-panel/newsletter-subscriptions/list"
            },
        ],
    },
    {key: "slider", href: "/admin-panel/slides/list"},
    {
        key: "posts",
        href: "#",
        children: [
            {key: "postCategories", href: "/admin-panel/post-category/list"},
            {key: "posts", href: "/admin-panel/post/list"},
        ],
    },
    {key: "matches", href: "#", children: [
        {key: "matches", href: "/admin-panel/matches"},
        {key: "matchTickets", href: "/admin-panel/match-tickets"},
    ]},
    {key: "sponsorsManagement", href: "/admin-panel/sponsors", icon: "doc"},
    {key: "matchHighlight", href: "/admin-panel/match-highlight/list"},
    {key: "players", href: "/admin-panel/player/list"},
    {key: "teamManagement", href: "/admin-panel/team/list"},
    {key: "stadiums", href: "/admin-panel/stadiums/list"},
];
