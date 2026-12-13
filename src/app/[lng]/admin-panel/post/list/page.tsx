"use client";
import {useEffect,useState} from "react";
import {Plus,Pencil,Search,RefreshCw,ExternalLink,ImageIcon} from "lucide-react";
import {useTranslation} from "@/app/i18n/client_translation";
import {fetchUtil} from "@/custom_utils/fetchUtils/fetchUtil.client";
import type {ServerSuccessModel} from "@nextjs-shared/shared";
import {useManagePostModal} from "@/custom_hooks/admin/postManagement/useManagePostModal";
import useAdminPanelBreadCrumbStore from "@/store/adminPanelBreadCrumbStore";
import {postsWords,postText,type PostsAdminData} from "@/custom_utils/postsAdmin";
import {CONTENT_STATUSES_DEF,POST_TYPES_DEF,VISIBILITIES_DEF} from "@/config/dbEnumMaperConfig";
import "@/custom_components/admin/postManagement/postsAdmin.css";
export default function PostsManagement(){
 const {currentLng}=useTranslation(),w=postsWords(currentLng),{setBreadcrumb}=useAdminPanelBreadCrumbStore(),{openModal}=useManagePostModal();
 const [data,setData]=useState<PostsAdminData|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(false),[reload,setReload]=useState(0),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 const [search,setSearch]=useState(""),[filters,setFilters]=useState({q:"",status:"",type:"",category:"",visibility:"",featured:"",sort:"newest",page:1});
 useEffect(()=>{setBreadcrumb([{key:"postManagement",href:"/admin-panel/post/list",selected:true}]);},[setBreadcrumb]);
 useEffect(()=>{const category=new URLSearchParams(window.location.search).get("category");if(category&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(category))setFilters(f=>({...f,category,page:1}));},[]);
 useEffect(()=>{const id=setTimeout(()=>setFilters(f=>f.q===search?f:{...f,q:search,page:1}),300);return()=>clearTimeout(id);},[search]);
 useEffect(()=>{let active=true;setLoading(true);setError(false);fetchUtil<ServerSuccessModel<PostsAdminData>>({path:"/api/admin/post-management/overview?"+new URLSearchParams({...filters,page:String(filters.page)}),method:"GET"}).then(r=>{if(!r.success?.data)throw new Error("failed");if(active)setData(r.success.data);}).catch(()=>{if(active)setError(true);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[filters,reload,currentLng]);
 function filter(key:string,value:string){setFilters(f=>({...f,[key]:value,page:1}));}
 function reset(){setSearch("");setFilters({q:"",status:"",type:"",category:"",visibility:"",featured:"",sort:"newest",page:1});}
 async function edit(postId?:string){if(busy)return;setBusy(true);setNotice("");try{const result=await openModal({dialogTitle:postId?w.edit:w.add,data:{postId}});if(result){setNotice(w.saved);setReload(n=>n+1);}}catch{setNotice(w.error);}finally{setBusy(false);}}
 const label=(items:readonly {value:string;label:unknown}[],value:string)=>postText(items.find(i=>i.value===value)?.label,currentLng)||value;
 const date=(value:string)=>new Intl.DateTimeFormat(currentLng==="ara"?"ar":currentLng==="heb"?"he":"en",{timeZone:"Asia/Jerusalem",dateStyle:"medium",timeStyle:"short"}).format(new Date(value));
 return <section className="pa-page" dir={currentLng==="eng"?"ltr":"rtl"}>
  <header className="pa-header"><div><span className="pa-kicker">SAKHNIN FC / EDITORIAL</span><h1>{w.title}</h1><p>{w.sub}</p></div><div className="pa-actions"><button aria-label={w.refresh} disabled={loading} onClick={()=>setReload(n=>n+1)}><RefreshCw size={17}/></button>{data?.canCreate&&<button className="pa-primary" disabled={busy} onClick={()=>edit()}><Plus size={17}/>{w.add}</button>}</div></header>
  {notice&&<p role="status">{notice}</p>}
  <nav className="pa-tabs" aria-label={w.title}><button aria-pressed={!filters.status} onClick={()=>filter("status","")}>{w.all}<b>{data?.counts.all??"—"}</b></button>{CONTENT_STATUSES_DEF.map(s=><button key={s.value} aria-pressed={filters.status===s.value} onClick={()=>filter("status",s.value)}>{postText(s.label,currentLng)}<b>{data?.counts[s.value]??0}</b></button>)}</nav>
  <div className="pa-filters"><label className="pa-search"><Search size={19}/><input type="search" aria-label={w.search} placeholder={w.search} value={search} onChange={e=>setSearch(e.target.value)}/></label><div className="pa-filter-grid">
   <label>{w.type}<select value={filters.type} onChange={e=>filter("type",e.target.value)}><option value="">{w.allTypes}</option>{POST_TYPES_DEF.map(v=><option key={v.value} value={v.value}>{postText(v.label,currentLng)}</option>)}</select></label>
   <label>{w.category}<select value={filters.category} onChange={e=>filter("category",e.target.value)}><option value="">{w.allCategories}</option>{data?.categories.map(v=><option key={v.id} value={v.id}>{postText(v.name,currentLng)||w.uncategorized}</option>)}</select></label>
   <label>{w.visibility}<select value={filters.visibility} onChange={e=>filter("visibility",e.target.value)}><option value="">{w.allVisibility}</option>{VISIBILITIES_DEF.map(v=><option key={v.value} value={v.value}>{postText(v.label,currentLng)}</option>)}</select></label>
   <label>{w.sort}<select value={filters.sort} onChange={e=>filter("sort",e.target.value)}>{["newest","updated","popular"].map(v=><option key={v} value={v}>{w[v as "newest"]}</option>)}</select></label>
  </div><div className="pa-filter-foot"><label className="pa-check"><input type="checkbox" checked={filters.featured==="true"} onChange={e=>filter("featured",e.target.checked?"true":"")}/>{w.featured}</label><button onClick={reset}>{w.clear}</button></div></div>
  <div className="pa-results"><span aria-live="polite">{loading?w.loading:`${data?.total??0} ${w.results}`}</span><span>{w.timeHint}</span></div>
  {loading?<div className="pa-state" role="status">{w.loading}</div>:error?<div className="pa-state" role="alert"><p>{w.error}</p><button onClick={()=>setReload(n=>n+1)}>{w.retry}</button></div>:!data?.rows.length?<div className="pa-state"><p>{w.empty}</p><button onClick={reset}>{w.clear}</button></div>:<>
   <div className="pa-grid">{data.rows.map(p=><article className="pa-card" key={p.id}>
    <div className="pa-image">{p.image?<img src={p.image} alt="" loading="lazy" onError={e=>{e.currentTarget.style.display="none";}}/>:<><ImageIcon size={28}/><span>{w.noImage}</span></>}{p.featured&&<span className="pa-feature">{w.featureTag}</span>}</div>
    <div className="pa-content"><div className="pa-badges"><span className={`pa-${p.status}`}>{label(CONTENT_STATUSES_DEF,p.status)}</span><span>{label(POST_TYPES_DEF,p.type)}</span><span>{label(VISIBILITIES_DEF,p.visibility)}</span></div><h2>{postText(p.title,currentLng)||w.untitled}</h2><p className="pa-summary">{postText(p.summary,currentLng)||w.noSummary}</p>
     <div className="pa-meta"><span>{postText(p.category,currentLng)||w.uncategorized}</span>{p.author&&<span>{p.author}</span>}<span>{p.views} {w.views}</span><span>{p.status==="SCHEDULED"&&p.scheduledAt?w.scheduled:p.publishedAt?w.published:w.created}: {date(p.status==="SCHEDULED"&&p.scheduledAt?p.scheduledAt:p.publishedAt||p.createdAt)}</span></div>
     <div className="pa-card-footer">{data.canEdit&&<button className="pa-edit" disabled={busy} onClick={()=>edit(p.id)}><Pencil size={15}/>{w.edit}</button>}{p.status==="PUBLISHED"&&p.visibility==="PUBLIC"&&<a className="pa-button" href={`/${currentLng}/blog/${p.id}`} target="_blank" rel="noopener noreferrer"><ExternalLink size={15}/>{w.view}</a>}</div>
    </div></article>)}</div>
   <footer className="pa-pagination"><button disabled={data.page<=1} onClick={()=>setFilters(f=>({...f,page:data.page-1}))}>{w.previous}</button><span>{w.page} {data.page} {w.of} {data.pages}</span><button disabled={data.page>=data.pages} onClick={()=>setFilters(f=>({...f,page:data.page+1}))}>{w.next}</button></footer>
  </>}
 </section>;
}
