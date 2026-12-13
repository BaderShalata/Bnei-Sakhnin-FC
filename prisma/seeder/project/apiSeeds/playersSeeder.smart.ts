import {
    PrismaClient,
    Prisma,
    Player,
    PlayerRole,
    ContentStatus,
    Visibility,
    SyncProvider,
    PlayerPosition,
    League,
    Team,
    PlayerSyncMeta,
} from "@/generated/prisma/client";

// --------------------------- Config ---------------------------
const BAMBOO_API_BASE = "https://cdnapi.bamboo-video.com/api/football/player";
const BAMBOO_IID = process.env.BAMBOO_API_IID ?? "573881b7181f46ae4c8b4567";
const DEBUG = true;

// Sync only these fields from the API (DO NOT sync biography)
const SYNC_FIELDS = [
    "name",
    "role",
    "positionPrimary",
    "shirtNumber",
    "dateOfBirth",
    "joinedAt",
] as const;
type SyncFieldKey = (typeof SYNC_FIELDS)[number];

type Snapshot = Record<SyncFieldKey, unknown>;
type FieldLocks = Partial<Record<SyncFieldKey, boolean>>;

// --------------------------- External types ---------------------------
type BambooPlayer = {
    id: number;
    _id?: { $id?: string } | null;
    name?: string | null;
    nickname?: string | null;
    dateOfBirth?: { sec?: number | null; usec?: number | null } | null;
    stringBirthDate?: string | null;
    position?: string | null;
    shirtNumber?: string | number | null;

    hebrewName?: string | null;
    arabicName?: string | null;
    hebrewPosition?: string | null;
    arabicPosition?: string | null;

    teamId?:
        | {
        name?: string | null;
        hebrewName?: string | null;
        arabicName?: string | null;
        leagues?: Record<string, number> | null;
        leagueId?: number | null;
        optaId?: string | null;
        color?: string | null;
        secondaryColor?: string | null;
        goalieColor?: string | null;
        playerColor?: string | null;
        stadiumId?: number | { id: number } | null;
        hebrewFullName?: string | null;
        hebrewCoachName?: string | null;
        logoUrl?: string | null;
        id?: number | null;
        _id?: { $id?: string } | null;
    }
        | number
        | null;

    clubs?: Array<{
        tournamentId?: number | null;
        seasonName?: string | null; // "16/17"
        seasonId?: number | null;
        teamId?: number | null;
        isCurrentTeam?: boolean | null;
    }> | null;

    leagues?: Record<string, number | null>;
    optaId?: string | null;
};
type BambooPlayersResponse = { data?: Record<string, BambooPlayer> };

// --------------------------- Utils ---------------------------
const toInputJson = (v: unknown): Prisma.InputJsonValue =>
    JSON.parse(JSON.stringify(v ?? null)) as Prisma.InputJsonValue;

const nonEmpty = (s?: string | null): string | null => {
    const x = (s ?? "").trim();
    return x.length ? x : null;
};

const toInt = (v: unknown): number | null => {
    if (typeof v === "number" && Number.isFinite(v)) return v;
    if (typeof v === "string") {
        const n = Number(v);
        return Number.isFinite(n) ? n : null;
    }
    return null;
};

const isLikelyLatin = (s?: string | null): boolean =>
    !!s && /^[\p{L}\p{N}\s'.-]+$/u.test(s) && /[A-Za-z]/.test(s);

const parseDOB = (p: BambooPlayer): Date | null => {
    const sec = p?.dateOfBirth?.sec;
    if (typeof sec === "number" && Number.isFinite(sec)) return new Date(sec * 1000);

    const s = nonEmpty(p.stringBirthDate);
    if (!s) return null;

    const m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/);
    if (!m) return null;
    const dd = Number(m[1]);
    const mm = Number(m[2]);
    let yyyy = Number(m[3]);
    if (m[3].length === 2) yyyy = yyyy <= 29 ? 2000 + yyyy : 1900 + yyyy;

    const date = new Date(Date.UTC(yyyy, mm - 1, dd));
    return Number.isNaN(date.getTime()) ? null : date;
};

