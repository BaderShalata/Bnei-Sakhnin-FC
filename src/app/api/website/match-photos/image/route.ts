import {NextRequest,NextResponse} from 'next/server';
import prisma from '@/custom_utils/prisma';
import {photoKey,parsePhoto} from '@/custom_utils/matchPhotos';
import {photoDirectory} from '@/custom_services/admin/matchPhotos';
import {isValidUUID} from '@nextjs-shared/shared';
import {readFile} from 'fs/promises';
import {join} from 'path';
export const dynamic='force-dynamic';
export async function GET(request:NextRequest){const id=request.nextUrl.searchParams.get('id')||'';if(!isValidUUID(id))return new NextResponse(null,{status:404});const record=await prisma.systemSetting.findUnique({where:{key:photoKey(id)}});const photo=record?parsePhoto(record.value):null;if(!photo||photo.hidden)return new NextResponse(null,{status:404});const match=await prisma.match.findUnique({where:{id:photo.matchId},select:{status:true}});if(match?.status!=='FINISHED')return new NextResponse(null,{status:404});try{const buffer=await readFile(join(photoDirectory(),id+'.webp'));return new NextResponse(new Uint8Array(buffer),{headers:{'Content-Type':'image/webp','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});}catch{return new NextResponse(null,{status:404});}}
