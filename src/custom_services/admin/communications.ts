import prisma from "@/custom_utils/prisma";
import type {Prisma} from "@/generated/prisma/client";
import type {CommunicationKind,CommunicationList} from "@/custom_utils/adminCommunications";

export async function listCommunications(kind:CommunicationKind,params:URLSearchParams):Promise<CommunicationList>{
 const q=(params.get("q")??"").trim().slice(0,160),locale=params.get("locale")??"";
 const days=Number(params.get("days"));const period=[7,30,365].includes(days)?{gte:new Date(Date.now()-days*86400000)}:undefined;
 const language=({ara:["ara","ar"],heb:["heb","he"],eng:["eng","en"]} as Record<string,string[]>)[locale];
 const localeFilter=language?{OR:language.flatMap(v=>[{locale:{equals:v,mode:"insensitive" as const}},{locale:{startsWith:v+"-",mode:"insensitive" as const}}])}:{};
 const pageRequest=Math.max(1,Math.min(100000,Math.floor(Number(params.get("page"))||1)));
 const direction=params.get("sort")==="oldest"?"asc" as const:"desc" as const;
 if(kind==="contacts"){
  const where:Prisma.ContactSubmissionWhereInput={AND:[localeFilter,...(period?[{createdAt:period}]:[]),...(q?[{OR:[{fullName:{contains:q,mode:"insensitive" as const}},{email:{contains:q,mode:"insensitive" as const}},{phone:{contains:q,mode:"insensitive" as const}},{message:{contains:q,mode:"insensitive" as const}}]}]:[])]};
  const total=await prisma.contactSubmission.count({where}),pages=Math.max(1,Math.ceil(total/20)),page=Math.min(pageRequest,pages);
  const rows=await prisma.contactSubmission.findMany({where,skip:(page-1)*20,take:20,orderBy:[{createdAt:direction},{id:"asc"}],select:{id:true,fullName:true,email:true,phone:true,message:true,imageMediaId:true,locale:true,createdAt:true}});
  return {total,pages,page,rows:rows.map(r=>({id:r.id,name:r.fullName,email:r.email,phone:r.phone,message:r.message.slice(0,180),attachment:!!r.imageMediaId,locale:r.locale,createdAt:r.createdAt.toISOString(),updatedAt:null}))};
 }
 const where:Prisma.NewsletterSubscriptionWhereInput={AND:[localeFilter,...(period?[{createdAt:period}]:[]),...(q?[{email:{contains:q,mode:"insensitive" as const}}]:[])]};
 const total=await prisma.newsletterSubscription.count({where}),pages=Math.max(1,Math.ceil(total/20)),page=Math.min(pageRequest,pages);
 const rows=await prisma.newsletterSubscription.findMany({where,skip:(page-1)*20,take:20,orderBy:[{createdAt:direction},{id:"asc"}],select:{id:true,email:true,locale:true,createdAt:true,updatedAt:true}});
 return {total,pages,page,rows:rows.map(r=>({id:r.id,name:"",email:r.email,phone:null,message:"",attachment:false,locale:r.locale,createdAt:r.createdAt.toISOString(),updatedAt:r.updatedAt.toISOString()}))};
}
