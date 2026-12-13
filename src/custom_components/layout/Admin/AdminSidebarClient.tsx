"use client";
import React, {useEffect, useRef, useState, JSX} from "react";
import {usePathname} from "next/navigation";
import clsx from "clsx";
import {useTranslation} from "@/app/i18n/client_translation";
import {useAdminUI} from "./AdminUIContext";
import MenuNode from "@/custom_components/layout/Admin/MenuNode";
import {AdminNavItem, findActiveKeys} from "@/custom_utils/layout/menuUtils";

export default function AdminSidebarClient(
    {
        menu,
        className,
    }: {
        menu: AdminNavItem[];
        className?: string;
    }): JSX.Element {
    const path = usePathname();
    const {t} = useTranslation();
    const {badges, mobileOpen, setMobileOpen} = useAdminUI();
    const [expanded, setExpanded] = useState<string[]>([]);
    const overlayRef = useRef<HTMLDivElement | null>(null);
    const panelRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        setExpanded(Array.from(new Set(findActiveKeys(menu, path))));
    }, [menu, path]);

    useEffect(() => {
        if (mobileOpen) setMobileOpen(false);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [path]);

    useEffect(() => {
        if (!mobileOpen) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") setMobileOpen(false);
        };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [mobileOpen, setMobileOpen]);

    const sideWidth = "w-[85vw] max-w-[24rem] lg:w-72";

    const rail: JSX.Element = (
        <aside
            className={clsx(
                "flex min-h-screen flex-col bg-zinc-100 dark:bg-zinc-950 border-e border-zinc-200/70 dark:border-zinc-800/70",
                sideWidth
            )}
        >
            <div className="h-14 shrink-0 flex items-center px-4 border-b border-zinc-200/60 dark:border-zinc-800/60">
        <span className="text-sm font-semibold text-zinc-700 dark:text-zinc-200">
          {t("adminDashboard")}
        </span>
            </div>
            <nav className="flex-1 overflow-y-auto p-3">
                <ul className="space-y-2">
                    {menu.map((item) => (
                        <MenuNode
                            key={item.key}
                            item={item}
                            badges={badges}
                            expanded={expanded}
                            setExpanded={setExpanded}
                            currentPath={path}
                        />
                    ))}
                </ul>
            </nav>
        </aside>
    );

    return (
        <>
            {/* Desktop (fixed at inline start) */}
            <div
                className={clsx(
                    "hidden lg:flex fixed inset-y-0 start-0 z-30",
                    className
                )}
            >
                {rail}
            </div>

            {/* Mobile off-canvas */}
            <div
                ref={overlayRef}
                onMouseDown={(e) => {
                    if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
                        setMobileOpen(false);
                    }
                }}
                className={clsx(
                    "lg:hidden fixed inset-0 z-50 transition",
                    mobileOpen ? "opacity-100" : "pointer-events-none opacity-0"
                )}
                aria-hidden={!mobileOpen}
            >
                <div className={clsx("absolute inset-0 bg-black/50", mobileOpen ? "opacity-100" : "opacity-0")}/>
                <div
                    ref={panelRef}
                    className={clsx(
                        "absolute inset-y-0 start-0 flex",
                        sideWidth,
                        "transform transition-transform duration-300",
                        mobileOpen
                            ? "translate-x-0"
                            : "ltr:-translate-x-full rtl:translate-x-full"
                    )}
                    role="dialog"
                    aria-modal="true"
                >
                    {rail}
                </div>
            </div>
        </>
    );
}
