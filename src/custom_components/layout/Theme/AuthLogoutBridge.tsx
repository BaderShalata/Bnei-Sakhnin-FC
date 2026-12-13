"use client";

import {JSX, useEffect} from "react";
import {useRouter, usePathname} from "next/navigation";
import {useUserStore} from "@nextjs-shared/shared";

/**
 * Client-only bridge that listens for logout signals emitted by fetchUtil.forceLogout():
 *  - window "auth:logout" custom event (same tab)
 *  - storage "auth:logout" key change (cross-tab)
 */
export default function AuthLogoutBridge(): JSX.Element | null {
    const router = useRouter();
    const pathname = usePathname();
    const {clearUser} = useUserStore();

    useEffect(() => {
        const onLogout = () => {
            clearUser();
            if (pathname?.startsWith("/dashboard")) {
                router.push("/");
            }
            router.refresh();
        };
        const onStorage = (e: StorageEvent) => {
            if (e.key === "auth:logout") onLogout();
        };

        window.addEventListener("auth:logout", onLogout as EventListener);
        window.addEventListener("storage", onStorage);
        return () => {
            window.removeEventListener("auth:logout", onLogout as EventListener);
            window.removeEventListener("storage", onStorage);
        };
    }, [router, clearUser, pathname]);

    return null;
}
