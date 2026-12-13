export const matchStatuses = ["SCHEDULED", "LIVE", "FINISHED", "POSTPONED", "CANCELLED", "UNKNOWN"] as const;
export type AdminMatchStatus = typeof matchStatuses[number];
export type MatchTab = "upcoming" | "past" | "all";
export type AdminMatchRow = {
    id: string; externalId: number; home: string; away: string; league: string;
    dateUtc: string | null; stadiumId: string | null; stadium: string;
    homeScore: number | null; awayScore: number | null; status: AdminMatchStatus;
    ticketUrl: string | null; version: string; manual: boolean;
};
export type MatchListData = {
    rows: AdminMatchRow[]; page: number; totalPages: number; total: number;
    counts: {all: number; upcoming: number; past: number}; season: string;
    seasons: string[]; manualLeagues: {id: string; name: string}[];
    teams: {id: string; name: string}[];
    favoriteTeamId: string | null;
    stadiums: {id: string; name: string}[];
};
export const matchEditableFields = ["dateUtc", "localDate", "localHour", "dayOfWeek", "stadiumId", "status", "statusRaw", "currentMinute", "homeScore", "awayScore"];

export function readMatchLocks(value: unknown): Record<string, boolean> {
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).filter(([, v]) => v === true)) as Record<string, boolean>;
}
/** Provider updates must omit protected fields, not write a stale copy over them. */
export function unlockedMatchData<T extends object>(data: T, locks: unknown): Partial<T> {
    const held = readMatchLocks(locks);
    return Object.fromEntries(Object.entries(data).filter(([key]) => !held[key])) as Partial<T>;
}

const localFormatter = new Intl.DateTimeFormat("en-GB", {timeZone: "Asia/Jerusalem", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23"});
export function matchLocalInput(iso: string | null): string {
    if (!iso) return "";
    const parts = Object.fromEntries(localFormatter.formatToParts(new Date(iso)).map(p => [p.type, p.value]));
    return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}
/** Reject nonexistent or ambiguous DST wall-clock times rather than silently moving kickoff. */
export function matchLocalToUtc(value: string): string | null {
    if (!value) return null;
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) throw new Error("invalidDate");
    const anchor = Date.parse(value + ":00Z");
    if (!Number.isFinite(anchor)) throw new Error("invalidDate");
    const candidates = new Set<string>();
    for (const hours of [-24, 0, 24]) {
        const sample = new Date(anchor + hours * 3600000);
        const offsetText = new Intl.DateTimeFormat("en", {timeZone: "Asia/Jerusalem", timeZoneName: "longOffset"}).formatToParts(sample).find(p => p.type === "timeZoneName")?.value ?? "";
        const offset = /GMT([+-])(\d{2}):(\d{2})/.exec(offsetText);
        if (!offset) continue;
        const minutes = (Number(offset[2]) * 60 + Number(offset[3])) * (offset[1] === "+" ? 1 : -1);
        const iso = new Date(anchor - minutes * 60000).toISOString();
        if (matchLocalInput(iso) === value) candidates.add(iso);
    }
    if (candidates.size !== 1) throw new Error("invalidDate");
    return [...candidates][0];
}

export function parseMatchScore(value: unknown): number | null {
    if (value === null || value === "") return null;
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 99) throw new Error("invalidScore");
    return value;
}

