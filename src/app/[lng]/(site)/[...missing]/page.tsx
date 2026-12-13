import {notFound, redirect} from "next/navigation";
import {defaultLng, languages} from "@/config/localizationConfig";

export const metadata = {robots: {index: false}};

export default async function MissingPublicPage({params}: {params: Promise<{lng: string; missing: string[]}>}) {
    const {lng, missing} = await params;
    const locale = languages.some(language => language.code === lng) ? lng : defaultLng;
    if (missing[0] === "admin-panel") notFound();
    redirect(`/${locale}/home`);
}
