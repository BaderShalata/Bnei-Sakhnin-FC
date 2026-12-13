"use client";
import {useEffect,useState} from "react";
import {Pencil,Search,RefreshCw,ExternalLink,MapPin} from "lucide-react";
import {useTranslation} from "@/app/i18n/client_translation";
import {fetchUtil} from "@/custom_utils/fetchUtils/fetchUtil.client";
import type {ServerSuccessModel} from "@nextjs-shared/shared";
import {useManageStadiumModal} from "@/custom_hooks/admin/stadiumsManagement/useManageStadiumModal";
import useAdminPanelBreadCrumbStore from "@/store/adminPanelBreadCrumbStore";
import {postText} from "@/custom_utils/postsAdmin";
import "@/custom_components/admin/postManagement/postsAdmin.css";
import {postsWords} from "@/custom_utils/postsAdmin";
import "@/custom_components/admin/stadiumsManagement/stadiumsAdmin.css";
import {stadiumsWords,type StadiumsAdminData} from "@/custom_utils/stadiumsAdmin";
export default function StadiumsManagement(){
 const {currentLng}=useTranslation(),w={...postsWords(currentLng),...stadiumsWords(currentLng)},{setBreadcrumb}=useAdminPanelBreadCrumbStore(),{openModal}=useManageStadiumModal();
 const [data,setData]=useState<StadiumsAdminData|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(false),[reload,setReload]=useState(0),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 const [search,setSearch]=useState(""),[filters,setFilters]=useState({q:"",scope:"",sort:"matches",page:1});
 useEffect(()=>{setBreadcrumb([{key:"stadiumsManagement",href:"/admin-panel/stadiums/list",selected:true}]);},[setBreadcrumb]);
 useEffect(()=>{const id=setTimeout(()=>setFilters(f=>f.q===search?f:{...f,q:search,page:1}),300);return()=>clearTimeout(id);},[search]);
 useEffect(()=>{let active=true;setLoading(true);setError(false);fetchUtil<ServerSuccessModel<StadiumsAdminData>>({path:"/api/admin/stadiums-management/overview?"+new URLSearchParams({...filters,page:String(filters.page)}),method:"GET"}).then(r=>{if(!r.success?.data)throw new Error("failed");if(active)setData(r.success.data);}).catch(()=>{if(active)setError(true);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[filters,reload,currentLng]);
 function filter(key:string,value:string){setFilters(f=>({...f,[key]:value,page:1}));}
 function reset(){setSearch("");setFilters({q:"",scope:"",sort:"matches",page:1});}
 async function edit(stadiumId:string){if(busy)return;setBusy(true);setNotice("");try{const result=await openModal({dialogTitle:w.edit,data:{stadiumId}});if(result){setNotice(w.saved);setReload(n=>n+1);}}catch{setNotice(w.error);}finally{setBusy(false);}}
 return <section className="pa-page stadiums-admin" dir={currentLng==="eng"?"ltr":"rtl"}>
  <header className="pa-header"><div><span className="pa-kicker">SAKHNIN FC / STADIUMS</span><h1>{w.title}</h1><p>{w.sub}</p></div><div className="pa-actions"><button aria-label={w.refresh} disabled={loading} onClick={()=>setReload(n=>n+1)}><RefreshCw size={17}/></button></div></header>
  <p className="stadium-info">{w.note}</p>
  {notice&&<p role="status">{notice}</p>}
  <nav className="pa-tabs" aria-label={w.title}>{["all","withTeams","withMatches","unused"].map(key=><button key={key} aria-pressed={filters.scope===(key==="all"?"":key)} onClick={()=>filter("scope",key==="all"?"":key)}>{w[key as "all"]}<b>{data?.counts[key as "all"]??"—"}</b></button>)}</nav>
  <div className="pa-filters"><label className="pa-search"><Search size={19}/><input type="search" aria-label={w.search} placeholder={w.search} value={search} onChange={e=>setSearch(e.target.value)}/></label><div className="pa-filter-grid">
   <label>{w.sort}<select aria-label={w.sort} value={filters.sort} onChange={e=>filter("sort",e.target.value)}><option value="matches">{w.mostMatches}</option><option value="teams">{w.mostTeams}</option><option value="newest">{w.newest}</option><option value="updated">{w.updated}</option></select></label>
  </div><div className="pa-filter-foot"><button onClick={reset}>{w.clear}</button></div></div>
  <div className="pa-results"><span aria-live="polite">{loading?w.loading:`${data?.total??0} ${w.results}`}</span><span>{w.countsHint}</span></div>
  {loading?<div className="pa-state" role="status">{w.loading}</div>:error?<div className="pa-state" role="alert"><p>{w.error}</p><button onClick={()=>setReload(n=>n+1)}>{w.retry}</button></div>:!data?.rows.length?<div className="pa-state"><p>{w.empty}</p><button onClick={reset}>{w.clear}</button></div>:<>
   <div className="pa-grid">{data.rows.map(p=><article className="pa-card" key={p.id}>
    <div className="pa-content"><div className="stadium-symbol" aria-hidden="true"><MapPin size={26}/></div><h2 dir="auto">{postText(p.name,currentLng)||w.untitled}</h2><span className="pa-summary">{w.externalId}: {p.externalId}</span>
     <div className="stadium-counts"><div><b>{p.teams}</b><span>{w.teams}</span></div><div><b>{p.matches}</b><span>{w.matches}</span></div></div>
     <div className="pa-card-footer">{data.canEdit&&<button className="pa-edit" disabled={busy} onClick={()=>edit(p.id)}><Pencil size={15}/>{w.edit}</button>}{data.canReadTeams&&p.teams>0&&<a className="pa-button" href={`/${currentLng}/admin-panel/team/list?stadium=${p.id}`}><ExternalLink size={15}/>{w.viewTeams}</a>}</div>
    </div></article>)}</div>
   <footer className="pa-pagination"><button disabled={data.page<=1} onClick={()=>setFilters(f=>({...f,page:data.page-1}))}>{w.previous}</button><span>{w.page} {data.page} {w.of} {data.pages}</span><button disabled={data.page>=data.pages} onClick={()=>setFilters(f=>({...f,page:data.page+1}))}>{w.next}</button></footer>
  </>}
 </section>;
}