const words = {
    ara: {title:"إدارة المباريات",sub:"مباريات سخنين، مواعيدها ونتائجها وتذاكرها في مكان واحد.",all:"كل المباريات",upcoming:"القادمة",past:"السابقة",search:"ابحث باسم الفريق أو رقم المباراة",season:"الموسم",status:"الحالة",anyStatus:"كل الحالات",match:"المباراة",date:"الموعد",stadium:"الملعب",score:"النتيجة",tickets:"التذاكر",available:"رابط متاح",unavailable:"بدون رابط",edit:"تعديل",view:"عرض",empty:"لا توجد مباريات تطابق البحث",loading:"جارٍ تحميل المباريات…",retry:"إعادة المحاولة",clear:"مسح الفلاتر",previous:"السابق",next:"التالي",save:"حفظ التعديلات",saving:"جارٍ الحفظ…",cancel:"إلغاء",saved:"تم حفظ تعديلات المباراة",error:"تعذر إتمام العملية. تحقق من الاتصال وصلاحيات الحساب ثم حاول مجددًا.",conflict:"تغيرت بيانات المباراة أثناء التعديل. أغلق النافذة وحدّث القائمة ثم أعد المحاولة.",editTitle:"تعديل المباراة",timezone:"الموعد بتوقيت القدس",unknownDate:"لم يحدد الموعد",unknownStadium:"لم يحدد الملعب",homeScore:"أهداف صاحب الأرض",awayScore:"أهداف الضيف",ticketUrl:"رابط شراء التذاكر",ticketHint:"رابط يبدأ بـ https:// أو http://. اتركه فارغًا لإزالة الرابط.",manual:"تعديل يدوي",manualHint:"الحقول التي تغيّرها يدويًا تُحفظ من التحديث التلقائي. يستمر تحديث بقية البيانات.",reset:"إعادة الحقول المعدّلة للتحديث التلقائي",resetHint:"تُحدّث هذه الحقول عند المزامنة القادمة. لا يتغير رابط التذاكر.",invalid:"تحقق من الموعد والنتيجة ورابط التذاكر. النتائج من 0 إلى 99؛ المباراة المنتهية تحتاج نتيجة للفريقين.",invalidDate:"هذا الموعد غير صالح أو يتزامن مع تغيير الساعة. اختر موعدًا آخر.",result:"مباراة",page:"صفحة",close:"إغلاق",SCHEDULED:"قادمة",LIVE:"مباشر",FINISHED:"انتهت",POSTPONED:"مؤجلة",CANCELLED:"ملغاة",UNKNOWN:"غير محددة"},
    heb: {title:"ניהול משחקים",sub:"המשחקים, המועדים, התוצאות והכרטיסים של סכנין במקום אחד.",all:"כל המשחקים",upcoming:"הבאים",past:"הקודמים",search:"חיפוש קבוצה או מספר משחק",season:"עונה",status:"מצב",anyStatus:"כל המצבים",match:"משחק",date:"מועד",stadium:"אצטדיון",score:"תוצאה",tickets:"כרטיסים",available:"קישור זמין",unavailable:"ללא קישור",edit:"עריכה",view:"צפייה",empty:"לא נמצאו משחקים",loading:"טוען משחקים…",retry:"נסו שוב",clear:"ניקוי מסננים",previous:"הקודם",next:"הבא",save:"שמירת שינויים",saving:"שומר…",cancel:"ביטול",saved:"השינויים נשמרו",error:"הפעולה נכשלה. בדקו את החיבור וההרשאות ונסו שוב.",conflict:"המשחק השתנה בזמן העריכה. סגרו, רעננו את הרשימה ונסו שוב.",editTitle:"עריכת משחק",timezone:"מועד לפי שעון ירושלים",unknownDate:"טרם נקבע מועד",unknownStadium:"טרם נקבע אצטדיון",homeScore:"שערי המארחת",awayScore:"שערי האורחת",ticketUrl:"קישור לרכישת כרטיסים",ticketHint:"קישור https:// או http://. להסרה השאירו ריק.",manual:"עריכה ידנית",manualHint:"שדות שתערכו ידנית נשמרים מעדכון אוטומטי. שאר הנתונים ממשיכים להתעדכן.",reset:"החזרת השדות לעדכון אוטומטי",resetHint:"השדות יתעדכנו בסנכרון הבא. קישור הכרטיסים לא משתנה.",invalid:"בדקו את המועד, התוצאה והקישור. תוצאות בין 0 ל־99; משחק שהסתיים מחייב תוצאה לשתי הקבוצות.",invalidDate:"המועד אינו תקין או חופף לשינוי שעון. בחרו מועד אחר.",result:"משחקים",page:"עמוד",close:"סגירה",SCHEDULED:"מתוכנן",LIVE:"בשידור חי",FINISHED:"הסתיים",POSTPONED:"נדחה",CANCELLED:"בוטל",UNKNOWN:"טרם נקבע"},
    eng: {title:"Match management",sub:"Sakhnin fixtures, results and ticket links in one place.",all:"All matches",upcoming:"Upcoming",past:"Previous",search:"Search team or match number",season:"Season",status:"Status",anyStatus:"All statuses",match:"Match",date:"Kickoff",stadium:"Stadium",score:"Score",tickets:"Tickets",available:"Link available",unavailable:"No link",edit:"Edit",view:"View",empty:"No matches match your filters",loading:"Loading matches…",retry:"Try again",clear:"Clear filters",previous:"Previous",next:"Next",save:"Save changes",saving:"Saving…",cancel:"Cancel",saved:"Match changes saved",error:"Request failed. Check your connection and permissions, then try again.",conflict:"This match changed while you were editing. Close the editor, refresh the list and try again.",editTitle:"Edit match",timezone:"Kickoff in Jerusalem time",unknownDate:"Kickoff not set",unknownStadium:"Stadium not set",homeScore:"Home goals",awayScore:"Away goals",ticketUrl:"Ticket purchase URL",ticketHint:"Use an https:// or http:// link. Leave blank to remove it.",manual:"Manual edit",manualHint:"Fields you change manually are protected from automatic updates. Other data continues to sync.",reset:"Return edited fields to automatic updates",resetHint:"Fields update at the next sync. The ticket link is unchanged.",invalid:"Check the kickoff, score and ticket link. Scores must be 0–99; finished matches need both scores.",invalidDate:"Invalid kickoff or ambiguous clock-change time. Choose another time.",result:"matches",page:"Page",close:"Close",SCHEDULED:"Scheduled",LIVE:"Live",FINISHED:"Finished",POSTPONED:"Postponed",CANCELLED:"Cancelled",UNKNOWN:"Unknown"},
};
export const adminMatchWords = (lng: string) => words[lng as keyof typeof words] ?? words.ara;
