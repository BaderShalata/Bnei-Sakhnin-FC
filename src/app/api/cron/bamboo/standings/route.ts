import {NextResponse} from "next/server";
import prisma from "@/custom_utils/prisma";
import {refuseUnlessCronCaller} from "@/custom_utils/cronAuth";
import {signalAppBackend} from "@/custom_services/appSignal";
import {seedStandingsFromBambooSmart} from "../../../../../../prisma/seeder/project/apiSeeds/standingsSeeder.smart";
import {BAMBOO_TOURNAMENT_ID, CURRENT_SEASON} from "@/config/apiConfigs";

// Defaults (override via query if needed)
const DEFAULT_TOURNAMENT_ID: string = BAMBOO_TOURNAMENT_ID;
const DEFAULT_SEASON_NAME: string = CURRENT_SEASON;

export async function GET(req: Request) {
    const refused = refuseUnlessCronCaller(req);
    if (refused) return refused;

    const {searchParams} = new URL(req.url);
    const tournamentId: number = Number(
        searchParams.get("tournamentId") ?? DEFAULT_TOURNAMENT_ID
    );
    const seasonName: string = searchParams.get("seasonName") ?? DEFAULT_SEASON_NAME;

    try {
        await seedStandingsFromBambooSmart(prisma, tournamentId, seasonName);
        await signalAppBackend("standings");
        return NextResponse.json({ok: true, tournamentId, seasonName});
    } catch (e) {
        console.error(`[cron/standings] ${String(e)}`);
        return NextResponse.json({ok: false, error: String(e)}, {status: 500});
    }
}
