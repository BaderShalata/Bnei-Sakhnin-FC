"use client";
import MatchPhotoGallery from "../../redesign/MatchPhotoGallery";
import {photoWords} from "@/custom_utils/matchPhotos";

import {getTicketWords,safeTicketUrl} from "@/custom_utils/matchTickets";
import {useState} from "react";
import Link from "next/link";
import {ArrowLeft, ArrowRight, CalendarDays, MapPin, Trophy, Activity, ChevronDown, Ticket} from "lucide-react";
import {Photo, ClubScore, ClubRefresh, local} from "../../redesign/ClubUI";
import {metricRows, metricLabel, metricValue, type MatchMetrics} from "../../redesign/matchMetrics";
import MatchLineups from "../../redesign/MatchLineups";
import MatchEvents from "../../redesign/MatchEvents";
import {matchCopy} from "../../redesign/matchCopy";
import type {MatchDetailsModel, MatchParticipant} from "./MatchDetailsServer";
import {computeDisplayStatus} from "../shared/status";
import "../../redesign/match.css";

type Copy = typeof matchCopy.eng;
type Tab = "overview" | "stats" | "players" | "photos";

const summaryKeys = ['ballPossession','expectedGoals','totalScoringAtt','OnTarget','Corner','passes'];
const mainKeys: readonly string[] = metricRows.slice(0,35).map(row=>row[0]);

function formatDate(iso:string|null,lng:string,time=false) {
 if(!iso || !Number.isFinite(Date.parse(iso))) return '—';
 return new Intl.DateTimeFormat(lng==='ara'?'ar':lng==='heb'?'he':'en-GB', {timeZone:'Asia/Jerusalem',day:'numeric',month:'long',year:'numeric',...(time?{hour:'2-digit' as const,minute:'2-digit' as const}:{})}).format(new Date(iso));
}

function Comparison({home,away,lng,keys}:{home:MatchMetrics;away:MatchMetrics;lng:string;keys:readonly string[]}) {
 return <div className="mc-comparisons">{metricRows.filter(row=>keys.includes(row[0]) && (home[row[0]]!=null || away[row[0]]!=null)).map(row=>{
  const a=home[row[0]],b=away[row[0]],total=(a??0)+(b??0),complete=a!=null&&b!=null;
  return <div className="mc-stat" key={row[0]}><div><bdi>{metricValue(a,row[4])}</bdi><span>{metricLabel(row,lng)}</span><bdi>{metricValue(b,row[4])}</bdi></div><div className="mc-bars" aria-hidden="true"><i style={{width:`${complete&&total>0?Math.max(0,a!/total*100):50}%`}} className={complete&&total>0?'':'is-empty'}/><i className={complete&&total>0?'':'is-empty'}/></div></div>;
 })}</div>;
}

function Participant({p,lng,c}:{p:MatchParticipant;lng:string;c:Copy}) {
 const name=local(p.name,lng)||c.unknown;
 return <details className="mc-player"><summary><span className="mc-player-name"><bdi>{name}</bdi><small>{c.details}</small></span><span aria-label={c.minutes}>{metricValue(p.metrics.totalMinutesPlayed)}′</span><span aria-label={c.goals}>{metricValue(p.metrics.Goal)}</span><span aria-label={c.assists}>{metricValue(p.metrics.Assist)}</span><ChevronDown size={16}/></summary><div className="mc-player-detail">{p.href&&<Link href={p.href}>{name} ↗</Link>}<dl>{metricRows.filter(([key])=>p.metrics[key]!=null).map(row=><div key={row[0]}><dt>{metricLabel(row,lng)}</dt><dd><bdi>{metricValue(p.metrics[row[0]],row[4])}</bdi></dd></div>)}</dl></div></details>;
}

