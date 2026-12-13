import type {JSX} from "react";
import {unstable_noStore as noStore} from "next/cache";
import {getTranslations} from "@/app/i18n/server_translation";
import LeagueTableClient from "@/custom_components/website/home/League/LeagueTableClient";
import type {MultiLangValue} from "@nextjs-shared/shared";

import prisma from "@/custom_utils/prisma";
import {MatchStageType, Prisma} from "@/generated/prisma/client";
import MediaQueries, {
    mediaArgs, type MediaWithRelations, } from "@/db/queries/MediaQueries";

import {
    CURRENT_SEASON, BAMBOO_TOURNAMENT_ID, } from "@/config/apiConfigs";

import type {MediaFileViewModel} from "@nextjs-shared/shared";
import {parseToMultiLangValue} from "@nextjs-shared/shared";

/* ----------------------- Typed selects/includes ----------------------- */
const teamSelect = {
    id: true,
    externalNumericId: true,
    name: true,
    logoUrl: true,
    logoMedia: {include: mediaArgs.include},
} satisfies Prisma.TeamSelect;

type TeamSlim = Prisma.TeamGetPayload<{ select: typeof teamSelect }>;

const leagueStandingInclude = {
    team: {select: teamSelect},
} satisfies Prisma.LeagueStandingInclude;

type LeagueStandingWithTeam = Prisma.LeagueStandingGetPayload<{
    include: typeof leagueStandingInclude;
}>;

/* ---------------------------- Types (VM) ---------------------------- */
interface TeamStanding {
    id: number;
    position: number;
    clubName: MultiLangValue;
    logo?: MediaFileViewModel | null;
    logoUrl?: string | null;
    played: number;
    wins: number;
    draws: number;
    losses: number;
    gd: number;
    pts: number;
}

/* ------------------------------ Helpers ------------------------------ */
function isNonEmpty(s?: string | null): s is string {
    return typeof s === "string" && s.trim().length > 0;
}

function teamDisplayKey(v: MultiLangValue): string {
    return (v.eng || v.heb || v.ara || "").toLowerCase();
}

function mediaFromTeam(
    t: TeamSlim,
    mediaQueries: MediaQueries,
): {
    logoVM: MediaFileViewModel | null;
    logoUrl: string | null;
} {
    if (t.logoMedia) {
        const vm = mediaQueries.generateMediaFileViewModel(
            t.logoMedia as unknown as MediaWithRelations,
        );
        if (vm?.url) return {logoVM: vm, logoUrl: null};
    }
    return {
        logoVM: null,
        logoUrl: isNonEmpty(t.logoUrl) ? t.logoUrl! : null,
    };
}

/* --------------------------- DB Aggregation --------------------------- */
async function loadStandings(
    leagueExternalId: number,
): Promise<LeagueStandingWithTeam[]> {
    const [league, season] = await Promise.all([
        prisma.league.findFirst({
            where: {externalNumericId: leagueExternalId},
            select: {id: true},
        }),
        prisma.season.findFirst({
            where: {code: CURRENT_SEASON},
            select: {id: true},
        }),
    ]);

    if (!league || !season) {
        return [];
    }

    return prisma.leagueStanding.findMany({
        where: {
            leagueId: league.id,
            seasonId: season.id,
            stage: MatchStageType.REGULAR_SEASON,
        },
        include: leagueStandingInclude,
        orderBy: [
            {position: "asc"},
            {points: "desc"},
            {goalDiff: "desc"},
            {goalsFor: "desc"},
        ],
    });
}

