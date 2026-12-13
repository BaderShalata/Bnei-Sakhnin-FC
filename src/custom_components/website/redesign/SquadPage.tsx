"use client";
import {useState} from "react";
import Link from "next/link";
import {Search,ArrowUpLeft,ArrowUpRight,Shirt,Users,X} from "lucide-react";
import {useClub,local,Photo} from "./ClubUI";
import {PLAYER_POSITION_LABELS,PLAYER_ROLE_LABELS} from "@/config/dbEnumMaperConfig";
import type {MultiLangValue} from "@nextjs-shared/shared";
import type {PlayerCardModel} from "@/custom_components/website/players/PlayersIndex/PlayersIndexServer";
import "./fixtures.css";
import "./squad.css";

const text={
 ara:{sub:"تعرّف على اللاعبين الذين يحملون ألوان سخنين.",all:"كل اللاعبين",GK:"حراس المرمى",DF:"الدفاع",MF:"الوسط",FW:"الهجوم",other:"لاعبون آخرون",search:"ابحث باسم اللاعب أو رقمه",profile:"ملف اللاعب",count:"لاعب",empty:"لا يوجد لاعب مطابق لبحثك",reset:"مسح البحث والفلاتر",results:"النتائج",squad:"قائمة الفريق"},
 heb:{sub:"הכירו את השחקנים שלובשים את הצבעים של סכנין.",all:"כל השחקנים",GK:"שוערים",DF:"הגנה",MF:"קישור",FW:"התקפה",other:"שחקנים נוספים",search:"חיפוש לפי שם או מספר",profile:"פרופיל שחקן",count:"שחקנים",empty:"לא נמצאו שחקנים התואמים לחיפוש",reset:"ניקוי החיפוש והסינון",results:"תוצאות",squad:"סגל הקבוצה"},
 eng:{sub:"Meet the players wearing the colours of Sakhnin.",all:"All players",GK:"Goalkeepers",DF:"Defenders",MF:"Midfielders",FW:"Forwards",other:"Other players",search:"Search by player name or number",profile:"Player profile",count:"players",empty:"No players match your search",reset:"Clear search and filters",results:"Results",squad:"The squad"}
};
type Group="GK"|"DF"|"MF"|"FW"|"other";
const groups:Group[]=["GK","DF","MF","FW","other"];
function group(p:PlayerCardModel):Group{
 const pos=p.positionPrimary;
 if(pos==="GK")return "GK";
 if(["RB","RWB","CB","LB","LWB"].includes(pos||""))return "DF";
 if(["DM","CM","AM","RM","LM"].includes(pos||""))return "MF";
 if(["RW","LW","SS","ST","CF"].includes(pos||""))return "FW";
 return ["GK","DF","MF","FW"].includes(p.role||"")?p.role as Group:"other";
}
const normalize=(v:string)=>v.toLocaleLowerCase().normalize("NFKD").replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g,"").replace(/[أإآ]/g,"ا").replace(/[٠-٩]/g,x=>String(x.charCodeAt(0)-1632)).replace(/\s+/g," ").trim();
export default function SquadPage({items}:{items:readonly PlayerCardModel[]}){
 const {lng,w}=useClub(),c=text[lng as keyof typeof text]||text.ara;
 const [active,setActive]=useState<Group|"all">("all"),[query,setQuery]=useState("");
 const labels=PLAYER_POSITION_LABELS as Record<string,MultiLangValue>,roles=PLAYER_ROLE_LABELS as Record<string,MultiLangValue>;
 const q=normalize(query);
 const sorted=[...items].sort((a,b)=>(a.shirtNumber??999)-(b.shirtNumber??999)||local(a.name,lng).localeCompare(local(b.name,lng)));
 const visible=sorted.filter(p=>(active==="all"||group(p)===active)&&(!q||normalize(Object.values(p.name).join(" ")).includes(q)||String(p.shirtNumber??"")===q));
 const Arrow=lng==="eng"?ArrowUpRight:ArrowUpLeft;
 return <div className="sq-page"><header className="fx-hero"><div className="club-wrap fx-hero-inner"><div className="fx-hero-copy"><nav className="fx-breadcrumb" aria-label={w.players}><Link href={`/${lng}/home`}>{w.home}</Link><span>/</span><span>{w.players}</span></nav><div className="fx-hero-label"><span className="fx-hero-dot"/>{w.club}<span className="fx-season-chip"><b dir="ltr">26/27</b></span></div><h1>{w.players}<span className="fx-title-dot">.</span></h1><p>{c.sub}</p></div><div className="sq-hero-emblem" aria-hidden="true"><img src="/assets/brand/sakhnin-crest.png" alt=""/><span>BNEI SAKHNIN FC</span></div></div></header>
 <div className="club-wrap sq-content"><div className="sq-toolbar"><div className="sq-roster-title"><Users size={20}/><h2>{c.squad}</h2><span>{items.length} {c.count}</span></div><div className="sq-search"><Search size={18}/><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder={c.search} aria-label={c.search}/>{query&&<button type="button" onClick={()=>setQuery("")} aria-label={c.reset}><X size={16}/></button>}</div></div>
 <div className="sq-filters" aria-label={c.squad}><button type="button" aria-pressed={active==="all"} onClick={()=>setActive("all")}>{c.all}<span>{items.length}</span></button>{groups.filter(g=>items.some(p=>group(p)===g)).map(g=><button type="button" key={g} aria-pressed={active===g} onClick={()=>setActive(g)}>{c[g]}<span>{items.filter(p=>group(p)===g).length}</span></button>)}</div>
 <p className="sq-result-count" role="status">{c.results}: {visible.length}</p>
 {groups.map(g=>{const players=visible.filter(p=>group(p)===g);return players.length?<section key={g} className="sq-group"><div className="sq-group-heading"><span className="sq-section-index" aria-hidden="true">0{groups.indexOf(g)+1}</span><h2>{c[g]}</h2><span>{players.length}</span></div><div className="sq-grid">{players.map(p=><Link className="sq-card" href={p.href} key={p.id} aria-label={`${c.profile}: ${local(p.name,lng)}`}><div className="sq-portrait"><span className="sq-number" aria-hidden="true">{p.shirtNumber??"—"}</span>{p.image&&!p.image.endsWith("/no.png")?<Photo src={p.image} fallbackSrc="/assets/images/players/no.png" alt="" />:<div className="sq-no-photo" aria-hidden="true"><Shirt strokeWidth={.8}/><img src="/assets/brand/sakhnin-crest.png" alt=""/></div>}<span className="sq-position">{local(labels[p.positionPrimary||""]||roles[p.role||""],lng)||c[g]}</span></div><div className="sq-card-copy"><h3><bdi>{local(p.name,lng)}</bdi></h3><div><span>{c.profile}</span><Arrow size={18}/></div></div></Link>)}</div></section>:null})}
 {!visible.length&&<div className="sq-empty"><Search size={30}/><h2>{c.empty}</h2><button type="button" onClick={()=>{setQuery("");setActive("all");}}>{c.reset}</button></div>}
 </div></div>;
}