const mapRole = (pos?: string | null): PlayerRole | null => {
    const x = (pos ?? "").toLowerCase();
    if (!x) return null;
    if (x.includes("goal")) return PlayerRole.GK;
    if (x.includes("defen") || x.includes("back")) return PlayerRole.DF;
    if (x.includes("mid")) return PlayerRole.MF;
    if (x.includes("forw") || x.includes("attack") || x.includes("strik")) return PlayerRole.FW;
    return null;
};

const buildNameJson = (p: BambooPlayer): Prisma.InputJsonValue => {
    const eng = isLikelyLatin(p.name) ? p.name : null;
    const heb = p.hebrewName ?? null;
    const ara = p.arabicName ?? null;
    const obj: Record<string, string> = {};
    if (eng) obj.eng = eng;
    if (heb) obj.heb = heb;
    if (ara) obj.ara = ara;
    return toInputJson(obj);
};

// Deep equality check
function deepEqual(a: unknown, b: unknown): boolean {
    if (a === b) return true;
    if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
    if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
    const aKeys = Object.keys(a as Record<string, unknown>).sort();
    const bKeys = Object.keys(b as Record<string, unknown>).sort();
    if (aKeys.length !== bKeys.length) return false;
    for (let i = 0; i < aKeys.length; i++) {
        if (aKeys[i] !== bKeys[i]) return false;
        const k = aKeys[i];
        const av = (a as Record<string, unknown>)[k];
        const bv = (b as Record<string, unknown>)[k];
        if (!deepEqual(av, bv)) return false;
    }
    return true;
}

// Snapshot of tracked fields (biography intentionally excluded)
function extractSnapshot(p: Player): Snapshot {
    return {
        name: p.name ?? null,
        role: p.role ?? null,
        positionPrimary: p.positionPrimary ?? null,
        shirtNumber: p.shirtNumber ?? null,
        dateOfBirth: p.dateOfBirth ?? null,
        joinedAt: p.joinedAt ?? null,
    };
}

// Map external payload to fields we sync (biography excluded)
function mapExternalToFields(bp: BambooPlayer): Partial<Record<SyncFieldKey, unknown>> {
    const role = mapRole(bp.position);
    const shirt = toInt(bp.shirtNumber);
    const dob = parseDOB(bp);

    const currentEntries =
        (bp.clubs ?? []).filter((c) => c?.isCurrentTeam && typeof c.seasonName === "string") ?? [];
    let joinedAt: Date | null = null;
    const earliestSeason = currentEntries.map((c) => c.seasonName as string).sort()[0];
    if (earliestSeason) {
        const m = earliestSeason.match(/^(\d{2})\/(\d{2})$/);
        if (m) {
            const startYear = Number(m[1]) <= 29 ? 2000 + Number(m[1]) : 1900 + Number(m[1]);
            joinedAt = new Date(Date.UTC(startYear, 6, 1));
        }
    }

    const positionPrimary = mapPositionPrimary(
        bp.arabicPosition,
        bp.hebrewPosition,
        bp.position
    );

    return {
        name: buildNameJson(bp),
        role: role ?? null,
        positionPrimary: positionPrimary ?? null,
        shirtNumber: shirt,
        dateOfBirth: dob,
        joinedAt,
    };
}

// --------------------------- External fetch ---------------------------
async function fetchBambooPlayers(teamExternalId: number): Promise<BambooPlayer[]> {
    const url = new URL(BAMBOO_API_BASE);
    url.searchParams.set("format", "json");
    url.searchParams.set("iid", BAMBOO_IID);
    url.searchParams.set("filter", JSON.stringify({teamId: teamExternalId}));

    const res = await fetch(url.toString(), {
        method: "GET",
        headers: {Accept: "application/json"},
        cache: "no-store",
    });
    if (!res.ok) throw new Error(`Bamboo API responded ${res.status}: ${await res.text()}`);
    const data = (await res.json()) as BambooPlayersResponse;
    return Object.values(data?.data ?? {});
}

