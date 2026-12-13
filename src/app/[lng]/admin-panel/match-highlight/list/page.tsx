"use client";
import {useEffect,useState} from "react";
import {Plus,Pencil,Search,RefreshCw,ExternalLink,ImageIcon} from "lucide-react";
import {useTranslation} from "@/app/i18n/client_translation";
import {fetchUtil} from "@/custom_utils/fetchUtils/fetchUtil.client";
import type {ServerSuccessModel} from "@nextjs-shared/shared";
import {useManageMatchHighlightModal} from "@/custom_hooks/admin/matchHighlightManagement/useManageMatchHighlightModal";
import useAdminPanelBreadCrumbStore from "@/store/adminPanelBreadCrumbStore";
import {postText} from "@/custom_utils/postsAdmin";
import {VISIBILITIES_DEF} from "@/config/dbEnumMaperConfig";
import "@/custom_components/admin/postManagement/postsAdmin.css";
import {postsWords} from "@/custom_utils/postsAdmin";
import {highlightsWords,type HighlightsAdminData} from "@/custom_utils/highlightsAdmin";
import VideoCategories from "@/custom_components/admin/matchHighlightManagement/VideoCategories";
import {videoCategoryWords} from "@/custom_utils/videoCategories";
import YoutubeImport from "@/custom_components/admin/matchHighlightManagement/YoutubeImport";
const SOURCES=[{value:"FACEBOOK",label:{ara:"فيسبوك",heb:"Facebook",eng:"Facebook"}},{value:"YOUTUBE",label:{ara:"يوتيوب",heb:"YouTube",eng:"YouTube"}},{value:"MEDIA",label:{ara:"ملف مرفوع",heb:"קובץ שהועלה",eng:"Uploaded file"}}];
export default function HighlightsManagement(){
 const {currentLng}=useTranslation(),w={...postsWords(currentLng),...highlightsWords(currentLng)},{setBreadcrumb}=useAdminPanelBreadCrumbStore(),{openModal}=useManageMatchHighlightModal();
 const cw=videoCategoryWords(currentLng);
 const [data,setData]=useState<HighlightsAdminData|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(false),[reload,setReload]=useState(0),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 const [search,setSearch]=useState(""),[filters,setFilters]=useState({q:"",category:"",source:"",visibility:"",featured:"",sort:"newest",page:1});
 useEffect(()=>{setBreadcrumb([{key:"matchHighlightManagement",href:"/admin-panel/match-highlight/list",selected:true}]);},[setBreadcrumb]);
 useEffect(()=>{const id=setTimeout(()=>setFilters(f=>f.q===search?f:{...f,q:search,page:1}),300);return()=>clearTimeout(id);},[search]);
 useEffect(()=>{let active=true;setLoading(true);setError(false);fetchUtil<ServerSuccessModel<HighlightsAdminData>>({path:"/api/admin/match-highlight-management/overview?"+new URLSearchParams({...filters,page:String(filters.page)}),method:"GET"}).then(r=>{if(!r.success?.data)throw new Error("failed");if(active)setData(r.success.data);}).catch(()=>{if(active)setError(true);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[filters,reload,currentLng]);
 function filter(key:string,value:string){setFilters(f=>({...f,[key]:value,page:1}));}
 function reset(){setSearch("");setFilters({q:"",category:"",source:"",visibility:"",featured:"",sort:"newest",page:1});}
 async function edit(highlightId?:string){if(busy)return;setBusy(true);setNotice("");try{const result=await openModal({dialogTitle:highlightId?w.edit:w.add,data:{highlightId}});if(result){setNotice(w.saved);setReload(n=>n+1);}}catch{setNotice(w.error);}finally{setBusy(false);}}
 const label=(items:readonly {value:string;label:unknown}[],value:string)=>postText(items.find(i=>i.value===value)?.label,currentLng)||value;
 const date=(value:string)=>new Intl.DateTimeFormat(currentLng==="ara"?"ar":currentLng==="heb"?"he":"en",{timeZone:"Asia/Jerusalem",dateStyle:"medium",timeStyle:"short"}).format(new Date(value));
 return <section className="pa-page" dir={currentLng==="eng"?"ltr":"rtl"}>
  <header className="pa-header"><div><span className="pa-kicker">SAKHNIN FC / MATCH HIGHLIGHTS</span><h1>{w.title}</h1><p>{w.sub}</p></div><div className="pa-actions"><button aria-label={w.refresh} disabled={loading} onClick={()=>setReload(n=>n+1)}><RefreshCw size={17}/></button>{data?.canCreate&&<button className="pa-primary" disabled={busy} onClick={()=>edit()}><Plus size={17}/>{w.add}</button>}</div></header>
  {data?.canCreate&&<details className="pa-editor-section" style={{marginBottom:20}}><summary>{w.import}</summary><YoutubeImport onImported={()=>setReload(n=>n+1)}/></details>}<p className="pa-muted" style={{marginBottom:16}}>{w.note}</p>
  {data?.canEdit&&<VideoCategories lng={currentLng} onSaved={()=>setReload(n=>n+1)}/>}
  {notice&&<p role="status">{notice}</p>}
  <nav className="pa-tabs" aria-label={w.title}><button aria-pressed={!filters.visibility} onClick={()=>filter("visibility","")}>{w.all}<b>{data?.counts.all??"—"}</b></button>{VISIBILITIES_DEF.map(s=><button key={s.value} aria-pressed={filters.visibility===s.value} onClick={()=>filter("visibility",s.value)}>{postText(s.label,currentLng)}<b>{data?.counts[s.value]??0}</b></button>)}</nav>
  <div className="pa-filters"><label className="pa-search"><Search size={19}/><input type="search" aria-label={w.search} placeholder={w.search} value={search} onChange={e=>setSearch(e.target.value)}/></label><div className="pa-filter-grid">
   <label>{w.source}<select value={filters.source} onChange={e=>filter("source",e.target.value)}><option value="">{w.sources}</option>{SOURCES.map(v=><option key={v.value} value={v.value}>{postText(v.label,currentLng)}</option>)}</select></label>
   <label>{cw.category}<select value={filters.category} onChange={e=>filter("category",e.target.value)}><option value="">{cw.all}</option><option value="none">{cw.none}</option>{data?.categories.map(c=><option value={c.id} key={c.id}>{postText(c.name,currentLng)}</option>)}</select></label>
   <label>{w.sort}<select value={filters.sort} onChange={e=>filter("sort",e.target.value)}>{["newest","popular"].map(v=><option key={v} value={v}>{w[v as "newest"]}</option>)}</select></label>
  </div><div className="pa-filter-foot"><label className="pa-check"><input type="checkbox" checked={filters.featured==="true"} onChange={e=>filter("featured",e.target.checked?"true":"")}/>{w.featured}</label><button onClick={reset}>{w.clear}</button></div></div>
  <div className="pa-results"><span aria-live="polite">{loading?w.loading:`${data?.total??0} ${w.results}`}</span><span>{w.timeHint}</span></div>
  {loading?<div className="pa-state" role="status">{w.loading}</div>:error?<div className="pa-state" role="alert"><p>{w.error}</p><button onClick={()=>setReload(n=>n+1)}>{w.retry}</button></div>:!data?.rows.length?<div className="pa-state"><p>{w.empty}</p><button onClick={reset}>{w.clear}</button></div>:<>
   <div className="pa-grid">{data.rows.map(p=><article className="pa-card" key={p.id}>
    <div className="pa-image">{p.image?<img src={p.image} alt="" loading="lazy" onError={e=>{e.currentTarget.style.display="none";}}/>:<><ImageIcon size={28}/><span>{w.noImage}</span></>}{p.featured&&<span className="pa-feature">{w.featureTag}</span>}</div>
    <div className="pa-content"><div className="pa-badges"><span className={p.visibility==="PUBLIC"?"pa-PUBLISHED":""}>{label(VISIBILITIES_DEF,p.visibility)}</span><span>{label(SOURCES,p.source)}</span><span>{p.category?postText(p.category.name,currentLng):cw.none}</span></div><h2 dir="auto">{postText(p.title,currentLng)||w.untitled}</h2><p className="pa-summary">{postText(p.highlight,currentLng)}</p>
     <div className="pa-meta"><span>{w.duration}: {p.duration===null?w.unknown:`${Math.floor(p.duration/60)}:${String(p.duration%60).padStart(2,"0")}`}</span><span>{p.views} {w.views}</span><span>{w.matchDate}: {p.eventDate?date(p.eventDate):w.unknown}</span></div>
     <div className="pa-card-footer">{data.canEdit&&<button className="pa-edit" disabled={busy} onClick={()=>edit(p.id)}><Pencil size={15}/>{w.edit}</button>}{p.visibility==="PUBLIC"&&<a className="pa-button" href={`/${currentLng}/highlights/${p.id}`} target="_blank" rel="noopener noreferrer"><ExternalLink size={15}/>{w.view}</a>}</div>
    </div></article>)}</div>
   <footer className="pa-pagination"><button disabled={data.page<=1} onClick={()=>setFilters(f=>({...f,page:data.page-1}))}>{w.previous}</button><span>{w.page} {data.page} {w.of} {data.pages}</span><button disabled={data.page>=data.pages} onClick={()=>setFilters(f=>({...f,page:data.page+1}))}>{w.next}</button></footer>
  </>}
 </section>;
}

