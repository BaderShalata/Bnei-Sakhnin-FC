import prisma from '@/custom_utils/prisma';
import {parsePhoto,MatchPhoto} from '@/custom_utils/matchPhotos';
import {join} from 'path';
export const photoDirectory=()=>process.env.MATCH_PHOTOS_DIR||join(process.cwd(),'storage','match-photos');
export async function listMatchPhotos(matchId:string,all=false){const rows=await prisma.systemSetting.findMany({where:{key:{startsWith:'match-photo:'}}});return rows.map(r=>parsePhoto(r.value)).filter((p):p is MatchPhoto=>!!p&&p.matchId===matchId&&(all||!p.hidden)).sort((a,b)=>a.createdAt.localeCompare(b.createdAt));}
