import Link from "next/link";
import {ChevronDownIcon} from "@heroicons/react/24/outline";
import {useTranslation} from "@/app/i18n/client_translation";
import {
    LinkIcon,
    HomeIcon,
    UsersIcon,
    BellAlertIcon,
    Cog6ToothIcon,
    DocumentTextIcon,
} from "@heroicons/react/24/outline";
import clsx from "clsx";
import React, {ComponentType, JSX, SVGProps} from "react";
import {AdminNavItem, isSelfActive, isAnyChildActive} from "@/custom_utils/layout/menuUtils";
import {pathBase} from "@/custom_utils/urlUtils";

const IconMap: Record<NonNullable<AdminNavItem["icon"]>, React.ComponentType<React.SVGProps<SVGSVGElement>>> = {
    home: HomeIcon,
    users: UsersIcon,
    bell: BellAlertIcon,
    cog: Cog6ToothIcon,
    doc: DocumentTextIcon,
};
const getIcon = (name?: AdminNavItem["icon"]) => (name ? IconMap[name] : LinkIcon);

export default function MenuNode(
    {
        item,
        badges,
        expanded,
        setExpanded,
        currentPath,
    }: {
        item: AdminNavItem;
        badges: Record<string, number | undefined>;
        expanded: string[];
        setExpanded: React.Dispatch<React.SetStateAction<string[]>>;
        currentPath: string;
    }): JSX.Element {
    const {t, currentLng} = useTranslation();
    const open = expanded.includes(item.key);
    const hasChildren = !!item.children?.length;
    const Icon: ComponentType<SVGProps<SVGSVGElement>> = getIcon(item.icon);

    const selfActive = isSelfActive(item, currentPath);
    const branchActive = !selfActive && isAnyChildActive(item, currentPath);

    const toggle = () => {
        if (hasChildren) {
            setExpanded((prev) => (open ? prev.filter((k) => k !== item.key) : [...prev, item.key]));
        }
    };

    const content: JSX.Element = (
        <div
            className={clsx(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium",
                selfActive
                    ? "bg-red-500 text-white shadow"
                    : branchActive
                        ? "bg-red-500/10 dark:bg-red-400/10 text-zinc-800 dark:text-zinc-100 hover:bg-red-500/15 dark:hover:bg-red-400/15"
                        : "text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60"
            )}
            aria-current={selfActive ? "page" : undefined}
        >
            {Icon && (
                <Icon
                    className={clsx(
                        "h-5 w-5",
                        selfActive ? "text-white" : branchActive ? "text-red-500 dark:text-red-400" : "text-zinc-400"
                    )}
                    aria-hidden="true"
                />
            )}

            <span className="flex-1 text-start truncate">{t(item.labelKey ?? item.key)}</span>

            {item.badgeKey && (badges?.[item.badgeKey] ?? 0) > 0 && (
                <span
                    className={clsx(
                        "ms-2 inline-flex items-center justify-center min-w-[1.25rem] px-2 h-5 text-[11px] rounded-full font-bold",
                        selfActive
                            ? "bg-white/20 text-white"
                            : branchActive
                                ? "bg-red-500/15 text-red-700 dark:bg-red-400/15 dark:text-red-200"
                                : "bg-red-500 text-white"
                    )}
                >
          {badges?.[item.badgeKey]}
        </span>
            )}

            {hasChildren && (
                <ChevronDownIcon
                    className={clsx(
                        "h-4 w-4 transition-transform",
                        open ? "rotate-180" : "rotate-0",
                        selfActive ? "text-white" : branchActive ? "text-red-500 dark:text-red-400" : "text-zinc-400"
                    )}
                    aria-hidden="true"
                />
            )}
        </div>
    );

    return (
        <li>
            {item.href && item.href !== "#" ? (
                <Link href={pathBase(item.href, currentLng)} className="block">
                    {content}
                </Link>
            ) : (
                <button type="button" className="w-full text-start" onClick={toggle} aria-expanded={open}
                        aria-controls={`sub-${item.key}`}>
                    {content}
                </button>
            )}

            {hasChildren && (
                <div
                    id={`sub-${item.key}`}
                    className={clsx(
                        "overflow-hidden ps-4",
                        open ? "max-h-[1000px] mt-2 transition-[max-height] duration-300 ease-in" : "max-h-0 transition-[max-height] duration-300 ease-out"
                    )}
                >
                    <ul className="space-y-1">
                        {item.children!.map((c) => (
                            <MenuNode
                                key={c.key}
                                item={c}
                                badges={badges}
                                expanded={expanded}
                                setExpanded={setExpanded}
                                currentPath={currentPath}
                            />
                        ))}
                    </ul>
                </div>
            )}
        </li>
    );
}
