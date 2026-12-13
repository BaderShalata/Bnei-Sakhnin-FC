"use client";
import React from "react";
import {usePathname, useRouter, useSearchParams} from "next/navigation";
import {useTranslation} from "@/app/i18n/client_translation";
import {Bars3Icon, BellIcon} from "@heroicons/react/24/outline";
import {useAdminUI} from "./AdminUIContext";
import UserInHeader from "@/custom_components/website/user/UserInHeader";
import ToggleTheme from "@/custom_components/layout/Admin/ToggleTheme";

export default function AdminHeaderClient() {
    const {notifications, setMobileOpen} = useAdminUI();
    const {currentLng} = useTranslation();
    const pathname = usePathname();
    const router = useRouter();
    const search = useSearchParams();
    const languageLabel = currentLng === "heb" ? "שפה" : currentLng === "eng" ? "Language" : "اللغة";
    function changeLanguage(lng: string) {
        const path = pathname.replace(/^\/(ara|heb|eng)(?=\/|$)/, `/${lng}`);
        router.push(path + (search.toString() ? `?${search.toString()}` : ""));
    }

    return (
        <header
            className="sticky top-0 z-30 border-b border-zinc-200/60 dark:border-zinc-800/60 bg-white/80 dark:bg-zinc-950/80 backdrop-blur">
            <div className="h-14 flex items-center gap-3 px-4 sm:px-6 lg:px-8">
                {/* Mobile: open sidebar */}
                <button
                    onClick={() => setMobileOpen(true)}
                    className="lg:hidden -m-2.5 p-2.5 text-zinc-700 dark:text-zinc-200"
                    aria-label="Open sidebar"
                >
                    <Bars3Icon className="h-6 w-6"/>
                </button>

                <div className="ms-auto flex items-center gap-2">

                    <label className="flex items-center gap-2 text-sm font-semibold text-zinc-800 dark:text-zinc-100">
                        <span className="hidden sm:inline">{languageLabel}</span>
                        <select aria-label={languageLabel} value={currentLng} onChange={e => changeLanguage(e.target.value)} className="min-h-10 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-900 dark:text-white">
                            <option value="ara">العربية</option>
                            <option value="heb">עברית</option>
                            <option value="eng">English</option>
                        </select>
                    </label>
                    <ToggleTheme/>

                    {/* Notifications */}
                    <button
                        className="relative p-2 rounded-md hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60"
                        aria-label="Notifications"
                    >
                        <BellIcon className="h-6 w-6 text-zinc-700 dark:text-zinc-200"/>
                        {notifications > 0 && (
                            <span
                                className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] rounded-full text-[10px] font-bold bg-amber-500 text-white flex items-center justify-center px-1">
                {notifications}
              </span>
                        )}
                    </button>


                    {/* User menu */}
                    <UserInHeader/>
                </div>
            </div>
        </header>
    );
}
