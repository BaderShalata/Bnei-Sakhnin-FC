"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {Mail,Search,RefreshCw,Paperclip,ArrowUpRight} from "lucide-react";
import {useTranslation} from "@/app/i18n/client_translation";
import {fetchUtil} from "@/custom_utils/fetchUtils/fetchUtil.client";
import type {ServerSuccessModel} from "@nextjs-shared/shared";
import useAdminPanelBreadCrumbStore from "@/store/adminPanelBreadCrumbStore";
import {useViewContactSubmissionModal} from "@/custom_hooks/admin/contacts/useViewContactSubmissionModal";
import {useViewNewsletterSubscriptionModal} from "@/custom_hooks/admin/newsletter/useViewNewsletterSubscriptionModal";
import {communicationWords,communicationLocale,type CommunicationKind,type CommunicationList} from "@/custom_utils/adminCommunications";
import "./communications.css";
export default function CommunicationsPage({kind}:{kind:CommunicationKind}){
 const {currentLng}=useTranslation(),w=communicationWords(currentLng),contacts=kind==="contacts";
 const {setBreadcrumb}=useAdminPanelBreadCrumbStore();const {openModal:openContact}=useViewContactSubmissionModal();const {openModal:openNewsletter}=useViewNewsletterSubscriptionModal();
 const [data,setData]=useState<CommunicationList|null>(null),[search,setSearch]=useState(""),[q,setQ]=useState(""),[locale,setLocale]=useState(""),[days,setDays]=useState(""),[sort,setSort]=useState("newest"),[page,setPage]=useState(1),[reload,setReload]=useState(0),[loading,setLoading]=useState(true),[error,setError]=useState(false),[opening,setOpening]=useState(false),[openError,setOpenError]=useState(false);
 useEffect(()=>{setBreadcrumb([{key:contacts?"contactSubmissions":"newsletterSubscriptions",href:contacts?"/admin-panel/contacts/list":"/admin-panel/newsletter-subscriptions/list",selected:true}]);},[contacts,setBreadcrumb]);
 useEffect(()=>{const timer=setTimeout(()=>{setQ(search.trim());setPage(1);},300);return()=>clearTimeout(timer);},[search]);
 useEffect(()=>{let active=true;setLoading(true);setError(false);const params=new URLSearchParams({q,locale,days,sort,page:String(page)});fetchUtil<ServerSuccessModel<CommunicationList>>({path:`/api/admin/${contacts?"contact-submissions":"newsletter-subscriptions"}/inbox?${params}`,method:"GET"}).then(r=>{if(!r.success?.data)throw new Error("failed");if(active)setData(r.success.data);}).catch(()=>{if(active)setError(true);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[q,locale,days,sort,page,reload,currentLng,contacts]);
 async function view(id:string){if(opening)return;setOpening(true);setOpenError(false);try{if(contacts)await openContact({dialogTitle:w.view,data:{submissionId:id}});else await openNewsletter({dialogTitle:w.view,data:{subscriptionId:id}});}catch{setOpenError(true);}finally{setOpening(false);}}
 const date=(iso:string)=>new Intl.DateTimeFormat(currentLng==="heb"?"he-IL":currentLng==="eng"?"en-GB":"ar",{timeZone:"Asia/Jerusalem",day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit",hour12:false}).format(new Date(iso));
 const lang=(value:string|null)=>{const code=communicationLocale(value);return code?w[code]:w.unknown;};
 return <section className="ac-page" dir={currentLng==="eng"?"ltr":"rtl"}>
 <header className="ac-header"><div><span className="ac-kicker">SAKHNIN FC / COMMUNICATIONS</span><h1>{w[kind]}</h1><p>{contacts?w.contactSub:w.newsletterSub}</p></div><button className="ac-refresh" onClick={()=>setReload(n=>n+1)} disabled={loading} aria-label={w.refresh}><RefreshCw size={19}/></button></header>
 <nav className="ac-tabs" aria-label={w[kind]}>{(["contacts","newsletter"] as CommunicationKind[]).map(k=><Link key={k} aria-current={kind===k?"page":undefined} href={`/${currentLng}/admin-panel/${k==="contacts"?"contacts":"newsletter-subscriptions"}/list`}>{w[k]}</Link>)}</nav>
 <div className="ac-filters"><label className="ac-search"><span>{contacts?w.searchContact:w.searchNewsletter}</span><div><Search size={18}/><input value={search} placeholder={contacts?w.searchContact:w.searchNewsletter} onChange={e=>setSearch(e.target.value)}/></div></label><label><span>{w.language}</span><select value={locale} onChange={e=>{setLocale(e.target.value);setPage(1);}}><option value="">{w.anyLanguage}</option>{["ara","heb","eng"].map(l=><option key={l} value={l}>{w[l as "ara"]}</option>)}</select></label><label><span>{w.period}</span><select value={days} onChange={e=>{setDays(e.target.value);setPage(1);}}><option value="">{w.allTime}</option><option value="7">{w.week}</option><option value="30">{w.month}</option><option value="365">{w.year}</option></select></label><label><span>{w.sort}</span><select value={sort} onChange={e=>{setSort(e.target.value);setPage(1);}}><option value="newest">{w.newest}</option><option value="oldest">{w.oldest}</option></select></label></div>
 <div className="ac-summary"><Mail size={18}/><strong>{loading?"…":error?"—":data?.total??0} {contacts?w.countMessages:w.countSubscribers}</strong>{(search||locale||days)&&<button onClick={()=>{setSearch("");setQ("");setLocale("");setDays("");setPage(1);}}>{w.clear}</button>}</div>
 {openError&&<p role="alert">{w.error}</p>}
 {loading?<div className="ac-state" role="status">{w.loading}</div>:error?<div className="ac-state" role="alert"><p>{w.error}</p><button onClick={()=>setReload(n=>n+1)}>{w.retry}</button></div>:!data?.rows.length?<div className="ac-state"><Mail size={30}/><h2>{w.empty}</h2><p>{w.emptyHint}</p></div>:<div className="ac-table-wrap"><table className="ac-table"><thead><tr><th>{contacts?w.sender:w.email}</th><th>{contacts?w.message:w.language}</th><th>{contacts?w.date:w.joined}</th><th>{contacts?w.language:w.updated}</th><th><span className="ac-sr">{w.view}</span></th></tr></thead><tbody>{data.rows.map(row=><tr key={row.id}>
 <td><div className="ac-sender">{contacts&&<strong>{row.name}</strong>}<span dir="ltr">{row.email||"—"}</span>{contacts&&row.phone&&<span dir="ltr">{row.phone}</span>}</div></td>
 <td data-label={contacts?w.message:w.language}>{contacts?<><p className="ac-excerpt" dir="auto">{row.message}</p>{row.attachment&&<span className="ac-attachment"><Paperclip size={13}/>{w.attachment}</span>}</>:<span className="ac-language">{lang(row.locale)}</span>}</td>
 <td data-label={contacts?w.date:w.joined}><time dateTime={row.createdAt}>{date(row.createdAt)}</time></td><td data-label={contacts?w.language:w.updated}>{contacts?<span className="ac-language">{lang(row.locale)}</span>:row.updatedAt?<time dateTime={row.updatedAt}>{date(row.updatedAt)}</time>:"—"}</td>
 <td><button className="ac-view" disabled={opening} onClick={()=>view(row.id)} aria-label={`${w.view}: ${row.name||row.email}`}>{w.view}<ArrowUpRight size={15}/></button></td>
 </tr>)}</tbody></table></div>}
 {!loading&&!error&&data&&<nav className="ac-pagination" aria-label={w.page}><button disabled={data.page<=1} onClick={()=>setPage(data.page-1)}>{w.previous}</button><span>{data.page} / {data.pages}</span><button disabled={data.page>=data.pages} onClick={()=>setPage(data.page+1)}>{w.next}</button></nav>}
 </section>;
}
