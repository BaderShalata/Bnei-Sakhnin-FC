import {matchVideoKey,youtubeMatchId} from "@/custom_utils/matchVideo";
import {NextRequest} from 'next/server';
import {withAll} from '@/custom_utils/apiUtils';
import {ServerResponse,successResponse,errorResponse,isValidUUID} from '@nextjs-shared/shared';
import prisma from '@/custom_utils/prisma';
import Permissions from '@/config/permissions';
import {photoKey,parsePhoto,MatchPhoto} from '@/custom_utils/matchPhotos';
import {listMatchPhotos,photoDirectory} from '@/custom_services/admin/matchPhotos';
import sharp from 'sharp';
import {randomUUID} from 'crypto';
import {mkdir,writeFile,unlink} from 'fs/promises';
import {join} from 'path';
import {revalidatePath} from 'next/cache';
const apiUrl='/api/admin/match-photos';
export const dynamic='force-dynamic';
const fail=(message:string,status=400)=>new ServerResponse(errorResponse({title:'Match photos and video',message}),status);
export const GET=withAll(async(request:NextRequest)=>{const id=request.nextUrl.searchParams.get('matchId')||'';if(!isValidUUID(id))return fail('Invalid match');const match=await prisma.match.findUnique({where:{id},select:{id:true,status:true,externalNumericId:true}});if(!match||match.status!=='FINISHED')return fail('Choose a finished match');return new ServerResponse(successResponse({data:{photos:await listMatchPhotos(id,true),externalId:match.externalNumericId,videoUrl:(await prisma.systemSetting.findUnique({where:{key:matchVideoKey(id)}}))?.value||""}}),200);},{apiUrl,requiresAuth:true,requiredPermission:[Permissions.READ_MATCH_HIGHLIGHT.key]});
export const POST=withAll(async(request:NextRequest)=>{
 if(Number(request.headers.get('content-length'))>12000000)return fail('Image too large');
 let d;try{d=await request.json();}catch{return fail('Invalid upload');}
 if(!d||typeof d.matchId!=='string'||!isValidUUID(d.matchId))return fail('Invalid match');
 const match=await prisma.match.findUnique({where:{id:d.matchId},select:{status:true,externalNumericId:true}});if(!match||match.status!=='FINISHED')return fail('Choose a finished match');
 if(d.videoUrl!==undefined){if(typeof d.videoUrl!=='string'||d.videoUrl.length>2048)return fail('Invalid video');const id=youtubeMatchId(d.videoUrl);if(d.videoUrl.trim()&&!id)return fail('Invalid YouTube URL');const videoUrl=id?`https://www.youtube.com/watch?v=${id}`:'';if(videoUrl)await prisma.systemSetting.upsert({where:{key:matchVideoKey(d.matchId)},create:{key:matchVideoKey(d.matchId),value:videoUrl},update:{value:videoUrl}});else await prisma.systemSetting.deleteMany({where:{key:matchVideoKey(d.matchId)}});for(const lng of ['ara','heb','eng']){revalidatePath(`/${lng}/matches/${d.matchId}`);revalidatePath(`/${lng}/matches/${match.externalNumericId}`);}return new ServerResponse(successResponse({data:{videoUrl}}),200);}
 let photo:MatchPhoto;
 if(d.id){if(typeof d.id!=='string'||!isValidUUID(d.id)||(d.hidden!==undefined&&typeof d.hidden!=='boolean')||(d.fit!==undefined&&!['contain','cover'].includes(d.fit))||(d.position!==undefined&&(!Number.isInteger(d.position)||d.position<0||d.position>100)))return fail('Invalid photo');const record=await prisma.systemSetting.findUnique({where:{key:photoKey(d.id)}});const old=record?parsePhoto(record.value):null;if(!old||old.matchId!==d.matchId)return fail('Photo not found',404);photo={...old,...(d.hidden!==undefined?{hidden:d.hidden}:{}),...(d.fit!==undefined?{fit:d.fit}:{}),...(d.position!==undefined?{position:d.position}:{})};await prisma.systemSetting.update({where:{key:photoKey(d.id)},data:{value:JSON.stringify(photo)}});
 }else{
 if(typeof d.image!=='string'||d.image.length>11200000||!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(d.image)||typeof d.caption!=='string'||d.caption.length>250)return fail('Invalid image');
 if((await listMatchPhotos(d.matchId,true)).length>=100)return fail('Maximum 100 photos per match');
 const input=Buffer.from(d.image.split(',')[1],'base64');if(input.length>8388608)return fail('Image too large');
 let compressed:Buffer;try{const image=sharp(input,{limitInputPixels:40000000});const info=await image.metadata();if(!['png','jpeg','webp'].includes(info.format||'')||(info.pages||1)>1)return fail('Unsupported image');compressed=await image.rotate().resize({width:1920,height:1920,fit:'inside',withoutEnlargement:true}).webp({quality:78,effort:5}).toBuffer();}catch{return fail('Invalid image');}
 const id=randomUUID(),file=join(photoDirectory(),id+'.webp');await mkdir(photoDirectory(),{recursive:true});await writeFile(file,compressed,{flag:'wx'});photo={id,matchId:d.matchId,caption:d.caption.trim(),bytes:compressed.length,originalBytes:input.length,createdAt:new Date().toISOString()};try{await prisma.systemSetting.create({data:{key:photoKey(id),value:JSON.stringify(photo)}});}catch(e){await unlink(file).catch(()=>{});throw e;}
 }
 for(const lng of ['ara','heb','eng']){revalidatePath(`/${lng}/matches/${d.matchId}`);revalidatePath(`/${lng}/matches/${match.externalNumericId}`);}
 return new ServerResponse(successResponse({data:{photo}}),200);
},{apiUrl,requiresAuth:true,requiredPermission:[Permissions.UPDATE_MATCH_HIGHLIGHT.key]});
