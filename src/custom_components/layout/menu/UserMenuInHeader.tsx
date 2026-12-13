"use client";

import React, {
    JSX,
    useEffect,
    useMemo,
    useRef,
    useState,
    RefObject,
    CSSProperties,
} from "react";
import {usePathname, useRouter} from "next/navigation";
import Link from "next/link";
import {
    ChevronDownIcon,
    HomeIcon,
    ArrowRightIcon,
} from "@heroicons/react/24/outline";
import {AppRouterInstance} from "next/dist/shared/lib/app-router-context.shared-runtime";
import {UserAvatar} from "@/custom_components/layout/menu/UserAvatar";
import {useUserStore} from "@nextjs-shared/shared";
import {fetchUtil} from "@/custom_utils/fetchUtils/fetchUtil.client";
import {useTranslation} from "@/app/i18n/client_translation";
import {pathBase} from "@/custom_utils/urlUtils";
import {User} from "@nextjs-shared/shared";
import {getStringFromMultiLangValueByLang} from "@nextjs-shared/shared";

export function UserMenu({user}: { user: User }): JSX.Element {
    const {t, currentLng} = useTranslation();
    const {clearUser} = useUserStore();
    const [open, setOpen] = useState(false);
    const [menuStyle, setMenuStyle] = useState<CSSProperties>({});
    const buttonRef: RefObject<HTMLButtonElement | null> = useRef(null);
    const menuRef: RefObject<HTMLDivElement | null> = useRef(null);
    const router: AppRouterInstance = useRouter();
    const pathname: string = usePathname();

    const initials = useMemo(() => {
        const base =
            getStringFromMultiLangValueByLang(user.userModel.firstName, currentLng) ||
            user.userModel.email ||
            "U";
        const parts = base.trim().split(/\s+/).slice(0, 2);
        return parts.map((p) => p[0]?.toUpperCase() ?? "").join("") || "U";
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Close on outside click & Escape
    useEffect(() => {
        if (!open) return;

        const closeIfOutside = (e: Event) => {
            const t = e.target as Node;
            if (!menuRef.current || !buttonRef.current) return;
            if (!menuRef.current.contains(t) && !buttonRef.current.contains(t)) {
                setOpen(false);
            }
        };
        const onEsc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);

        const captureOpts: AddEventListenerOptions = {capture: true};
        const touchOpts: AddEventListenerOptions = {capture: true, passive: true};

        document.addEventListener("pointerdown", closeIfOutside, captureOpts);
        document.addEventListener("touchstart", closeIfOutside, touchOpts);
        document.addEventListener("keydown", onEsc);

        return () => {
            document.removeEventListener("pointerdown", closeIfOutside, captureOpts);
            document.removeEventListener("touchstart", closeIfOutside, captureOpts);
            document.removeEventListener("keydown", onEsc);
        };
    }, [open]);

    // Fixed positioning with safe margins
    useEffect(() => {
        if (!open) return;

        const margin = 8;

        const place = () => {
            const btn = buttonRef.current;
            const menu = menuRef.current;
            if (!btn || !menu) return;

            const r = btn.getBoundingClientRect();

            const prevVis = menu.style.visibility;
            const prevDisp = menu.style.display;
            menu.style.visibility = "hidden";
            menu.style.display = "block";
            const menuWidth = menu.offsetWidth || 0;
            const menuHeight = menu.offsetHeight || 0;
            menu.style.display = prevDisp;
            menu.style.visibility = prevVis;

            const vw = window.innerWidth;
            const vh = window.innerHeight;

            let left = r.right - menuWidth; // right-align to the trigger
            left = Math.min(Math.max(left, margin), vw - menuWidth - margin);

            let top = r.bottom + margin;
            if (top + menuHeight > vh - margin) {
                top = Math.max(margin, r.top - menuHeight - margin);
            }

            setMenuStyle({left, top});
        };

        place();
        const onReflow = () => place();
        window.addEventListener("resize", onReflow);
        window.addEventListener("scroll", onReflow, true);
        return () => {
            window.removeEventListener("resize", onReflow);
            window.removeEventListener("scroll", onReflow, true);
        };
    }, [open]);

    // Focus first item when opening
    useEffect(() => {
        if (!open) return;
        menuRef.current
            ?.querySelector<HTMLElement>('[data-menu-item="true"]')
            ?.focus();
    }, [open]);

    async function handleSignOut() {
        try {
            await fetchUtil({path: "/api/auth/sign-out"});
        } finally {
            setOpen(false);
            clearUser();
            if (pathname?.startsWith("/dashboard")) router.push("/");
            router.refresh();
        }
    }

    const items: Array<
        | { type: "link"; href: string; label: string; icon: JSX.Element }
        | { type: "action"; onClick: () => void; label: string; icon: JSX.Element }
        | { type: "separator" }
    > = [
        {
            type: "link",
            href: pathBase("/admin-panel/dashboard", currentLng),
            label: t("adminDashboard"),
            icon: <HomeIcon className="h-4 w-4"/>,
        },
        {type: "separator"},
        {
            type: "action",
            onClick: handleSignOut,
            label: t("signOut"),
            icon: <ArrowRightIcon className="h-4 w-4"/>,
        },
    ];

    return (
        <div className="relative shrink-0">
            <button
                ref={buttonRef}
                type="button"
                aria-haspopup="menu"
                aria-expanded={open}
                onClick={() => setOpen((v) => !v)}
                className="inline-flex items-center gap-1 rounded-full border border-zinc-200/70 dark:border-zinc-800/70 bg-white dark:bg-zinc-900 px-1.5 py-1 shadow-sm hover:shadow transition"
            >
                <UserAvatar
                    imageUrl={user.userModel.thumpUrl}
                    initials={initials}
                    size={28}
                />
                <ChevronDownIcon
                    className={`h-4 w-4 text-zinc-500 transition ${open ? "rotate-180" : ""}`}
                />
            </button>

            {/* Overlay */}
            {open && (
                <button
                    type="button"
                    aria-label="Close user menu"
                    onClick={() => setOpen(false)}
                    className="fixed inset-0 z-40 cursor-default bg-transparent"
                />
            )}

            {/* Dropdown */}
            {open && (
                <div
                    ref={menuRef}
                    role="menu"
                    aria-label="User menu"
                    style={menuStyle}
                    className="fixed z-50 w-[min(92vw,22rem)] sm:w-56 rounded-2xl border border-zinc-200/70 dark:border-zinc-800/70 bg-white dark:bg-zinc-900 shadow-[0_10px_40px_-10px_rgba(0,0,0,0.45)]"
                >
                    {/* Header */}
                    <div className="px-3 py-3 border-b border-zinc-200/70 dark:border-zinc-800/70">
                        <div className="flex items-center gap-3">
                            <UserAvatar
                                imageUrl={user.userModel.thumpUrl}
                                initials={initials}
                                size={36}
                            />
                            <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                                    {getStringFromMultiLangValueByLang(
                                        user.userModel.firstName,
                                        currentLng
                                    ) ?? "User"}
                                </p>
                                <p className="truncate text-xs text-zinc-500">
                                    {user.userModel.email ?? ""}
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Items */}
                    <ul className="py-1.5">
                        {items.map((it, idx) =>
                            it.type === "separator" ? (
                                <li
                                    key={`sep-${idx}`}
                                    className="my-1 border-t border-zinc-200/70 dark:border-zinc-800/70"
                                />
                            ) : it.type === "link" ? (
                                <li key={it.href}>
                                    <Link
                                        href={it.href}
                                        role="menuitem"
                                        data-menu-item="true"
                                        tabIndex={0}
                                        onClick={() => setOpen(false)}
                                        className="flex items-center gap-2 px-3 py-2 text-sm text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800/70 focus:outline-none focus:bg-red-50 dark:focus:bg-red-500/10 rounded-md mx-1"
                                    >
                                        {it.icon}
                                        <span>{it.label}</span>
                                    </Link>
                                </li>
                            ) : (
                                <li key={`act-${idx}`}>
                                    <button
                                        type="button"
                                        role="menuitem"
                                        data-menu-item="true"
                                        tabIndex={0}
                                        onClick={it.onClick}
                                        className="w-full text-left flex items-center gap-2 px-3 py-2 text-sm text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800/70 focus:outline-none focus:bg-red-50 dark:focus:bg-red-500/10 rounded-md mx-1"
                                    >
                                        {it.icon}
                                        <span>{it.label}</span>
                                    </button>
                                </li>
                            )
                        )}
                    </ul>
                </div>
            )}
        </div>
    );
}

