import {
    PrismaClient,
    Prisma,
    Team,
    League,
    Season,
    Stadium,
    TeamSyncMeta,
    SyncProvider,
} from "@/generated/prisma/client";

/* ------------------------- Config & Types ------------------------- */
const BAMBOO_API_BASE =
    "https://cdnapi.bamboo-video.com/api/football/team";
const BAMBOO_IID = process.env.BAMBOO_API_IID ?? "573881b7181f46ae4c8b4567";
const DEBUG = true;

// Fields we auto-sync (others are manual-only)
const SYNC_FIELDS = [
    "name",
    "fullName",
    "sponsorName",
    "coachName",
    "primaryColor",
    "secondaryColor",
    "goalieColor",
    "playerColor",
    "logoUrl",
    "coverImgUrl",
    "homeStadiumId",
    "currentLeagueId",
] as const;
type SyncFieldKey = (typeof SYNC_FIELDS)[number];

type Snapshot = Record<SyncFieldKey, unknown>;
type FieldLocks = Partial<Record<SyncFieldKey, boolean>>;

type BambooStadium =
    | number
    | {
    id?: number | null;
    _id?: { $id?: string } | null;
    name?: string | null;
    hebrewName?: string | null;
    arabicName?: string | null;
}
    | null;

type BambooTeam = {
    id: number;
    _id?: { $id?: string } | null;

    name?: string | null;
    hebrewName?: string | null;
    arabicName?: string | null;

    longName?: string | null;
    sponsorName?: string | null;
    hebrewFullName?: string | null;
    hebrewCoachName?: string | null;

    leagues?: Record<string, number> | null; // e.g. {"25/26":902}
    leagueId?: number | null;

    optaId?: string | null;

    color?: string | null;
    secondaryColor?: string | null;
    goalieColor?: string | null;
    playerColor?: string | null;

    logoUrl?: string | null;
    coverImgUrl?: string | null;

    stadiumId?: BambooStadium;
};

type BambooTeamsResponse = { data?: Record<string, BambooTeam> };

/* ------------------------------ Utils ------------------------------ */
const toInputJson = (v: unknown): Prisma.InputJsonValue =>
    JSON.parse(JSON.stringify(v ?? null)) as Prisma.InputJsonValue;

const nonEmpty = (s?: string | null): string | null => {
    const x = (s ?? "").trim();
    return x.length ? x : null;
};

const normalizeHex = (s?: string | null): string | null => {
    if (!s) return null;
    let v = s.trim();
    if (!v) return null;
    if (!v.startsWith("#")) v = `#${v}`;
    v = v.toLowerCase();
    return /^#[0-9a-f]{6}([0-9a-f]{2})?$/.test(v) ? v : null;
};

function deepEqual(a: unknown, b: unknown): boolean {
    if (a === b) return true;

    // Treat NaN === NaN
    if (typeof a === "number" && typeof b === "number" && Number.isNaN(a) && Number.isNaN(b)) {
        return true;
    }

    // Dates
    if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();

    // Arrays
    if (Array.isArray(a) && Array.isArray(b)) {
        if (a.length !== b.length) return false;
        for (let i = 0; i < a.length; i++) {
            if (!deepEqual(a[i], b[i])) return false;
        }
        return true;
    }
    // Mismatch array vs non-array
    if (Array.isArray(a) !== Array.isArray(b)) return false;

    // Objects
    if (
        typeof a === "object" &&
        typeof b === "object" &&
        a !== null &&
        b !== null
    ) {
        const aRec = a as Record<string, unknown>;
        const bRec = b as Record<string, unknown>;

        const aKeys = Object.keys(aRec).sort();
        const bKeys = Object.keys(bRec).sort();
        if (aKeys.length !== bKeys.length) return false;

        for (let i = 0; i < aKeys.length; i++) {
            if (aKeys[i] !== bKeys[i]) return false;
            const k = aKeys[i];
            const av = aRec[k];
            const bv = bRec[k];
            if (!deepEqual(av, bv)) return false;
        }
        return true;
    }

    return false;
}

/* ------------------------ External fetch ------------------------ */
async function fetchBambooTeams(leagueExternalId: number): Promise<BambooTeam[]> {
    const url = new URL(BAMBOO_API_BASE);
    url.searchParams.set("format", "json");
    url.searchParams.set("iid", BAMBOO_IID);
    url.searchParams.set("filter", JSON.stringify({ leagueId: leagueExternalId }));

    const res = await fetch(url.toString(), {
        method: "GET",
        headers: { Accept: "application/json" },
        cache: "no-store",
    });
    if (!res.ok) throw new Error(`Bamboo API ${res.status}: ${await res.text()}`);
    const data = (await res.json()) as BambooTeamsResponse;
    return Object.values(data?.data ?? {});
}