/* ===================================================================== */
export default async function LeagueTableServer({
                                                    params: {lng} = {} as {lng?: string},
                                                    fullPage = false,
                                                }: {
    params?: {lng?: string};
    fullPage?: boolean;
}): Promise<JSX.Element> {
    noStore();

    const {t} = await getTranslations(lng);
    const mediaQueries = new MediaQueries();

    const leagueExternalId = Number(BAMBOO_TOURNAMENT_ID);

    // 1) Load standings from LeagueStanding
    const standings = await loadStandings(leagueExternalId);

    if (!standings.length) {
        return <p className="text-center py-6">{t("noData")}</p>;
    }

    // 2) Map to client VM
    const clientTable = standings
        .map((row) => {
            const team = row.team;
            const name = parseToMultiLangValue(team.name);
            const {logoVM, logoUrl} = mediaFromTeam(team, mediaQueries);
            const extId = team.externalNumericId ?? 0;

            return {
                id: extId,
                position: row.position,
                clubName: name,
                logo: logoVM,
                logoUrl,
                played: row.gamesCount,
                wins: row.wins,
                draws: row.draws,
                losses: row.losses,
                gd: row.goalDiff,
                gf: row.goalsFor,
                ga: row.goalsAgainst,
                penalty: row.penaltyPoints ?? 0,
                pts: row.points,
            };
        })
        .sort((a, b) => {
            if (a.position !== b.position) return a.position - b.position;
            if (b.pts !== a.pts) return b.pts - a.pts;
            if (b.gd !== a.gd) return b.gd - a.gd;
            if (b.played !== a.played) return b.played - a.played;
            return teamDisplayKey(a.clubName).localeCompare(
                teamDisplayKey(b.clubName),
                undefined,
                {sensitivity: "base"},
            );
        });

    if (!clientTable.length) {
        return <p className="text-center py-6">{t("noData")}</p>;
    }

    if (fullPage) {
        const lang = lng === 'eng' || lng === 'heb' ? lng : 'ara';
        const labels = {
            ara: ['المركز','النادي','المباريات','فاز','تعادل','خسر','أهداف له','أهداف عليه','فارق الأهداف','النقاط','ملاحظات اللائحة','خصم نقاط','لا توجد عقوبات مسجّلة بالنقاط.'],
            heb: ['מיקום','מועדון','משחקים','ניצחונות','תיקו','הפסדים','שערי זכות','שערי חובה','הפרש שערים','נקודות','הערות לטבלה','הפחתת נקודות','לא נרשמו הפחתות נקודות.'],
            eng: ['Rank','Club','Played','Won','Drawn','Lost','Goals for','Goals against','Goal difference','Points','Standings notes','Points deducted','No points deductions recorded.']
        }[lang];
        const name = (r: TeamStanding) => r.clubName[lang] || r.clubName.ara || r.clubName.heb || r.clubName.eng;
        const seasonNotes = CURRENT_SEASON === '26/27' && leagueExternalId === 902 ? {
            ara: ['خُصمت من عيروني طبريا 6 نقاط بسبب قضية العقود المزدوجة. الخصم محسوب في الرصيد المعروض.', 'اعتُمد فوز إداري لمكابي نتانيا على هبوعيل بيتاح تكفا بسبب إشراك هبوعيل لاعبًا غير مؤهل. لا يترتب على ذلك خصم نقاط إضافي.'],
            heb: ['לעירוני טבריה הופחתו 6 נקודות בעקבות פרשת החוזים הכפולים. ההפחתה כבר כלולה במאזן המוצג.', 'למכבי נתניה נפסק ניצחון טכני על הפועל פתח תקוה בעקבות שיתוף שחקן שלא כדין. לא הופחתו נקודות נוספות.'],
            eng: ['Ironi Tiberias were deducted 6 points over the double-contract case. The deduction is already reflected in the table.', 'Maccabi Netanya were awarded a win over Hapoel Petah Tikva for fielding an ineligible player. No additional points were deducted from Hapoel Petah Tikva.']
        }[lang] : [];
        const adjustments = clientTable.filter(r => r.penalty !== 0 && !(seasonNotes.length && r.id === 12039 && Math.abs(r.penalty) === 6));
        return <section className="club-league"><div tabIndex={0} style={{overflowX:'auto'}}><table style={{minWidth:720}}><thead><tr>{labels.slice(0,10).map(label=><th scope="col" key={label}>{label}</th>)}</tr></thead>
          <tbody>{clientTable.map(r=><tr key={r.position} className={r.id===15960?'is-sakhnin':''}><td>{r.position}</td><th scope="row">{(r.logo?.url||r.logoUrl||r.id===15960)&&<img width={28} height={28} alt="" src={r.logo?.url||r.logoUrl||'/assets/brand/sakhnin-crest.png'}/>}<span>{name(r)}</span></th>{[r.played,r.wins,r.draws,r.losses,r.gf,r.ga,r.gd,r.pts].map((v,i)=><td key={i}><bdi dir="ltr">{v}</bdi></td>)}</tr>)}</tbody></table></div>
          <aside style={{marginTop:20,padding:16,borderInlineStart:'3px solid #cd000c',background:'#f7f8fa'}}><h2>{labels[10]}</h2>{seasonNotes.length || adjustments.length ? <ul style={{listStyle:'disc',paddingInlineStart:22,lineHeight:1.8}}>{seasonNotes.map(note=><li key={note}>{note}</li>)}{adjustments.map(r=><li key={r.position}><strong>{name(r)}</strong> — {labels[11]}: {Math.abs(r.penalty)}</li>)}</ul>:<p>{labels[12]}</p>}</aside></section>;
    }
    return <LeagueTableClient table={clientTable} fullPage={false}/>;
}