export default function MatchDetailsClient({model,lng}:{model:MatchDetailsModel;lng:string}) {
 const language=lng==='heb'?'heb':lng==='eng'?'eng':'ara';
 const c=matchCopy[language],rtl=language!=='eng';
 const tw=getTicketWords(language),ticketUrl=safeTicketUrl(model.ticketUrl);
 const ticketLabel=language==='ara'?'اقتناء التذاكر':language==='heb'?'רכישת כרטיסים':'Buy tickets';
 const tabs: Tab[] = model.status === "FINISHED" ? ["overview","stats","players","photos"] : ["overview","stats","players"];
 const [tab,setTab]=useState<Tab>('overview');
 const [expanded,setExpanded]=useState(false);
 const status=computeDisplayStatus(model.status,model.dateISO);
 const home=local(model.home.name,language)||c.unknown,away=local(model.away.name,language)||c.unknown;
 const hasStats=metricRows.some(([key])=>model.fullStats.home[key]!=null||model.fullStats.away[key]!=null);
 const showScore=status==='FINISHED'||status==='LIVE';
 const safeWatch=model.engineUrl&&/^https?:\/\//i.test(model.engineUrl)?model.engineUrl:null;
 const facts=[[c.competition,local(model.leagueName,language)||c.unknown],[c.date,formatDate(model.dateISO,language,true)],[c.stadium,local(model.stadiumName,language)||c.unknown],[c.season,model.seasonCode],[c.round,model.roundNumber?.toString()||c.unknown]];

 return <article className="mc" dir={rtl?'rtl':'ltr'}>
  {status==='LIVE'||status==='UPCOMING'?<ClubRefresh/>:null}
  <header className="mc-hero"><div className="club-wrap">
   <Link className="mc-back" href={`/${language}/matches`}>{rtl?<ArrowRight size={17}/>:<ArrowLeft size={17}/>} {c.back}</Link>
   <div className="mc-heading"><div><p className="mc-eyebrow">{c.centre}</p><h1><bdi>{home}</bdi><span> × </span><bdi>{away}</bdi></h1></div><span className="mc-league">{model.leagueLogo && <img className="mc-league-logo" src={model.leagueLogo} alt=""/>}{local(model.leagueName,language)}<bdi>{model.seasonCode}</bdi></span></div>
   <div className="mc-scoreboard">
    <div className="mc-team"><span className="mc-crest"><Photo src={model.home.logo} alt="" priority/></span><h2><bdi>{home}</bdi></h2><span>{c.home}</span></div>
    <div className="mc-result"><span className={`mc-status ${status==='LIVE'?'is-live':''}`}>{c[status]}{status==='LIVE'&&model.currentMinute!=null?` · ${model.currentMinute}′`:''}</span><ClubScore home={model.home.score} away={model.away.score} show={showScore}/><time dateTime={model.dateISO||undefined}>{formatDate(model.dateISO,language)}</time>{model.localHour&&<span><bdi>{model.localHour}</bdi></span>}</div>
    <div className="mc-team"><span className="mc-crest"><Photo src={model.away.logo} alt="" priority/></span><h2><bdi>{away}</bdi></h2><span>{c.away}</span></div>
   </div>
   <div className="mc-hero-meta"><span><MapPin size={16}/>{local(model.stadiumName,language)||c.unknown}</span>{model.roundNumber!=null&&<span><Trophy size={16}/>{c.round} {model.roundNumber}</span>}{safeWatch&&<a href={safeWatch} target="_blank" rel="noopener noreferrer">{c.watch} ↗</a>}</div>
  </div></header>
  <div className="mc-tabs"><div className="club-wrap" role="tablist" aria-label={c.centre}>{tabs.map((key,i)=><button key={key} id={`mc-tab-${key}`} role="tab" aria-selected={tab===key} aria-controls={`mc-panel-${key}`} tabIndex={tab===key?0:-1} onClick={()=>setTab(key)} onKeyDown={e=>{let index=i;if(e.key==='Home')index=0;else if(e.key==='End')index=tabs.length-1;else if(e.key==='ArrowRight')index=(i+(rtl?tabs.length-1:1))%tabs.length;else if(e.key==='ArrowLeft')index=(i+(rtl?1:tabs.length-1))%tabs.length;else return;e.preventDefault();setTab(tabs[index]);document.getElementById(`mc-tab-${tabs[index]}`)?.focus();}}>{key === "photos" ? photoWords[language as keyof typeof photoWords].title : c[key]}<span>0{i+1}</span></button>)}</div></div>
  <div className="club-wrap mc-content">{showScore&&<MatchEvents model={model} lng={language}/>}<section role="tabpanel" id={`mc-panel-${tab}`} aria-labelledby={`mc-tab-${tab}`} tabIndex={0}>
   {tab==='overview'&&<div className="mc-overview"><div>
    <section className="mc-card"><div className="mc-card-title"><Activity size={22}/><h2>{c.summary}</h2></div>{hasStats?<><div className="mc-team-legend"><span>{home}</span><span>{away}</span></div><Comparison home={model.fullStats.home} away={model.fullStats.away} lng={language} keys={summaryKeys}/><button className="mc-action" onClick={()=>setTab('stats')}>{c.all} {rtl?'←':'→'}</button></>:<p className="mc-empty">{c.noStats}{status==='UPCOMING'&&<small>{c.upcoming}</small>}</p>}</section>
   </div><aside className="mc-card mc-facts"><span className="mc-eyebrow">{c.centre}</span><h2>{c.info}</h2><dl>{facts.map(([label,value])=><div key={label}><dt>{label}</dt><dd><bdi>{value}</bdi></dd></div>)}</dl>{status==='UPCOMING'&&<div className="mc-ticket-box"><div><Ticket size={22}/><strong>{ticketLabel}</strong></div>{ticketUrl?<a href={ticketUrl} target="_blank" rel="noopener noreferrer" aria-label={`${ticketLabel} — ${tw.newTab}`}>{ticketLabel} ↗</a>:<p>{tw.unavailable}</p>}</div>}</aside></div>}
   {tab==='photos'&&<MatchPhotoGallery photos={model.photos||[]} lng={language} videoUrl={model.matchVideoUrl}/>}
    {tab==='stats'&&<section className="mc-card"><div className="mc-card-title"><h2>{c.stats}</h2></div>{hasStats?<><div className="mc-team-legend"><span><Photo src={model.home.logo} alt=""/>{home}</span><span><Photo src={model.away.logo} alt=""/>{away}</span></div><Comparison home={model.fullStats.home} away={model.fullStats.away} lng={language} keys={mainKeys}/><button className="mc-action" aria-expanded={expanded} aria-controls="mc-extra-stats" onClick={()=>setExpanded(!expanded)}>{expanded?c.less:c.more}<ChevronDown size={18}/></button><div id="mc-extra-stats" hidden={!expanded}><Comparison home={model.fullStats.home} away={model.fullStats.away} lng={language} keys={metricRows.map(r=>r[0]).filter(k=>!mainKeys.includes(k))}/></div></>:<p className="mc-empty">{c.noStats}</p>}</section>}
   {tab==='players'&&<><MatchLineups model={model} lng={language}/>{model.participants.length?<div className="mc-player-teams">{([model.home,model.away]).map(team=>{const players=model.participants.filter(p=>p.teamId===team.id);return <section className="mc-card" key={team.id}><div className="mc-card-title"><Photo src={team.logo} alt=""/><h2>{local(team.name,language)}</h2><span>{players.length} {c.records}</span></div><div className="mc-player-columns" aria-hidden="true"><span>{c.player}</span><span>{c.minutes}</span><span>{c.goals}</span><span>{c.assists}</span><span/></div>{players.length?players.map(p=><Participant key={p.id} p={p} lng={language} c={c}/>):<p className="mc-empty">{c.noPlayers}</p>}</section>})}</div>:<p className="mc-empty">{c.noPlayers}</p>}</>}
  </section>
  {model.relatedPost&&<section className="mc-related"><Photo src={model.relatedPost.image} alt=""/><div><span>{c.related}</span><h2>{local(model.relatedPost.title,language)}</h2><Link href={model.relatedPost.href}>{c.read} ↗</Link></div></section>}
  </div>
 </article>;
}
