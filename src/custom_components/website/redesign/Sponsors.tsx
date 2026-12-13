import prisma from "@/custom_utils/prisma";
import {SPONSOR_PREFIX,parseSponsor,ClubSponsor} from "@/custom_utils/sponsors";
import "./sponsors.css";

const copy = {
 ara: {title: "الرعاة الرسميون", subtitle: "شركاؤنا في دعم النادي ومسيرته."},
 heb: {title: "נותני החסות הרשמיים", subtitle: "השותפים שלנו לדרך ולתמיכה במועדון."},
 eng: {title: "Official sponsors", subtitle: "Our partners in supporting the club and its journey."}
};

export default async function Sponsors({lng = "ara"}: {lng?: string}) {
 const rows = await prisma.systemSetting.findMany({where:{key:{startsWith:SPONSOR_PREFIX}}});
 const sponsors=rows.map(r=>parseSponsor(r.value)).filter((s):s is ClubSponsor=>!!s && s.visible).sort((a,b)=>a.order-b.order||a.name.localeCompare(b.name));
 if (!sponsors.length) return null;
 const c = copy[lng as keyof typeof copy] || copy.ara;
 return <section className="club-wrap sponsors-section" aria-labelledby="sponsors-title">
  <div className="sponsors-panel">
   <div className="sponsors-heading"><span className="sponsors-accent" aria-hidden="true"/><h2 id="sponsors-title">{c.title}</h2><p>{c.subtitle}</p></div>
   {sponsors.length > 0 && <div className="sponsors-grid">{sponsors.map(s => {
    const content = <img src={s.logo} alt={s.name} loading="lazy"/>;
    return s.url ? <a className="sponsor-tile" key={s.id} href={s.url} target="_blank" rel="noopener noreferrer">{content}</a> : <div className="sponsor-tile" key={s.id}>{content}</div>;
   })}</div>}
  </div>
 </section>;
}
