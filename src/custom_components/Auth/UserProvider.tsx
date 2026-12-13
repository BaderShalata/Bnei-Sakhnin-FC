"use client";
import React, {PropsWithChildren, useEffect} from "react";
import {User} from "@nextjs-shared/shared";
import type {UserModel} from "@nextjs-shared/shared";
import {useUserStore} from "@nextjs-shared/shared";

type UserProviderProps = PropsWithChildren<{
    params: {
        userModel?: UserModel | null;
    };
}>;

export default function UserProvider({children, params}: UserProviderProps) {
    const setUser = useUserStore((s) => s.setUser);
    const {clearUser} = useUserStore();

    // Initialize the store immediately on mount/hydration
    useEffect(() => {
        if (params.userModel) {
            setUser(new User(params.userModel));
        } else {
            clearUser();
        }
    }, [params.userModel, setUser, clearUser]);

    return <>{children}</>;
}
