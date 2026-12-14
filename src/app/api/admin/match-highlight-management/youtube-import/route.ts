import {NextRequest} from "next/server";
import {withAll} from "@/custom_utils/apiUtils";
import {ServerResponse,successResponse,errorResponse} from "@nextjs-shared/shared";
import Permissions from "@/config/permissions";
import {fetchSakhninVideos,existingVideoIds,importVideos,PLAYLIST_URL} from "@/custom_services/admin/matchHighlightManagement/youtubeImport";
import {signalAppBackend} from "@/custom_services/appSignal";
export const dynamic="force-dynamic";
export const runtime="nodejs";
const config={apiUrl:"/api/admin/match-highlight-management/youtube-import",requiresAuth:true,requiredPermission:[Permissions.CREATE_MATCH_HIGHLIGHT.key]};
export const GET=withAll(async()=>{
 try{const [result,existing]=await Promise.all([fetchSakhninVideos(),existingVideoIds()]);return new ServerResponse(successResponse({data:{source:PLAYLIST_URL,scanned:result.scanned,videos:result.videos.map(v=>({...v,exists:existing.has(v.videoId)}))}}),200);}catch{return new ServerResponse(errorResponse({message:"تعذّر جلب قائمة يوتيوب. حاول مجددًا بعد قليل."}),502);}
},config);
export const POST=withAll(async(request:NextRequest)=>{
 const body=await request.json().catch(()=>null);
 if(!Array.isArray(body?.videoIds)||body.videoIds.length<1||body.videoIds.length>100||body.videoIds.some((id:unknown)=>typeof id!=="string"||!/^[\w-]{11}$/.test(id)))return new ServerResponse(errorResponse({message:"اختَر فيديوهات صحيحة من المعاينة."}),400);
 let result;try{result=await fetchSakhninVideos();}catch{return new ServerResponse(errorResponse({message:"تعذّر التحقق من قائمة يوتيوب. حاول مجددًا."}),502);}
 const ids=new Set<string>(body.videoIds),videos=result.videos.filter(v=>ids.has(v.videoId));
 if(videos.length!==ids.size)return new ServerResponse(errorResponse({message:"تغيّرت القائمة؛ أعد الجلب قبل الإضافة."}),400);
 const imported=await importVideos(videos);await signalAppBackend("highlights");
 return new ServerResponse(successResponse({data:imported}),200);
},config);
