import React, {JSX, ReactNode, Suspense} from "react";
import {Metadata} from "next";
import {getTranslations} from "@/app/i18n/server_translation";
import FullScreenLoader from "@/custom_components/Loader/FullScreenLoader";
import UserShell from "@/custom_components/Auth/UserShell";
import AdminChrome from "@/custom_components/layout/Admin/AdminChrome";

type Params = Promise<{ lng: string }>;

export async function generateMetadata(
    {params}: { params: Params }
): Promise<Metadata> {
    const {lng} = await params;
    const {t} = await getTranslations(lng);

    return {
        title: `${t("appTitle")} — Admin`,
        description: t("appDescription"),
        robots: {index: false, follow: false},
    };
}

export default async function AdminLayout(
    {
        children,
        params,
    }: {
        children: ReactNode;
        params: Params;
    }
): Promise<JSX.Element> {
    await params;

    return (
        <UserShell>
            <section className="min-h-screen w-full bg-zinc-50 dark:bg-zinc-950">
                <Suspense fallback={<FullScreenLoader/>}>
                    <AdminChrome>{children}</AdminChrome>
                </Suspense>
            </section>
        </UserShell>
    );
}
