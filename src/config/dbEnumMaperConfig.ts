import {$Enums} from "@/generated/prisma/client";
import type {MultiLangValue} from "@nextjs-shared/shared";

export const FALLBACK_PLAYER_IMAGE = "/assets/images/players/no.png";

/* -------------------- Post Types (with i18n labels) -------------------- */

export const POST_TYPES_DEF = [
    {value: "NEWS", label: {ara: "خبر", eng: "News", heb: "חדשות"}},
    {value: "ARTICLE", label: {ara: "مقال", eng: "Article", heb: "מאמר"}},
    {value: "MATCH_REPORT", label: {ara: "تقرير مباراة", eng: "Match Report", heb: "דוח משחק"}},
    {value: "TRANSFER", label: {ara: "انتقال", eng: "Transfer", heb: "העברה"}},
    {value: "INTERVIEW", label: {ara: "مقابلة", eng: "Interview", heb: "ראיון"}},
] as const;

export type PostTypeModel = (typeof POST_TYPES_DEF)[number]["value"];
export const POST_TYPES = POST_TYPES_DEF.map(d => d.value) as readonly PostTypeModel[];

// Strongly-typed build (no Object.fromEntries cast)
const _POST_TYPE_LABELS = POST_TYPES_DEF.reduce(
    (acc, {value, label}) => {
        acc[value] = label;
        return acc;
    },
    {} as Record<PostTypeModel, MultiLangValue>
);
export const POST_TYPE_LABELS = Object.freeze(_POST_TYPE_LABELS);

/* ------------------- Post Statuses (with i18n labels) ------------------ */
export const CONTENT_STATUSES_DEF = [
    {value: "DRAFT", label: {ara: "مسودة", eng: "Draft", heb: "טיוטה"}},
    {value: "REVIEW", label: {ara: "قيد المراجعة", eng: "In Review", heb: "בבדיקה"}},
    {value: "SCHEDULED", label: {ara: "مجدول", eng: "Scheduled", heb: "מתוזמן"}},
    {value: "PUBLISHED", label: {ara: "منشور", eng: "Published", heb: "פורסם"}},
    {value: "ARCHIVED", label: {ara: "مؤرشف", eng: "Archived", heb: "בארכיון"}},
] as const;

export type ContentStatusModel = (typeof CONTENT_STATUSES_DEF)[number]["value"];
export const CONTENT_STATUSES = CONTENT_STATUSES_DEF.map(d => d.value) as readonly ContentStatusModel[];

const _Content_STATUS_LABELS = CONTENT_STATUSES_DEF.reduce(
    (acc, {value, label}) => {
        acc[value] = label;
        return acc;
    },
    {} as Record<ContentStatusModel, MultiLangValue>
);
export const CONTENT_STATUS_LABELS = Object.freeze(_Content_STATUS_LABELS);

/* ----------------- Visibilities (with i18n labels) ---------------- */
export const VISIBILITIES_DEF = [
    {value: "PUBLIC", label: {ara: "عام", eng: "Public", heb: "ציבורי"}},
    {value: "UNLISTED", label: {ara: "غير مدرج", eng: "Unlisted", heb: "לא רשום"}},
    {value: "PRIVATE", label: {ara: "خاص", eng: "Private", heb: "פרטי"}},
] as const;

export type VisibilityModel = (typeof VISIBILITIES_DEF)[number]["value"];
export const VISIBILITIES = VISIBILITIES_DEF.map(d => d.value) as readonly VisibilityModel[];

const _VISIBILITY_LABELS = VISIBILITIES_DEF.reduce(
    (acc, {value, label}) => {
        acc[value] = label;
        return acc;
    },
    {} as Record<VisibilityModel, MultiLangValue>
);
export const VISIBILITY_LABELS = Object.freeze(_VISIBILITY_LABELS);

// Public-facing defaults for posts
export const PUBLIC_POST_STATUS = "PUBLISHED" as const satisfies ContentStatusModel;
export const PUBLIC_POST_VISIBILITY = "PUBLIC" as const satisfies VisibilityModel;

// Narrow helper to validate public content at runtime
export function isPublicPost(
    status: ContentStatusModel,
    visibility: VisibilityModel
): boolean {
    return status === PUBLIC_POST_STATUS && visibility === PUBLIC_POST_VISIBILITY;
}

// (Optional) typed readonly sets if you later support multiple allowed values
export const VISIBLE_POST_STATUSES = ["PUBLISHED"] as const satisfies readonly ContentStatusModel[];
export const VISIBLE_POST_VISIBILITIES = ["PUBLIC"] as const satisfies readonly VisibilityModel[];

/* ====================== Match Highlight Video Sources ====================== */
export const HIGHLIGHT_VIDEO_SOURCES_DEF = [
    {value: "YOUTUBE", label: {ara: "يوتيوب", eng: "YouTube", heb: "יוטיוב"}},
    {value: "MEDIA", label: {ara: "ملف مرفوع", eng: "Uploaded file", heb: "קובץ שהועלה"}},
] as const;

export type HighlightVideoSourceModel = (typeof HIGHLIGHT_VIDEO_SOURCES_DEF)[number]["value"];
export const HIGHLIGHT_VIDEO_SOURCES =
    HIGHLIGHT_VIDEO_SOURCES_DEF.map((d) => d.value) as readonly HighlightVideoSourceModel[];

