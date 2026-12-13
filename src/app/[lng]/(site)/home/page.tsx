import Sponsors from "@/custom_components/website/redesign/Sponsors";
import {JSX} from "react";
import MatchSliderServer from "@/custom_components/website/home/MatchSlider/MatchSliderServer";
import NewsListServer from "@/custom_components/website/home/NewsList/NewsListServer";
import LeagueTableServer from "@/custom_components/website/home/League/LeagueTableServer";
import {ClubRefresh} from "@/custom_components/website/redesign/ClubUI";
import PlayersHeroServer from "@/custom_components/website/home/players/PlayersHeroServer";
import NewsletterSubscribe from "@/custom_components/website/home/NewsletterSubscribe";
import HeroSliderServer from "@/custom_components/website/home/HeroSlider/HeroSliderServer";
import UpcomingMatchServer from "@/custom_components/website/home/UpcomingMatch/UpcomingMatchServer";
import MatchHighlightsServer from "@/custom_components/website/home/MatchHighlights/MatchHighlightsServer";

type Params = Promise<{ lng?: string }>;

export default async function Home({params}: { params: Params }): Promise<JSX.Element> {
    const {lng} = await params;

    return (
        <div className="club-home">
            <ClubRefresh/>
            <HeroSliderServer params={{lng}}/>
            <UpcomingMatchServer params={{lng}}/>
            <MatchSliderServer params={{lng}}/>
            <div className="club-wrap club-content-grid">
                <NewsListServer params={{lng}}/>
                <LeagueTableServer params={{lng}}/>
            </div>
            <MatchHighlightsServer params={{lng}}/>
            <PlayersHeroServer/>
            <Sponsors lng={lng}/>
            <div className="club-newsletter-wrap"><NewsletterSubscribe/></div>
        </div>
    );
}
