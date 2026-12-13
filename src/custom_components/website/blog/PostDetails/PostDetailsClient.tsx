"use client";
import PostMatchTabs from "./PostMatchTabs";

import {Photo,date} from "../../redesign/ClubUI";
import "../../redesign/post-story.css";
import React, {JSX, useMemo, useRef, useState} from "react";
import Image from "next/image";
import Link from "next/link";
import {useTranslation} from "@/app/i18n/client_translation";
import {localizedText as getStringFromMultiLangValueByLang} from "../../redesign/localizedText";
import {fontClassFor} from "@/custom_utils/fonts";
import type {PostDetailsModel} from "./PostDetailsServer";
import {FormattedDate, isLanguageRTL} from "@nextjs-shared/shared";
import {pathBase} from "@/custom_utils/urlUtils";
import MarkdownTextView from "@/custom_components/Form/MarkdownTextView";
import ServerImage from "@/custom_components/layout/image/ServerImage";

/** Local helpers & types */
type Props = Readonly<{
    model: PostDetailsModel;
    translations?: { backToBlog?: string };
}>;

/** Compute reading-time if not provided from server */
function computeReadingTimeFromContent(html: string): number {
    const text: string = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    const words: number = text ? text.split(" ").length : 0;
    return Math.max(1, Math.ceil(words / 200));
}

/** Format minute like 34′ (RTL-safe neutral mark is not strictly necessary here) */
function formatMinute(min: number | null): string {
    return typeof min === "number" && Number.isFinite(min) && min > 0 ? `${min}′` : "";
}

type StoryBlock =
    | {kind: "text"; lines: string[]}
    | {kind: "photos"; images: {url: string; alt: string}[]};

function StoryBody({content, lng}: {content: string; lng: "ara" | "heb" | "eng"}) {
    const dialog = useRef<HTMLDialogElement>(null);
    const [activePhoto, setActivePhoto] = useState<{url: string; alt: string} | null>(null);
    const closeLabel = {ara: "إغلاق الصورة", heb: "סגירת התמונה", eng: "Close photo"}[lng];
    const blocks: StoryBlock[] = [];
    for (const line of content.split(/\r?\n/)) {
        const previous = blocks.at(-1);
        const image = line.match(/^\s*!\[([^\]]*)\]\(<(https?:\/\/[^<>\s]+)>\)\s*$/);
        if (image) {
            const photo = {alt: image[1], url: image[2]};
            if (previous?.kind === "photos") previous.images.push(photo);
            else blocks.push({kind: "photos", images: [photo]});
        } else if (previous?.kind === "text") {
            previous.lines.push(line);
        } else if (line.trim()) {
            blocks.push({kind: "text", lines: [line]});
        }
    }

    const photoLabel = {ara: "صورة الخبر", heb: "תמונת הכתבה", eng: "Story photo"}[lng];
    return <>{blocks.map((block, index) => block.kind === "text"
        ? <MarkdownTextView key={index} text={block.lines.join("\n")}/>
        : <div key={index} className="ps-photo-gallery">
            {block.images.map(({url, alt}, photoIndex) => (
                <button key={photoIndex} type="button" aria-haspopup="dialog"
                    aria-label={alt || photoLabel + " " + (photoIndex + 1)}
                    onClick={() => {
                        setActivePhoto({url, alt});
                        dialog.current?.showModal();
                    }}>
                    <img src={url} alt={alt} loading="lazy" decoding="async"/>
                </button>
            ))}
        </div>)}
        {blocks.some(block => block.kind === "photos") && (
            <dialog ref={dialog} className="ps-photo-dialog" aria-label={photoLabel}
                onClose={() => setActivePhoto(null)}
                onClick={event => {
                    if (event.target === event.currentTarget) dialog.current?.close();
                }}>
                {activePhoto && <img src={activePhoto.url} alt={activePhoto.alt || photoLabel}/>}
                <button type="button" aria-label={closeLabel} autoFocus
                    onClick={() => dialog.current?.close()}>×</button>
            </dialog>
        )}
    </>;
}

