import prisma from "@/custom_utils/prisma";
import type {Prisma} from "@/generated/prisma/client";
import {getUserPersonalName} from "@/custom_utils/dbUtils";
import {searchByName, searchByEmail, searchByMobile} from "./filterUsersServices";
import type {UserDirectory} from "@/custom_utils/adminUsers";

function label(value:unknown,lng:string,fallback:string):string {
 if(value&&typeof value==="object"&&!Array.isArray(value)){
  const obj=value as Record<string,unknown>;
  const text=obj[lng]??obj.ara??obj.eng??obj.heb;
  if(typeof text==="string"&&text.trim())return text;
 }
 return fallback;
}
export async function listUserDirectory(params:URLSearchParams,lng:string):Promise<Omit<UserDirectory,"canCreate"|"canEdit">>{
 const q=(params.get("q")??"").trim().slice(0,120);
 const role=params.get("role")??"";
 const requested=Math.min(100000,Math.max(1,Math.floor(Number(params.get("page"))||1)));
 const where:Prisma.UserWhereInput={AND:[
  ...(q?[{OR:[searchByName(q),searchByEmail(q),searchByMobile(q)]}]:[]),
  ...(role==="none"?[{userRole:{none:{throughDate:null}}}]:/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(role)?[{userRole:{some:{roleId:role,throughDate:null}}}]:[]),
 ]};
 const total=await prisma.user.count({where});
 const pages=Math.max(1,Math.ceil(total/20));
 const page=Math.min(requested,pages);
 const [users,roles]=await Promise.all([
  prisma.user.findMany({where,skip:(page-1)*20,take:20,orderBy:[{createdAt:params.get("sort")==="oldest"?"asc":"desc"},{id:"asc"}],select:{
   id:true,createdAt:true,userProfile:true,
   userEmails:{where:{throughDate:null},orderBy:{createdAt:"desc"},take:1,select:{email:true}},
   userMobiles:{where:{throughDate:null},orderBy:{createdAt:"desc"},take:1,select:{mobileNumber:true}},
   userRole:{where:{throughDate:null},select:{role:{select:{id:true,name:true,roleKey:true,hasAllPermissions:true}}}},
   userPermissions:{where:{throughDate:null},select:{permission:{select:{name:true,permissionKey:true}}}},
  }}),
  prisma.role.findMany({orderBy:{roleKey:"asc"},select:{id:true,name:true,roleKey:true}}),
 ]);
 return {total,page,pages,roles:roles.map(r=>({id:r.id,name:label(r.name,lng,r.roleKey)})),rows:users.map(u=>({
  id:u.id,name:getUserPersonalName({iso3Locale:lng,userProfile:u.userProfile,parts:4})??"",email:u.userEmails[0]?.email??"",mobile:u.userMobiles[0]?.mobileNumber??"",createdAt:u.createdAt.toISOString(),
  roles:u.userRole.map(({role:r})=>({id:r.id,name:label(r.name,lng,r.roleKey),all:!!r.hasAllPermissions})),
  permissions:[...new Set(u.userPermissions.map(({permission:p})=>label(p.name,lng,p.permissionKey)))],
 }))};
}
