import type {Prisma} from '@/generated/prisma/client';
export const FIRST_TEAM_SEASON = '26/27';
export const FIRST_TEAM_EXTERNAL_ID = 15960;
// Season-specific exclusions confirmed by club administration. Keep historical stats.
export const FIRST_TEAM_EXCLUDED_PLAYER_IDS = ['b9e9416b-50a3-46e2-b6bb-7b95b5accae5','099b067e-ad37-453d-a421-6615bf1e20d0','d96821f5-ed77-42cd-83e4-ab2ff5f67056'];
// A league-season entry alone does not establish club membership that season.
// Use an explicit club-season registration or a match roster (including substitutes).
export const firstTeamRosterWhere: Prisma.PlayerWhereInput = {
 id: {notIn: FIRST_TEAM_EXCLUDED_PLAYER_IDS},
 currentTeam: {externalNumericId: FIRST_TEAM_EXTERNAL_ID},
 playerSyncMeta: {some: {provider:'BAMBOO',lastExternal:{path:['verifiedRosterSeasons'],array_contains:[FIRST_TEAM_SEASON]}}},
};
