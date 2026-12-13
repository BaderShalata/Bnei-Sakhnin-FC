import {withAll} from '@/custom_utils/apiUtils';
import {ServerResponse,successResponse,errorResponse} from '@nextjs-shared/shared';
import Permissions from '@/config/permissions';
import {fetchSakhninVideos} from '@/custom_services/admin/matchHighlightManagement/youtubeImport';
export const dynamic='force-dynamic';
export const GET=withAll(async()=>{try{const result=await fetchSakhninVideos();return new ServerResponse(successResponse({data:{videos:result.videos.map(v=>({title:v.title,youtubeUrl:v.youtubeUrl,videoId:v.videoId}))}}),200);}catch{return new ServerResponse(errorResponse({message:'Unable to fetch YouTube videos. Please retry.'}),502);}},{apiUrl:'/api/admin/match-photos/videos',requiresAuth:true,requiredPermission:[Permissions.READ_MATCH_HIGHLIGHT.key]});
