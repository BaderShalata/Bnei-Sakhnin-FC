"use client";

import {Photo, local} from './ClubUI';
import {metricValue} from './matchMetrics';
import {computeDisplayStatus} from '../matches/shared/status';
import type {MatchDetailsModel} from '../matches/MatchDetails/MatchDetailsServer';

const labels = {
 ara: {title:'الأهداف والبطاقات',goals:'مسجلو الأهداف',yellow:'بطاقات صفراء',red:'بطاقات حمراء',none:'لا يوجد',missing:'الأسماء غير متاحة بعد',unknown:'لاعب غير محدد',penalty:'ركلة جزاء',own:'هدف عكسي',timing:'توقيت الأهداف والبطاقات غير متاح من المصدر.'},
 heb: {title:'שערים וכרטיסים',goals:'כובשי השערים',yellow:'כרטיסים צהובים',red:'כרטיסים אדומים',none:'אין',missing:'השמות עדיין אינם זמינים',unknown:'שחקן לא מזוהה',penalty:'פנדל',own:'שער עצמי',timing:'זמני השערים והכרטיסים אינם זמינים מהמקור.'},
 eng: {title:'Goals & cards',goals:'Goalscorers',yellow:'Yellow cards',red:'Red cards',none:'None',missing:'Names are not yet available',unknown:'Unknown player',penalty:'Penalty',own:'Own goal',timing:'Goal and card timestamps are not available from the source.'},
};

export default function MatchEvents({model,lng}:{model:MatchDetailsModel;lng:string}) {
 if(computeDisplayStatus(model.status,model.dateISO)==='UPCOMING') return null;
 const c=labels[lng==='heb'?'heb':lng==='eng'?'eng':'ara'];
 return <section className="mc-card mc-events" aria-labelledby="mc-events-title">
  <div className="mc-card-title"><h2 id="mc-events-title">{c.title}</h2></div>
  <div className="mc-event-teams">{(['home','away'] as const).map(side=>{
   const team=model[side],stats=model.fullStats[side];
   const scorers=side==='home'?model.homeScorers:model.awayScorers;
   const players=model.participants.filter(p=>p.teamId===team.id);
   return <div className="mc-event-team" key={side}>
    <h3><Photo src={team.logo} alt=""/>{local(team.name,lng)}</h3>
    <div className="mc-event-group"><h4><span aria-hidden="true">⚽</span>{c.goals}<bdi>{metricValue(team.score)}</bdi></h4>
     {scorers.length?<ul>{scorers.map((s,i)=><li key={i}><strong>{local(s.name,lng)||c.unknown}</strong><span>{s.minute!=null?`${s.minute}′`:''}{s.isPenalty?` · ${c.penalty}`:''}{s.isOwnGoal?` · ${c.own}`:''}</span></li>)}</ul>:<p>{team.score===0?c.none:c.missing}</p>}
    </div>
    {(['YellowCard','RedCard'] as const).map(key=>{
     const booked=players.filter(p=>(p.metrics[key]??0)>0),total=stats[key];
     return <div className="mc-event-group" key={key}><h4><i className={key==='YellowCard'?'mc-card-yellow':'mc-card-red'} aria-hidden="true"/>{key==='YellowCard'?c.yellow:c.red}<bdi>{metricValue(total)}</bdi></h4>
      {booked.length?<ul>{booked.map(p=><li key={p.id}><strong>{local(p.name,lng)||c.unknown}</strong><bdi>×{p.metrics[key]}</bdi></li>)}</ul>:<p>{total===0?c.none:c.missing}</p>}
     </div>;
    })}
   </div>;
  })}</div>
 </section>;
}
