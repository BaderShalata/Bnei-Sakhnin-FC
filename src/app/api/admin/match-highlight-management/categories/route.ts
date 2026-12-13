import {NextRequest} from "next/server";
import {withAll} from "@/custom_utils/apiUtils";
import {ServerResponse, successResponse, errorResponse, isValidUUID} from "@nextjs-shared/shared";
import Permissions from "@/config/permissions";
import prisma from "@/custom_utils/prisma";

export const dynamic = "force-dynamic";
const apiUrl = "/api/admin/match-highlight-management/categories";
const failure=(status:number)=>new ServerResponse(errorResponse({title:"Category could not be saved",message:"Check the category name and try again."}),status);
export const GET = withAll(async()=>{
    const categories=await prisma.videoCategory.findMany({orderBy:{createdAt:"asc"},include:{_count:{select:{highlights:true}}}});
    return new ServerResponse(successResponse({data:categories.map(c=>({id:c.id,name:c.name,count:c._count.highlights}))}),200);
},{apiUrl,requiresAuth:true,requiredPermission:[Permissions.READ_MATCH_HIGHLIGHT.key,Permissions.CREATE_MATCH_HIGHLIGHT.key,Permissions.UPDATE_MATCH_HIGHLIGHT.key]});

export const POST = withAll(async(request:NextRequest)=>{
    const body=await request.json().catch(()=>null);
    if(!body || typeof body!=="object" || !body.name || typeof body.name!=="object")return failure(400);
    const name:Record<string,string>={};
    for(const lang of ["ara","heb","eng"]){
        if(typeof body.name[lang]!=="string")return failure(400);
        name[lang]=body.name[lang].trim();
        if(name[lang].length>100)return failure(400);
    }
    if(!Object.values(name).some(v=>v.length>=2) || Object.values(name).some(v=>v.length===1))return failure(400);
    const id=body.id;
    if(id!=null && (typeof id!=="string" || !isValidUUID(id)))return failure(400);
    // Avoid duplicate names, including concurrent submissions.
    const result=await prisma.$transaction(async tx=>{
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(76109422)`;
        if(id && !await tx.videoCategory.findUnique({where:{id}}))return null;
        const duplicate=await tx.videoCategory.findFirst({where:{...(id?{id:{not:id}}:{}),OR:Object.entries(name).filter(([,v])=>v).map(([lang,value])=>({name:{path:[lang],equals:value}}))}});
        if(duplicate)return null;
        return id?tx.videoCategory.update({where:{id},data:{name}}):tx.videoCategory.create({data:{name}});
    });
    return result?new ServerResponse(successResponse({data:{id:result.id,name:result.name}}),200):failure(409);
},{apiUrl,requiresAuth:true,requiredPermission:[Permissions.UPDATE_MATCH_HIGHLIGHT.key]});
