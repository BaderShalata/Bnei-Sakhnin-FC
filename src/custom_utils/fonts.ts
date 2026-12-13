import {Tajawal, Inter, Assistant} from "next/font/google";

export const arabicFont = Tajawal({
    weight: ["400", "500", "700", "800"],
    subsets: ["arabic"],
    variable: "--font-arabic",
    display: "swap",
    preload: false
});

export const englishFont = Inter({
    weight: "variable",
    subsets: ["latin"],
    variable: "--font-english",
    display: "swap",
    preload: false
});

export const hebrewFont = Assistant({
    weight: ["400", "500", "600", "700", "800"],
    subsets: ["hebrew"],
    variable: "--font-hebrew",
    display: "swap",
    preload: false
});

export function fontClassFor(langCode: string): string {
    switch (langCode) {
        case "ara":
            return "font-arabic";
        case "heb":
            return "font-hebrew";
        default:
            return "font-english";
    }
}

export function fontVarFor(langCode: string): string {
    switch (langCode) {
        case "ara":
            return arabicFont.variable;
        case "heb":
            return hebrewFont.variable;
        default:
            return englishFont.variable;
    }
}
