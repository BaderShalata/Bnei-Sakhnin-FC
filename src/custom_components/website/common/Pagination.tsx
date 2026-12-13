"use client";
import React, {useMemo} from "react";
import Link from "next/link";
import {useTranslation} from "@/app/i18n/client_translation";

type Props = Readonly<{
    basePath: string;       // locale-aware path, e.g. /eng/blog
    currentPage: number;    // 1-based
    totalPages: number;     // >= 1
    windowSize?: number;    // how many page buttons around current
}>;

function buildHref(basePath: string, page: number): string {
    const url = new URL(basePath, "http://x"); // dummy origin to use URL API safely
    // preserve basePath only; just set ?page=
    const pathname = url.pathname; // already locale-aware
    return `${pathname}?page=${page}`;
}

export default function Pagination(
    {
        basePath,
        currentPage,
        totalPages,
        windowSize = 2,
    }: Props) {
    const {t} = useTranslation();

    const pages = useMemo(() => {
        const acc: number[] = [];
        const start = Math.max(1, currentPage - windowSize);
        const end = Math.min(totalPages, currentPage + windowSize);
        for (let i = start; i <= end; i++) acc.push(i);
        if (!acc.includes(1)) acc.unshift(1);
        if (!acc.includes(totalPages)) acc.push(totalPages);
        // dedupe and sort
        return Array.from(new Set(acc)).sort((a, b) => a - b);
    }, [currentPage, totalPages, windowSize]);

    if (totalPages <= 1) return null;

    return (
        <nav className="flex items-center justify-between" aria-label={t("pagination")}>
            {/* Summary */}
            <p className="text-sm text-gray-600 dark:text-gray-300">
                {t("page")} {currentPage} {t("of")} {totalPages}
            </p>

            {/* Controls */}
            <div className="inline-flex items-center gap-1">
                {/* Prev */}
                <Link
                    aria-label={t("previous")}
                    href={buildHref(basePath, Math.max(1, currentPage - 1))}
                    className={`px-3 py-1.5 rounded-lg border text-sm ${
                        currentPage === 1 ? "pointer-events-none opacity-50" : "hover:bg-gray-50 dark:hover:bg-zinc-800"
                    }`}
                >
                    {t("previous")}
                </Link>

                {/* Page numbers with separators when needed */}
                {pages.map((p, idx) => {
                    const prev = pages[idx - 1];
                    const showEllipsis = prev && p - prev > 1;
                    return (
                        <React.Fragment key={p}>
                            {showEllipsis && <span className="px-2">…</span>}
                            <Link
                                href={buildHref(basePath, p)}
                                aria-current={p === currentPage ? "page" : undefined}
                                className={`px-3 py-1.5 rounded-lg border text-sm ${
                                    p === currentPage
                                        ? "bg-red-600 border-red-600 text-white"
                                        : "hover:bg-gray-50 dark:hover:bg-zinc-800"
                                }`}
                            >
                                {p}
                            </Link>
                        </React.Fragment>
                    );
                })}

                {/* Next */}
                <Link
                    aria-label={t("next")}
                    href={buildHref(basePath, Math.min(totalPages, currentPage + 1))}
                    className={`px-3 py-1.5 rounded-lg border text-sm ${
                        currentPage === totalPages ? "pointer-events-none opacity-50" : "hover:bg-gray-50 dark:hover:bg-zinc-800"
                    }`}
                >
                    {t("next")}
                </Link>
            </div>
        </nav>
    );
}
