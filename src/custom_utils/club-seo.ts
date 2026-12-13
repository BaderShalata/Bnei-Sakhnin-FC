import type {Metadata} from 'next';
import {headers} from 'next/headers';

export const origin='https://sakhninfc.com';
export const locales=['ara','heb','eng'] as const;
type L=typeof locales[number];
const brand={ara:'اتحاد أبناء سخنين',heb:'בני סכנין',eng:'Bnei Sakhnin FC'};
const copy:Record<string,Record<L,[string,string]>>={
 home:{ara:['الموقع الرسمي','تابع أخبار اتحاد أبناء سخنين، مواعيد المباريات ونتائجها، لائحة الدوري ولاعبي الفريق الأول.'],heb:['האתר הרשמי','חדשות בני סכנין, מועדי המשחקים, תוצאות, טבלת הליגה וסגל הקבוצה הבוגרת.'],eng:['Official club website','Follow Bnei Sakhnin FC news, fixtures, results, league standings and the first-team squad.']},
 matches:{ara:['مباريات سخنين ونتائجها','مواعيد مباريات سخنين القادمة ونتائج المباريات السابقة وتفاصيل مواجهات الفريق.'],heb:['משחקים ותוצאות','לוח המשחקים הקרובים של בני סכנין, תוצאות המשחקים האחרונים ופרטי המשחק.'],eng:['Fixtures and results','See upcoming Bnei Sakhnin fixtures, recent scores and match details.']},
 standings:{ara:['لائحة ترتيب الدوري','ترتيب سخنين وأندية الدرجة العليا: المباريات، الأهداف، فارق الأهداف، النقاط وملاحظات الموسم.'],heb:['טבלת ליגת העל','המיקום של בני סכנין וקבוצות הליגה, משחקים, שערי זכות וחובה, הפרש שערים, נקודות והערות.'],eng:['Premier League standings','See where Bnei Sakhnin stand in the Israeli Premier League, with games played, goals, points and season notes.']},
 players:{ara:['لاعبو الفريق الأول','تعرّف على لاعبي الفريق الأول لاتحاد أبناء سخنين وأرقام قمصانهم ومراكزهم.'],heb:['סגל הקבוצה הבוגרת','הכירו את שחקני בני סכנין, מספרי החולצות והתפקידים שלהם.'],eng:['First-team squad','Meet the Bnei Sakhnin first-team players and explore their shirt numbers, positions and profiles.']},
 blog:{ara:['أخبار النادي','آخر أخبار اتحاد أبناء سخنين وتقارير المباريات وتحديثات الفريق.'],heb:['חדשות המועדון','החדשות של בני סכנין, דיווחי משחקים ועדכונים מהקבוצה.'],eng:['Club news','Read Bnei Sakhnin club updates, match reports and team news.']},
 highlights:{ara:['فيديوهات النادي','شاهد فيديوهات اتحاد أبناء سخنين ولقطات الفريق وملخصات المباريات المتاحة.'],heb:['וידאו ותקצירים','צפו בסרטונים של בני סכנין, ברגעים מהמגרש ובתקצירים הזמינים.'],eng:['Videos and highlights','Watch Bnei Sakhnin videos, moments from the pitch and available match highlights.']},
 about:{ara:['عن النادي','تعرّف على تاريخ اتحاد أبناء سخنين وعلاقته بالمدينة والجمهور.'],heb:['על המועדון','הכירו את הסיפור של בני סכנין ואת הקשר בין המועדון, העיר והאוהדים.'],eng:['About the club','Discover the story of Bnei Sakhnin FC and its connection to the city and supporters.']},
 contacts:{ara:['تواصل مع النادي','طرق التواصل مع نادي اتحاد أبناء سخنين.'],heb:['יצירת קשר','דרכי התקשרות עם מועדון בני סכנין.'],eng:['Contact the club','Find contact information for Bnei Sakhnin FC.']},
 privacy:{ara:['سياسة الخصوصية','سياسة الخصوصية الخاصة بموقع اتحاد أبناء سخنين.'],heb:['מדיניות פרטיות','מדיניות הפרטיות של אתר בני סכנין.'],eng:['Privacy policy','Read the privacy policy for the Bnei Sakhnin FC website.']},
 terms:{ara:['شروط الاستخدام','شروط استخدام الموقع الرسمي لاتحاد أبناء سخنين.'],heb:['תנאי שימוש','תנאי השימוש באתר הרשמי של בני סכנין.'],eng:['Terms of use','Read the terms of use for the official Bnei Sakhnin FC website.']},
 accessibility:{ara:['بيان إمكانية الوصول','بيان إمكانية الوصول للموقع الرسمي لاتحاد أبناء سخنين.'],heb:['הצהרת נגישות','הצהרת הנגישות של האתר הרשמי של בני סכנין.'],eng:['Accessibility statement','Read the accessibility statement for the Bnei Sakhnin FC website.']}
};
export const sections=Object.keys(copy);
export function languages(path:string){return {ar:origin+'/ara/'+path,he:origin+'/heb/'+path,en:origin+'/eng/'+path,'x-default':origin+'/ara/'+path}}
export async function siteMetadata({params}:{params:Promise<{lng:string}>}):Promise<Metadata>{
 const {lng}=await params;if(!locales.includes(lng as L))return {};
 const h=await headers(),path=(h.get('x-current-path')||'').split('/').filter(Boolean);
 if(path.length!==2||path[0]!==lng||!Object.hasOwn(copy,path[1]))return {};
 const l=lng as L,section=path[1],[heading,description]=copy[section][l];
 const title=section==='home'?brand[l]+' | '+heading:heading+' | '+brand[l];
 const canonical=origin+'/'+l+'/'+section;
 return {title,description,alternates:{canonical,languages:languages(section)},openGraph:{type:'website',title,description,url:canonical,siteName:brand[l]}};
}
