import React, {JSX} from "react";
import NextTopLoader from "nextjs-toploader";
import ModalProvider from "@/custom_components/Modal/ModalProvider";
import LocaleProvider from "@/custom_components/layout/Theme/LocaleProvider";
import LoaderProvider from "@/custom_components/layout/Theme/LoaderProvider";
import AuthLogoutBridge from "@/custom_components/layout/Theme/AuthLogoutBridge";

export default function Providers(
    {
        children,
        lang
    }: {
        children: React.ReactNode;
        lang: string
    }): JSX.Element {
    return (
        <>
            {/* client boundary components are fine inside a server wrapper */}
            <NextTopLoader color={"#ff0000"} showSpinner={false} height={5} />
            <LoaderProvider/>
            <LocaleProvider params={{locale: lang}}/>
            <ModalProvider/>
            {/* client-only bridge to react to silent logout without making this file "use client" */}
            <AuthLogoutBridge/>
            {children}
        </>
    );
}
