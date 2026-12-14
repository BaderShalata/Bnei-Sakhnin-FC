import {NextResponse} from "next/server";
import prisma from "@/custom_utils/prisma";
import {refuseUnlessCronCaller} from "@/custom_utils/cronAuth";
import {signalAppBackend} from "@/custom_services/appSignal";
import {seedRoundsAndMatchesFromBambooSmart} from "../../../../../../prisma/seeder/project/apiSeeds/roundsSeeder.smart";
import {BAMBOO_STAGE, BAMBOO_TOURNAMENT_ID, CURRENT_SEASON} from "@/config/apiConfigs";

// Defaults for Ligat Ha'Al example (you can also pass via query)
const DEFAULT_TOURNAMENT_ID: string = BAMBOO_TOURNAMENT_ID;
const DEFAULT_SEASON_NAME: string = CURRENT_SEASON;
const DEFAULT_STAGE: string = BAMBOO_STAGE;

export async function GET(req: Request) {
    const refused = refuseUnlessCronCaller(req);
    if (refused) return refused;

    const {searchParams} = new URL(req.url);
    const tournamentId: number = Number(searchParams.get("tournamentId") ?? DEFAULT_TOURNAMENT_ID);
    const seasonName: string = searchParams.get("seasonName") ?? DEFAULT_SEASON_NAME;
    const stage: string = searchParams.get("stage") ?? DEFAULT_STAGE;

    try {
        await seedRoundsAndMatchesFromBambooSmart(prisma, tournamentId, seasonName, stage);
        await signalAppBackend("rounds");
        return NextResponse.json({ok: true, tournamentId, seasonName, stage});
    } catch (e) {
        console.error(`[cron] ${String(e)}`);
        return NextResponse.json({ok: false, error: String(e)}, {status: 500});
    }
}
