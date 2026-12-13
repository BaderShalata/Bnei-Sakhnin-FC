"use client";
import React, {JSX} from "react";
import {BsFillSunFill, BsMoonStarsFill} from "react-icons/bs";
import useDarkThemePreference from "@/custom_hooks/theme/useDarkThemePreference";

type Props = {
    /** Render as a floating action button (RTL/LTR aware via start) */
    asFab?: boolean;
    /** Extra classes */
    className?: string;
    /** Icon size in px */
    iconSize?: number;
    /** Button label when current theme is light */
    titleWhenLight?: string;
    /** Button label when current theme is dark */
    titleWhenDark?: string;
    /** If true, render a placeholder until theme is resolved to avoid flicker */
    placeholderUntilReady?: boolean;
};

export default function ToggleTheme(
    {
        asFab = false,
        className = "",
        iconSize = 24,
        titleWhenLight = "Switch to dark theme",
        titleWhenDark = "Switch to light theme",
        placeholderUntilReady = true,
    }: Props): JSX.Element {
    const {isDarkTheme, toggleTheme} = useDarkThemePreference();

    const ready = isDarkTheme !== null;
    const label = isDarkTheme ? titleWhenDark : titleWhenLight;

    // Keep layout stable until theme is resolved (prevents hydration/flicker)
    if (!ready && placeholderUntilReady) {
        return (
            <span
                aria-hidden="true"
                className={[
                    "inline-block w-10 h-10 rounded-full",
                    asFab ? "fixed bottom-5 start-5 z-10" : "",
                    className,
                ].join(" ")}
            />
        );
    }

    return (
        <button
            type="button"
            onClick={ready ? toggleTheme : undefined}
            disabled={!ready}
            aria-pressed={!!isDarkTheme}
            aria-label={label}
            title={label}
            className={[
                // layout
                "group relative inline-flex w-10 h-10 items-center justify-center rounded-full",
                asFab ? "fixed bottom-5 start-5 z-10" : "",
                // surface + text (works with data-theme when Tailwind darkMode is configured, see note below)
                "bg-gray-100 text-gray-900 hover:bg-gray-200",
                "dark:bg-gray-900 dark:text-yellow-400 hover:dark:bg-gray-800",
                // focus ring
                "shadow-sm ring-1 ring-black/5 dark:ring-white/10",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500",
                "focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-950",
                // transitions
                "motion-safe:transition-colors",
                // disabled state
                !ready ? "opacity-50 cursor-not-allowed" : "",
                className,
            ].join(" ")}
        >
            {/* Icon crossfade without layout shift */}
            <span className="relative inline-block" aria-hidden="true">
        <BsMoonStarsFill
            size={iconSize}
            className={[
                "absolute inset-0",
                "motion-safe:transition-all motion-safe:duration-200",
                isDarkTheme ? "opacity-100 scale-100 rotate-0" : "opacity-0 scale-75 -rotate-90",
            ].join(" ")}
        />
        <BsFillSunFill
            size={iconSize}
            className={[
                "relative",
                "motion-safe:transition-all motion-safe:duration-200",
                !isDarkTheme ? "opacity-100 scale-100 rotate-0" : "opacity-0 scale-75 rotate-90",
            ].join(" ")}
        />
      </span>
            <span className="sr-only">{label}</span>
        </button>
    );
}
