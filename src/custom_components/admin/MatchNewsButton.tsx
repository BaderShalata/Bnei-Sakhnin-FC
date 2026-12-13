"use client";
import {useState} from 'react';
import {Sparkles} from 'lucide-react';
import {fetchUtil} from '@/custom_utils/fetchUtils/fetchUtil.client';
import type {ServerSuccessModel} from '@nextjs-shared/shared';
import {useManagePostModal} from '@/custom_hooks/admin/postManagement/useManagePostModal';
const copy = {
 ara: {preview:'توليد خبر قبل المباراة', report:'توليد تقرير المباراة', busy:'جارٍ إعداد المسودة…', confirm:'سيتم توليد مسودة بالعربية والعبرية والإنجليزية من بيانات المباراة عبر OpenAI، دون نشر. راجع الحقائق واختر صورة قبل النشر. متابعة؟', edit:'مراجعة خبر المباراة', saved:'المسودة محفوظة في المنشورات. راجع النص والصورة قبل النشر.', error:'تعذر التوليد. تحقق من صلاحية إضافة الأخبار أو حاول مجددًا.', configuration:'خدمة الذكاء الاصطناعي غير مهيأة.', ineligible:'المباراة ليست قادمة بموعد مؤكد أو منتهية بنتيجة متوفرة.', busyError:'هناك طلب قيد التنفيذ لهذه المباراة. انتظر ثم حاول مجددًا.', changed:'تغيّرت بيانات المباراة أثناء التوليد. أعد المحاولة.', limit:'وصلنا لحد التوليد اليومي (30 محاولة).', quota:'رصيد الخدمة أو معدل الطلبات غير متاح حاليًا.'},
 heb: {preview:'יצירת כתבת הכנה',report:'יצירת סיכום משחק',busy:'מכין טיוטה…',confirm:'יצירת טיוטה בערבית, בעברית ובאנגלית מנתוני המשחק באמצעות OpenAI, ללא פרסום. יש לבדוק עובדות ולבחור תמונה. להמשיך?',edit:'בדיקת כתבת המשחק',saved:'הטיוטה נשמרה בפרסומים. בדקו את התוכן והתמונה לפני פרסום.',error:'היצירה נכשלה. בדקו הרשאות ליצירת פרסום ונסו שוב.',configuration:'שירות AI אינו מוגדר.',ineligible:'נדרש משחק עתידי עם מועד מאושר או משחק שהסתיים עם תוצאה.',busyError:'היצירה כבר מתבצעת. נסו שוב בהמשך.',changed:'נתוני המשחק השתנו. נסו שוב.',limit:'הגעתם למגבלה היומית (30 ניסיונות).',quota:'יתרה או מכסת בקשות אינן זמינות כרגע.'},
 eng: {preview:'Generate match preview',report:'Generate match report',busy:'Preparing draft…',confirm:'Create Arabic, Hebrew and English drafts from match data using OpenAI, without publishing? Review facts and select a photo before publication.',edit:'Review match news',saved:'Draft saved in Posts. Review content and choose a photo before publishing.',error:'Generation failed. Check post creation permissions or try again.',configuration:'AI service is not configured.',ineligible:'Requires a scheduled future match or a finished match with a score.',busyError:'A request is already running. Try again shortly.',changed:'Match data changed during generation. Please retry.',limit:'Daily generation limit reached (30 attempts).',quota:'Service credit or request quota unavailable.'},
};
export default function MatchNewsButton({matchId, status, lng}: {matchId: string; status: string; lng: string}) {
 const [busy,setBusy] = useState(false), [notice,setNotice] = useState('');
 const {openModal} = useManagePostModal();
 const w = copy[lng as keyof typeof copy] ?? copy.ara;
 if (!['FINISHED','SCHEDULED'].includes(status)) return null;
 async function generate() {
    if (busy || !window.confirm(w.confirm)) return;
    setBusy(true); setNotice('');
    try {
        const result = await fetchUtil<ServerSuccessModel<{postId: string; existing: boolean}>, {matchId:string}>({path:'/api/admin/matches/news',method:'POST',body:{matchId}});
        if (!result.success?.data) {
            const code = (result as unknown as {error?: {message?: string}}).error?.message;
            const messages: Record<string,string> = {configuration:w.configuration,ineligible:w.ineligible,busy:w.busyError,changed:w.changed,limit:w.limit,quota:w.quota};
            setNotice(messages[code ?? ''] ?? w.error); return;
        }
        setNotice(w.saved);
        await openModal({dialogTitle:w.edit,data:{postId:result.success.data.postId}});
    } catch {setNotice(w.error);} finally {setBusy(false);}
 }
 return <div style={{maxWidth:250}}><button type="button" className="am-edit" disabled={busy} onClick={generate}><Sparkles size={14}/>{busy?w.busy:status==='FINISHED'?w.report:w.preview}</button>{notice&&<p role="status" style={{fontSize:12,lineHeight:1.7,marginTop:8}}>{notice}</p>}</div>;
}