const _HIGHLIGHT_VIDEO_SOURCE_LABELS = HIGHLIGHT_VIDEO_SOURCES_DEF.reduce(
    (acc, {value, label}) => {
        acc[value] = label;
        return acc;
    },
    {} as Record<HighlightVideoSourceModel, MultiLangValue>,
);
export const HIGHLIGHT_VIDEO_SOURCE_LABELS = Object.freeze(_HIGHLIGHT_VIDEO_SOURCE_LABELS);

/* ========================= Player Roles (with labels) ========================= */
export const PLAYER_ROLES_DEF = [
    { value: "GK", label: { ara: "حارس مرمى", eng: "Goalkeeper",  heb: "שוער" } },
    { value: "DF", label: { ara: "مدافع",     eng: "Defender",    heb: "שחקן הגנה" } },
    { value: "MF", label: { ara: "لاعب وسط",  eng: "Midfielder",  heb: "קשר" } },
    { value: "FW", label: { ara: "مهاجم",     eng: "Forward",     heb: "חלוץ" } },
] as const satisfies ReadonlyArray<{ value: $Enums.PlayerRole; label: MultiLangValue }>;

export type PlayerRoleModel = typeof PLAYER_ROLES_DEF[number]["value"];
export const PLAYER_ROLES = PLAYER_ROLES_DEF.map(d => d.value) as readonly PlayerRoleModel[];

const _PLAYER_ROLE_LABELS = PLAYER_ROLES_DEF.reduce(
    (acc, { value, label }) => {
        acc[value] = label;
        return acc;
    },
    {} as Record<PlayerRoleModel, MultiLangValue>
);
export const PLAYER_ROLE_LABELS = Object.freeze(_PLAYER_ROLE_LABELS);

/* ======================= Player Positions (with labels) ====================== */
export const PLAYER_POSITIONS_DEF = [
    { value: "GK",  label: { ara: "حارس مرمى",        eng: "Goalkeeper",         heb: "שוער" } },
    { value: "RB",  label: { ara: "ظهير أيمن",        eng: "Right Back",         heb: "מגן ימני" } },
    { value: "RWB", label: { ara: "جناح أيمن دفاعي",  eng: "Right Wing Back",    heb: "מגן כנף ימני" } },
    { value: "CB",  label: { ara: "قلب دفاع",         eng: "Center Back",        heb: "בלם" } },
    { value: "LB",  label: { ara: "ظهير أيسر",        eng: "Left Back",          heb: "מגן שמאלי" } },
    { value: "LWB", label: { ara: "جناح أيسر دفاعي",  eng: "Left Wing Back",     heb: "מגן כנף שמאלי" } },
    { value: "DM",  label: { ara: "محور دفاعي",       eng: "Defensive Mid.",     heb: "קשר אחורי" } },
    { value: "CM",  label: { ara: "محور",             eng: "Central Mid.",       heb: "קשר מרכזי" } },
    { value: "AM",  label: { ara: "صانع ألعاب",       eng: "Attacking Mid.",     heb: "קשר התקפי" } },
    { value: "RM",  label: { ara: "وسط أيمن",         eng: "Right Midfielder",   heb: "קשר ימני" } },
    { value: "LM",  label: { ara: "وسط أيسر",         eng: "Left Midfielder",    heb: "קשר שמאלי" } },
    { value: "RW",  label: { ara: "جناح أيمن",        eng: "Right Winger",       heb: "קיצוני ימני" } },
    { value: "LW",  label: { ara: "جناح أيسر",        eng: "Left Winger",        heb: "קיצוני שמאלי" } },
    { value: "SS",  label: { ara: "مهاجم ثاني",       eng: "Second Striker",     heb: "חלוץ שני" } },
    { value: "ST",  label: { ara: "مهاجم صريح",       eng: "Striker",            heb: "חלוץ" } },
    { value: "CF",  label: { ara: "مهاجم مركزي",       eng: "Center Forward",     heb: "חלוץ מרכזי" } },
] as const satisfies ReadonlyArray<{ value: $Enums.PlayerPosition; label: MultiLangValue }>;

export type PlayerPositionModel = typeof PLAYER_POSITIONS_DEF[number]["value"];
export const PLAYER_POSITIONS = PLAYER_POSITIONS_DEF.map(d => d.value) as readonly PlayerPositionModel[];

const _PLAYER_POSITION_LABELS = PLAYER_POSITIONS_DEF.reduce(
    (acc, { value, label }) => {
        acc[value] = label;
        return acc;
    },
    {} as Record<PlayerPositionModel, MultiLangValue>
);
export const PLAYER_POSITION_LABELS = Object.freeze(_PLAYER_POSITION_LABELS);

/* ====================== Preferred Foot (with labels) ====================== */
export const PREFERRED_FEET_DEF = [
    { value: "RIGHT", label: { ara: "اليمنى",  eng: "Right", heb: "ימין" } },
    { value: "LEFT",  label: { ara: "اليسرى",  eng: "Left",  heb: "שמאל" } },
    { value: "BOTH",  label: { ara: "كلاهما",  eng: "Both",  heb: "שתי הרגליים" } },
] as const satisfies ReadonlyArray<{ value: $Enums.PreferredFoot; label: MultiLangValue }>;

export type PreferredFootModel = typeof PREFERRED_FEET_DEF[number]["value"];
export const PREFERRED_FEET = PREFERRED_FEET_DEF.map(d => d.value) as readonly PreferredFootModel[];

const _PREFERRED_FEET_LABELS = PREFERRED_FEET_DEF.reduce(
    (acc, { value, label }) => {
        acc[value] = label;
        return acc;
    },
    {} as Record<PreferredFootModel, MultiLangValue>
);
export const PREFERRED_FEET_LABELS = Object.freeze(_PREFERRED_FEET_LABELS);
