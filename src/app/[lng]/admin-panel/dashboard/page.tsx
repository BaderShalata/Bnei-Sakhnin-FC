"use client";

import {useEffect, useState} from "react";
import Link from "next/link";
import {ArrowUpRight, CalendarDays, CheckCircle2, CircleAlert, ExternalLink, Image, Mail, MapPin, Newspaper, RefreshCw, Ticket, Trophy, Users, UserRound, Video, type LucideIcon} from "lucide-react";
import {useTranslation} from "@/app/i18n/client_translation";
import {fetchUtil} from "@/custom_utils/fetchUtils/fetchUtil.client";
import type {ServerSuccessModel} from "@nextjs-shared/shared";
import type {AdminMatchRow, MatchListData} from "@/custom_utils/adminMatches";
import useAdminPanelBreadCrumbStore from "@/store/adminPanelBreadCrumbStore";
import {dashboardCopy} from "./dashboardCopy";
import "./dashboard.css";

type Summary = {fixtures: MatchListData; result: AdminMatchRow | null};

export default function AdminDashboard() {
    const {currentLng} = useTranslation();
    const w = dashboardCopy(currentLng);
    const {setBreadcrumb} = useAdminPanelBreadCrumbStore();
    const [summary, setSummary] = useState<Summary | null>(null);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    const [refresh, setRefresh] = useState(0);
    const base = `/${currentLng}/admin-panel`;
    useEffect(() => {setBreadcrumb([{key: "adminDashboard", href: "/admin-panel/dashboard", selected: true}]);}, [setBreadcrumb]);
    useEffect(() => {
        let active = true;
        setLoading(true); setFailed(false); setSummary(null);
        async function load() {
            const fixtures = await fetchUtil<ServerSuccessModel<MatchListData>>({path: "/api/admin/matches/manage?tab=upcoming", method: "GET"});
            if (!fixtures.success?.data) throw new Error("summary unavailable");
            const params = new URLSearchParams({tab: "past", status: "FINISHED", season: fixtures.success.data.season});
            const results = await fetchUtil<ServerSuccessModel<MatchListData>>({path: `/api/admin/matches/manage?${params}`, method: "GET"});
            if (!results.success?.data) throw new Error("results unavailable");
            if (active) setSummary({fixtures: fixtures.success.data, result: results.success.data.rows[0] ?? null});
        }
        load().catch(() => {if (active) setFailed(true);}).finally(() => {if (active) setLoading(false);});
        return () => {active = false;};
    }, [currentLng, refresh]);
    const next = summary?.fixtures.rows.find(row => row.status === "LIVE") ?? summary?.fixtures.rows[0] ?? null;
    const locale = currentLng === "eng" ? "en-GB" : currentLng === "heb" ? "he-IL" : "ar";
    const date = (iso: string | null) => iso ? new Intl.DateTimeFormat(locale, {timeZone: "Asia/Jerusalem", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false}).format(new Date(iso)) : w.date;
    const groups: {title: string; items: {title: string; sub: string; path: string; icon: LucideIcon}[]}[] = [
        {title: w.content, items: [
            {title: w.posts, sub: w.postsSub, path: "/post/list", icon: Newspaper},
            {title: w.slides, sub: w.slidesSub, path: "/slides/list", icon: Image},
            {title: w.highlights, sub: w.highlightsSub, path: "/match-highlight/list", icon: Video},
        ]},
        {title: w.club, items: [
            {title: w.matches, sub: w.matchesSub, path: "/matches", icon: CalendarDays},
            {title: w.players, sub: w.playersSub, path: "/player/list", icon: UserRound},
            {title: w.team, sub: w.teamSub, path: "/team/list", icon: Users},
        ]},
        {title: w.audience, items: [
            {title: w.contacts, sub: w.contactsSub, path: "/contacts/list", icon: Mail},
            {title: w.newsletter, sub: w.newsletterSub, path: "/newsletter-subscriptions/list", icon: Newspaper},
            {title: w.users, sub: w.usersSub, path: "/users/list", icon: Users},
        ]},
    ];
    function matchCard(row: AdminMatchRow | null, previous = false) {
        return <article className={`ad-match ${previous ? "" : "ad-match-next"}`}>
            <div className="ad-card-heading"><h3>{previous ? w.latest : w.next}</h3>{row?.status === "LIVE" && <span className="ad-live">{w.live}</span>}{previous ? <Trophy size={20}/> : <CalendarDays size={20}/>}</div>
            {row ? <>
                <p className="ad-league">{row.league}</p>
                <div className="ad-teams"><strong>{row.home}</strong><span className="ad-score">{previous && row.homeScore !== null && row.awayScore !== null ? <><b>{row.homeScore}</b><span>:</span><b>{row.awayScore}</b></> : <span>×</span>}</span><strong>{row.away}</strong></div>
                <div className="ad-match-meta"><span><CalendarDays size={15}/>{date(row.dateUtc)}</span><span><MapPin size={15}/>{row.stadium || w.stadium}</span></div>
                {!previous && <p className={`ad-ticket ${row.ticketUrl ? "ad-ticket-ready" : ""}`}>{row.ticketUrl ? <CheckCircle2 size={16}/> : <CircleAlert size={16}/>} {row.ticketUrl ? w.ticketReady : w.ticketMissing}</p>}
                <div className="ad-match-footer"><Link href={`${base}/${previous ? "matches" : "match-tickets"}`}>{previous ? w.matches : w.tickets}<ArrowUpRight size={16}/></Link><Link href={`/${currentLng}/matches/${row.externalId}`}>{w.details}<ExternalLink size={14}/></Link></div>
            </> : <p className="ad-empty">{previous ? w.noResult : w.noNext}</p>}
        </article>;
    }
    return <section className="ad-dashboard" dir={currentLng === "eng" ? "ltr" : "rtl"}>
        <header className="ad-welcome"><div><span className="ad-eyebrow">SAKHNIN FC / ADMIN</span><h1>{w.title}</h1><p>{w.sub}</p></div><Link className="ad-website" href={`/${currentLng}/home`}>{w.website}<ExternalLink size={16}/></Link></header>
        <section aria-labelledby="ad-overview" className="ad-overview">
            <div className="ad-section-heading"><div><h2 id="ad-overview">{w.overview}</h2>{summary && <span>{w.season} <b dir="ltr">{summary.fixtures.season}</b></span>}</div><button type="button" className="ad-refresh" onClick={() => setRefresh(n => n + 1)} disabled={loading} aria-label={w.refresh}><RefreshCw size={17}/><span>{w.refresh}</span></button></div>
            {loading ? <div className="ad-loading" role="status"><RefreshCw size={20}/>{w.loading}</div> : failed ? <div className="ad-error" role="alert"><CircleAlert size={20}/><p>{w.error}</p><button type="button" onClick={() => setRefresh(n => n + 1)}>{w.retry}</button></div> : summary && <>
                <div className="ad-stats">{([{label: w.all, count: summary.fixtures.counts.all, icon: Trophy}, {label: w.upcoming, count: summary.fixtures.counts.upcoming, icon: CalendarDays}, {label: w.past, count: summary.fixtures.counts.past, icon: CheckCircle2}]).map(({label, count, icon: Icon}) => <div className="ad-stat" key={label}><span className="ad-stat-icon"><Icon size={21}/></span><div><span>{label}</span><strong>{new Intl.NumberFormat(locale).format(count)}</strong></div></div>)}</div>
                <div className="ad-match-grid">{matchCard(next)}{matchCard(summary.result, true)}</div>
                <p className="ad-timezone">{w.time}</p>
            </>}
        </section>
        <section aria-labelledby="ad-shortcuts"><div className="ad-section-heading"><div><h2 id="ad-shortcuts">{w.shortcuts}</h2><p>{w.shortcutSub}</p></div></div><div className="ad-groups">{groups.map(group => <article className="ad-group" key={group.title}><h3>{group.title}</h3>{group.items.map(({title, sub, path, icon: Icon}) => <Link className="ad-shortcut" key={path} href={`${base}${path}`}><span className="ad-shortcut-icon"><Icon size={20}/></span><span><strong>{title}</strong><small>{sub}</small></span><ArrowUpRight size={17} className="ad-shortcut-arrow" aria-hidden="true"/></Link>)}</article>)}</div></section>
    </section>;
}
