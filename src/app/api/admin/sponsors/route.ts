import {NextRequest} from "next/server";
import {withAll} from "@/custom_utils/apiUtils";
import {ServerResponse,successResponse,errorResponse,isValidUUID} from "@nextjs-shared/shared";
import prisma from "@/custom_utils/prisma";
import Permissions from "@/config/permissions";
import {SPONSOR_PREFIX,parseSponsor,sponsorUrl,ClubSponsor} from "@/custom_utils/sponsors";
import {randomUUID} from "crypto";
import sharp from "sharp";
import {revalidatePath} from "next/cache";
export const dynamic="force-dynamic";
const apiUrl="/api/admin/sponsors";
export const GET=withAll(async()=>{
 const rows=await prisma.systemSetting.findMany({where:{key:{startsWith:SPONSOR_PREFIX}}});
 const sponsors=rows.map(r=>parseSponsor(r.value)).filter((s):s is ClubSponsor=>!!s).sort((a,b)=>a.order-b.order||a.name.localeCompare(b.name));
 return new ServerResponse(successResponse({data:{sponsors}}),200);
},{apiUrl,requiresAuth:true,requiredPermission:[Permissions.READ_TEAM.key]});
export const POST=withAll(async(request:NextRequest)=>{
 const fail=()=>new ServerResponse(errorResponse({title:"Invalid sponsor",message:"Check the sponsor name, logo, URL and order."}),400);
 if(Number(request.headers.get("content-length"))>3000000)return fail();
 let data;try{data=await request.json();}catch{return fail();}
 if(!data || typeof data.name!=="string" || !data.name.trim() || data.name.trim().length>150 || typeof data.visible!=="boolean" || !Number.isSafeInteger(data.order) || data.order<0 || data.order>9999)return fail();
 const id=data.id || randomUUID();if(typeof id!=="string"||!isValidUUID(id))return fail();
 const key=SPONSOR_PREFIX+id;
 const old=data.id?await prisma.systemSetting.findUnique({where:{key}}):null;
 if(data.id&&!old)return new ServerResponse(errorResponse({title:"Not found"}),404);
 let logo=old?parseSponsor(old.value)?.logo:undefined;
 let url:string;
 try{url=sponsorUrl(data.url);}catch{return fail();}
 if(data.logo!==undefined){
  if(typeof data.logo!=="string"||data.logo.length>2800000||!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(data.logo))return fail();
  try{const input=Buffer.from(data.logo.split(",")[1],"base64"); if(input.length>2097152)return fail();const image=sharp(input,{limitInputPixels:25000000});const meta=await image.metadata();if(!["png","jpeg","webp"].includes(meta.format||"")||(meta.pages||1)>1)return fail();const buffer=await image.resize({width:600,height:400,fit:"inside",withoutEnlargement:true}).png().toBuffer();logo="data:image/png;base64,"+buffer.toString("base64");}catch{return fail();}
 }
 if(!logo)return fail();
 const sponsor:ClubSponsor={id,name:data.name.trim(),logo,url,order:data.order,visible:data.visible};
 await prisma.systemSetting.upsert({where:{key},create:{key,value:JSON.stringify(sponsor)},update:{value:JSON.stringify(sponsor)}});
 for(const lng of ["ara","heb","eng"])revalidatePath(`/${lng}/home`);
 return new ServerResponse(successResponse({data:{sponsor}}),200);
},{apiUrl,requiresAuth:true,requiredPermission:[Permissions.UPDATE_TEAM.key]});
