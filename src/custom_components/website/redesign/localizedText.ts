import type {MultiLangValue} from '@nextjs-shared/shared';

// Fill known missing team translations without overwriting CMS translations.
const names: Record<string, MultiLangValue> = {
 'Hapoel Ramat Gan': {ara:'هبوعيل رمات غان',heb:'הפועל רמת גן',eng:'Hapoel Ramat Gan'},
};
const arabicNames: Record<string,string> = {
 'Leroy Owusu':'ليروي أووسو', 'Modestas Vorobjovas':'موديستاس فوروبيوفاس',
 'Saná Gomes':'سانا غوميش', 'Raul Andrei Bălbărău':'راؤول أندري بالباراو',
 'Antonio Sefer':'أنطونيو سيفر', 'Ilay Hajaj':'إيلاي حجاج',
 'Muhammad Abu Ria':'محمد أبو ريا', 'Amit Kredi':'عميت كردي',
 'Srdan Mijailovič':'سردان مييايلوفيتش', 'Fard Ibrahim':'فارد إبراهيم',
 'Amit Rife':'عميت رايف', 'Luan de Campos Cristiano da Silva':'لوان دي كامبوس كريستيانو دا سيلفا',
 'David Asanka':'دافيد أسانكا', 'João Paulo Marques Gonçalves':'جواو باولو ماركيش غونسالفيس',
 'Ido Oli':'عيدو عولي', 'Moshe Semel':'موشيه سميل', 'Idan Baranes':'عيدان بارانيس',
 'Daniel Tishler':'دانييل تيشلر', 'Omer Yizhak':'عومر يتسحاق',
 'Márcio Gleyson Leite da Silva':'مارسيو غليسون ليتي دا سيلفا',
 'Marius Noubissi':'ماريوس نوبيسي', 'Noam Schwartz':'نوعام شفارتس',
 'Christopher Boniface':'كريستوفر بونيفاس', 'Roei Herman':'روعي هيرمان',
 'Daniel George Paraschiv':'دانييل جورج باراشكيف', 'Subhi Abu Yunes':'صبحي أبو يونس',
};
export function localizedText(value:MultiLangValue|null|undefined, language:string):string {
 const requested=value?.[language]?.trim();
 // The feed sometimes copies the English name into its Arabic field.
 // A genuine Arabic CMS value always takes precedence over this fallback.
 if(language==='ara' && !/[\u0600-\u06ff]/.test(requested||'')) {
  const translated=arabicNames[value?.eng?.trim()||requested||''];
  if(translated) return translated;
 }
 if(requested) return requested;
 const known=value?.eng ? names[value.eng.trim()]?.[language] : undefined;
 return known || value?.eng?.trim() || value?.ara?.trim() || value?.heb?.trim() || '';
}