// --------------------------- Team ensure (optional) ---------------------------
async function ensureTeamFromPayload(prisma: PrismaClient, p: BambooPlayer): Promise<Team | null> {
    const t = p.teamId && typeof p.teamId === "object" ? p.teamId : null;
    const extId = t?.id ?? (typeof p.teamId === "number" ? p.teamId : null);
    if (!extId) return null;

    const found = await prisma.team.findFirst({where: {externalNumericId: extId}});
    if (found) return found;

    const leagueExtId = t?.leagueId ?? null;
    let leagueId: string | null = null;
    if (leagueExtId != null) {
        const league: League | null = await prisma.league.findFirst({
            where: {externalNumericId: leagueExtId},
        });
        if (league) leagueId = league.id;
    }

    return prisma.team.create({
        data: {
            externalNumericId: extId,
            mongoObjectId: t?._id?.$id ?? null,
            optaId: t?.optaId ?? null,
            name: toInputJson({
                eng: nonEmpty(t?.name),
                heb: nonEmpty(t?.hebrewName),
                ara: nonEmpty(t?.arabicName),
            }),
            fullName: toInputJson({heb: nonEmpty(t?.hebrewFullName) ?? undefined}),
            coachName: toInputJson({heb: nonEmpty(t?.hebrewCoachName) ?? undefined}),
            primaryColor: nonEmpty(t?.color),
            secondaryColor: nonEmpty(t?.secondaryColor),
            goalieColor: nonEmpty(t?.goalieColor),
            playerColor: nonEmpty(t?.playerColor),
            logoUrl: nonEmpty(t?.logoUrl),
            ...(leagueId ? {currentLeague: {connect: {id: leagueId}}} : {}),
        },
    });
}

// --------------------------- Smart upsert with locks ---------------------------
async function ensurePlayerSyncMeta(
    prisma: Prisma.TransactionClient,
    player: Player,
    externalId: string
): Promise<PlayerSyncMeta> {
    const existing = await prisma.playerSyncMeta.findUnique({
        where: {provider_externalId: {provider: SyncProvider.BAMBOO, externalId}},
    });
    if (existing) return existing;

    return prisma.playerSyncMeta.create({
        data: {
            playerId: player.id,
            provider: SyncProvider.BAMBOO,
            externalId,
            fieldLocks: {},
            lastSnapshot: toInputJson(extractSnapshot(player)),
            lastExternal: Prisma.DbNull,
            lastImportedAt: new Date(),
        },
    });
}

function detectManualEdits(
    current: Snapshot,
    last: Snapshot | null,
    prevLocks: FieldLocks
): FieldLocks {
    const out: FieldLocks = {...prevLocks};
    for (const key of SYNC_FIELDS) {
        const was = last ? (last[key] ?? null) : null;
        const now = current[key] ?? null;
        const changedByUser = last ? !deepEqual(now, was) : false;
        if (changedByUser) out[key] = true;
    }
    return out;
}

function buildUpdateFromExternal(
    db: Snapshot,
    ext: Partial<Record<SyncFieldKey, unknown>>,
    locks: FieldLocks
): Partial<Record<SyncFieldKey, unknown>> {
    const updates: Partial<Record<SyncFieldKey, unknown>> = {};
    for (const key of SYNC_FIELDS) {
        if (locks[key]) continue;
        const externalValue = ext[key];
        if (externalValue === null || externalValue === undefined) continue;
        const same = deepEqual(db[key] ?? null, externalValue ?? null);
        if (!same) updates[key] = externalValue;
    }
    return updates;
}

function toPrismaUpdateInput(
    updates: Partial<Record<SyncFieldKey, unknown>>
): Prisma.PlayerUpdateInput {
    const data: Prisma.PlayerUpdateInput = {};
    if ("name" in updates) data.name = updates.name as Prisma.InputJsonValue;
    if ("role" in updates) data.role = updates.role as PlayerRole;
    if ("positionPrimary" in updates) {
        data.positionPrimary = updates.positionPrimary as PlayerPosition;
    }
    if ("shirtNumber" in updates) data.shirtNumber = updates.shirtNumber as number;
    if ("dateOfBirth" in updates) data.dateOfBirth = updates.dateOfBirth as Date;
    if ("joinedAt" in updates) data.joinedAt = updates.joinedAt as Date;
    return data;
}

