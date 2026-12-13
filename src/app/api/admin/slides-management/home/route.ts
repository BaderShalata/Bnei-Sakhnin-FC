import {NextRequest} from "next/server";
import {withAll} from "@/custom_utils/apiUtils";
import {ServerResponse,successResponse} from "@nextjs-shared/shared";
import Permissions from "@/config/permissions";
import prisma from "@/custom_utils/prisma";
import {slideArgs} from "@/db/queries/SliderSlideQueries";
import MediaQueries from "@/db/queries/MediaQueries";
import {getUserFromRequest} from "@/custom_services/user/userServices";
import {SliderKeys} from "@/config/sliders";
export const dynamic="force-dynamic";
export const GET=withAll(async(request:NextRequest)=>{
 const [slider,slides,user]=await Promise.all([prisma.slider.findUnique({where:{key:SliderKeys.HOME_HERO},select:{id:true}}),prisma.sliderSlide.findMany({where:{slider:{key:SliderKeys.HOME_HERO}},orderBy:{sortOrder:"asc"},...slideArgs}),getUserFromRequest(request)]);
 const can=(key:string)=>!!user?.properties?.isSuperAdmin||!!user?.permissions.some(p=>p.permissionKey===key);
 const mq=new MediaQueries();
 return new ServerResponse(successResponse({data:{sliderId:slider?.id??null,canCreate:can(Permissions.CREATE_SLIDER_SLIDE.key),canEdit:can(Permissions.UPDATE_SLIDER_SLIDE.key),slides:slides.map(s=>({id:s.id,sliderId:s.sliderId,image:s.imageUrl?.trim()||(s.imageMedia?mq.generateFullUrl(s.imageMedia):""),title:s.title??{},label:s.actionLabel??{},href:s.href,postId:s.postId,newTab:s.openInNewTab,order:s.sortOrder,active:s.isActive,from:s.visibleFrom?.toISOString()??null,to:s.visibleTo?.toISOString()??null}))}}),200);
},{apiUrl:"/api/admin/slides-management/home",requiresAuth:true,requiredPermission:[Permissions.READ_SLIDER_SLIDE.key]});
