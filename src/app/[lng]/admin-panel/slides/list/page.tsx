"use client";
import {useEffect,useState} from "react";
import {Plus,Pencil,RefreshCw,Monitor,Smartphone} from "lucide-react";
import {useTranslation} from "@/app/i18n/client_translation";
import {fetchUtil} from "@/custom_utils/fetchUtils/fetchUtil.client";
import type {ServerSuccessModel} from "@nextjs-shared/shared";
import {useManageSlideModal} from "@/custom_hooks/admin/slidesManagement/useManageSlideModal";
import useAdminPanelBreadCrumbStore from "@/store/adminPanelBreadCrumbStore";
import {homeSliderWords,heroText,heroState,type HeroAdminData} from "@/custom_utils/homeSliderAdmin";
import HeroDesignPreview from "@/custom_components/admin/HomeSlider/HeroDesignPreview";
export default function HomeSliderAdmin(){
 const {currentLng}=useTranslation(),w=homeSliderWords(currentLng);const {setBreadcrumb}=useAdminPanelBreadCrumbStore(),{openModal}=useManageSlideModal();
 const[data,setData]=useState<HeroAdminData|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(false),[reload,setReload]=useState(0),[filter,setFilter]=useState("all"),[mobile,setMobile]=useState(false),[editing,setEditing]=useState(false),[notice,setNotice]=useState("");
 useEffect(()=>{setBreadcrumb([{key:"slidesManagement",href:"/admin-panel/slides/list",selected:true}]);},[setBreadcrumb]);
 useEffect(()=>{let active=true;setLoading(true);setError(false);fetchUtil<ServerSuccessModel<HeroAdminData>>({path:"/api/admin/slides-management/home",method:"GET"}).then(r=>{if(!r.success?.data)throw new Error("failed");if(active)setData(r.success.data);}).catch(()=>{if(active)setError(true);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[reload,currentLng]);
 async function edit(slideId?:string){if(!data?.sliderId||editing)return;setEditing(true);try{const result=await openModal({dialogTitle:slideId?w.edit:w.add,data:{slideId,sliderId:data.sliderId,homeDesign:true}});if(result){setNotice(w.saved);setReload(n=>n+1);}}catch{setNotice(w.error);}finally{setEditing(false);}}
 const date=(value:string|null)=>value?new Intl.DateTimeFormat(currentLng==="ara"?"ar":currentLng==="heb"?"he":"en",{timeZone:"Asia/Jerusalem",dateStyle:"medium",timeStyle:"short"}).format(new Date(value)):w.always;
 const shown=data?.slides.filter(s=>filter==="all"||heroState(s)===filter)??[];
 return <section className="hs-page" dir={currentLng==="eng"?"ltr":"rtl"}><header className="hs-header"><div><span className="hs-kicker">SAKHNIN FC / HOME SLIDER</span><h1>{w.title}</h1><p>{w.sub}</p></div><div className="hs-actions"><button aria-label={w.refresh} disabled={loading} onClick={()=>setReload(n=>n+1)}><RefreshCw size={18}/></button>{data?.canCreate&&data.sliderId&&<button className="hs-primary" disabled={editing} onClick={()=>edit()}><Plus size={17}/>{w.add}</button>}</div></header>
 <p className="hs-note">{w.fixed}</p>{notice&&<p role="status">{notice}</p>}
 <div className="hs-toolbar"><label>{w.all}<select value={filter} onChange={e=>setFilter(e.target.value)}>{["all","visible","hidden","scheduled","expired"].map(k=><option value={k} key={k}>{w[k as "all"]}</option>)}</select></label><div className="hs-view-switch"><button aria-pressed={!mobile} onClick={()=>setMobile(false)}><Monitor size={16}/>{w.desktop}</button><button aria-pressed={mobile} onClick={()=>setMobile(true)}><Smartphone size={16}/>{w.mobile}</button></div></div>
 {loading?<p className="hs-state" role="status">{w.loading}</p>:error?<div className="hs-state" role="alert"><p>{w.error}</p><button onClick={()=>setReload(n=>n+1)}>{w.retry}</button></div>:!shown.length?<p className="hs-state">{data?.sliderId?w.empty:w.missing}</p>:<div className="hs-cards">{shown.map(s=><article className="hs-card" key={s.id}><div className="hs-card-top"><b>{w.order} {s.order}</b><span className={`hs-status hs-${heroState(s)}`}>{w[heroState(s)]}</span></div><HeroDesignPreview image={s.image} title={s.title} label={s.label} linked={!!(s.postId||s.href)} lng={currentLng} mobile={mobile}/><div className="hs-card-info"><h2>{heroText(s.title,currentLng)||w.description}</h2><dl><div><dt>{w.from}</dt><dd>{date(s.from)}</dd></div><div><dt>{w.to}</dt><dd>{date(s.to)}</dd></div><div><dt>{w.link}</dt><dd>{s.postId?w.post:s.href||w.matches}</dd></div></dl>{data?.canEdit&&<button className="hs-edit" disabled={editing} onClick={()=>edit(s.id)}><Pencil size={15}/>{w.edit}</button>}</div></article>)}</div>}
 <p className="hs-help">{w.orderHint} {w.limit}</p><p className="hs-help">{w.previewHint}</p></section>;
}
