"use client";
import React from "react";
import SocketProvider from "@/custom_components/Providers/SocketProvider";

export default function Providers({children}: { children: React.ReactNode }) {
    return (
        <SocketProvider>
            {children}
        </SocketProvider>
    );
}
