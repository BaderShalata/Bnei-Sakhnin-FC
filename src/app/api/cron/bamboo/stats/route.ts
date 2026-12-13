import {NextResponse} from "next/server";
import prisma from "@/custom_utils/prisma";
import {seedMatchStatsFromBambooSmart} from "../../../../../../prisma/seeder/project/apiSeeds/statsSeeder.smart";
import {BAMBOO_TOURNAMENT_ID, CURRENT_SEASON, BAMBOO_STAGE} from "@/config/apiConfigs";

// Defaults (override via query if needed)
const DEFAULT_TOURNAMENT_ID: string = BAMBOO_TOURNAMENT_ID;
const DEFAULT_SEASON_NAME: string = CURRENT_SEASON;
const DEFAULT_STAGE: string = BAMBOO_STAGE || "RegularSeason";

export async function GET(req: Request) {
    const {searchParams} = new URL(req.url);
    const tournamentId: number = Number(searchParams.get("tournamentId") ?? DEFAULT_TOURNAMENT_ID);
    const seasonName: string = searchParams.get("seasonName") ?? DEFAULT_SEASON_NAME;
    const stage: string = searchParams.get("stage") ?? DEFAULT_STAGE;

    try {
        await seedMatchStatsFromBambooSmart(prisma, tournamentId, seasonName, stage);
        return NextResponse.json({ok: true, tournamentId, seasonName, stage});
    } catch (e) {
        console.error(`[cron/stats] ${String(e)}`);
        return NextResponse.json({ok: false, error: String(e)}, {status: 500});
    }
}
