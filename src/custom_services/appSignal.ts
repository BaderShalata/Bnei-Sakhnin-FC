import prisma from "@/custom_utils/prisma";
import logger from "@/custom_services/logger";

/**
 * What changed, as the club's mobile-app backend is told it: the auto-sync's task names, and the
 * admin screens that edit the same data — "posts" is the news, which the app shows as the
 * website does.
 */
export type AppSignal =
    | "rounds"
    | "standings"
    | "stats"
    | "teams"
    | "players"
    | "admin-match"
    | "admin-team"
    | "highlights"
    | "posts";

/** The channel the mobile-app backend LISTENs on (mobile-app/apps/api, club-site-signals.ts). */
const CHANNEL = "club_site_sync";

/**
 * Tells the club's mobile-app backend that football data or news changed, so the app shows it now
 * rather than at its next poll.
 *
 * A PostgreSQL NOTIFY on this database: the backend keeps one connection open that LISTENs on
 * the channel and then reads the data back, read-only, as it always has. There is no address,
 * key or request to keep in step here; with no backend listening, the notification goes nowhere.
 *
 * Best effort, and never fails the caller: the backend still polls, more slowly, so a lost
 * signal only delays the app. Call it after the change is committed, never inside a transaction.
 */
export async function signalAppBackend(what: AppSignal): Promise<void> {
    if (!prisma) return;
    try {
        await prisma.$executeRaw`SELECT pg_notify(${CHANNEL}, ${what})`;
    } catch (err) {
        logger.rateLimit("warn", "app-signal", 10 * 60_000, `[app-signal] ${what}: ${(err as Error).message}`);
    }
}
