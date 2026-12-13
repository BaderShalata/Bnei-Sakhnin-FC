"use client";
import {useEffect,useState,FormEvent} from "react";
import {useTranslation} from "@/app/i18n/client_translation";
import {fetchUtil} from "@/custom_utils/fetchUtils/fetchUtil.client";
import {ServerSuccessModel} from "@nextjs-shared/shared";
import {ClubSponsor,sponsorWords} from "@/custom_utils/sponsors";
import useAdminPanelBreadCrumbStore from "@/store/adminPanelBreadCrumbStore";
const blank={id:"",name:"",url:"",order:0,visible:true,logo:""};
export default function SponsorsManagement(){
 const {currentLng}=useTranslation();const w=sponsorWords[currentLng as keyof typeof sponsorWords]||sponsorWords.ara;
 const {setBreadcrumb}=useAdminPanelBreadCrumbStore();
 const [items,setItems]=useState<ClubSponsor[]>([]),[draft,setDraft]=useState(blank),[editing,setEditing]=useState(false),[file,setFile]=useState<File|null>(null),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState(""),[search,setSearch]=useState(""),[retry,setRetry]=useState(0);
 useEffect(()=>{setBreadcrumb([{key:"sponsorsManagement",href:"/admin-panel/sponsors",selected:true}]);},[setBreadcrumb]);
 useEffect(()=>{let active=true;setLoading(true);setError("");fetchUtil<ServerSuccessModel<{sponsors:ClubSponsor[]}>>({path:"/api/admin/sponsors",method:"GET"}).then(res=>{if(!res.success?.data)throw Error();if(active)setItems(res.success.data.sponsors);}).catch(()=>{if(active)setError(w.error);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[retry,w.error]);
 async function save(e:FormEvent){e.preventDefault();if(saving)return;setSaving(true);setError("");setNotice("");try{
 let logo:string|undefined;
 if(file){if(file.size>2097152||!["image/png","image/jpeg","image/webp"].includes(file.type))throw Error();logo=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=reject;reader.readAsDataURL(file);});}
 const body={...(draft.id?{id:draft.id}:{}),name:draft.name,url:draft.url,order:draft.order,visible:draft.visible,...(logo?{logo}:{})};
 const res=await fetchUtil<ServerSuccessModel<{sponsor:ClubSponsor}>,typeof body>({path:"/api/admin/sponsors",method:"POST",body});const sponsor=res.success?.data?.sponsor;if(!sponsor)throw Error();
 setItems(list=>[...list.filter(s=>s.id!==sponsor.id),sponsor].sort((a,b)=>a.order-b.order||a.name.localeCompare(b.name)));setEditing(false);setFile(null);setNotice(w.saved);
 }catch{setError(w.error);}finally{setSaving(false);}}
 const field="mt-2 w-full rounded-lg border border-zinc-300 bg-transparent p-3 dark:border-zinc-700";
 return <section className="mx-auto max-w-6xl space-y-6 text-zinc-900 dark:text-zinc-100" dir={currentLng==="eng"?"ltr":"rtl"}>
 <div className="flex flex-wrap items-center justify-between gap-4"><div><h1 className="text-2xl font-bold">{w.title}</h1><p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">{w.description}</p></div><button disabled={loading||saving||!!error&&!items.length} className="rounded-lg bg-red-700 px-5 py-3 font-bold text-white disabled:opacity-40" onClick={()=>{setDraft({...blank,order:items.length+1});setFile(null);setEditing(true);setNotice("");setError("");}}>{w.add}</button></div>
 {error&&<div role="alert" className="rounded-lg bg-red-50 p-4 text-red-800">{error} {!editing&&<button className="ms-3 underline" onClick={()=>setRetry(n=>n+1)}>{w.retry}</button>}</div>}{notice&&<p role="status" className="rounded-lg bg-green-50 p-4 text-green-900">{notice}</p>}
 {editing&&<form onSubmit={save} className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-700 dark:bg-zinc-900"><h2 className="text-xl font-bold">{draft.id?w.edit:w.add}</h2><fieldset disabled={saving} className="mt-5 grid gap-5 sm:grid-cols-2">
 <label>{w.name}<input className={field} required maxLength={150} value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/></label>
 <label>{w.url}<input type="url" dir="ltr" className={field} maxLength={2048} placeholder="https://…" value={draft.url} onChange={e=>setDraft({...draft,url:e.target.value})}/></label>
 <label>{w.logo}<input key={draft.id || "new-sponsor"} type="file" accept="image/png,image/jpeg,image/webp" required={!draft.id} className={field} onChange={e=>setFile(e.target.files?.[0]||null)}/><span className="mt-2 block text-xs text-zinc-600 dark:text-zinc-300">{w.hint}</span></label>
 <label>{w.order}<input type="number" min={0} max={9999} required className={field} value={draft.order} onChange={e=>setDraft({...draft,order:Number(e.target.value)})}/></label>
 {draft.logo&&<img src={draft.logo} alt={draft.name} className="h-20 max-w-48 rounded-lg bg-white object-contain p-2"/>}
 <label className="flex items-center gap-3"><input type="checkbox" checked={draft.visible} onChange={e=>setDraft({...draft,visible:e.target.checked})}/>{w.visible}</label>
 <div className="flex gap-3 sm:col-span-2"><button className="rounded-lg bg-red-700 px-6 py-3 font-bold text-white">{saving?w.saving:w.save}</button><button type="button" className="rounded-lg border px-6 py-3" onClick={()=>{setEditing(false);setError("");}}>{w.cancel}</button></div>
 </fieldset></form>}
 {loading?<p role="status">{w.loading}</p>:<><label className="block max-w-sm">{w.search}<input type="search" className={field} value={search} onChange={e=>setSearch(e.target.value)}/></label><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{items.filter(s=>s.name.toLocaleLowerCase().includes(search.toLocaleLowerCase())).map(s=><article key={s.id} className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-700 dark:bg-zinc-900"><img src={s.logo} alt={s.name} className="mb-4 h-28 w-full rounded-lg bg-white object-contain p-3"/><h2 className="text-lg font-bold">{s.name}</h2><p className="my-3 text-sm">{w.order}: {s.order} · {s.visible?w.shown:w.hidden}</p>{s.url&&<a href={s.url} target="_blank" rel="noopener noreferrer" className="mb-4 block truncate text-sm underline" dir="ltr">{s.url}</a>}<button disabled={saving} className="rounded-lg border px-4 py-2 font-semibold" onClick={()=>{setDraft(s);setFile(null);setEditing(true);setError("");setNotice("");window.scrollTo({top:0,behavior:"auto"});}}>{w.modify}</button></article>)}</div>{!items.length&&<p className="rounded-xl border border-dashed p-10 text-center">{w.empty}</p>}</>}
 </section>;
}
