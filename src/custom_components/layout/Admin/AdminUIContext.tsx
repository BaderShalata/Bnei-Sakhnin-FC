"use client";
import React, {createContext, useContext, useEffect, useMemo, useState} from "react";
import {useSocketIOStore} from "@/store/socketIOStore";
export type BadgeMap = Record<string, number | undefined>;
export type BadgeModel = { key: string; count?: number };

type AdminUIState = {
    mobileOpen: boolean;
    setMobileOpen: (v: boolean) => void;
    badges: BadgeMap;
    notifications: number;
};

const AdminUIContext = createContext<AdminUIState | null>(null);

export function AdminUIProvider({children}: { children: React.ReactNode }) {
    const [mobileOpen, setMobileOpen] = useState(false);
    const [badges, setBadges] = useState<BadgeMap>({});
    const {socket} = useSocketIOStore();

    useEffect(() => {
        if (!socket) return;

        const handler = (data: BadgeModel) => {
            if (!data?.key) return;
            setBadges(prev => ({
                ...prev,
                [data.key]: typeof data.count === "number" ? data.count : (prev[data.key] ?? 0),
            }));
        };

        socket.on("admin-navigation-menu-badge-changes", handler);
        return () => {
            socket.off("admin-navigation-menu-badge-changes", handler);
        };
    }, [socket]);

    const notifications: number = useMemo(() => {
        return Object.values(badges).reduce<number>((sum, v) => sum + (v ?? 0), 0);
    }, [badges]);


    return (
        <AdminUIContext.Provider value={{mobileOpen, setMobileOpen, badges, notifications}}>
            {children}
        </AdminUIContext.Provider>
    );
}

export function useAdminUI(): AdminUIState {
    const ctx: AdminUIState | null = useContext(AdminUIContext);
    if (!ctx) throw new Error("useAdminUI must be used within AdminUIProvider");
    return ctx;
}
