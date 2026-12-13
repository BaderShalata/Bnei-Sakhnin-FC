export const SPONSOR_PREFIX = "club-sponsor:";
export type ClubSponsor = {id:string; name:string; logo:string; url:string; order:number; visible:boolean};
export function parseSponsor(value:string): ClubSponsor | null {
 try {const s=JSON.parse(value); if(typeof s.id!=="string" || typeof s.name!=="string" || typeof s.logo!=="string")return null; return {id:s.id,name:s.name,logo:s.logo,url:typeof s.url==="string"?s.url:"",order:Number(s.order)||0,visible:s.visible===true};}catch{return null;}
}
export function sponsorUrl(value:unknown):string {
 if(typeof value!=="string" || !value.trim())return "";
 const url=new URL(value.trim()); if(!["https:","http:"].includes(url.protocol)||url.username||url.password||value.length>2048)throw new Error("Invalid URL"); return url.href;
}
export const sponsorWords = {
 ara:{title:"إدارة الرعاة",description:"أضف الرعاة الرسميين وحدد ترتيب ظهورهم في الرئيسية.",add:"إضافة راعٍ",edit:"تعديل الراعي",name:"اسم الراعي",logo:"شعار الراعي",url:"رابط موقع الراعي (اختياري)",order:"ترتيب العرض",visible:"إظهار في الرئيسية",save:"حفظ الراعي",cancel:"إلغاء",modify:"تعديل",empty:"لم تتم إضافة رعاة بعد.",loading:"جارٍ التحميل…",error:"تعذّر إتمام العملية. تحقق من البيانات وصلاحياتك وحاول مجدداً.",saved:"تم حفظ الراعي.",hint:"PNG أو JPG أو WebP، حتى 2 ميغابايت. الرقم الأصغر يظهر أولاً.",search:"البحث عن راعٍ",shown:"ظاهر",hidden:"مخفي",saving:"جارٍ الحفظ…",retry:"إعادة المحاولة"},
 heb:{title:"ניהול נותני חסות",description:"הוסיפו נותני חסות וקבעו את סדר ההצגה בדף הבית.",add:"הוספת נותן חסות",edit:"עריכת נותן חסות",name:"שם נותן החסות",logo:"לוגו",url:"קישור לאתר (אופציונלי)",order:"סדר הצגה",visible:"הצגה בדף הבית",save:"שמירה",cancel:"ביטול",modify:"עריכה",empty:"טרם נוספו נותני חסות.",loading:"טוען…",error:"הפעולה נכשלה. בדקו נתונים והרשאות ונסו שוב.",saved:"נותן החסות נשמר.",hint:"PNG, JPG או WebP עד 2 MB. המספר הנמוך מוצג ראשון.",search:"חיפוש נותן חסות",shown:"מוצג",hidden:"מוסתר",saving:"שומר…",retry:"ניסיון נוסף"},
 eng:{title:"Sponsor management",description:"Add official sponsors and set their order on the homepage.",add:"Add sponsor",edit:"Edit sponsor",name:"Sponsor name",logo:"Sponsor logo",url:"Website link (optional)",order:"Display order",visible:"Show on homepage",save:"Save sponsor",cancel:"Cancel",modify:"Edit",empty:"No sponsors added yet.",loading:"Loading…",error:"Unable to complete the operation. Check your data and permissions, then retry.",saved:"Sponsor saved.",hint:"PNG, JPG or WebP, up to 2 MB. Lower numbers appear first.",search:"Search sponsors",shown:"Visible",hidden:"Hidden",saving:"Saving…",retry:"Retry"}
};