const storyWords={
 ara:{news:"أخبار النادي",back:"العودة إلى الأخبار",read:"دقيقة قراءة",share:"شارك الخبر",copy:"نسخ الرابط",copied:"تم نسخ الرابط",failed:"تعذر نسخ الرابط",related:"اقرأ أيضًا",match:"المباراة المرتبطة",by:"بقلم"},
 heb:{news:"חדשות המועדון",back:"חזרה לחדשות",read:"דקות קריאה",share:"שיתוף הכתבה",copy:"העתקת קישור",copied:"הקישור הועתק",failed:"לא ניתן להעתיק את הקישור",related:"קראו גם",match:"המשחק המקושר",by:"מאת"},
 eng:{news:"Club news",back:"Back to news",read:"min read",share:"Share this story",copy:"Copy link",copied:"Link copied",failed:"Could not copy the link",related:"Read next",match:"Related match",by:"By"}
};
export default function PostDetailsClient({model}: Props): JSX.Element {
 const {t,currentLng}=useTranslation(),lng=currentLng==='heb'?'heb':currentLng==='eng'?'eng':'ara',c=storyWords[lng];
 const title=getStringFromMultiLangValueByLang(model.title,lng)||'',summary=getStringFromMultiLangValueByLang(model.summary,lng)||'',content=getStringFromMultiLangValueByLang(model.content,lng)||'',category=getStringFromMultiLangValueByLang(model.categoryName,lng)||'';
 const readingTime=model.readingTimeMin??computeReadingTimeFromContent(content);
 const [copyState,setCopyState]=useState<'idle'|'copied'|'failed'>('idle');
 const onCopy=async()=>{try{await navigator.clipboard.writeText(window.location.href);setCopyState('copied');}catch{setCopyState('failed');}};
 return <article className="ps-page" dir={lng==='eng'?'ltr':'rtl'}>
 <header className="ps-header club-wrap"><nav aria-label={c.news}><Link href={pathBase('/home',lng)}>{t('home')}</Link><span>/</span><Link href={pathBase('/blog',lng)}>{c.news}</Link></nav><div className="ps-meta">{category&&<span className="ps-category">{category}</span>}{model.publishedISO&&<time dateTime={model.publishedISO}>{date(model.publishedISO,lng)}</time>}<span>{readingTime} {c.read}</span></div><h1>{title}</h1>{summary&&<p className="ps-summary">{summary.replace(/<[^>]*>/g,' ')}</p>}{model.authorName&&<span className="ps-author">{c.by} {model.authorName}</span>}</header>
 {model.relatedMatch&&<section className="club-wrap ps-match ps-match-top"><h2>{c.match}</h2><LinkedMatchWidget model={model.relatedMatch} lang={lng} openMatchLabel={t('matchDetails')}/></section>}
 <PostMatchTabs model={model.matchDetails} lng={lng}><div className="club-wrap ps-reading"><aside className="ps-share" aria-label={c.share}><strong>{c.share}</strong><button type="button" onClick={onCopy}>{c.copy}</button><span role="status" aria-live="polite">{copyState==='copied'?c.copied:copyState==='failed'?c.failed:''}</span><a href={'https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(model.href)} target="_blank" rel="noopener noreferrer">Facebook ↗</a><a href={'https://x.com/intent/tweet?url='+encodeURIComponent(model.href)+'&text='+encodeURIComponent(title)} target="_blank" rel="noopener noreferrer">X ↗</a><a href={'https://wa.me/?text='+encodeURIComponent(title+' '+model.href)} target="_blank" rel="noopener noreferrer">WhatsApp ↗</a><Link className="ps-back" href={pathBase('/blog',lng)}>{lng==='eng'?'←':'→'} {c.back}</Link></aside><div className="ps-main">{model.image&&<figure className="ps-cover"><Photo src={model.image} alt={title} priority/></figure>}<section className="ps-content"><StoryBody content={content} lng={lng}/></section><Link className="ps-bottom-back" href={pathBase('/blog',lng)}>{lng==='eng'?'←':'→'} {c.back}</Link></div></div>
 </PostMatchTabs>
 {!!model.relatedPosts?.length&&<section className="ps-related club-wrap"><div><h2>{c.related}</h2><Link href={pathBase('/blog',lng)}>{c.news} ↗</Link></div><div className="ps-related-grid">{model.relatedPosts.map(p=><Link className="ps-related-card" key={p.id} href={p.href}><Photo src={p.image} alt=""/><div><time dateTime={p.dateISO}>{date(p.dateISO,lng)}</time><h3>{getStringFromMultiLangValueByLang(p.title,lng)}</h3></div></Link>)}</div></section>}
 </article>;
}

/* ------------------------------ Match widget ------------------------------ */

function LinkedMatchWidget(
    {
        model,
        lang,
        openMatchLabel,
    }: {
        model: NonNullable<PostDetailsModel["relatedMatch"]>;
        lang: string;
        openMatchLabel: string;
    }): JSX.Element {
    const homeName = getStringFromMultiLangValueByLang(model.home.name, lang) ?? "";
    const awayName = getStringFromMultiLangValueByLang(model.away.name, lang) ?? "";
    const league = getStringFromMultiLangValueByLang(model.leagueName, lang) ?? "";
    const stadium = getStringFromMultiLangValueByLang(model.stadiumName, lang) ?? "";

    const hasScore = typeof model.home.score === "number" && typeof model.away.score === "number";
    return <div className="ps-scoreboard">
      <div className="ps-score-team"><img src={model.home.logo || '/assets/brand/sakhnin-crest.png'} alt=""/><strong>{homeName}</strong></div>
      <div className="ps-score-center"><span>{league}</span><b dir="ltr">{hasScore ? `${model.home.score} : ${model.away.score}` : 'VS'}</b><small>{model.dateISO && <FormattedDate date={model.dateISO} locale={lang}/>} {model.localHour && <bdi> · {model.localHour}</bdi>}{stadium && ` · ${stadium}`}</small><Link href={model.href}>{openMatchLabel} ↗</Link></div>
      <div className="ps-score-team"><img src={model.away.logo || '/assets/images/placeholder/team.png'} alt=""/><strong>{awayName}</strong></div>
    </div>;
}

function SideTeam(
    {name, logo, align}: { name: string; logo: string | null; align: "start" | "end" }
): JSX.Element {
    return (
        <div className={`flex items-center gap-3 p-4 md:p-6 ${align === "end" ? "justify-end" : "justify-start"}`}>
            {align === "end" && <div className="truncate text-base md:text-lg font-extrabold text-right">{name}</div>}
            <div
                className="relative w-12 h-12 md:w-16 md:h-16 rounded-full overflow-hidden bg-white grid place-items-center">
                {logo ? (
                    <ServerImage src={logo} alt={name || "team"} fill className="object-contain p-2"/>
                ) : (
                    <span className="text-[10px] md:text-xs">LOGO</span>
                )}
            </div>
            {align === "start" && <div className="truncate text-base md:text-lg font-extrabold">{name}</div>}
        </div>
    );
}

function ScorersColumn(
    {
        items,
        align,
    }: {
        items: ReadonlyArray<{ name: string; minute: number | null; isPenalty: boolean; isOwnGoal: boolean }>;
        align: "start" | "end";
    }
): JSX.Element {
    return (
        <ul className={`space-y-1 ${align === "end" ? "text-right" : "text-left"}`}>
            {items.map((it, idx) => {
                const minuteTxt = formatMinute(it.minute);
                // Suffix markers: (P) for penalty, (OG) for own goal
                const markers = [
                    it.isPenalty ? "P" : "",
                    it.isOwnGoal ? "OG" : "",
                ].filter(Boolean).join(", ");
                return (
                    <li key={`${it.name}-${idx}`} className="text-gray-700 dark:text-gray-200">
                        {align === "end"
                            ? `${minuteTxt}${minuteTxt ? " " : ""}${it.name}${markers ? ` (${markers})` : ""}`
                            : `${it.name}${markers ? ` (${markers})` : ""}${minuteTxt ? ` · ${minuteTxt}` : ""}`}
                    </li>
                );
            })}
        </ul>
    );
}
