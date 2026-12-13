"use client";
import type {JSX} from "react";
import {useTranslation} from "@/app/i18n/client_translation";
import {
    UserIcon,
} from "@heroicons/react/24/outline";
import {useSignInModal} from "@/custom_hooks/auth/useSignInModal";
import {useUserStore} from "@nextjs-shared/shared";
import {UserMenu} from "@/custom_components/layout/menu/UserMenuInHeader";
import LoaderCircle from "@/custom_components/layout/loader/LoaderCircle";

/**
 * Header user entry point:
 * - Shows "sign in" icon when no user.
 * - Shows user menu when authenticated.
 */
export default function UserInHeader(): JSX.Element {
    const {currentLng} = useTranslation();
    const signInLabel = currentLng === "ara" ? "دخول / تسجيل" : currentLng === "heb" ? "כניסה / הרשמה" : "Sign in / Register";
    const {user, isInitialized} = useUserStore();
    const {openModal: openSignInModal} = useSignInModal();

    // Avoid layout shift while store initializes
    if (!isInitialized) return <LoaderCircle />;

    if (!user) {
        return (
            <button
                onClick={openSignInModal}
                aria-label={signInLabel}
                className="club-account-button"
            >
                <UserIcon aria-hidden="true"/><span>{signInLabel}</span>
            </button>
        );
    }

    return <UserMenu user={user}/>;
}


