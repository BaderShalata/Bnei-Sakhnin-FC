"use client";
import {useEffect, useState} from "react";
import {FAVORITE_DARK_THEME_KEY} from "@/constants";
import {getCookies, setCookies} from "@/actions/cookiesActions";

const useDarkThemePreference = () => {
    const [isDarkTheme, setIsDarkTheme] = useState<boolean | null>(null); // Avoid hydration mismatch

    useEffect(() => {
        if (typeof window === "undefined") return; // Ensure this runs only on the client

        const root = document.documentElement;
        const prefersDarkTheme = window.matchMedia("(prefers-color-scheme: dark)").matches;

        getCookies(FAVORITE_DARK_THEME_KEY).then((storedValue) => {
            const theme = storedValue !== null ? storedValue === "true" : prefersDarkTheme;
            setIsDarkTheme(theme);
            root.setAttribute("data-theme", theme ? "dark" : "light");
        });
    }, []);

    useEffect(() => {
        if (isDarkTheme === null) return; // Prevent flickering before theme is determined
        document.documentElement.setAttribute("data-theme", isDarkTheme ? "dark" : "light");
        setCookies("/", FAVORITE_DARK_THEME_KEY, String(isDarkTheme)).then();
    }, [isDarkTheme]);

    const toggleTheme = () => {
        if (isDarkTheme === null) return; // Prevent toggling before theme is set
        setIsDarkTheme(!isDarkTheme);
    };

    return {isDarkTheme, toggleTheme};
};

export default useDarkThemePreference;