async function createPlayerFromExternal(
    prisma: Prisma.TransactionClient,
    bp: BambooPlayer,
    team: Team | null
): Promise<Player> {
    const role = mapRole(bp.position) ?? undefined;
    const dob = parseDOB(bp);
    const shirt = toInt(bp.shirtNumber) ?? undefined;
    const positionPrimary = mapPositionPrimary(
        bp.arabicPosition,
        bp.hebrewPosition,
        bp.position
    ) ?? undefined;

    return prisma.player.create({
        data: {
            name: buildNameJson(bp),
            slugKey: `player_${bp.id}`,

            // biography intentionally NOT set from API
            role,
            positionPrimary,
            shirtNumber: shirt,
            dateOfBirth: dob ?? undefined,

            status: ContentStatus.PUBLISHED,
            visibility: Visibility.PUBLIC,
            isFeatured: false,
            publishedAt: new Date(),
            ...(team
                ? {
                    currentTeam: {
                        connect: {id: team.id},
                    },
                }
                : {}),
        },
    });
}

async function upsertOnePlayerSmart(
    prisma: PrismaClient,
    bp: BambooPlayer,
    team: Team | null
): Promise<Player> {
    const externalId = String(bp.id);

    return prisma.$transaction(async (tx) => {
        let meta = await tx.playerSyncMeta.findUnique({
            where: { provider_externalId: { provider: SyncProvider.BAMBOO, externalId } },
        });

        let player: Player | null = null;
        if (meta) {
            player = await tx.player.findUnique({ where: { id: meta.playerId } });
        }

        if (!player) {
            const bySlug = await tx.player.findUnique({ where: { slugKey: `player_${bp.id}` } });
            if (bySlug) {
                player = bySlug;
                if (meta) {
                    if (meta.playerId !== bySlug.id) {
                        meta = await tx.playerSyncMeta.update({
                            where: { id: meta.id },
                            data: { playerId: bySlug.id },
                        });
                    }
                } else {
                    meta = await ensurePlayerSyncMeta(tx, bySlug, externalId);
                }
            } else {
                player = await createPlayerFromExternal(tx, bp, team);
                if (meta) {
                    meta = await tx.playerSyncMeta.update({
                        where: { id: meta.id },
                        data: { playerId: player.id },
                    });
                } else {
                    meta = await ensurePlayerSyncMeta(tx, player, externalId);
                }
            }
        }

        if (!meta) throw new Error("Invariant: playerSyncMeta missing after ensure");
        if (!player) throw new Error("Invariant: player missing after ensure");

        let updatedPlayer = player;

        // Always update currentTeam from API if team is provided, even when auto-sync is disabled.
        if (team && player.currentTeamId !== team.id) {
            updatedPlayer = await tx.player.update({
                where: { id: player.id },
                data: {
                    currentTeam: {
                        connect: { id: team.id },
                    },
                },
            });
        }

        // If auto-sync is disabled, we still update currentTeam but skip syncing other fields.
        if (meta.disabledAutoSync) {
            await tx.playerSyncMeta.update({
                where: { id: meta.id },
                data: {
                    lastExternal: toInputJson({...bp, verifiedRosterSeasons: Object.keys(bp.leagues ?? {})}),
                    lastImportedAt: new Date(),
                },
            });
            return updatedPlayer;
        }

        const currentSnap = extractSnapshot(updatedPlayer);
        const prevSnapshot = (meta.lastSnapshot as Snapshot | null) ?? null;
        const prevLocks = (meta.fieldLocks as FieldLocks | null) ?? {};
        const newLocks = detectManualEdits(currentSnap, prevSnapshot, prevLocks);

        const externalMapped = mapExternalToFields(bp);
        const rawUpdates = buildUpdateFromExternal(currentSnap, externalMapped, newLocks);
        const prismaUpdates: Prisma.PlayerUpdateInput = toPrismaUpdateInput(rawUpdates);

        let finalPlayer = updatedPlayer;
        if (Object.keys(prismaUpdates).length > 0) {
            finalPlayer = await tx.player.update({
                where: { id: updatedPlayer.id },
                data: prismaUpdates,
            });
        }

        const finalSnap = extractSnapshot(finalPlayer);
        await tx.playerSyncMeta.update({
            where: { id: meta.id },
            data: {
                fieldLocks: toInputJson(newLocks),
                lastSnapshot: toInputJson(finalSnap),
                lastExternal: toInputJson({...bp, verifiedRosterSeasons: Object.keys(bp.leagues ?? {})}),
                lastImportedAt: new Date(),
            },
        });

        return finalPlayer;
    });
}

