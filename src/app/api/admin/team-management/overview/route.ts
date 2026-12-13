import {NextRequest} from "next/server";
import {withAll} from "@/custom_utils/apiUtils";
import {ServerResponse,successResponse,isValidUUID} from "@nextjs-shared/shared";
import Permissions from "@/config/permissions";
import prisma from "@/custom_utils/prisma";
import {Prisma} from "@/generated/prisma/client";
import MediaQueries from "@/db/queries/MediaQueries";
import {getUserFromRequest} from "@/custom_services/user/userServices";
export const dynamic="force-dynamic";
const missingLogo:Prisma.TeamWhereInput={logoMediaId:null,OR:[{logoUrl:null},{logoUrl:""}]};
export const GET=withAll(async(request:NextRequest)=>{
 const p=request.nextUrl.searchParams,where:Prisma.TeamWhereInput={},q=(p.get("q")||"").trim().slice(0,200),scope=p.get("scope");
 if(q){where.OR=[{optaId:{contains:q,mode:"insensitive"}},...["name","fullName","coachName"].flatMap(field=>["ara","heb","eng"].map(l=>({[field]:{path:[l],string_contains:q,mode:"insensitive" as const}})))];if(/^\d+$/.test(q)&&Number(q)<=2147483647)where.OR.push({externalNumericId:Number(q)});}
 if(scope==="missingLogo")where.AND=[missingLogo];if(scope==="withPlayers")where.players={some:{}};if(scope==="noLeague")where.currentLeagueId=null;
 const league=p.get("league"),stadium=p.get("stadium");
 if(league&&isValidUUID(league))where.AND=[...(Array.isArray(where.AND)?where.AND:[]),{currentLeagueId:league}];
 if(stadium==="none")where.homeStadiumId=null;else if(stadium&&isValidUUID(stadium))where.homeStadiumId=stadium;
 const [total,all,withPlayers,noLogo,noLeague,leagueIds,stadiumIds,user]=await Promise.all([prisma.team.count({where}),prisma.team.count(),prisma.team.count({where:{players:{some:{}}}}),prisma.team.count({where:missingLogo}),prisma.team.count({where:{currentLeagueId:null}}),prisma.team.findMany({where:{currentLeagueId:{not:null}},distinct:["currentLeagueId"],select:{currentLeagueId:true}}),prisma.team.findMany({where:{homeStadiumId:{not:null}},distinct:["homeStadiumId"],select:{homeStadiumId:true}}),getUserFromRequest(request)]);
 const [leagues,stadiums]=await Promise.all([prisma.league.findMany({where:{id:{in:leagueIds.map(t=>t.currentLeagueId!)}},select:{id:true,name:true},orderBy:{id:"asc"}}),prisma.stadium.findMany({where:{id:{in:stadiumIds.map(t=>t.homeStadiumId!)}},select:{id:true,name:true},orderBy:{id:"asc"}})]);
 const pages=Math.max(1,Math.ceil(total/18)),raw=Number(p.get("page")||1),page=Math.min(pages,Number.isSafeInteger(raw)&&raw>0?raw:1);
 const orderBy:Prisma.TeamOrderByWithRelationInput[]=p.get("sort")==="updated"?[{updatedAt:{sort:"desc",nulls:"last"}},{id:"asc"}]:[{createdAt:"desc"},{id:"asc"}];
 const rows=await prisma.team.findMany({where,orderBy,take:18,skip:(page-1)*18,select:{id:true,name:true,fullName:true,coachName:true,logoUrl:true,primaryColor:true,secondaryColor:true,currentLeague:{select:{name:true}},homeStadium:{select:{name:true}},logoMedia:{include:{server:true}},_count:{select:{players:true}}}});
 const mq=new MediaQueries(),can=(k:string)=>!!user?.properties?.isSuperAdmin||!!user?.permissions.some(p=>p.permissionKey===k);
 return new ServerResponse(successResponse({data:{rows:rows.map(r=>({id:r.id,name:r.name??{},fullName:r.fullName??{},coach:r.coachName??{},image:(r.logoMedia?mq.generateFullUrl(r.logoMedia):"")||r.logoUrl||"",primary:r.primaryColor,secondary:r.secondaryColor,league:r.currentLeague?.name??null,stadium:r.homeStadium?.name??null,players:r._count.players})),total,page,pages,counts:{all,withPlayers,missingLogo:noLogo,noLeague},leagues,stadiums,canCreate:can(Permissions.CREATE_TEAM.key),canEdit:can(Permissions.UPDATE_TEAM.key),canReadPlayers:can(Permissions.READ_PLAYER.key)}}),200);
},{apiUrl:"/api/admin/team-management/overview",requiresAuth:true,requiredPermission:[Permissions.READ_TEAM.key]});
