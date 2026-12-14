import {NextResponse} from "next/server";
import prisma from "@/custom_utils/prisma";
import {refuseUnlessCronCaller} from "@/custom_utils/cronAuth";
import {signalAppBackend} from "@/custom_services/appSignal";
import {seedMatchStatsFromBambooSmart} from "../../../../../../prisma/seeder/project/apiSeeds/statsSeeder.smart";
import {
    BAMBOO_TOURNAMENT_ID,
    CURRENT_SEASON,
    BAMBOO_STAGE,
} from "@/config/apiConfigs";

// Defaults (same as cron)
const DEFAULT_TOURNAMENT_ID: string = BAMBOO_TOURNAMENT_ID;
const DEFAULT_SEASON_NAME: string = CURRENT_SEASON;
const DEFAULT_STAGE: string = BAMBOO_STAGE || "RegularSeason";

export async function GET(req: Request) {
    const refused = refuseUnlessCronCaller(req);
    if (refused) return refused;

    const {searchParams} = new URL(req.url);

    const tournamentId: number = Number(
        searchParams.get("tournamentId") ?? DEFAULT_TOURNAMENT_ID
    );
    const seasonName: string =
        searchParams.get("seasonName") ?? DEFAULT_SEASON_NAME;
    const stage: string = searchParams.get("stage") ?? DEFAULT_STAGE;
    const gameIdParam = searchParams.get("gameId");
    const gameId = gameIdParam ? Number(gameIdParam) : undefined;

    try {
        if (Number.isFinite(gameId)) {
            // Run for one specific game only
            const result = await seedMatchStatsFromBambooSmart(
                prisma,
                tournamentId,
                seasonName,
                stage,
                "all",
                {gameId}
            );
            await signalAppBackend("stats");
            return NextResponse.json({
                ok: true,
                mode: "single",
                gameId,
                resultCount: result.length,
            });
        }

        // Run for all matches
        const result = await seedMatchStatsFromBambooSmart(
            prisma,
            tournamentId,
            seasonName,
            stage,
            "all"
        );
        await signalAppBackend("stats");
        return NextResponse.json({
            ok: true,
            mode: "bulk",
            resultCount: result.length,
            tournamentId,
            seasonName,
            stage,
        });
    } catch (e) {
        console.error(`[manual/stats] ${String(e)}`);
        return NextResponse.json(
            {ok: false, error: String(e)},
            {status: 500}
        );
    }
}
