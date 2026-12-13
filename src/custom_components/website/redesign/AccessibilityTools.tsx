"use client";
import {useEffect, useState} from "react";
import {Accessibility, X, Plus, Minus, RotateCcw} from "lucide-react";
import {useClub} from "./ClubUI";
const initial = {scale: 100, contrast: false, motion: false, links: false};
export default function AccessibilityTools() {
 const {lng} = useClub();
 const [open, setOpen] = useState(false);
 const [settings, setSettings] = useState(initial);
 const [ready, setReady] = useState(false);
 const t = lng === "heb" ? {title:"כלי נגישות", size:"גודל התוכן", contrast:"ניגודיות גבוהה", motion:"הפחתת תנועה", links:"הדגשת קישורים", reset:"איפוס", close:"סגירה", statement:"הצהרת נגישות", plus:"הגדלת התוכן", minus:"הקטנת התוכן"} : lng === "eng" ? {title:"Accessibility tools", size:"Content size", contrast:"High contrast", motion:"Reduce motion", links:"Underline links", reset:"Reset", close:"Close", statement:"Accessibility statement", plus:"Enlarge content", minus:"Reduce content"} : {title:"أدوات الإتاحة", size:"حجم المحتوى", contrast:"تباين عالٍ", motion:"تقليل الحركة", links:"إبراز الروابط", reset:"إعادة ضبط", close:"إغلاق", statement:"بيان الإتاحة", plus:"تكبير المحتوى", minus:"تصغير المحتوى"};
 useEffect(() => {try {const saved=JSON.parse(localStorage.getItem("club-accessibility") || "null"); if(saved) setSettings({scale:Math.max(100,Math.min(130,Number(saved.scale)||100)), contrast:saved.contrast===true, motion:saved.motion===true, links:saved.links===true});}catch{} setReady(true);}, []);
 useEffect(() => {const root=document.documentElement; root.style.setProperty("--club-accessibility-zoom", String(settings.scale/100)); root.classList.toggle("club-high-contrast",settings.contrast); root.classList.toggle("club-reduce-motion",settings.motion); root.classList.toggle("club-highlight-links",settings.links); if(ready) try{localStorage.setItem("club-accessibility",JSON.stringify(settings));}catch{} }, [settings,ready]);
 useEffect(() => {if(!open)return; const handler=(e:KeyboardEvent)=>{if(e.key==="Escape"){setOpen(false); document.getElementById("club-accessibility-toggle")?.focus();}}; window.addEventListener("keydown",handler); return()=>window.removeEventListener("keydown",handler);},[open]);
 return <aside className="a11y-tools" dir={lng === "eng" ? "ltr" : "rtl"}>
 <button id="club-accessibility-toggle" className="a11y-toggle" aria-label={t.title} aria-expanded={open} aria-controls="club-accessibility-panel" onClick={()=>setOpen(!open)}><Accessibility size={26}/></button>
 {open && <section id="club-accessibility-panel" className="a11y-panel" aria-label={t.title}>
 <div className="a11y-heading"><strong>{t.title}</strong><button aria-label={t.close} onClick={()=>{setOpen(false);document.getElementById("club-accessibility-toggle")?.focus();}}><X size={20}/></button></div>
 <p>{t.size}</p><div className="a11y-size"><button aria-label={t.minus} disabled={settings.scale===100} onClick={()=>setSettings({...settings,scale:settings.scale-10})}><Minus size={20}/></button><output aria-live="polite">{settings.scale}%</output><button aria-label={t.plus} disabled={settings.scale===130} onClick={()=>setSettings({...settings,scale:settings.scale+10})}><Plus size={20}/></button></div>
 {(["contrast","motion","links"] as const).map(key=><button key={key} className="a11y-option" aria-pressed={settings[key]} onClick={()=>setSettings({...settings,[key]:!settings[key]})}>{t[key]}<span aria-hidden="true">{settings[key]?"✓":"○"}</span></button>)}
 <button className="a11y-option" onClick={()=>setSettings(initial)}>{t.reset}<RotateCcw size={16}/></button>
 <a href={`/${lng}/accessibility`}>{t.statement}</a>
 </section>}
 </aside>;
}