/* ---------------------- Ensure helpers (tx) ---------------------- */
async function ensureLeagueByExtId(
    tx: Prisma.TransactionClient,
    externalNumericId: number | null | undefined
): Promise<League | null> {
    if (!externalNumericId) return null;
    return tx.league.upsert({
        where: { externalNumericId },
        update: {},
        create: { externalNumericId },
    });
}

async function ensureSeasonByCode(
    tx: Prisma.TransactionClient,
    code: string
): Promise<Season> {
    return tx.season.upsert({
        where: { code },
        update: {},
        create: { code },
    });
}

async function ensureStadiumFromPayload(
    tx: Prisma.TransactionClient,
    stadium: BambooStadium
): Promise<Stadium | null> {
    if (!stadium) return null;

    // numeric id case
    if (typeof stadium === "number") {
        if (!Number.isFinite(stadium) || stadium <= 0) return null;
        const found = await tx.stadium.findFirst({ where: { externalNumericId: stadium } });
        return found ?? tx.stadium.create({ data: { externalNumericId: stadium } });
    }

    // object case
    const ext = stadium.id && stadium.id > 0 ? stadium.id : null;
    const found =
        ext != null ? await tx.stadium.findFirst({ where: { externalNumericId: ext } }) : null;

    if (found) return found;

    if (ext == null) {
        // no reliable external id ⇒ do not create to avoid duplicates
        return null;
    }

    return tx.stadium.create({
        data: {
            externalNumericId: ext,
            mongoObjectId: stadium._id?.$id ?? null,
            name: toInputJson({
                eng: nonEmpty(stadium.name),
                heb: nonEmpty(stadium.hebrewName),
                ara: nonEmpty(stadium.arabicName),
            }),
        },
    });
}

async function ensureTeamSeasonLeagues(
    tx: Prisma.TransactionClient,
    teamId: string,
    leaguesMap?: Record<string, number> | null
) {
    if (!leaguesMap) return;
    for (const [seasonCode, leagueExt] of Object.entries(leaguesMap)) {
        if (!leagueExt) continue;
        const season = await ensureSeasonByCode(tx, seasonCode);
        const league = await ensureLeagueByExtId(tx, leagueExt);
        if (!league) continue;
        await tx.teamSeasonLeague.upsert({
            where: { teamId_seasonId: { teamId, seasonId: season.id } },
            update: { leagueId: league.id },
            create: { teamId, seasonId: season.id, leagueId: league.id },
        });
    }
}

/* --------------------- Snapshot & mapping --------------------- */
function extractSnapshot(t: Team): Snapshot {
    return {
        name: t.name ?? null,
        fullName: t.fullName ?? null,
        sponsorName: t.sponsorName ?? null,
        coachName: t.coachName ?? null,
        primaryColor: t.primaryColor ?? null,
        secondaryColor: t.secondaryColor ?? null,
        goalieColor: t.goalieColor ?? null,
        playerColor: t.playerColor ?? null,
        logoUrl: t.logoUrl ?? null,
        coverImgUrl: t.coverImgUrl ?? null,
        homeStadiumId: t.homeStadiumId ?? null,
        currentLeagueId: t.currentLeagueId ?? null,
    };
}

function buildNameJson(t: BambooTeam): Prisma.InputJsonValue {
    const obj: Record<string, string> = {};
    const eng = nonEmpty(t.name);
    const heb = nonEmpty(t.hebrewName);
    const ara = nonEmpty(t.arabicName);
    if (eng) obj.eng = eng;
    if (heb) obj.heb = heb;
    if (ara) obj.ara = ara;
    return toInputJson(obj);
}

function buildFullNameJson(t: BambooTeam): Prisma.InputJsonValue | null {
    const obj: Record<string, string> = {};
    const heb = nonEmpty(t.hebrewFullName);
    const eng = nonEmpty(t.longName);
    if (heb) obj.heb = heb;
    if (eng) obj.eng = eng;
    return Object.keys(obj).length ? toInputJson(obj) : null;
}