// 4) Helpers: normalizers + mappers

const stripDiacritics = (s: string): string =>
    s.normalize("NFKD").replace(/\p{M}/gu, "");

const norm = (s?: string | null): string =>
    stripDiacritics((s ?? "").toLowerCase().trim());

// Hebrew → PlayerPosition
function mapHebrewPosition(h?: string | null): PlayerPosition | null {
    const s = norm(h);
    if (!s) return null;
    if (s.includes("שוער")) return PlayerPosition.GK;

    if (s.includes("מגן כנף ימני")) return PlayerPosition.RWB;
    if (s.includes("מגן כנף שמאלי")) return PlayerPosition.LWB;
    if (s.includes("מגן ימני")) return PlayerPosition.RB;
    if (s.includes("מגן שמאלי")) return PlayerPosition.LB;

    if (s.includes("בלם")) return PlayerPosition.CB;

    if (s.includes("קשר אחורי")) return PlayerPosition.DM;
    if (s.includes("קשר התקפי")) return PlayerPosition.AM;
    if (s.includes("קשר מרכזי")) return PlayerPosition.CM;
    if (s.includes("קשר ימני")) return PlayerPosition.RM;
    if (s.includes("קשר שמאלי")) return PlayerPosition.LM;
    if (s.includes("קשר")) return PlayerPosition.CM;

    if (s.includes("קיצוני ימני")) return PlayerPosition.RW;
    if (s.includes("קיצוני שמאלי")) return PlayerPosition.LW;

    if (s.includes("חלוץ שני")) return PlayerPosition.SS;
    if (s.includes("חלוץ מרכזי")) return PlayerPosition.CF;
    if (s.includes("חלוץ")) return PlayerPosition.ST;

    if (s.includes("הגנה")) return PlayerPosition.CB;
    return null;
}

// Arabic → PlayerPosition
function mapArabicPosition(a?: string | null): PlayerPosition | null {
    const s = norm(a).replace(/أ/g, "ا");
    if (!s) return null;
    if (s.includes("حارس")) return PlayerPosition.GK;

    if (/ظهير.*ايمن/.test(s)) return PlayerPosition.RB;
    if (/ظهير.*ايسر/.test(s)) return PlayerPosition.LB;
    if (/جناح.*ايمن/.test(s)) return PlayerPosition.RW;
    if (/جناح.*ايسر/.test(s)) return PlayerPosition.LW;
    if (s.includes("جناح") && !s.includes("دفاع")) return PlayerPosition.RW;

    if (s.includes("محور دفاعي")) return PlayerPosition.DM;
    if (s === "محور" || /\bمحور(?!.*دفاعي)/.test(s)) return PlayerPosition.CM;
    if (s.includes("صانع العاب")) return PlayerPosition.AM;
    if (s.includes("وسط ايمن")) return PlayerPosition.RM;
    if (s.includes("وسط ايسر")) return PlayerPosition.LM;
    if (s.includes("خط وسط")) return PlayerPosition.CM;

    if (s.includes("قلب دفاع") || s.includes("خط دفاع")) return PlayerPosition.CB;

    if (s.includes("مهاجم ثاني")) return PlayerPosition.SS;
    if (s.includes("مهاجم مركزي")) return PlayerPosition.CF;
    if (s.includes("مهاجم صريح")) return PlayerPosition.ST;
    if (s.includes("مهاجم")) return PlayerPosition.ST;

    if (s.includes("لاعب")) return null;
    return null;
}

