import {NextRequest} from "next/server";
import {withAll} from "@/custom_utils/apiUtils";
import {ServerResponse,successResponse} from "@nextjs-shared/shared";
import Permissions from "@/config/permissions";
import {getTranslations} from "@/app/i18n/server_translation";
import {getUserFromRequest} from "@/custom_services/user/userServices";
import {listUserDirectory} from "@/custom_services/admin/usersManagement/directory";
export const dynamic="force-dynamic";
export const GET=withAll(async(request:NextRequest)=>{
 const {iso3Locale}=await getTranslations();
 const auth=await getUserFromRequest(request);
 const can=(key:string)=>!!auth?.properties?.isSuperAdmin||!!auth?.permissions.some(p=>p.permissionKey===key);
 return new ServerResponse(successResponse({data:{...await listUserDirectory(request.nextUrl.searchParams,iso3Locale),canCreate:can(Permissions.CREATE_USERS.key),canEdit:can(Permissions.UPDATE_USERS.key)}}),200);
},{apiUrl:"/api/admin/users-management/directory",requiresAuth:true,requiredPermission:[Permissions.READ_USERS.key]});
