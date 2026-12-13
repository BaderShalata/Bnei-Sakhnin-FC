import {JSX} from "react";
import LeagueTableServer from "@/custom_components/website/home/League/LeagueTableServer";
import NewsListServer from "@/custom_components/website/home/NewsList/NewsListServer";

export default async function NewsAndTable(
    {
        params,
    }: {
        params: { lng?: string };
    }): Promise<JSX.Element> {
    const {lng} = params ?? {};

    return (
        <div
            className="flex flex-col gap-8 lg:gap-12 lg:flex-row rtl:lg:flex-row-reverse "
        >
            {/* news – two‑thirds on desktop */}
            <div className="lg:basis-2/3">
                <NewsListServer params={{lng}}/>
            </div>

            {/* league table – one‑third on desktop */}
            <div className="lg:basis-1/3">
                <LeagueTableServer params={{lng}}/>
            </div>
        </div>
    );
}
