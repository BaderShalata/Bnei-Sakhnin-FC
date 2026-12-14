import {timingSafeEqual} from "node:crypto";
import {NextResponse} from "next/server";

/**
 * Guards the sync URLs (/api/cron/bamboo/*, /api/manual/bamboo/*). Each one makes the server
 * pull from Bamboo and write to the database, so only a caller holding CRON_SECRET may run it:
 * send it as `Authorization: Bearer <CRON_SECRET>`. With no CRON_SECRET set, the URLs stay shut.
 * The timer-based sync (custom_services/bambooAutoSync.ts) does not go through these URLs.
 *
 * Returns a response to send back when the caller is refused, or null when it may go on.
 */
export function refuseUnlessCronCaller(req: Request): NextResponse | null {
    const secret = process.env.CRON_SECRET?.trim();
    if (!secret) {
        return NextResponse.json({ok: false, error: "Not available"}, {status: 503});
    }
    const header = req.headers.get("authorization") ?? "";
    const given = header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
    const a = Buffer.from(given);
    const b = Buffer.from(secret);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
        return NextResponse.json({ok: false, error: "Unauthorized"}, {status: 401});
    }
    return null;
}
