import {NextRequest} from "next/server";
import {withAll} from "@/custom_utils/apiUtils";
import {ServerResponse, successResponse, errorResponse, isValidUUID, getStringFromPrismaJson} from "@nextjs-shared/shared";
import prisma from "@/custom_utils/prisma";
import Permissions from "@/config/permissions";
import {CURRENT_SEASON, FAV_TEAM_ID} from "@/config/apiConfigs";
import {getTranslations} from "@/app/i18n/server_translation";
import {getTicketWords, normalizeTicketUrl, safeTicketUrl, ticketSettingKey} from "@/custom_utils/matchTickets";
import {revalidatePath} from "next/cache";

export const dynamic = "force-dynamic";
const apiUrl = "/api/admin/match-tickets";

export const GET = withAll(async (request: NextRequest): Promise<ServerResponse> => {
    const {iso3Locale} = await getTranslations();
    const pageInput = Number(request.nextUrl.searchParams.get("page") ?? 1);
    const requestedPage = Number.isSafeInteger(pageInput) && pageInput > 0 ? pageInput : 1;
    const where = {season: {code: CURRENT_SEASON}, OR: [
        {homeTeam: {externalNumericId: FAV_TEAM_ID}}, {awayTeam: {externalNumericId: FAV_TEAM_ID}},
    ]};
    const pageSize = 25;
    const total = await prisma.match.count({where});
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(requestedPage, totalPages);
    const matches = await prisma.match.findMany({where, skip: (page - 1) * pageSize, take: pageSize,
        orderBy: [{dateUtc: "asc"}, {id: "asc"}],
        select: {id: true, externalNumericId: true, dateUtc: true, homeTeam: {select: {name: true}}, awayTeam: {select: {name: true}}},
    });
    const settings = await prisma.systemSetting.findMany({where: {key: {in: matches.map(m => ticketSettingKey(m.id))}}, select: {key: true, value: true}});
    const links = new Map(settings.map(s => [s.key, safeTicketUrl(s.value)]));
    const locale = iso3Locale === "heb" ? "he-IL" : iso3Locale === "eng" ? "en-GB" : "ar";
    const formatter = new Intl.DateTimeFormat(locale, {day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jerusalem"});
    return new ServerResponse(successResponse({data: {page, totalPages, matches: matches.map(m => ({
        id: m.id,
        label: `${getStringFromPrismaJson(m.homeTeam.name, iso3Locale) || "—"} — ${getStringFromPrismaJson(m.awayTeam.name, iso3Locale) || "—"} · ${m.dateUtc ? formatter.format(m.dateUtc) : "—"} (#${m.externalNumericId})`,
        ticketUrl: links.get(ticketSettingKey(m.id)) ?? null,
    }))}}), 200);
}, {apiUrl, requiresAuth: true, requiredPermission: [Permissions.READ_MATCH_HIGHLIGHT.key]});

export const POST = withAll(async (request: NextRequest): Promise<ServerResponse> => {
    const {iso3Locale} = await getTranslations();
    const w = getTicketWords(iso3Locale);
    const fail = (message: string, status: number) => new ServerResponse(errorResponse({title: w.title, message}), status);
    let data: {matchId?: unknown; ticketUrl?: unknown};
    try { data = await request.json(); } catch { return fail(w.invalid, 400); }
    if (!data || typeof data.matchId !== "string" || !isValidUUID(data.matchId)) return fail(w.invalid, 400);
    let ticketUrl: string | null;
    try { ticketUrl = normalizeTicketUrl(data.ticketUrl); } catch { return fail(w.invalid, 400); }
    const match = await prisma.match.findUnique({where: {id: data.matchId}, select: {id: true}});
    if (!match) return fail(w.empty, 404);
    const key = ticketSettingKey(match.id);
    if (ticketUrl) await prisma.systemSetting.upsert({where: {key}, create: {key, value: ticketUrl}, update: {value: ticketUrl}});
    else await prisma.systemSetting.deleteMany({where: {key}});
    for (const lng of ["ara", "heb", "eng"]) revalidatePath(`/${lng}/home`);
    return new ServerResponse(successResponse({data: {matchId: match.id, ticketUrl}}), 200);
}, {apiUrl, requiresAuth: true, requiredPermission: [Permissions.UPDATE_MATCH_HIGHLIGHT.key]});
