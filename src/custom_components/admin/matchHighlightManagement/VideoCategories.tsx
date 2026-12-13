"use client";
import {useEffect,useState} from "react";
import {fetchUtil} from "@/custom_utils/fetchUtils/fetchUtil.client";
import type {ServerSuccessModel} from "@nextjs-shared/shared";
import {postText} from "@/custom_utils/postsAdmin";
import {videoCategoryWords,type VideoCategory} from "@/custom_utils/videoCategories";

export default function VideoCategories({lng,onSaved}:{lng:string;onSaved:()=>void}){
 const w=videoCategoryWords(lng),empty={ara:"",heb:"",eng:""};
 const [items,setItems]=useState<VideoCategory[]>([]),[name,setName]=useState<Record<string,string>>(empty),[id,setId]=useState<string|null>(null),[editing,setEditing]=useState(false),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[notice,setNotice]=useState(""),[revision,setRevision]=useState(0);
 useEffect(()=>{let active=true;setLoading(true);fetchUtil<ServerSuccessModel<VideoCategory[]>>({path:"/api/admin/match-highlight-management/categories",method:"GET"}).then(r=>{if(!r.success?.data)throw Error();if(active)setItems(r.success.data);}).catch(()=>{if(active)setNotice(w.error);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[revision,w.error]);
 async function save(e:React.FormEvent){e.preventDefault();if(busy)return;setBusy(true);setNotice("");try{const r=await fetchUtil<ServerSuccessModel<VideoCategory>,{id:string|null;name:Record<string,string>}>({path:"/api/admin/match-highlight-management/categories",method:"POST",body:{id,name}});if(!r.success?.data)throw Error();setEditing(false);setName(empty);setId(null);setNotice(w.saved);setRevision(v=>v+1);onSaved();}catch{setNotice(w.error);}finally{setBusy(false);}}
 return <details className="pa-editor-section" style={{marginBottom:20}}><summary>{w.categories}</summary><p className="pa-muted">{w.hint}</p>
  {notice&&<p role="status">{notice}</p>}
  <div className="pa-actions" style={{flexWrap:"wrap",marginBlock:16}}>{items.map(c=><button type="button" key={c.id} disabled={busy} onClick={()=>{setId(c.id);setName({...empty,...c.name});setEditing(true);setNotice("");}}>{postText(c.name,lng)} ({c.count??0}) · {w.edit}</button>)}<button className="pa-primary" type="button" disabled={busy||loading} onClick={()=>{setId(null);setName(empty);setEditing(true);setNotice("");}}>{w.add}</button></div>
  {editing&&<form onSubmit={save}><div className="pa-filter-grid">{[["ara","العربية"],["heb","עברית"],["eng","English"]].map(([lang,label])=><label key={lang}>{w.name} · {label}<input dir={lang==="eng"?"ltr":"rtl"} maxLength={100} minLength={2} value={name[lang]??""} disabled={busy} onChange={e=>setName(n=>({...n,[lang]:e.target.value}))}/></label>)}</div><div className="pa-actions" style={{marginTop:16}}><button className="pa-primary" disabled={busy||!Object.values(name).some(v=>v.trim().length>=2)}>{w.save}</button><button type="button" disabled={busy} onClick={()=>setEditing(false)}>{w.cancel}</button></div></form>}
 </details>;
}
