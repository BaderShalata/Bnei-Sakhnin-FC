"use client";
import {useEffect,useState} from "react";
import {Plus,Pencil,Search,RefreshCw,FolderOpen,ArrowUpLeft} from "lucide-react";
import {useTranslation} from "@/app/i18n/client_translation";
import {fetchUtil} from "@/custom_utils/fetchUtils/fetchUtil.client";
import type {ServerSuccessModel} from "@nextjs-shared/shared";
import {useManagePostCategoryModal} from "@/custom_hooks/admin/postCategoryManagement/useManagePostCategoryModal";
import useAdminPanelBreadCrumbStore from "@/store/adminPanelBreadCrumbStore";
import {postText} from "@/custom_utils/postsAdmin";
import {categoryWords,type CategoriesAdminData} from "@/custom_utils/categoriesAdmin";
import "@/custom_components/admin/postManagement/postsAdmin.css";
import "@/custom_components/admin/postCategoryManagement/categoriesAdmin.css";
export default function CategoriesManagement(){
 const {currentLng}=useTranslation(),w=categoryWords(currentLng),{setBreadcrumb}=useAdminPanelBreadCrumbStore(),{openModal}=useManagePostCategoryModal();
 const[data,setData]=useState<CategoriesAdminData|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(false),[reload,setReload]=useState(0),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 const[search,setSearch]=useState(""),[filters,setFilters]=useState({q:"",usage:"all",sort:"newest",page:1});
 useEffect(()=>{setBreadcrumb([{key:"postCategoryManagement",href:"/admin-panel/post-category/list",selected:true}]);},[setBreadcrumb]);
 useEffect(()=>{const id=setTimeout(()=>setFilters(f=>f.q===search?f:{...f,q:search,page:1}),300);return()=>clearTimeout(id);},[search]);
 useEffect(()=>{let active=true;setLoading(true);setError(false);fetchUtil<ServerSuccessModel<CategoriesAdminData>>({path:"/api/admin/post-category-management/overview?"+new URLSearchParams({...filters,page:String(filters.page)}),method:"GET"}).then(r=>{if(!r.success?.data)throw new Error("failed");if(active)setData(r.success.data);}).catch(()=>{if(active)setError(true);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[filters,reload,currentLng]);
 async function edit(categoryId?:string){if(busy)return;setBusy(true);setNotice("");try{const result=await openModal({dialogTitle:categoryId?w.edit:w.add,data:{categoryId}});if(result){setNotice(w.saved);setReload(n=>n+1);}}catch{setNotice(w.error);}finally{setBusy(false);}}
 function reset(){setSearch("");setFilters({q:"",usage:"all",sort:"newest",page:1});}
 return <section className="pa-page" dir={currentLng==="eng"?"ltr":"rtl"}>
 <header className="pa-header"><div><span className="pa-kicker">SAKHNIN FC / CATEGORIES</span><h1>{w.title}</h1><p>{w.sub}</p></div><div className="pa-actions"><button aria-label={w.refresh} disabled={loading} onClick={()=>setReload(n=>n+1)}><RefreshCw size={17}/></button>{data?.canCreate&&<button className="pa-primary" disabled={busy} onClick={()=>edit()}><Plus size={17}/>{w.add}</button>}</div></header>
 {notice&&<p role="status">{notice}</p>}
 <nav className="pa-tabs" aria-label={w.title}>{(["all","used","empty"] as const).map(key=><button key={key} aria-pressed={filters.usage===key} onClick={()=>setFilters(f=>({...f,usage:key,page:1}))}>{w[key]}<b>{data?.counts[key]??"—"}</b></button>)}</nav>
 <div className="pa-filters"><label className="pa-search"><Search size={19}/><input type="search" aria-label={w.search} placeholder={w.search} value={search} onChange={e=>setSearch(e.target.value)}/></label><div className="ca-toolbar"><label>{w.sort}<select value={filters.sort} onChange={e=>setFilters(f=>({...f,sort:e.target.value,page:1}))}>{["newest","popular","key"].map(key=><option key={key} value={key}>{w[key as "key"]}</option>)}</select></label><button onClick={reset}>{w.clear}</button></div></div>
 <div className="pa-results" aria-live="polite">{loading?w.loading:`${data?.total??0} ${w.results}`}</div>
 {loading?<p className="pa-state" role="status">{w.loading}</p>:error?<div className="pa-state" role="alert"><p>{w.error}</p><button onClick={()=>setReload(n=>n+1)}>{w.retry}</button></div>:!data?.rows.length?<div className="pa-state"><p>{w.none}</p><button onClick={reset}>{w.clear}</button></div>:<><div className="pa-grid">{data.rows.map(c=><article className="pa-card" key={c.id}><div className="pa-content"><div className="ca-top"><span className="ca-folder"><FolderOpen size={24}/></span><b>{c.posts} {w.posts}</b></div><h2>{postText(c.name,currentLng)||c.key}</h2><code className="ca-key" dir="ltr">{c.key}</code><p className="pa-summary">{postText(c.description,currentLng)||w.noDescription}</p><dl className="ca-names" aria-label={w.translations}>{["ara","heb","eng"].map(lng=><div key={lng}><dt>{lng.toUpperCase()}</dt><dd dir={lng==="eng"?"ltr":"rtl"}>{c.name[lng]||"—"}</dd></div>)}</dl><div className="pa-card-footer">{data.canEdit&&<button className="pa-edit" disabled={busy} onClick={()=>edit(c.id)}><Pencil size={15}/>{w.edit}</button>}{data.canReadPosts&&<a className="pa-button" href={`/${currentLng}/admin-panel/post/list?category=${encodeURIComponent(c.id)}`}><ArrowUpLeft size={15}/>{w.view}</a>}</div></div></article>)}</div><footer className="pa-pagination"><button disabled={data.page<=1} onClick={()=>setFilters(f=>({...f,page:data.page-1}))}>{w.previous}</button><span>{w.page} {data.page} {w.of} {data.pages}</span><button disabled={data.page>=data.pages} onClick={()=>setFilters(f=>({...f,page:data.page+1}))}>{w.next}</button></footer></>}
 </section>;
}
