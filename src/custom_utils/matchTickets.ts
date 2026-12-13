/** Keep manually managed ticket links separate from provider-synchronized match data. */
export const ticketSettingKey = (matchId: string) => `match.ticketUrl.${matchId}`;

export function normalizeTicketUrl(value: unknown): string | null {
    if (typeof value !== "string") throw new Error("invalidTicketUrl");
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (trimmed.length > 2048 || /[\u0000-\u0020\u007f]/.test(trimmed)) throw new Error("invalidTicketUrl");
    let url: URL;
    try { url = new URL(trimmed); } catch { throw new Error("invalidTicketUrl"); }
    if (!/^https?:$/.test(url.protocol) || !url.hostname || url.username || url.password) {
        throw new Error("invalidTicketUrl");
    }
    return url.href;
}

export function safeTicketUrl(value: unknown): string | null {
    try { return normalizeTicketUrl(value); } catch { return null; }
}

export const ticketWords = {
    ara: {title: "تذاكر المباريات", buy: "شراء التذاكر", support: "كونوا معنا في المدرجات", unavailable: "رابط التذاكر غير متاح حاليًا", description: "اختر المباراة وأدخل رابط شراء التذاكر الخاص بها. يظهر الرابط في مربع المباراة القادمة على الموقع.", match: "المباراة", url: "رابط شراء التذاكر", hint: "رابط يبدأ بـ https:// أو http://. امسح الحقل واحفظ لإزالة الرابط.", save: "حفظ الرابط", saving: "جارٍ الحفظ…", saved: "تم حفظ الرابط", removed: "تمت إزالة الرابط", invalid: "أدخل رابطًا صحيحًا يبدأ بـ https:// أو http://", error: "تعذر إتمام العملية. تحقق من الاتصال وصلاحيات حسابك ثم حاول مجددًا.", loading: "جارٍ تحميل المباريات…", empty: "لا توجد مباريات في هذا الموسم", choose: "اختر المباراة", previous: "السابق", next: "التالي", retry: "إعادة المحاولة", open: "فتح رابط التذاكر", current: "الرابط المحفوظ", noLink: "لا يوجد رابط محفوظ", newTab: "يفتح في نافذة جديدة"},
    heb: {title: "כרטיסים למשחקים", buy: "רכישת כרטיסים", support: "נתראה ביציע", unavailable: "קישור הכרטיסים אינו זמין כרגע", description: "בחרו משחק והזינו את קישור רכישת הכרטיסים שלו. הקישור יוצג בתיבת המשחק הבא באתר.", match: "משחק", url: "קישור לרכישת כרטיסים", hint: "קישור שמתחיל ב־https:// או http://. להסרת הקישור, רוקנו את השדה ושמרו.", save: "שמירת הקישור", saving: "שומר…", saved: "הקישור נשמר", removed: "הקישור הוסר", invalid: "יש להזין קישור תקין שמתחיל ב־https:// או http://", error: "הפעולה נכשלה. בדקו את החיבור וההרשאות ונסו שוב.", loading: "טוען משחקים…", empty: "אין משחקים בעונה זו", choose: "בחרו משחק", previous: "הקודם", next: "הבא", retry: "נסו שוב", open: "פתיחת קישור הכרטיסים", current: "הקישור השמור", noLink: "אין קישור שמור", newTab: "נפתח בחלון חדש"},
    eng: {title: "Match tickets", buy: "Buy tickets", support: "Join us in the stands", unavailable: "Ticket link is not available yet", description: "Choose a match and enter its ticket purchase link. It will appear in the next match box on the website.", match: "Match", url: "Ticket purchase URL", hint: "Use an https:// or http:// link. Clear this field and save to remove the link.", save: "Save link", saving: "Saving…", saved: "Link saved", removed: "Link removed", invalid: "Enter a valid https:// or http:// link", error: "Could not complete the request. Check your connection and account permissions, then try again.", loading: "Loading matches…", empty: "No matches in this season", choose: "Choose a match", previous: "Previous", next: "Next", retry: "Try again", open: "Open ticket link", current: "Saved link", noLink: "No link saved", newTab: "Opens in a new window"},
};
export function getTicketWords(lng: string) { return ticketWords[lng as keyof typeof ticketWords] ?? ticketWords.ara; }

export type TicketMatch = {id: string; label: string; ticketUrl: string | null};
export type TicketMatchList = {matches: TicketMatch[]; page: number; totalPages: number};