// Map non-relational fields only. Relations are injected later.
function mapExternalScalarFields(t: BambooTeam) {
    return {
        name: buildNameJson(t),
        fullName: buildFullNameJson(t),
        sponsorName: (() => {
            const s = nonEmpty(t.sponsorName);
            return s ? toInputJson({ eng: s }) : null;
        })(),
        coachName: (() => {
            const s = nonEmpty(t.hebrewCoachName);
            return s ? toInputJson({ heb: s }) : null;
        })(),
        primaryColor: normalizeHex(t.color),
        secondaryColor: normalizeHex(t.secondaryColor),
        goalieColor: normalizeHex(t.goalieColor),
        playerColor: normalizeHex(t.playerColor),
        logoUrl: nonEmpty(t.logoUrl),
        coverImgUrl: nonEmpty(t.coverImgUrl),
    } as const;
}

function detectManualEdits(
    current: Snapshot,
    last: Snapshot | null,
    prevLocks: FieldLocks
): FieldLocks {
    const out: FieldLocks = { ...prevLocks };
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
        if (externalValue === undefined) continue; // do not touch
        if (externalValue === null) continue;      // avoid nulling manual values
        const same = deepEqual(db[key] ?? null, externalValue);
        if (!same) updates[key] = externalValue;
    }
    return updates;
}

function toPrismaUpdateInput(
    updates: Partial<Record<SyncFieldKey, unknown>>
): Prisma.TeamUpdateInput {
    const data: Prisma.TeamUpdateInput = {};
    if ("name" in updates) data.name = updates.name as Prisma.InputJsonValue;
    if ("fullName" in updates) data.fullName = updates.fullName as Prisma.InputJsonValue;
    if ("sponsorName" in updates) data.sponsorName = updates.sponsorName as Prisma.InputJsonValue;
    if ("coachName" in updates) data.coachName = updates.coachName as Prisma.InputJsonValue;

    if ("primaryColor" in updates) data.primaryColor = updates.primaryColor as string;
    if ("secondaryColor" in updates) data.secondaryColor = updates.secondaryColor as string;
    if ("goalieColor" in updates) data.goalieColor = updates.goalieColor as string;
    if ("playerColor" in updates) data.playerColor = updates.playerColor as string;

    if ("logoUrl" in updates) data.logoUrl = updates.logoUrl as string;
    if ("coverImgUrl" in updates) data.coverImgUrl = updates.coverImgUrl as string;

    if ("homeStadiumId" in updates) {
        const id = updates.homeStadiumId as string | null | undefined;
        data.homeStadium = id ? { connect: { id } } : { disconnect: true };
    }
    if ("currentLeagueId" in updates) {
        const id = updates.currentLeagueId as string | null | undefined;
        data.currentLeague = id ? { connect: { id } } : { disconnect: true };
    }
    return data;
}

/* --------------------- SyncMeta helpers (tx) --------------------- */
async function ensureTeamSyncMeta(
    tx: Prisma.TransactionClient,
    team: Team,
    externalId: string
): Promise<TeamSyncMeta> {
    const existing = await tx.teamSyncMeta.findUnique({
        where: { provider_externalId: { provider: SyncProvider.BAMBOO, externalId } },
    });
    if (existing) return existing;

    return tx.teamSyncMeta.create({
        data: {
            teamId: team.id,
            provider: SyncProvider.BAMBOO,
            externalId,
            fieldLocks: {},
            lastSnapshot: toInputJson(extractSnapshot(team)),
            lastExternal: Prisma.DbNull,
            lastImportedAt: new Date(),
        },
    });
}

/* --------------------- Create / Upsert (tx) --------------------- */
async function createTeamFromExternal(
    tx: Prisma.TransactionClient,
    t: BambooTeam,
    refs: { leagueId: string | null; stadiumId: string | null }
): Promise<Team> {
    return tx.team.create({
        data: {
            externalNumericId: t.id,
            mongoObjectId: t._id?.$id ?? null,
            optaId: nonEmpty(t.optaId),

            name: buildNameJson(t),
            fullName: buildFullNameJson(t) ?? {},
            sponsorName: (() => {
                const s = nonEmpty(t.sponsorName);
                return s ? toInputJson({ eng: s }) : null;
            })()?? {},
            coachName: (() => {
                const s = nonEmpty(t.hebrewCoachName);
                return s ? toInputJson({ heb: s }) : null;
            })() ?? {},

            primaryColor: normalizeHex(t.color),
            secondaryColor: normalizeHex(t.secondaryColor),
            goalieColor: normalizeHex(t.goalieColor),
            playerColor: normalizeHex(t.playerColor),

            logoUrl: nonEmpty(t.logoUrl),
            coverImgUrl: nonEmpty(t.coverImgUrl),

            ...(refs.stadiumId ? { homeStadium: { connect: { id: refs.stadiumId } } } : {}),
            ...(refs.leagueId ? { currentLeague: { connect: { id: refs.leagueId } } } : {}),
        },
    });
}

