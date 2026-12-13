/**
 * Compute season label like "25/26".
 * By default, seasons start in August (8) and end the next year.
 * Example:
 *  - 2025-10 -> "25/26"
 *  - 2026-03 -> "25/26"
 *  - 2026-08 -> "26/27"
 *
 * You can override start month via env SEASON_START_MONTH (1-12).
 */
export function getCurrentSeasonString(date = new Date()): string {
    // Allow override: e.g., SEASON_START_MONTH=7 for July
    const envStart = Number(process.env.SEASON_START_MONTH);
    const seasonStartMonth = Number.isInteger(envStart) && envStart >= 1 && envStart <= 12 ? envStart : 8; // August

    // JS months are 0-11; convert to 1-12 for clarity
    const month = date.getMonth() + 1;
    const year = date.getFullYear();

    // If before season start -> we're still in the season that started last year
    const startYear = month >= seasonStartMonth ? year : year - 1;
    const endYear = startYear + 1;

    const yy = (n: number) => String(n).slice(-2).padStart(2, "0");

    return `${yy(startYear)}/${yy(endYear)}`;
}

/** Favorite team (can stay as is or also read from env) */
export const FAV_TEAM_ID: number = Number(process.env.FAV_TEAM_ID ?? 15960);

/** Export computed season (still named like your old constant) */
export const CURRENT_SEASON: string = getCurrentSeasonString();

export const BAMBOO_API_IID : string = process.env.BAMBOO_API_IID ?? "573881b7181f46ae4c8b4567"
export const BAMBOO_TOURNAMENT_ID: string= process.env.BAMBOO_TOURNAMENT_ID ?? "902"
export const BAMBOO_STAGE: string= process.env.BAMBOO_STAGE ?? "RegularSeason"