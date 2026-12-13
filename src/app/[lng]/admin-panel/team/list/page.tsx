"use client";
import {useEffect,useState} from "react";
import {Plus,Pencil,Search,RefreshCw,ExternalLink,ImageIcon} from "lucide-react";
import {useTranslation} from "@/app/i18n/client_translation";
import {fetchUtil} from "@/custom_utils/fetchUtils/fetchUtil.client";
import type {ServerSuccessModel} from "@nextjs-shared/shared";
import {useManageTeamModal} from "@/custom_hooks/admin/teamManagement/useManageTeamModal";
import useAdminPanelBreadCrumbStore from "@/store/adminPanelBreadCrumbStore";
import {postText} from "@/custom_utils/postsAdmin";
import "@/custom_components/admin/postManagement/postsAdmin.css";
import {postsWords} from "@/custom_utils/postsAdmin";
import "@/custom_components/admin/teamManagement/teamsAdmin.css";
import {teamsWords,safeTeamColor,type TeamsAdminData} from "@/custom_utils/teamsAdmin";
export default function TeamsManagement(){
 const {currentLng}=useTranslation(),w={...postsWords(currentLng),...teamsWords(currentLng)},{setBreadcrumb}=useAdminPanelBreadCrumbStore(),{openModal}=useManageTeamModal();
 const [data,setData]=useState<TeamsAdminData|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(false),[reload,setReload]=useState(0),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 const [search,setSearch]=useState(""),[filters,setFilters]=useState({q:"",scope:"",league:"",stadium:"",sort:"newest",page:1});
 useEffect(()=>{const stadium=new URLSearchParams(window.location.search).get("stadium");if(stadium&&/^[0-9a-f-]{36}$/i.test(stadium))setFilters(f=>({...f,stadium,page:1}));},[]);
 useEffect(()=>{setBreadcrumb([{key:"teamManagement",href:"/admin-panel/team/list",selected:true}]);},[setBreadcrumb]);
 useEffect(()=>{const id=setTimeout(()=>setFilters(f=>f.q===search?f:{...f,q:search,page:1}),300);return()=>clearTimeout(id);},[search]);
 useEffect(()=>{let active=true;setLoading(true);setError(false);fetchUtil<ServerSuccessModel<TeamsAdminData>>({path:"/api/admin/team-management/overview?"+new URLSearchParams({...filters,page:String(filters.page)}),method:"GET"}).then(r=>{if(!r.success?.data)throw new Error("failed");if(active)setData(r.success.data);}).catch(()=>{if(active)setError(true);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[filters,reload,currentLng]);
 function filter(key:string,value:string){setFilters(f=>({...f,[key]:value,page:1}));}
 function reset(){setSearch("");setFilters({q:"",scope:"",league:"",stadium:"",sort:"newest",page:1});}
 async function edit(teamId?:string){if(busy)return;setBusy(true);setNotice("");try{const result=await openModal({dialogTitle:teamId?w.edit:w.add,data:{teamId}});if(result){setNotice(w.saved);setReload(n=>n+1);}}catch{setNotice(w.error);}finally{setBusy(false);}}
 return <section className="pa-page teams-admin" dir={currentLng==="eng"?"ltr":"rtl"}>
  <header className="pa-header"><div><span className="pa-kicker">SAKHNIN FC / CLUBS</span><h1>{w.title}</h1><p>{w.sub}</p></div><div className="pa-actions"><button aria-label={w.refresh} disabled={loading} onClick={()=>setReload(n=>n+1)}><RefreshCw size={17}/></button>{data?.canCreate&&<button className="pa-primary" disabled={busy} onClick={()=>edit()}><Plus size={17}/>{w.add}</button>}</div></header>
  {notice&&<p role="status">{notice}</p>}
  <nav className="pa-tabs" aria-label={w.title}>{["all","withPlayers","missingLogo","noLeague"].map(key=><button key={key} aria-pressed={filters.scope===(key==="all"?"":key)} onClick={()=>filter("scope",key==="all"?"":key)}>{w[key as "all"]}<b>{data?.counts[key as "all"]??"—"}</b></button>)}</nav>
  <div className="pa-filters"><label className="pa-search"><Search size={19}/><input type="search" aria-label={w.search} placeholder={w.search} value={search} onChange={e=>setSearch(e.target.value)}/></label><div className="pa-filter-grid">
   <label>{w.league}<select aria-label={w.league} value={filters.league} onChange={e=>filter("league",e.target.value)}><option value="">{w.leagues}</option>{data?.leagues.map(v=><option key={v.id} value={v.id}>{postText(v.name,currentLng)||v.id}</option>)}</select></label>
   <label>{w.stadium}<select aria-label={w.stadium} value={filters.stadium} onChange={e=>filter("stadium",e.target.value)}><option value="">{w.stadiums}</option><option value="none">{w.noStadium}</option>{data?.stadiums.map(v=><option key={v.id} value={v.id}>{postText(v.name,currentLng)||v.id}</option>)}</select></label>
   <label>{w.sort}<select aria-label={w.sort} value={filters.sort} onChange={e=>filter("sort",e.target.value)}><option value="newest">{w.newest}</option><option value="updated">{w.updated}</option></select></label>
  </div><div className="pa-filter-foot"><button onClick={reset}>{w.clear}</button></div></div>
  <div className="pa-results"><span aria-live="polite">{loading?w.loading:`${data?.total??0} ${w.results}`}</span><span>{w.note}</span></div>
  {loading?<div className="pa-state" role="status">{w.loading}</div>:error?<div className="pa-state" role="alert"><p>{w.error}</p><button onClick={()=>setReload(n=>n+1)}>{w.retry}</button></div>:!data?.rows.length?<div className="pa-state"><p>{w.empty}</p><button onClick={reset}>{w.clear}</button></div>:<>
   <div className="pa-grid">{data.rows.map(p=><article className="pa-card" key={p.id}>
    <div className="team-logo">{p.image?<img src={p.image} alt="" loading="lazy" onError={e=>{e.currentTarget.style.display="none";}}/>:<><ImageIcon size={30}/><span>{w.missingLogo}</span></>}</div>
    <div className="pa-content"><div className="team-colours" aria-hidden="true"><i style={{background:safeTeamColor(p.primary)}}/><i style={{background:safeTeamColor(p.secondary)}}/></div><h2 dir="auto">{postText(p.name,currentLng)||w.untitled}</h2><p className="pa-summary" dir="auto">{postText(p.fullName,currentLng)}</p>
     <div className="pa-meta"><span>{w.coach}: {postText(p.coach,currentLng)||w.unknown}</span><span>{w.league}: {postText(p.league,currentLng)||w.noLeague}</span><span>{w.stadium}: {postText(p.stadium,currentLng)||w.noStadium}</span><span>{p.players} {w.players}</span></div>
     <div className="pa-card-footer">{data.canEdit&&<button className="pa-edit" disabled={busy} onClick={()=>edit(p.id)}><Pencil size={15}/>{w.edit}</button>}{data.canReadPlayers&&<a className="pa-button" href={`/${currentLng}/admin-panel/player/list?team=${p.id}`}><ExternalLink size={15}/>{w.viewPlayers}</a>}</div>
    </div></article>)}</div>
   <footer className="pa-pagination"><button disabled={data.page<=1} onClick={()=>setFilters(f=>({...f,page:data.page-1}))}>{w.previous}</button><span>{w.page} {data.page} {w.of} {data.pages}</span><button disabled={data.page>=data.pages} onClick={()=>setFilters(f=>({...f,page:data.page+1}))}>{w.next}</button></footer>
  </>}
 </section>;
}

