"use client";
import React, {useEffect} from "react";
import {useSocketIOStore} from "@/store/socketIOStore";

/**
 * Automatically initializes socket.io when the app mounts in the browser.
 * Place this provider at the top of the app tree (inside Providers or a client layout).
 */
export default function SocketProvider({children}: { children: React.ReactNode }) {
    const connect = useSocketIOStore((s) => s.connect);

    useEffect(() => {
        // You can set the URL via env: NEXT_PUBLIC_SOCKET_IO_URL
        const url = process.env.NEXT_PUBLIC_SOCKET_IO_URL; // e.g., "https://api.yourdomain.com"
        connect(url ?? undefined, {
            // Customize options here (timeouts, auth, etc.)
        });
    }, [connect]);

    return <>{children}</>;
}
