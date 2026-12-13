import type {JSX} from "react";
import {getTranslations} from "@/app/i18n/server_translation";
import {isLanguageRTL} from "@nextjs-shared/shared";
import HeroSliderClient from "./HeroSliderClient";
import SliderSlideQueries, {type GetAllSlidesResult, SliderSlideWithRelations} from "@/db/queries/SliderSlideQueries";
import {SliderKeys} from "@/config/sliders";
import type {MultiLangValue} from "@nextjs-shared/shared";

import MediaQueries, {type MediaWithRelations} from "@/db/queries/MediaQueries";

/* ---------- models passed to client ---------- */
export interface HeroSlideAction {
    label: MultiLangValue;
    postId?: string;
    href?: string;
    newTab?: boolean;
}

export interface HeroSlideModel {
    image: string;
    title: MultiLangValue;
    highlight?: MultiLangValue;
    action: HeroSlideAction;
}

/* ---------- helpers (typed, no any) ---------- */
function resolveImageUrl(slide: SliderSlideWithRelations): string {
    const direct = typeof slide.imageUrl === "string" ? slide.imageUrl.trim() : "";
    if (direct) return direct;

    if (slide.imageMedia && slide.imageMedia.url && slide.imageMedia.filename) {
        // slide.imageMedia has `server` because slideArgs includes mediaArgs.include
        const mq = new MediaQueries();
        return mq.generateFullUrl(slide.imageMedia as MediaWithRelations);
    }

    return "";
}

export default async function HeroSliderServer(
    {params: {lng} = {} as { lng?: string }}
): Promise<JSX.Element> {
    const {t, iso3Locale} = await getTranslations(lng);
    const isRTL = isLanguageRTL(iso3Locale);

    const queries = new SliderSlideQueries();
    const result: GetAllSlidesResult<SliderSlideWithRelations> | null = await queries.getAllSlides({
        withTotalCounts: false,
        pagination: {
            page: 1,
            pageSize: 20,
            filters: [
                {field: "sliderKey", operation: "=", value: SliderKeys.HOME_HERO},
                {field: "status", operation: "=", value: "active"},
            ],
            sorts: [{field: "sortOrder", operation: "asc"}],
        },
    });

    const slides: HeroSlideModel[] = (result?.data ?? []).map((s) => ({
        image: resolveImageUrl(s),
        title: (s.title as MultiLangValue) ?? {eng: "", ara: "", heb: ""},
        highlight: (s.highlight as MultiLangValue) ?? undefined,
        action: {
            label: (s.actionLabel as MultiLangValue) ?? {eng: "", ara: "", heb: ""},
            postId: s.postId ?? undefined,
            href: s.href ?? undefined,
            newTab: Boolean(s.openInNewTab),
        },
    }));

    if (!slides.length) {
        return (
            <section className="relative h-[50vh] w-full grid place-items-center bg-gray-100 dark:bg-black text-gray-600 dark:text-gray-200">
                <p>{t("noActiveSlides")}</p>
            </section>
        );
    }

    return <HeroSliderClient slides={slides} isRTL={isRTL}/>;
}
