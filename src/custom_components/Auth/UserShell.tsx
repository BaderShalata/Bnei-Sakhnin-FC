import "server-only";
export const runtime = "nodejs";
import type {JSX, ReactNode} from "react";
import {headers} from "next/headers";
import {redirect} from "next/navigation";
import UserProvider from "@/custom_components/Auth/UserProvider";
import {defaultLng} from "@/config/localizationConfig";
import type {UserModel} from "@nextjs-shared/shared";
import {pathBase} from "@/custom_utils/urlUtils";
import {getUserDataForClient} from "@/custom_services/user/userServices";
import {ReadonlyHeaders} from "next/dist/server/web/spec-extension/adapters/headers";

export default async function UserShell(
    {
        children,
    }: {
        children: ReactNode
    }): Promise<JSX.Element> {
    const hdrs: ReadonlyHeaders = await headers(); // sync
    const pathname: string = hdrs.get("x-current-path") ?? "/";
    const lng: string = pathname.split("/")[1] || defaultLng;

    let authUser: UserModel | null = null;

    const userDataJson = hdrs.get("x-user-data");
    if (userDataJson) {
        try {
            authUser = JSON.parse(userDataJson) as UserModel;
        } catch {
            authUser = null;
        }
    } else {
        const userId: string | null = hdrs.get("x-user-id");
        if (userId) {
            try {
                authUser = await getUserDataForClient(userId, lng);
            } catch {
                authUser = null;
            }
        }
    }

    if (pathname.startsWith(`/${lng}/admin-panel`)) {
        const ok: boolean = Boolean(authUser?.permissions?.some((p) => p.justForAdmin));
        if (!ok) redirect(pathBase("/", lng));
    } else if (pathname.startsWith(`/${lng}/user`) && !authUser) {
        redirect(pathBase("/", lng));
    }

    return <UserProvider params={{userModel: authUser}}>{children}</UserProvider>;
}
