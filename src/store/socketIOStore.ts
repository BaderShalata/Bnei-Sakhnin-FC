"use client";
import {create} from "zustand";
import {io, Socket, ManagerOptions, SocketOptions} from "socket.io-client";
import {ClientToServerEvents, ServerToClientEvents} from "@/custom_models/layout/menuModels";

type SIO = Socket<ServerToClientEvents, ClientToServerEvents>;

type SocketIOStoreModel = {
    socket: SIO | null;
    connected: boolean;
    setSocket: (socket: SIO | null) => void;
    connect: (url?: string, opts?: Partial<ManagerOptions & SocketOptions>) => void;
    disconnect: () => void;
};

// Keep a Singleton instance to prevent multiple connections in React Strict Mode
let socketSingleton: SIO | null = null;

export const useSocketIOStore = create<SocketIOStoreModel>((set, get) => ({
    socket: null,
    connected: false,

    setSocket: (socket) => set({socket}),

    connect: (url, opts) => {
        if (typeof window === "undefined") return; // SSR guard
        if (socketSingleton?.connected) {
            // Already exists and connected
            set({socket: socketSingleton, connected: true});
            return;
        }
        if (!socketSingleton) {
            // By default, uses the same origin if no URL is provided
            socketSingleton = io(url ?? undefined, {
                path: "/socket.io", // Change this if you have a custom path
                transports: ["websocket"],
                withCredentials: true,
                reconnection: true,
                reconnectionAttempts: Infinity,
                reconnectionDelay: 800,
                ...opts,
            }) as SIO;

            // Connection state events
            socketSingleton.on("connect", () => set({connected: true}));
            socketSingleton.on("disconnect", () => set({connected: false}));
            socketSingleton.on("connect_error", () => set({connected: false}));
        }

        set({socket: socketSingleton, connected: socketSingleton.connected});
    },

    disconnect: () => {
        const s = get().socket ?? socketSingleton;
        if (s) {
            s.disconnect();
            s.removeAllListeners();
        }
        socketSingleton = null;
        set({socket: null, connected: false});
    },
}));
