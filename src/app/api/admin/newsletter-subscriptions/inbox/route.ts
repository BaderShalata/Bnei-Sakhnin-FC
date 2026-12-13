import {NextRequest} from "next/server";
import {withAll} from "@/custom_utils/apiUtils";
import {ServerResponse,successResponse} from "@nextjs-shared/shared";
import Permissions from "@/config/permissions";
import {listCommunications} from "@/custom_services/admin/communications";
export const dynamic="force-dynamic";
export const GET=withAll(async(request:NextRequest)=>new ServerResponse(successResponse({data:await listCommunications("newsletter",request.nextUrl.searchParams)}),200),{apiUrl:"/api/admin/newsletter-subscriptions/inbox",requiresAuth:true,requiredPermission:[Permissions.READ_NEWSLETTER_SUBSCRIPTION.key]});
