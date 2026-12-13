"use client";
import {useId, useState, type ReactNode, type KeyboardEvent} from 'react';
import {FileText, Activity, PlayCircle, Images} from 'lucide-react';
import type {MatchDetailsModel} from '../../matches/MatchDetails/MatchDetailsServer';
import MatchLineups from '../../redesign/MatchLineups';
import MatchPhotoGallery from '../../redesign/MatchPhotoGallery';
import {ExternalVideoGate} from '../../redesign/CookieConsent';
import {youtubeMatchId} from '@/custom_utils/matchVideo';
import {local} from '../../redesign/ClubUI';
import {metricRows, metricLabel, metricValue} from '../../redesign/matchMetrics';
import '../../redesign/match.css';
import './post-match-tabs.css';

const words = {
 ara:{coverage:'تغطية المباراة',story:'الخبر',details:'تفاصيل المباراة',video:'ملخص الفيديو',photos:'صور المباراة',stats:'إحصائيات المباراة',goals:'مسجلو الأهداف',home:'صاحب الأرض',away:'الضيف',noStats:'الإحصائيات غير متاحة حاليًا',full:'صفحة المباراة الكاملة',review:'النتيجة والإحصائيات والتشكيلة في مكان واحد'},
 heb:{coverage:'סיקור המשחק',story:'הכתבה',details:'פרטי המשחק',video:'תקציר וידאו',photos:'תמונות המשחק',stats:'נתוני המשחק',goals:'כובשי השערים',home:'בית',away:'חוץ',noStats:'הנתונים אינם זמינים כרגע',full:'עמוד המשחק המלא',review:'התוצאה, הנתונים וההרכבים במקום אחד'},
 eng:{coverage:'Match coverage',story:'Story',details:'Match details',video:'Video highlights',photos:'Match photos',stats:'Match statistics',goals:'Goalscorers',home:'Home',away:'Away',noStats:'Statistics are not available yet',full:'Full match centre',review:'The result, statistics and lineups in one place'},
};
type Tab = 'story'|'details'|'video'|'photos';
const icons={story:FileText,details:Activity,video:PlayCircle,photos:Images};
const keys=['ballPossession','expectedGoals','totalScoringAtt','OnTarget','Corner','passes','accuratePass','Offside','foul','YellowCard','RedCard'];

export default function PostMatchTabs({model,lng,children}:{model?:MatchDetailsModel|null;lng:string;children:ReactNode}) {
 const language=lng==='heb'?'heb':lng==='eng'?'eng':'ara',w=words[language],rtl=language!=='eng';
 const [selected,setSelected]=useState<Tab>('story');
 const prefix=useId().replace(/:/g,'');
 if(!model || model.status!=='FINISHED')return <>{children}</>;
 const videoId=youtubeMatchId(model.matchVideoUrl),photos=model.photos??[];
 const tabs:Tab[]=['story','details',...(videoId?['video' as const]:[]),...(photos.length?['photos' as const]:[])];
 const rows=metricRows.filter(row=>keys.includes(row[0])&&(model.fullStats.home[row[0]]!=null||model.fullStats.away[row[0]]!=null));
 function onKey(event:KeyboardEvent<HTMLButtonElement>,index:number){
  let next=index;
  if(event.key==='Home')next=0;else if(event.key==='End')next=tabs.length-1;
  else if(event.key==='ArrowRight')next=(index+(rtl?-1:1)+tabs.length)%tabs.length;
  else if(event.key==='ArrowLeft')next=(index+(rtl?1:-1)+tabs.length)%tabs.length;else return;
  event.preventDefault();setSelected(tabs[next]);document.getElementById(`${prefix}-tab-${tabs[next]}`)?.focus();
 }
 return <section className="pmt" aria-label={w.coverage}>
  <div className="club-wrap"><div className="pmt-heading"><span>{w.coverage}</span><p>{w.review}</p></div>
   <div className="pmt-tabs" role="tablist" aria-label={w.coverage}>{tabs.map((tab,index)=>{const Icon=icons[tab];return <button type="button" key={tab} id={`${prefix}-tab-${tab}`} role="tab" aria-controls={`${prefix}-panel-${tab}`} aria-selected={selected===tab} tabIndex={selected===tab?0:-1} onClick={()=>setSelected(tab)} onKeyDown={event=>onKey(event,index)}><Icon size={19} aria-hidden="true"/><span>{w[tab]}</span>{tab==='photos'&&<b>{photos.length}</b>}</button>;})}</div>
  </div>
  <div id={`${prefix}-panel-story`} role="tabpanel" aria-labelledby={`${prefix}-tab-story`} hidden={selected!=='story'} tabIndex={0}>{children}</div>
  <div className="club-wrap pmt-panel" id={`${prefix}-panel-details`} role="tabpanel" aria-labelledby={`${prefix}-tab-details`} hidden={selected!=='details'} tabIndex={0}>
   {selected==='details'&&<>
    <section className="pmt-card"><h2>{w.stats}</h2><div className="pmt-team-head"><strong>{local(model.home.name,language)}<small>{w.home}</small></strong><span>—</span><strong>{local(model.away.name,language)}<small>{w.away}</small></strong></div>
    {rows.length?<table className="pmt-stats"><caption className="sr-only">{w.stats}</caption><thead className="sr-only"><tr><th>{w.home}</th><th>{w.stats}</th><th>{w.away}</th></tr></thead><tbody>{rows.map(row=><tr key={row[0]}><td><bdi>{metricValue(model.fullStats.home[row[0]],row[4])}</bdi></td><th scope="row">{metricLabel(row,language)}</th><td><bdi>{metricValue(model.fullStats.away[row[0]],row[4])}</bdi></td></tr>)}</tbody></table>:<p>{w.noStats}</p>}
    </section>
    {(model.homeScorers.length>0||model.awayScorers.length>0)&&<section className="pmt-card"><h2>{w.goals}</h2><div className="pmt-scorers">{([{team:model.home,scorers:model.homeScorers},{team:model.away,scorers:model.awayScorers}]).map(({team,scorers},side)=><div key={side}><h3>{local(team.name,language)}</h3><ul>{scorers.filter(s=>local(s.name,language)).map((scorer,index)=><li key={index}>{local(scorer.name,language)}{scorer.minute!=null&&<bdi> · {scorer.minute}′</bdi>}</li>)}</ul></div>)}</div></section>}
    <MatchLineups model={model} lng={language}/>
    <a className="pmt-full" href={model.href}>{w.full} ↗</a>
   </>}
  </div>
  {videoId&&<div className="club-wrap pmt-panel" id={`${prefix}-panel-video`} role="tabpanel" aria-labelledby={`${prefix}-tab-video`} hidden={selected!=='video'} tabIndex={0}>{selected==='video'&&<section className="pmt-card"><h2>{w.video}</h2><div className="pmt-video"><ExternalVideoGate><iframe src={`https://www.youtube.com/embed/${videoId}?rel=0`} title={w.video} allow="encrypted-media; picture-in-picture; web-share" allowFullScreen/></ExternalVideoGate></div></section>}</div>}
  {!!photos.length&&<div className="club-wrap pmt-panel" id={`${prefix}-panel-photos`} role="tabpanel" aria-labelledby={`${prefix}-tab-photos`} hidden={selected!=='photos'} tabIndex={0}>{selected==='photos'&&<MatchPhotoGallery photos={photos} lng={language}/>}</div>}
 </section>;
}