async function upsertOneTeamSmart(
    prisma: PrismaClient,
    input: BambooTeam
): Promise<Team> {
    const externalId = String(input.id);

    return prisma.$transaction(async (tx) => {
        // Prepare relations first: league & stadium & seasons
        const league = await ensureLeagueByExtId(tx, input.leagueId ?? null);
        const stadium = await ensureStadiumFromPayload(tx, input.stadiumId ?? null);

        // Try to load meta & team
        let meta = await tx.teamSyncMeta.findUnique({
            where: { provider_externalId: { provider: SyncProvider.BAMBOO, externalId } },
        });

        let team: Team | null = null;
        if (meta) team = await tx.team.findUnique({ where: { id: meta.teamId } });

        // Fallback by externalNumericId
        if (!team) {
            const byExt = await tx.team.findFirst({ where: { externalNumericId: input.id } });
            if (byExt) {
                team = byExt;
                if (meta) {
                    if (meta.teamId !== byExt.id) {
                        meta = await tx.teamSyncMeta.update({
                            where: { id: meta.id },
                            data: { teamId: byExt.id },
                        });
                    }
                } else {
                    meta = await ensureTeamSyncMeta(tx, byExt, externalId);
                }
            } else {
                // Create new
                team = await createTeamFromExternal(tx, input, {
                    leagueId: league?.id ?? null,
                    stadiumId: stadium?.id ?? null,
                });
                meta = await ensureTeamSyncMeta(tx, team, externalId);
            }
        }

        if (!meta) throw new Error("Invariant: TeamSyncMeta missing after ensure");
        if (!team) throw new Error("Invariant: Team missing after ensure");

        // Respect global disable
        if (meta.disabledAutoSync) {
            await tx.teamSyncMeta.update({
                where: { id: meta.id },
                data: { lastExternal: toInputJson(input), lastImportedAt: new Date() },
            });
            return team;
        }

        // Build external mapped fields (scalars only)
        const scalars = mapExternalScalarFields(input);

        // Inject relation targets as external values for diffing/locking
        const extForDiff: Partial<Record<SyncFieldKey, unknown>> = {
            ...scalars,
            homeStadiumId: stadium?.id ?? null,
            currentLeagueId: league?.id ?? null,
        };

        // Compute diff with locks
        const currentSnap = extractSnapshot(team);
        const prevSnapshot = (meta.lastSnapshot as Snapshot | null) ?? null;
        const prevLocks = (meta.fieldLocks as FieldLocks | null) ?? {};
        const newLocks = detectManualEdits(currentSnap, prevSnapshot, prevLocks);
        const rawUpdates = buildUpdateFromExternal(currentSnap, extForDiff, newLocks);
        const prismaUpdates = toPrismaUpdateInput(rawUpdates);

        // Apply updates
        let updatedTeam = team;
        if (Object.keys(prismaUpdates).length > 0) {
            updatedTeam = await tx.team.update({
                where: { id: team.id },
                data: prismaUpdates,
            });
        }

        // Ensure pivot TeamSeasonLeague from map
        await ensureTeamSeasonLeagues(tx, updatedTeam.id, input.leagues ?? null);

        // Update meta
        const finalSnap = extractSnapshot(updatedTeam);
        await tx.teamSyncMeta.update({
            where: { id: meta.id },
            data: {
                fieldLocks: toInputJson(newLocks),
                lastSnapshot: toInputJson(finalSnap),
                lastExternal: toInputJson(input),
                lastImportedAt: new Date(),
            },
        });

        return updatedTeam;
    });
}

/* ------------------------- Public entry ------------------------- */
export async function seedTeamsFromBambooSmart(
    prisma: PrismaClient,
    leagueExternalId: number
): Promise<void> {
    if (DEBUG) console.info(`Fetching teams for league=${leagueExternalId} ...`);
    const teams = await fetchBambooTeams(leagueExternalId);
    if (!teams.length) {
        console.warn(`No teams returned for league ${leagueExternalId}`);
        return;
    }

    for (const t of teams) {
        try {
            await upsertOneTeamSmart(prisma, t);
        } catch (e) {
            console.error(`Failed to upsert team extId=${t.id}: ${(e as Error).message}`);
        }
    }

    if (DEBUG) console.info(`Teams seeding completed for league ${leagueExternalId}.`);
}
