import {NextRequest} from "next/server";
import {withAll} from "@/custom_utils/apiUtils";
import {ServerResponse,successResponse} from "@nextjs-shared/shared";
import Permissions from "@/config/permissions";
import prisma from "@/custom_utils/prisma";
import {Prisma} from "@/generated/prisma/client";
import MediaQueries from "@/db/queries/MediaQueries";
import {getUserFromRequest} from "@/custom_services/user/userServices";
import {CONTENT_STATUSES,POST_TYPES,VISIBILITIES} from "@/config/dbEnumMaperConfig";
export const dynamic="force-dynamic";
export const GET=withAll(async(request:NextRequest)=>{
 const p=request.nextUrl.searchParams,where:Prisma.PostWhereInput={};
 const q=(p.get("q")??"").trim().slice(0,200);
 if(q)where.OR=[...(["ara","heb","eng"].flatMap(lng=>[{title:{path:[lng],string_contains:q}},{summary:{path:[lng],string_contains:q}}])),{authorName:{contains:q,mode:"insensitive"}},{slugKey:{contains:q,mode:"insensitive"}}];
 const status=p.get("status"),type=p.get("type"),visibility=p.get("visibility"),category=p.get("category");
 if(CONTENT_STATUSES.includes(status as never))where.status=status as NonNullable<Prisma.PostWhereInput["status"]>;
 if(POST_TYPES.includes(type as never))where.type=type as NonNullable<Prisma.PostWhereInput["type"]>;
 if(VISIBILITIES.includes(visibility as never))where.visibility=visibility as NonNullable<Prisma.PostWhereInput["visibility"]>;
 if(category&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(category))where.categoryId=category;
 if(p.get("featured")==="true")where.isFeatured=true;
 const rawPage=Number(p.get("page")||1),requested=Number.isSafeInteger(rawPage)&&rawPage>0?rawPage:1;
 const orderBy:Prisma.PostOrderByWithRelationInput[]=p.get("sort")==="popular"?[{viewsCount:"desc"},{id:"asc"}]:p.get("sort")==="updated"?[{updatedAt:"desc"},{id:"asc"}]:[{createdAt:"desc"},{id:"asc"}];
 const [total,groups,categories,user]=await Promise.all([prisma.post.count({where}),prisma.post.groupBy({by:["status"],_count:{_all:true}}),prisma.postCategory.findMany({select:{id:true,name:true},orderBy:{key:"asc"}}),getUserFromRequest(request)]);
 const pages=Math.max(1,Math.ceil(total/12)),page=Math.min(requested,pages);
 const rows=await prisma.post.findMany({where,orderBy,take:12,skip:(page-1)*12,select:{id:true,title:true,summary:true,type:true,status:true,visibility:true,isFeatured:true,authorName:true,publishedAt:true,scheduledAt:true,createdAt:true,viewsCount:true,heroImageUrl:true,heroImageMedia:{include:{server:true}},category:{select:{name:true}}}});
 const mq=new MediaQueries(),can=(key:string)=>!!user?.properties?.isSuperAdmin||!!user?.permissions.some(p=>p.permissionKey===key);
 const counts:Record<string,number>={all:0};for(const g of groups){counts[g.status]=g._count._all;counts.all+=g._count._all;}
 return new ServerResponse(successResponse({data:{rows:rows.map(r=>({id:r.id,title:r.title??{},summary:r.summary??{},image:r.heroImageMedia?mq.generateFullUrl(r.heroImageMedia):r.heroImageUrl??"",type:r.type,status:r.status,visibility:r.visibility,featured:r.isFeatured,category:r.category?.name??{},author:r.authorName,publishedAt:r.publishedAt?.toISOString()??null,scheduledAt:r.scheduledAt?.toISOString()??null,createdAt:r.createdAt.toISOString(),views:r.viewsCount})),total,page,pages,counts,categories,canCreate:can(Permissions.CREATE_POST.key),canEdit:can(Permissions.UPDATE_POST.key)}}),200);
},{apiUrl:"/api/admin/post-management/overview",requiresAuth:true,requiredPermission:[Permissions.READ_POST.key]});
