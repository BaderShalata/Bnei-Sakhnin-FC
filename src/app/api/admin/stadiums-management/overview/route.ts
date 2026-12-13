import {NextRequest} from "next/server";
import {withAll} from "@/custom_utils/apiUtils";
import {ServerResponse,successResponse} from "@nextjs-shared/shared";
import Permissions from "@/config/permissions";
import prisma from "@/custom_utils/prisma";
import {Prisma} from "@/generated/prisma/client";
import {getUserFromRequest} from "@/custom_services/user/userServices";
export const dynamic="force-dynamic";
const unused:Prisma.StadiumWhereInput={teamsAsHome:{none:{}},matchs:{none:{}}};
export const GET=withAll(async(request:NextRequest)=>{
 const p=request.nextUrl.searchParams,where:Prisma.StadiumWhereInput={},q=(p.get("q")||"").trim().slice(0,200),scope=p.get("scope");
 if(q){where.OR=[{mongoObjectId:{contains:q,mode:"insensitive"}},...["ara","heb","eng"].map(l=>({name:{path:[l],string_contains:q,mode:"insensitive" as const}}))];if(/^\d+$/.test(q)&&Number(q)<=2147483647)where.OR.push({externalNumericId:Number(q)});}
 if(scope==="withTeams")where.teamsAsHome={some:{}};if(scope==="withMatches")where.matchs={some:{}};if(scope==="unused")Object.assign(where,unused);
 const [total,all,withTeams,withMatches,unusedCount,user]=await Promise.all([prisma.stadium.count({where}),prisma.stadium.count(),prisma.stadium.count({where:{teamsAsHome:{some:{}}}}),prisma.stadium.count({where:{matchs:{some:{}}}}),prisma.stadium.count({where:unused}),getUserFromRequest(request)]);
 const pages=Math.max(1,Math.ceil(total/18)),raw=Number(p.get("page")||1),page=Math.min(pages,Number.isSafeInteger(raw)&&raw>0?raw:1);
 const orderBy:Prisma.StadiumOrderByWithRelationInput[]=p.get("sort")==="matches"?[{matchs:{_count:"desc"}},{id:"asc"}]:p.get("sort")==="teams"?[{teamsAsHome:{_count:"desc"}},{id:"asc"}]:p.get("sort")==="updated"?[{updatedAt:{sort:"desc",nulls:"last"}},{id:"asc"}]:[{createdAt:"desc"},{id:"asc"}];
 const rows=await prisma.stadium.findMany({where,orderBy,take:18,skip:(page-1)*18,select:{id:true,name:true,externalNumericId:true,updatedAt:true,_count:{select:{teamsAsHome:true,matchs:true}}}});
 const can=(k:string)=>!!user?.properties?.isSuperAdmin||!!user?.permissions.some(p=>p.permissionKey===k);
 return new ServerResponse(successResponse({data:{rows:rows.map(r=>({id:r.id,name:r.name??{},externalId:r.externalNumericId,teams:r._count.teamsAsHome,matches:r._count.matchs,updatedAt:r.updatedAt?.toISOString()??null})),total,page,pages,counts:{all,withTeams,withMatches,unused:unusedCount},canEdit:can(Permissions.UPDATE_STADIUM.key),canReadTeams:can(Permissions.READ_TEAM.key)}}),200);
},{apiUrl:"/api/admin/stadiums-management/overview",requiresAuth:true,requiredPermission:[Permissions.READ_STADIUM.key,Permissions.UPDATE_STADIUM.key]});