// English/generic → PlayerPosition
function mapEnglishPosition(p?: string | null): PlayerPosition | null {
    const s = norm(p);
    if (!s) return null;

    if (s.includes("goal") || s.includes("keeper")) return PlayerPosition.GK;

    if (s.includes("right wing back")) return PlayerPosition.RWB;
    if (s.includes("left wing back")) return PlayerPosition.LWB;
    if (s.includes("right back")) return PlayerPosition.RB;
    if (s.includes("left back")) return PlayerPosition.LB;

    if (s.includes("centre back") || s.includes("center back") || s.includes("cb"))
        return PlayerPosition.CB;
    if (s.includes("defen")) return PlayerPosition.CB;

    if (s.includes("defensive mid") || /\bdm\b/.test(s)) return PlayerPosition.DM;
    if (s.includes("attacking mid") || /\bam\b/.test(s)) return PlayerPosition.AM;
    if (s.includes("right mid") || /\brm\b/.test(s)) return PlayerPosition.RM;
    if (s.includes("left mid") || /\blm\b/.test(s)) return PlayerPosition.LM;
    if (s.includes("mid")) return PlayerPosition.CM;

    if (s.includes("right wing") || /\brw\b/.test(s)) return PlayerPosition.RW;
    if (s.includes("left wing") || /\blw\b/.test(s)) return PlayerPosition.LW;

    if (s.includes("second striker") || /\bss\b/.test(s)) return PlayerPosition.SS;
    if (s.includes("center forward") || s.includes("centre forward") || /\bcf\b/.test(s))
        return PlayerPosition.CF;
    if (s.includes("striker")) return PlayerPosition.ST;
    if (s.includes("forward")) return PlayerPosition.ST;

    if (s === "n/a" || s === "na") return null;
    return null;
}

// Pick the best we can from arabic/hebrew/english with sensible fallbacks
function mapPositionPrimary(
    arabic?: string | null,
    hebrew?: string | null,
    englishGeneric?: string | null
): PlayerPosition | null {
    const a = mapArabicPosition(arabic);
    if (a) return a;
    const h = mapHebrewPosition(hebrew);
    if (h) return h;

    const e = mapEnglishPosition(englishGeneric);
    if (e) return e;

    const g = norm(englishGeneric);
    if (g.includes("goalie")) return PlayerPosition.GK;
    if (g.includes("defenseman")) return PlayerPosition.CB;
    if (g.includes("mid-fielder") || g.includes("midfielder")) return PlayerPosition.CM;
    if (g.includes("forward")) return PlayerPosition.ST;

    return null;
}

// --------------------------- Public seeder API ---------------------------
export async function seedPlayersFromBambooSmart(
    prisma: PrismaClient,
    teamExternalId: number,
    opts: { ensureTeam?: boolean } = {ensureTeam: true}
): Promise<void> {
    if (DEBUG) {
        console.info(`Fetching players for team externalId=${teamExternalId} ...`);
    }

    const players = await fetchBambooPlayers(teamExternalId);
    if (!players.length) {
        console.warn(`No players returned for team ${teamExternalId}`);
        return;
    }

    let teamRecord: Team | null = await prisma.team.findFirst({
        where: {externalNumericId: teamExternalId},
    });

    if (!teamRecord && opts.ensureTeam) {
        const withTeamObj = players.find((p) => p.teamId && typeof p.teamId === "object");
        if (withTeamObj) {
            teamRecord = await ensureTeamFromPayload(prisma, withTeamObj);
        }
    }

    if (!teamRecord && DEBUG) {
        console.warn(
            `Team not found or created for externalNumericId=${teamExternalId}; players will not be linked to a currentTeam.`
        );
    }

    // Remove current-roster confirmation from players absent in this fresh team response.
    const incomingIds = new Set(players.map(p => String(p.id)));
    const old = await prisma.playerSyncMeta.findMany({where:{provider:SyncProvider.BAMBOO,player:{currentTeam:{externalNumericId:teamExternalId}}},select:{id:true,externalId:true,lastExternal:true}});
    for(const row of old){if(!incomingIds.has(row.externalId)&&row.lastExternal&&typeof row.lastExternal==='object'&&!Array.isArray(row.lastExternal)){await prisma.playerSyncMeta.update({where:{id:row.id},data:{lastExternal:toInputJson({...row.lastExternal,verifiedRosterSeasons:[]})}});}}
    for (const bp of players) {
        try {
            await upsertOnePlayerSmart(prisma, bp, teamRecord);
        } catch (e) {
            console.error(`Failed to upsert player extId=${bp.id}: ${(e as Error).message}`);
        }
    }

    if (DEBUG) {
        console.info(`Players seeding completed for team ${teamExternalId}.`);
    }
}
