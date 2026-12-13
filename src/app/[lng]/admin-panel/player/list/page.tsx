"use client";
import {useEffect,useState} from "react";
import {Plus,Pencil,Search,RefreshCw,ExternalLink,ImageIcon} from "lucide-react";
import {useTranslation} from "@/app/i18n/client_translation";
import {fetchUtil} from "@/custom_utils/fetchUtils/fetchUtil.client";
import type {ServerSuccessModel} from "@nextjs-shared/shared";
import {useManagePlayerModal} from "@/custom_hooks/admin/playerManagement/useManagePlayerModal";
import useAdminPanelBreadCrumbStore from "@/store/adminPanelBreadCrumbStore";
import {postText} from "@/custom_utils/postsAdmin";
import {CONTENT_STATUSES_DEF,PLAYER_ROLES_DEF,PLAYER_POSITIONS_DEF,VISIBILITIES_DEF} from "@/config/dbEnumMaperConfig";
import "@/custom_components/admin/postManagement/postsAdmin.css";
import {postsWords} from "@/custom_utils/postsAdmin";
import "@/custom_components/admin/playerManagement/playersAdmin.css";
import {playersWords,type PlayersAdminData} from "@/custom_utils/playersAdmin";
export default function PlayersManagement(){
 const {currentLng}=useTranslation(),w={...postsWords(currentLng),...playersWords(currentLng)},{setBreadcrumb}=useAdminPanelBreadCrumbStore(),{openModal}=useManagePlayerModal();
 const [data,setData]=useState<PlayersAdminData|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(false),[reload,setReload]=useState(0),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 const [search,setSearch]=useState(""),[filters,setFilters]=useState({q:"",listDisplay:"visible",season:"26/27",role:"",team:"",status:"",visibility:"",featured:"",missingPhoto:"",sort:"number",page:1});
 useEffect(()=>{const team=new URLSearchParams(window.location.search).get("team");if(team&&/^[0-9a-f-]{36}$/i.test(team))setFilters(f=>({...f,team,page:1}));},[]);
 useEffect(()=>{setBreadcrumb([{key:"playerManagement",href:"/admin-panel/player/list",selected:true}]);},[setBreadcrumb]);
 useEffect(()=>{const id=setTimeout(()=>setFilters(f=>f.q===search?f:{...f,q:search,page:1}),300);return()=>clearTimeout(id);},[search]);
 useEffect(()=>{let active=true;setLoading(true);setError(false);fetchUtil<ServerSuccessModel<PlayersAdminData>>({path:"/api/admin/player-management/overview?"+new URLSearchParams({...filters,page:String(filters.page)}),method:"GET"}).then(r=>{if(!r.success?.data)throw new Error("failed");if(active)setData(r.success.data);}).catch(()=>{if(active)setError(true);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[filters,reload,currentLng]);
 function filter(key:string,value:string){setFilters(f=>({...f,[key]:value,page:1}));}
 function reset(){setSearch("");setFilters({q:"",listDisplay:"visible",season:"26/27",role:"",team:"",status:"",visibility:"",featured:"",missingPhoto:"",sort:"number",page:1});}
 async function edit(playerId?:string){if(busy)return;setBusy(true);setNotice("");try{const result=await openModal({dialogTitle:playerId?w.edit:w.add,data:{playerId}});if(result){setNotice(w.saved);setReload(n=>n+1);}}catch{setNotice(w.error);}finally{setBusy(false);}}
 const displayWords=currentLng==="heb"?{label:"הצגה ברשימה",visible:"מוצגים",hidden:"מוסתרים",all:"כולם",hide:"הסתרה",show:"הצגה"}:currentLng==="eng"?{label:"List display",visible:"Visible",hidden:"Hidden",all:"All",hide:"Hide",show:"Show"}:{label:"الظهور في القائمة",visible:"الظاهرون",hidden:"المخفيون",all:"الجميع",hide:"إخفاء",show:"إظهار"};
 async function toggleDisplay(playerId:string,hidden:boolean){if(busy)return;setBusy(true);setNotice("");try{const r=await fetchUtil<ServerSuccessModel<{hidden:boolean}>>({path:"/api/admin/player-management/list-visibility",method:"POST",body:{playerId,hidden}});if(!r.success?.data)throw Error();setReload(n=>n+1);setNotice(w.saved)}catch{setNotice(w.error)}finally{setBusy(false)}}
 const label=(items:readonly {value:string;label:unknown}[],value:string)=>postText(items.find(i=>i.value===value)?.label,currentLng)||value;
 const date=(value:string)=>new Intl.DateTimeFormat(currentLng==="ara"?"ar":currentLng==="heb"?"he":"en",{timeZone:"Asia/Jerusalem",dateStyle:"medium",timeStyle:"short"}).format(new Date(value));
 return <section className="pa-page players-admin" dir={currentLng==="eng"?"ltr":"rtl"}>
  <header className="pa-header"><div><span className="pa-kicker">SAKHNIN FC / PLAYERS</span><h1>{w.title}</h1><p>{w.sub}</p></div><div className="pa-actions"><button aria-label={w.refresh} disabled={loading} onClick={()=>setReload(n=>n+1)}><RefreshCw size={17}/></button>{data?.canCreate&&<button className="pa-primary" disabled={busy} onClick={()=>edit()}><Plus size={17}/>{w.add}</button>}</div></header>
  {notice&&<p role="status">{notice}</p>}
  <nav className="pa-tabs" aria-label={w.title}><button aria-pressed={!filters.status} onClick={()=>filter("status","")}>{w.all}<b>{data?.counts.all??"—"}</b></button>{CONTENT_STATUSES_DEF.map(s=><button key={s.value} aria-pressed={filters.status===s.value} onClick={()=>filter("status",s.value)}>{postText(s.label,currentLng)}<b>{data?.counts[s.value]??0}</b></button>)}</nav>
  <div className="pa-filters"><label className="pa-search"><Search size={19}/><input type="search" aria-label={w.search} placeholder={w.search} value={search} onChange={e=>setSearch(e.target.value)}/></label><div className="pa-filter-grid">
   <label>{currentLng==="ara"?"الموسم":currentLng==="heb"?"עונה":"Season"}<select value={filters.season} onChange={e=>filter("season",e.target.value)}>{(data?.seasons||["26/27","25/26"]).map(s=><option key={s} value={s}>{s}</option>)}</select></label>
   <label>{displayWords.label}<select value={filters.listDisplay} onChange={e=>filter("listDisplay",e.target.value)}><option value="visible">{displayWords.visible}</option><option value="hidden">{displayWords.hidden}</option><option value="all">{displayWords.all}</option></select></label>
   <label>{w.role}<select aria-label={w.role} value={filters.role} onChange={e=>filter("role",e.target.value)}><option value="">{w.roles}</option>{PLAYER_ROLES_DEF.map(v=><option key={v.value} value={v.value}>{postText(v.label,currentLng)}</option>)}</select></label>
   <label>{w.team}<select aria-label={w.team} value={filters.team} onChange={e=>filter("team",e.target.value)}><option value="">{w.teams}</option><option value="none">{w.noTeam}</option>{data?.teams.map(v=><option key={v.id} value={v.id}>{postText(v.name,currentLng)||v.id}</option>)}</select></label>
   <label>{w.visibility}<select aria-label={w.visibility} value={filters.visibility} onChange={e=>filter("visibility",e.target.value)}><option value="">{w.allVisibility}</option>{VISIBILITIES_DEF.map(v=><option key={v.value} value={v.value}>{postText(v.label,currentLng)}</option>)}</select></label>
   <label>{w.sort}<select aria-label={w.sort} value={filters.sort} onChange={e=>filter("sort",e.target.value)}><option value="number">{w.numberSort}</option><option value="newest">{w.newest}</option><option value="updated">{w.updated}</option></select></label>
  </div><div className="pa-filter-foot"><label className="pa-check"><input type="checkbox" checked={filters.featured==="true"} onChange={e=>filter("featured",e.target.checked?"true":"")}/>{w.featured}</label><label className="pa-check"><input type="checkbox" checked={filters.missingPhoto==="true"} onChange={e=>filter("missingPhoto",e.target.checked?"true":"")}/>{w.missingPhoto}</label><button onClick={reset}>{w.clear}</button></div></div>
  <div className="pa-results"><span aria-live="polite">{loading?w.loading:`${data?.total??0} ${w.results}`}</span><span>{currentLng==="ara"?"لاعبي سخنين في الموسم المحدد":currentLng==="heb"?"שחקני סכנין בעונה שנבחרה":"Sakhnin players in the selected season"} · <b dir="ltr">{filters.season}</b></span></div>
  {loading?<div className="pa-state" role="status">{w.loading}</div>:error?<div className="pa-state" role="alert"><p>{w.error}</p><button onClick={()=>setReload(n=>n+1)}>{w.retry}</button></div>:!data?.rows.length?<div className="pa-state"><p>{w.empty}</p><button onClick={reset}>{w.clear}</button></div>:<>
   <div className="pa-grid">{data.rows.map(p=><article className="pa-card" key={p.id}>
    <div className="pa-image player-portrait"><span className="player-shirt">{p.number??"—"}</span>{p.image?<img src={p.image} alt="" loading="lazy" onError={e=>{e.currentTarget.style.display="none";}}/>:<><ImageIcon size={28}/><span>{w.noImage}</span></>}{p.featured&&<span className="pa-feature">{w.featureTag}</span>}</div>
    <div className="pa-content"><div className="pa-badges"><span className={`pa-${p.status}`}>{label(CONTENT_STATUSES_DEF,p.status)}</span><span>{label(VISIBILITIES_DEF,p.visibility)}</span></div><h2 dir="auto">{postText(p.name,currentLng)||w.untitled}</h2><p className="pa-summary">{p.role?label(PLAYER_ROLES_DEF,p.role):w.unknown}{p.position?` · ${label(PLAYER_POSITIONS_DEF,p.position)}`:""}</p>
     <div className="pa-meta"><span>{w.number}: {p.number??w.unknown}</span><span>{w.team}: {postText(p.team,currentLng)||w.noTeam}</span><span>{w.country}: {postText(p.country,currentLng)||w.unknown}</span></div>
     <div className="pa-card-footer">{data.canEdit&&<button type="button" className="pa-button" disabled={busy} onClick={()=>toggleDisplay(p.id,!p.listHidden)}>{p.listHidden?displayWords.show:displayWords.hide}</button>}{data.canEdit&&<button className="pa-edit" disabled={busy} onClick={()=>edit(p.id)}><Pencil size={15}/>{w.edit}</button>}{p.visibility==="PUBLIC"&&p.status==="PUBLISHED"&&<a className="pa-button" href={`/${currentLng}/players/${p.id}`} target="_blank" rel="noopener noreferrer"><ExternalLink size={15}/>{w.view}</a>}</div>
    </div></article>)}</div>
   <footer className="pa-pagination"><button disabled={data.page<=1} onClick={()=>setFilters(f=>({...f,page:data.page-1}))}>{w.previous}</button><span>{w.page} {data.page} {w.of} {data.pages}</span><button disabled={data.page>=data.pages} onClick={()=>setFilters(f=>({...f,page:data.page+1}))}>{w.next}</button></footer>
  </>}
 </section>;
}

