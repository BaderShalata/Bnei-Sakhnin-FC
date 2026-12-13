import React, {JSX} from "react";
import {adminNav} from "@/config/adminNav.config";
import {AdminUIProvider} from "@/custom_components/layout/Admin/AdminUIContext";
import AdminSidebarClient from "@/custom_components/layout/Admin/AdminSidebarClient";
import AdminHeaderClient from "@/custom_components/layout/Admin/AdminHeaderClient";

export default function AdminChrome({children}: { children: React.ReactNode }): JSX.Element {
    return (
        <div className="min-h-screen">
            <AdminUIProvider>
                {/* Row container on lg+ so spacer and content sit side-by-side */}
                <div className="min-h-screen lg:flex">
                    {/* Fixed sidebar (handles LTR/RTL internally) */}
                    <AdminSidebarClient menu={adminNav} className="w-72"/>

                    {/* Spacer to reserve the fixed sidebar width */}
                    <div className="hidden lg:block w-72 shrink-0" aria-hidden/>

                    {/* Content column */}
                    <div className="flex min-h-screen flex-1 min-w-0 flex-col">
                        <AdminHeaderClient/>
                        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-4">
                            {children}
                        </main>
                    </div>
                </div>
            </AdminUIProvider>
        </div>
    );
}
