import {firstTeamRosterWhere,FIRST_TEAM_EXTERNAL_ID} from "@/config/firstTeamRoster";
import {NextRequest} from "next/server";
import {withAll} from "@/custom_utils/apiUtils";
import {ServerResponse,successResponse,isValidUUID} from "@nextjs-shared/shared";
import Permissions from "@/config/permissions";
import prisma from "@/custom_utils/prisma";
import {Prisma} from "@/generated/prisma/client";
import MediaQueries from "@/db/queries/MediaQueries";
import {getUserFromRequest} from "@/custom_services/user/userServices";
import {CONTENT_STATUSES,PLAYER_ROLES,VISIBILITIES} from "@/config/dbEnumMaperConfig";
export const dynamic="force-dynamic";
export const GET=withAll(async(request:NextRequest)=>{
 const p=request.nextUrl.searchParams,where:Prisma.PlayerWhereInput={},q=(p.get("q")||"").trim().slice(0,200);
 if(q){where.OR=[{slugKey:{contains:q,mode:"insensitive"}},...["ara","heb","eng"].map(l=>({name:{path:[l],string_contains:q,mode:"insensitive" as const}}))];if(/^\d{1,2}$/.test(q))where.OR.push({shirtNumber:Number(q)});}
 const status=p.get("status"),role=p.get("role"),visibility=p.get("visibility"),team=p.get("team");
 if(CONTENT_STATUSES.some(v=>v===status))where.status=status as NonNullable<Prisma.PlayerWhereInput["status"]>;
 if(PLAYER_ROLES.some(v=>v===role))where.role=role as NonNullable<Prisma.PlayerWhereInput["role"]>;
 if(VISIBILITIES.some(v=>v===visibility))where.visibility=visibility as NonNullable<Prisma.PlayerWhereInput["visibility"]>;
 if(team==="none")where.currentTeamId=null;else if(team&&isValidUUID(team))where.currentTeamId=team;
 if(p.get("featured")==="true")where.isFeatured=true;
 if(p.get("missingPhoto")==="true")where.AND=[{profileImageMediaId:null},{OR:[{profileImageUrl:null},{profileImageUrl:""}]}];
 const seasons=await prisma.season.findMany({select:{code:true},orderBy:{code:"desc"}});
 const requested=p.get("season")||"26/27",season=seasons.some(s=>s.code===requested)?requested:"26/27";
 const roster:Prisma.PlayerWhereInput=season==="26/27"?firstTeamRosterWhere:{OR:[{matchPlayerStats:{some:{team:{externalNumericId:FIRST_TEAM_EXTERNAL_ID},match:{season:{code:season}}}}},{playerSyncMeta:{some:{provider:"BAMBOO",lastExternal:{path:["clubs"],array_contains:[{teamId:FIRST_TEAM_EXTERNAL_ID,seasonName:season}]}}}}]};
 const hiddenSettings=await prisma.systemSetting.findMany({where:{key:{startsWith:"player-list-hidden:"}},select:{key:true}});
 const hiddenIds=hiddenSettings.map(s=>s.key.slice("player-list-hidden:".length));
 const listDisplay=p.get("listDisplay")||"visible";
 const displayScope:Prisma.PlayerWhereInput=listDisplay==="hidden"?{id:{in:hiddenIds}}:listDisplay==="all"?{}:{id:{notIn:hiddenIds}};
 const scopedWhere:Prisma.PlayerWhereInput={AND:[roster,where,displayScope]};
 const [total,groups,teams,user]=await Promise.all([prisma.player.count({where:scopedWhere}),prisma.player.groupBy({by:["status"],where:{AND:[roster,displayScope]},_count:{_all:true}}),prisma.team.findMany({where:{players:{some:{}}},select:{id:true,name:true},orderBy:{id:"asc"}}),getUserFromRequest(request)]);
 const pages=Math.max(1,Math.ceil(total/18)),raw=Number(p.get("page")||1),page=Math.min(pages,Number.isSafeInteger(raw)&&raw>0?raw:1);
 const orderBy:Prisma.PlayerOrderByWithRelationInput[]=p.get("sort")==="number"?[{shirtNumber:{sort:"asc",nulls:"last"}},{id:"asc"}]:p.get("sort")==="updated"?[{updatedAt:{sort:"desc",nulls:"last"}},{id:"asc"}]:[{createdAt:"desc"},{id:"asc"}];
 const rows=await prisma.player.findMany({where:scopedWhere,orderBy,take:18,skip:(page-1)*18,select:{id:true,name:true,profileImageUrl:true,role:true,positionPrimary:true,shirtNumber:true,status:true,visibility:true,isFeatured:true,currentTeam:{select:{name:true}},nationalityCountry:{select:{name:true}},profileImageMedia:{include:{server:true}}}});
 const mq=new MediaQueries(),can=(k:string)=>!!user?.properties?.isSuperAdmin||!!user?.permissions.some(p=>p.permissionKey===k),counts:Record<string,number>={all:0};for(const g of groups){counts[g.status]=g._count._all;counts.all+=g._count._all;}
 return new ServerResponse(successResponse({data:{rows:rows.map(r=>({id:r.id,listHidden:hiddenIds.includes(r.id),name:r.name??{},image:(r.profileImageMedia?mq.generateFullUrl(r.profileImageMedia):"")||r.profileImageUrl||"",role:r.role,position:r.positionPrimary,number:r.shirtNumber,status:r.status,visibility:r.visibility,featured:r.isFeatured,team:r.currentTeam?.name??null,country:r.nationalityCountry?.name??null})),total,page,pages,counts,teams,season,seasons:seasons.map(s=>s.code),canCreate:can(Permissions.CREATE_PLAYER.key),canEdit:can(Permissions.UPDATE_PLAYER.key)}}),200);
},{apiUrl:"/api/admin/player-management/overview",requiresAuth:true,requiredPermission:[Permissions.READ_PLAYER.key]});
