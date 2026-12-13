export {siteMetadata as generateMetadata} from "@/custom_utils/club-seo";
import AccessibilityTools from "@/custom_components/website/redesign/AccessibilityTools";
import "@/custom_components/website/redesign/accessibility.css";
import CookieConsent from "@/custom_components/website/redesign/CookieConsent";
import ClubKickoff from "@/custom_components/website/redesign/ClubKickoff";
import "@/custom_components/website/redesign/club.css";
import "@/custom_components/website/redesign/pages.css";
import React, {ReactNode} from "react";
import UserShell from "@/custom_components/Auth/UserShell";
import Header from "@/custom_components/website/layout/header";
import Footer from "@/custom_components/website/layout/footer";

export default function SiteLayout({children}: { children: ReactNode }) {
    return (
        <UserShell>
            <ClubKickoff/>
            <div className="club-site min-h-screen flex flex-col">
                <Header/>
                <main id="club-main" tabIndex={-1} className="club-inner-page flex-grow">{children}</main>
                <Footer/>
                <CookieConsent/>
            </div>
            <AccessibilityTools/>
        </UserShell>
    );
}