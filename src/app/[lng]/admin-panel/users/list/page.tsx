"use client";
import {useEffect,useState} from "react";
import {Search,Plus,RefreshCw,ShieldCheck,Users,Pencil} from "lucide-react";
import {useTranslation} from "@/app/i18n/client_translation";
import {fetchUtil} from "@/custom_utils/fetchUtils/fetchUtil.client";
import type {ServerSuccessModel} from "@nextjs-shared/shared";
import {useManageUserModal} from "@/custom_hooks/admin/userManagement/useManageUserModal";
import useAdminPanelBreadCrumbStore from "@/store/adminPanelBreadCrumbStore";
import {adminUserWords,type UserDirectory} from "@/custom_utils/adminUsers";
import "./users.css";

export default function UserManagement(){
 const {currentLng}=useTranslation();const w=adminUserWords(currentLng);
 const {openModal}=useManageUserModal();const {setBreadcrumb}=useAdminPanelBreadCrumbStore();
 const [data,setData]=useState<UserDirectory|null>(null);const [search,setSearch]=useState("");const [q,setQ]=useState("");const [role,setRole]=useState("");const [sort,setSort]=useState("newest");const [page,setPage]=useState(1);const [reload,setReload]=useState(0);const [loading,setLoading]=useState(true);const [error,setError]=useState(false);const [notice,setNotice]=useState("");const [editing,setEditing]=useState(false);
 useEffect(()=>{setBreadcrumb([{key:"users",href:"/admin-panel/users/list",selected:true}]);},[setBreadcrumb]);
 useEffect(()=>{const timer=setTimeout(()=>{setQ(search.trim());setPage(1);},300);return()=>clearTimeout(timer);},[search]);
 useEffect(()=>{let active=true;setLoading(true);setError(false);const params=new URLSearchParams({q,role,sort,page:String(page)});
  fetchUtil<ServerSuccessModel<UserDirectory>>({path:`/api/admin/users-management/directory?${params}`,method:"GET"}).then(r=>{if(!r.success?.data)throw new Error("unavailable");if(active)setData(r.success.data);}).catch(()=>{if(active)setError(true);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};
 },[q,role,sort,page,reload,currentLng]);
 async function manage(id?:string){if(editing)return;setEditing(true);try{const result=await openModal({dialogTitle:id?w.edit:w.add,...(id?{data:{userId:id}}:{})});if(result){setNotice(w.saved);setReload(n=>n+1);}}finally{setEditing(false);}}
 const locale=currentLng==="eng"?"en-GB":currentLng==="heb"?"he-IL":"ar";
 return <section className="au-page" dir={currentLng==="eng"?"ltr":"rtl"}>
  <header className="au-header"><div><span className="au-kicker">SAKHNIN FC / PEOPLE</span><h1>{w.title}</h1><p>{w.sub}</p></div><div className="au-actions"><button className="au-refresh" aria-label={w.refresh} disabled={loading} onClick={()=>setReload(n=>n+1)}><RefreshCw size={18}/></button>{data?.canCreate&&<button className="au-primary" disabled={editing} onClick={()=>manage()}><Plus size={18}/>{w.add}</button>}</div></header>
  {notice&&<p className="au-success" role="status">{notice}</p>}
  <div className="au-filters"><label className="au-search"><span>{w.search}</span><div><Search size={18}/><input value={search} placeholder={w.search} onChange={e=>setSearch(e.target.value)}/></div></label><label><span>{w.role}</span><select value={role} onChange={e=>{setRole(e.target.value);setPage(1);}}><option value="">{w.allRoles}</option><option value="none">{w.noRole}</option>{data?.roles.map(r=><option value={r.id} key={r.id}>{r.name}</option>)}</select></label><label><span>{w.sort}</span><select value={sort} onChange={e=>{setSort(e.target.value);setPage(1);}}><option value="newest">{w.newest}</option><option value="oldest">{w.oldest}</option></select></label>{(search||role)&&<button className="au-clear" onClick={()=>{setSearch("");setQ("");setRole("");setPage(1);}}>{w.clear}</button>}</div>
  <div className="au-summary"><Users size={18}/><span>{loading?"…":error?"—":data?.total??0} {w.total}</span><span className="au-summary-note"><ShieldCheck size={16}/>{w.access}</span></div>
  {loading?<div className="au-state" role="status">{w.loading}</div>:error?<div className="au-state" role="alert"><p>{w.error}</p><button onClick={()=>setReload(n=>n+1)}>{w.retry}</button></div>:!data?.rows.length?<div className="au-state">{w.empty}</div>:<div className="au-table-wrap"><table className="au-table"><thead><tr><th>{w.user}</th><th>{w.contact}</th><th>{w.access}</th><th>{w.registered}</th><th><span className="au-sr">{w.edit}</span></th></tr></thead><tbody>{data.rows.map(row=><tr key={row.id}>
   <td data-label={w.user}><div className="au-person"><span className="au-avatar" aria-hidden="true">{Array.from(row.name||"?")[0]}</span><strong>{row.name||w.unnamed}</strong></div></td>
   <td data-label={w.contact}><div className="au-contact">{row.email&&<span dir="ltr">{row.email}</span>}{row.mobile&&<span dir="ltr">{row.mobile}</span>}{!row.email&&!row.mobile&&"—"}</div></td>
   <td data-label={w.access}><div className="au-roles">{row.roles.length?row.roles.map(r=><span className={r.all?"au-role au-role-full":"au-role"} key={r.id}>{r.all&&<ShieldCheck size={13}/>} {r.name}{r.all&&<small> · {w.full}</small>}</span>):<span className="au-muted">{w.noRole}</span>}</div>{row.permissions.length?<details className="au-permissions"><summary>{w.permissions} ({row.permissions.length})</summary><ul>{row.permissions.map(p=><li key={p}>{p}</li>)}</ul></details>:<span className="au-muted au-no-permissions">{w.none}</span>}</td>
   <td data-label={w.registered}><time dateTime={row.createdAt}>{new Intl.DateTimeFormat(locale,{year:"numeric",month:"short",day:"numeric",timeZone:"Asia/Jerusalem"}).format(new Date(row.createdAt))}</time></td>
   <td>{data.canEdit&&<button className="au-edit" disabled={editing} aria-label={`${w.edit}: ${row.name||w.unnamed}`} onClick={()=>manage(row.id)}><Pencil size={15}/>{w.edit}</button>}</td>
  </tr>)}</tbody></table></div>}
  {!loading&&!error&&data&&<nav className="au-pagination" aria-label={w.page}><button disabled={data.page<=1} onClick={()=>setPage(data.page-1)}>{w.previous}</button><span>{data.page} / {data.pages}</span><button disabled={data.page>=data.pages} onClick={()=>setPage(data.page+1)}>{w.next}</button></nav>}
 </section>;
}
