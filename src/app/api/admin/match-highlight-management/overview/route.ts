import {NextRequest} from "next/server";
import {withAll} from "@/custom_utils/apiUtils";
import {ServerResponse,successResponse} from "@nextjs-shared/shared";
import Permissions from "@/config/permissions";
import prisma from "@/custom_utils/prisma";
import {Prisma} from "@/generated/prisma/client";
import MediaQueries from "@/db/queries/MediaQueries";
import {getUserFromRequest} from "@/custom_services/user/userServices";
import {youtubeId} from "@/custom_services/admin/matchHighlightManagement/youtubeImport";
export const dynamic="force-dynamic";
export const GET=withAll(async(request:NextRequest)=>{
 const p=request.nextUrl.searchParams,where:Prisma.MatchHighlightWhereInput={},q=(p.get("q")||"").trim().slice(0,200);
 if(q)where.OR=[{slugKey:{contains:q,mode:"insensitive"}},...["ara","heb","eng"].flatMap(l=>[{title:{path:[l],string_contains:q}},{highlight:{path:[l],string_contains:q}}])];
 const visibility=p.get("visibility"),source=p.get("source");
 if(visibility==="PUBLIC"||visibility==="PRIVATE"||visibility==="UNLISTED")where.visibility=visibility;
 if(source==="YOUTUBE"||source==="MEDIA"||source==="FACEBOOK")where.videoSource=source;
 const category=p.get("category");
 if(category==="none")where.categoryId=null;else if(category&&/^[0-9a-f-]{36}$/i.test(category))where.categoryId=category;
 if(p.get("featured")==="true")where.isFeatured=true;
 const [total,groups,user]=await Promise.all([prisma.matchHighlight.count({where}),prisma.matchHighlight.groupBy({by:["visibility"],_count:{_all:true}}),getUserFromRequest(request)]);
 const pages=Math.max(1,Math.ceil(total/12)),raw=Number(p.get("page")||1),page=Math.min(pages,Number.isSafeInteger(raw)&&raw>0?raw:1);
 const orderBy:Prisma.MatchHighlightOrderByWithRelationInput[]=p.get("sort")==="popular"?[{viewsCount:"desc"},{id:"asc"}]:p.get("sort")==="match"?[{eventDate:{sort:"desc",nulls:"last"}},{createdAt:"desc"},{id:"asc"}]:[{createdAt:"desc"},{id:"asc"}];
 const rows=await prisma.matchHighlight.findMany({where,orderBy,take:12,skip:(page-1)*12,select:{category:{select:{id:true,name:true}},id:true,title:true,highlight:true,videoSource:true,youtubeUrl:true,visibility:true,isFeatured:true,eventDate:true,publishedAt:true,durationSeconds:true,viewsCount:true,coverMedia:{include:{server:true}}}});
 const mq=new MediaQueries(),can=(k:string)=>!!user?.properties?.isSuperAdmin||!!user?.permissions.some(p=>p.permissionKey===k),counts:Record<string,number>={all:0};for(const g of groups){counts[g.visibility]=g._count._all;counts.all+=g._count._all;}
 return new ServerResponse(successResponse({data:{categories:await prisma.videoCategory.findMany({select:{id:true,name:true},orderBy:{createdAt:"asc"}}),rows:rows.map(r=>{const id=youtubeId(r.youtubeUrl);return {category:r.category,id:r.id,title:r.title??{},highlight:r.highlight??{},source:r.videoSource,visibility:r.visibility,featured:r.isFeatured,image:r.coverMedia?mq.generateFullUrl(r.coverMedia):r.videoSource==="YOUTUBE"&&id?`https://i.ytimg.com/vi/${id}/hqdefault.jpg`:"",eventDate:r.eventDate?.toISOString()??null,publishedAt:r.publishedAt?.toISOString()??null,duration:r.durationSeconds,views:r.viewsCount};}),total,page,pages,counts,canCreate:can(Permissions.CREATE_MATCH_HIGHLIGHT.key),canEdit:can(Permissions.UPDATE_MATCH_HIGHLIGHT.key)}}),200);
},{apiUrl:"/api/admin/match-highlight-management/overview",requiresAuth:true,requiredPermission:[Permissions.READ_MATCH_HIGHLIGHT.key]});
